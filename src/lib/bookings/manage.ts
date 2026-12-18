import crypto from "node:crypto";
import {
  formatDurationLabel,
  formatTime12FromMinutes,
  getDayRateTypeFromIso,
} from "@/lib/config/pricing";
import {
  buildAutomatedConfirmationMessageText,
  isWhatsAppBusinessConfigured,
} from "@/lib/notifications/whatsappBusiness";
import { getRazorpayConfigStatus } from "@/lib/payments/razorpay";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadWebsiteConfigWithClient } from "@/lib/supabase/site-config";
import type {
  BookingAuditLogRecord,
  CustomerManagedBooking,
  PublicWebsiteConfig,
} from "@/types/domain";

export interface ExtensionOptionPreview {
  additionalMinutes: 60 | 120;
  label: string;
  available: boolean;
  unavailableReason: string | null;
  extStartTime: string;
  proposedEndTime: string;
  hourlyRate: number;
  dayRateLabel: string;
  additionalCharge: number;
  newTotal: number;
}

export interface ManagedBookingPayload {
  booking: CustomerManagedBooking;
  auditLogs: BookingAuditLogRecord[];
  extensionOptions: ExtensionOptionPreview[];
  confirmationMessagePreview: string | null;
  razorpayConfigured: boolean;
  whatsappBusinessConfigured: boolean;
  whatsappNumber: string;
  contactPhoneDisplay: string;
  contactPhoneRaw: string;
  contactEmail: string;
  googleMapsUrl: string;
}

export function isValidRawManagementToken(token: string): boolean {
  return /^[0-9a-f]{64}$/i.test(token.trim());
}

export function hashManagementToken(rawToken: string): string {
  return crypto
    .createHash("sha256")
    .update(rawToken.trim().toLowerCase())
    .digest("hex");
}

export function buildExtensionOptionsForBooking(params: {
  booking: CustomerManagedBooking;
  config: PublicWebsiteConfig;
  blockedMinutes: number[];
}): ExtensionOptionPreview[] {
  const { booking, config, blockedMinutes } = params;
  const blockedSet = new Set(blockedMinutes);

  const baseStartMin =
    typeof booking.start_minute === "number"
      ? booking.start_minute
      : booking.start_hour * 60;
  const extStartMin = baseStartMin + booking.effective_playing_minutes;
  const dayRateType = getDayRateTypeFromIso(booking.booking_date);
  const dayRateLabel =
    dayRateType === "weekend" ? "Weekend (Sat–Sun)" : "Weekday (Mon–Fri)";

  const turfConfig = config.turfs.find((t) => t.id === booking.turf_id);
  const fallbackWeekday = booking.turf_id === "turf-1" ? 800 : 600;
  const fallbackWeekend = booking.turf_id === "turf-1" ? 1000 : 700;
  const hourlyRate = turfConfig
    ? dayRateType === "weekend"
      ? turfConfig.weekendRate
      : turfConfig.weekdayRate
    : dayRateType === "weekend"
    ? fallbackWeekend
    : fallbackWeekday;

  const closingLimitMin = Math.min(config.settings.closingHour24 * 60, 1440);
  const currentTotal = Number(booking.estimated_total ?? 0);
  const durations: Array<60 | 120> = [60, 120];

  return durations.map((additionalMinutes) => {
    const extEndMin = extStartMin + additionalMinutes;
    const additionalCharge = Math.round(
      hourlyRate * (additionalMinutes / 60)
    );
    const newTotal = currentTotal + additionalCharge;

    let unavailableReason: string | null = null;
    if (booking.status !== "confirmed") {
      unavailableReason = "Only confirmed bookings can be extended.";
    } else if (booking.extension_status === "pending") {
      unavailableReason = "An extension request is already pending admin review.";
    } else if (config.settings.siteStatus === "closed" || !config.settings.bookingEnabled) {
      unavailableReason = "Booking extensions are temporarily closed by admin.";
    } else if (turfConfig?.isMaintenance) {
      unavailableReason = "This turf is currently marked under maintenance.";
    } else if (extEndMin > closingLimitMin) {
      unavailableReason = `Extends past arena closing time (${formatTime12FromMinutes(closingLimitMin)}).`;
    } else {
      const blocksNeeded = additionalMinutes / 30;
      for (let i = 0; i < blocksNeeded; i++) {
        if (blockedSet.has(extStartMin + i * 30)) {
          unavailableReason =
            "One or more consecutive slots are already pending or booked on this turf.";
          break;
        }
      }
    }

    return {
      additionalMinutes,
      label: formatDurationLabel(additionalMinutes),
      available: unavailableReason === null,
      unavailableReason,
      extStartTime: formatTime12FromMinutes(extStartMin),
      proposedEndTime: formatTime12FromMinutes(extEndMin),
      hourlyRate,
      dayRateLabel,
      additionalCharge,
      newTotal,
    };
  });
}

export async function loadManagedBookingPayload(
  rawToken: string
): Promise<ManagedBookingPayload | null> {
  if (!isValidRawManagementToken(rawToken)) {
    return null;
  }

  const tokenHash = hashManagementToken(rawToken);
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.rpc("get_booking_by_token", {
    p_token_hash: tokenHash,
  });

  if (error || !data) {
    return null;
  }

  const parsed = data as {
    booking?: CustomerManagedBooking;
    auditLogs?: BookingAuditLogRecord[];
  };
  if (!parsed.booking) {
    return null;
  }

  const booking = parsed.booking;
  const auditLogs = parsed.auditLogs ?? [];

  const [config, slotsResult] = await Promise.all([
    loadWebsiteConfigWithClient(supabase),
    supabase.rpc("get_public_slot_availability", {
      p_turf_id: booking.turf_id,
      p_booking_date: booking.booking_date,
    }),
  ]);

  let slotRows = slotsResult.data as Array<{
    slot_hour: number;
    slot_minute?: number | null;
    status?: string;
    expires_at?: string | null;
  }> | null;

  if (slotsResult.error) {
    const fallbackSlots = await supabase
      .from("booked_slot_hours")
      .select("slot_hour, slot_minute, status, expires_at")
      .eq("turf_id", booking.turf_id)
      .eq("booking_date", booking.booking_date)
      .in("status", ["reserved", "pending", "confirmed"]);
    slotRows = fallbackSlots.data;
  }

  const nowMs = Date.now();
  const blockedMinutes: number[] = [];
  for (const row of slotRows ?? []) {
    if (
      row.status === "reserved" &&
      row.expires_at &&
      Date.parse(row.expires_at) <= nowMs
    ) {
      continue;
    }
    if (typeof row.slot_minute === "number") {
      blockedMinutes.push(row.slot_minute);
    } else {
      blockedMinutes.push(row.slot_hour * 60, row.slot_hour * 60 + 30);
    }
  }

  const extensionOptions = buildExtensionOptionsForBooking({
    booking,
    config,
    blockedMinutes,
  });

  const confirmationMessagePreview =
    booking.status === "confirmed" || booking.status === "reserved"
      ? buildAutomatedConfirmationMessageText({
          referenceId: booking.reference_id,
          customerName: booking.customer_name,
          customerPhone: booking.customer_phone,
          turfName: booking.turf_name,
          bookingDate: booking.booking_date,
          startTime: booking.start_time,
          endTime: booking.end_time,
          durationLabel: booking.playing_duration_label,
          totalAmount: Number(booking.estimated_total ?? 0),
          advancePaid: Number(booking.advance_amount ?? 0),
          remainingBalance: Number(booking.remaining_amount ?? 0),
        })
      : null;

  return {
    booking,
    auditLogs,
    extensionOptions,
    confirmationMessagePreview,
    razorpayConfigured: getRazorpayConfigStatus().checkoutConfigured,
    whatsappBusinessConfigured: isWhatsAppBusinessConfigured(),
    whatsappNumber: config.settings.whatsappNumber,
    contactPhoneDisplay: config.settings.contactPhoneDisplay,
    contactPhoneRaw: config.settings.contactPhoneRaw,
    contactEmail: config.settings.contactEmail,
    googleMapsUrl: config.settings.googleMapsUrl,
  };
}
