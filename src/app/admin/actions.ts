"use server";

import { revalidatePath } from "next/cache";
import {
  calculateBookingQuote,
  formatHour12,
  formatTime12FromMinutes,
} from "@/lib/config/pricing";
import {
  createServerSupabaseClient,
  getVerifiedAdmin,
} from "@/lib/supabase/server";
import { loadWebsiteConfigWithClient } from "@/lib/supabase/site-config";
import type { BookingRecord } from "@/lib/supabase/client";
import type {
  BookingAuditLogRecord,
  GalleryCategory,
  ManagedOffer,
  PublicWebsiteConfig,
  SiteContentRecord,
  SiteSettingsRecord,
  TurfConfigRecord,
  TurfId,
} from "@/types/domain";

export interface AdminActionResult {
  ok: boolean;
  error?: string;
  conflict?: boolean;
  booking?: BookingRecord;
}

export async function adminListBookingsAction(): Promise<{
  ok: boolean;
  bookings?: BookingRecord[];
  error?: string;
}> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .order("booking_date", { ascending: true })
    .order("start_hour", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, bookings: (data as BookingRecord[]) ?? [] };
}

export async function adminConfirmBookingAction(
  bookingId: number
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_confirm_booking", {
    p_booking_id: bookingId,
  });

  if (error) {
    const isConflict =
      error.code === "23505" ||
      error.message.toLowerCase().includes("conflict") ||
      error.message.toLowerCase().includes("occupies");
    return {
      ok: false,
      conflict: isConflict,
      error: error.message,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminRejectBookingAction(
  bookingId: number,
  reason?: string
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_reject_booking", {
    p_booking_id: bookingId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminCancelBookingAction(
  bookingId: number,
  reason?: string
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_cancel_booking", {
    p_booking_id: bookingId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminRescheduleBookingAction(params: {
  bookingId: number;
  turfId: TurfId;
  bookingDate: string;
  startHour: number;
  startMinute?: number;
  durationMinutes: number;
}): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  const siteConfig = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: false,
  });
  const turfCfg = siteConfig.turfs.find((t) => t.id === params.turfId);
  const startMinute = params.startMinute ?? params.startHour * 60;
  const startHourFloor = Math.floor(startMinute / 60);

  const quote = calculateBookingQuote({
    turfId: params.turfId,
    dateIso: params.bookingDate,
    startHour24: startHourFloor,
    startMinute,
    selectedDurationMinutes: params.durationMinutes,
    turfConfig: turfCfg,
    offers: siteConfig.offers,
    openingHour24: siteConfig.settings.openingHour24,
    closingHour24: siteConfig.settings.closingHour24,
  });

  if (!quote.isValidSlotWindow) {
    return {
      ok: false,
      error: "Selected slot extends outside configured operating hours.",
    };
  }

  const { data, error } = await supabase.rpc("admin_reschedule_booking", {
    p_booking_id: params.bookingId,
    p_turf_id: params.turfId,
    p_turf_name: `${quote.turfName} (${quote.turfCode})`,
    p_booking_date: params.bookingDate,
    p_start_hour: startHourFloor,
    p_start_minute: startMinute,
    p_start_time: formatTime12FromMinutes(startMinute),
    p_end_time: quote.endTimeFormatted,
    p_selected_duration_minutes: params.durationMinutes,
    p_effective_playing_minutes: quote.effectivePlayingMinutes,
    p_playing_duration_label: quote.effectivePlayingLabel,
    p_pricing_tier: quote.dayRateType,
    p_hourly_rate: quote.hourlyRate,
    p_applied_offer: quote.appliedOfferTitle,
    p_estimated_total: quote.estimatedTotal,
  });

  if (error) {
    const isConflict =
      error.code === "23505" ||
      error.message.toLowerCase().includes("conflict") ||
      error.message.toLowerCase().includes("overlaps");
    return {
      ok: false,
      conflict: isConflict,
      error: error.message,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminCreateOfflineBookingAction(params: {
  turfId: TurfId;
  bookingDate: string;
  startMinute: number;
  durationMinutes: number;
  mode: "offline" | "admin_block";
  customerName?: string;
  customerPhone?: string;
  notes?: string;
}): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  if (params.turfId !== "turf-1" && params.turfId !== "turf-2") {
    return { ok: false, error: "Please select Turf 1 or Turf 2." };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.bookingDate)) {
    return { ok: false, error: "Please enter a valid date (YYYY-MM-DD)." };
  }

  const rand = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString(36).slice(-3).toUpperCase();
  const prefix = params.mode === "admin_block" ? "NX-BLK" : "NX-OFF";
  const referenceId = `${prefix}-${suffix}${rand}`;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("admin_create_offline_booking", {
    p_reference_id: referenceId,
    p_turf_id: params.turfId,
    p_booking_date: params.bookingDate,
    p_start_minute: params.startMinute,
    p_duration_minutes: params.durationMinutes,
    p_mode: params.mode,
    p_customer_name: params.customerName?.trim() || null,
    p_customer_phone: params.customerPhone?.trim() || null,
    p_notes: params.notes?.trim() || null,
  });

  if (error) {
    const isConflict =
      error.code === "23505" ||
      error.message.toLowerCase().includes("conflict") ||
      error.message.toLowerCase().includes("reserved");
    return {
      ok: false,
      conflict: isConflict,
      error: error.message,
    };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminSignOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  revalidatePath("/admin");
}

export async function adminApproveCancellationAction(
  bookingId: number,
  reason?: string
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_approve_cancellation", {
    p_booking_id: bookingId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminRejectCancellationAction(
  bookingId: number,
  reason?: string
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_reject_cancellation", {
    p_booking_id: bookingId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminApproveExtensionAction(
  bookingId: number
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_approve_extension", {
    p_booking_id: bookingId,
  });

  if (error) {
    const isConflict =
      error.code === "23505" ||
      error.message.toLowerCase().includes("conflict") ||
      error.message.toLowerCase().includes("occupies");
    return { ok: false, conflict: isConflict, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminRejectExtensionAction(
  bookingId: number,
  reason?: string
): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase.rpc("admin_reject_extension", {
    p_booking_id: bookingId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin");
  revalidatePath("/booking");
  return { ok: true, booking: data as BookingRecord };
}

export async function adminGetBookingAuditLogsAction(
  bookingId: number
): Promise<{
  ok: boolean;
  logs?: BookingAuditLogRecord[];
  error?: string;
}> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  await supabase.rpc("release_expired_reservations");

  const { data, error } = await supabase
    .from("booking_audit_logs")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, logs: (data as BookingAuditLogRecord[]) ?? [] };
}

/* ============================================================================
 * Website Control Panel Server Actions (Admin Verified + RLS Enforced)
 * ============================================================================ */

export interface AdminControlPanelResult {
  ok: boolean;
  error?: string;
  config?: PublicWebsiteConfig;
}

function revalidateAllPublicAndAdminPaths() {
  revalidatePath("/");
  revalidatePath("/booking");
  revalidatePath("/admin");
}

function formatOperatingHoursLabel(openHr: number, closeHr: number): string {
  const closeStr = closeHr === 24 ? "12:00 AM" : formatHour12(closeHr);
  return `${formatHour12(openHr)} – ${closeStr} Daily`;
}

export async function adminGetControlPanelConfigAction(): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminSaveSiteSettingsAction(
  input: Omit<SiteSettingsRecord, "id" | "updatedAt">
): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  if (
    !Number.isInteger(input.openingHour24) ||
    !Number.isInteger(input.closingHour24) ||
    input.openingHour24 < 0 ||
    input.openingHour24 > 22 ||
    input.closingHour24 <= input.openingHour24 ||
    input.closingHour24 > 24
  ) {
    return {
      ok: false,
      error: "Operating hours must have opening (0–22) earlier than closing (up to 24).",
    };
  }

  const phoneRawDigits = input.contactPhoneRaw.replace(/\D/g, "");
  const waDigits = input.whatsappNumber.replace(/\D/g, "");
  if (phoneRawDigits.length < 10 || waDigits.length < 10) {
    return {
      ok: false,
      error: "Phone number and WhatsApp number must contain at least 10 digits.",
    };
  }

  if (!input.contactEmail.trim().includes("@")) {
    return { ok: false, error: "Please enter a valid contact email address." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("site_settings").upsert(
    {
      id: 1,
      site_status: input.siteStatus === "closed" ? "closed" : "open",
      booking_enabled: Boolean(input.bookingEnabled),
      opening_hour_24: input.openingHour24,
      closing_hour_24: input.closingHour24,
      announcement_text: input.announcementText.trim(),
      contact_phone_display: input.contactPhoneDisplay.trim(),
      contact_phone_raw: phoneRawDigits,
      whatsapp_number: waDigits,
      contact_email: input.contactEmail.trim(),
      google_maps_url: input.googleMapsUrl.trim(),
      opening_hours_display:
        input.openingHoursDisplay.trim() ||
        formatOperatingHoursLabel(input.openingHour24, input.closingHour24),
      updated_at: new Date().toISOString(),
      updated_by: admin.userId,
    },
    { onConflict: "id" }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminSavePricingAndHoursAction(params: {
  openingHour24: number;
  closingHour24: number;
  turfs: Array<{
    id: TurfId;
    weekdayRate: number;
    weekendRate: number;
    allowedDurationsMinutes: number[];
  }>;
}): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  if (
    !Number.isInteger(params.openingHour24) ||
    !Number.isInteger(params.closingHour24) ||
    params.openingHour24 < 0 ||
    params.openingHour24 > 22 ||
    params.closingHour24 <= params.openingHour24 ||
    params.closingHour24 > 24
  ) {
    return {
      ok: false,
      error: "Operating hours must have opening hour before closing hour (max 12:00 AM).",
    };
  }

  for (const t of params.turfs) {
    if (
      !Number.isFinite(t.weekdayRate) ||
      !Number.isFinite(t.weekendRate) ||
      t.weekdayRate < 100 ||
      t.weekendRate < 100 ||
      t.weekdayRate > 50000 ||
      t.weekendRate > 50000
    ) {
      return {
        ok: false,
        error: `Invalid price for ${t.id}. Hourly rates must be between ₹100 and ₹50,000.`,
      };
    }

    const validDurs = t.allowedDurationsMinutes.filter((d) =>
      [60, 120, 180, 240].includes(d)
    );
    if (validDurs.length === 0) {
      return {
        ok: false,
        error: `Select at least one allowed booking duration for ${t.id}.`,
      };
    }
  }

  const supabase = await createServerSupabaseClient();

  for (const t of params.turfs) {
    const cleanDurations = Array.from(
      new Set(
        t.allowedDurationsMinutes.filter((d) => [60, 120, 180, 240].includes(d))
      )
    ).sort((a, b) => a - b);

    const { error: turfErr } = await supabase
      .from("turf_configs")
      .update({
        weekday_rate: Math.round(t.weekdayRate),
        weekend_rate: Math.round(t.weekendRate),
        allowed_durations: cleanDurations,
        updated_at: new Date().toISOString(),
        updated_by: admin.userId,
      })
      .eq("id", t.id);

    if (turfErr) {
      return { ok: false, error: turfErr.message };
    }
  }

  const { error: settingsErr } = await supabase
    .from("site_settings")
    .update({
      opening_hour_24: params.openingHour24,
      closing_hour_24: params.closingHour24,
      opening_hours_display: formatOperatingHoursLabel(
        params.openingHour24,
        params.closingHour24
      ),
      updated_at: new Date().toISOString(),
      updated_by: admin.userId,
    })
    .eq("id", 1);

  if (settingsErr) {
    return { ok: false, error: settingsErr.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminSaveOfferAction(
  offer: Omit<ManagedOffer, "updatedAt">
): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const title = offer.title.trim();
  const badge = offer.badge.trim() || "SPECIAL OFFER";
  if (title.length < 3) {
    return { ok: false, error: "Offer title must be at least 3 characters." };
  }

  if (
    !Number.isInteger(offer.startHour24) ||
    !Number.isInteger(offer.endHour24) ||
    offer.startHour24 < 0 ||
    offer.startHour24 > 23 ||
    offer.endHour24 <= offer.startHour24 ||
    offer.endHour24 > 24
  ) {
    return {
      ok: false,
      error: "Offer end hour must be later than start hour (between 0 and 24).",
    };
  }

  if (offer.startDate && offer.expiryDate && offer.expiryDate < offer.startDate) {
    return {
      ok: false,
      error: "Offer expiry date cannot be earlier than start date.",
    };
  }

  const cleanDurations = Array.from(
    new Set(offer.eligibleDurations.filter((d) => [60, 120, 180, 240].includes(d)))
  ).sort((a, b) => a - b);

  if (cleanDurations.length === 0) {
    return {
      ok: false,
      error: "Select at least one eligible booking duration for this offer.",
    };
  }

  if (
    offer.ruleType === "bonus_play_duration" &&
    (!offer.bonusPlayingMinutes || ![120, 180, 240].includes(offer.bonusPlayingMinutes))
  ) {
    return {
      ok: false,
      error: "Select a valid total bonus playing duration (2, 3, or 4 hours).",
    };
  }

  if (
    offer.ruleType === "percent_off" &&
    (!offer.discountPercent || offer.discountPercent <= 0 || offer.discountPercent > 90)
  ) {
    return {
      ok: false,
      error: "Percentage discount must be between 1% and 90%.",
    };
  }

  if (
    offer.ruleType === "flat_off" &&
    (!offer.discountFlat || offer.discountFlat < 10)
  ) {
    return {
      ok: false,
      error: "Flat discount must be at least ₹10.",
    };
  }

  const offerId =
    offer.id.trim() ||
    `offer-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("offers").upsert(
    {
      id: offerId,
      title,
      badge,
      description: offer.description.trim(),
      applicable_turf: offer.applicableTurf,
      applicable_days: offer.applicableDays,
      start_hour_24: offer.startHour24,
      end_hour_24: offer.endHour24,
      start_date: offer.startDate || null,
      expiry_date: offer.expiryDate || null,
      eligible_durations: cleanDurations,
      rule_type: offer.ruleType,
      bonus_playing_minutes:
        offer.ruleType === "bonus_play_duration" ? offer.bonusPlayingMinutes : null,
      discount_percent:
        offer.ruleType === "percent_off" ? offer.discountPercent : null,
      discount_flat: offer.ruleType === "flat_off" ? offer.discountFlat : null,
      is_active: Boolean(offer.isActive),
      sort_order: offer.sortOrder || 10,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminToggleOfferAction(
  offerId: string,
  isActive: boolean
): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("offers")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", offerId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminDeleteOfferAction(
  offerId: string
): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("offers").delete().eq("id", offerId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminSaveWebsiteContentBundleAction(params: {
  content: Omit<SiteContentRecord, "id" | "updatedAt">;
  announcementText: string;
  contact: {
    contactPhoneDisplay: string;
    contactPhoneRaw: string;
    whatsappNumber: string;
    contactEmail: string;
    googleMapsUrl: string;
    openingHoursDisplay: string;
  };
  turfs: Array<
    Pick<
      TurfConfigRecord,
      "id" | "name" | "description" | "capacityLabel" | "surfaceType" | "isMaintenance" | "maintenanceNote"
    >
  >;
}): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  if (!params.content.heroHeading.trim() || !params.content.aboutHeading.trim()) {
    return {
      ok: false,
      error: "Hero heading and About heading cannot be empty.",
    };
  }

  const phoneDigits = params.contact.contactPhoneRaw.replace(/\D/g, "");
  const waDigits = params.contact.whatsappNumber.replace(/\D/g, "");
  if (phoneDigits.length < 10 || waDigits.length < 10) {
    return {
      ok: false,
      error: "Phone number and WhatsApp number must contain at least 10 digits.",
    };
  }

  const supabase = await createServerSupabaseClient();

  const { error: contentErr } = await supabase.from("site_content").upsert(
    {
      id: 1,
      hero_heading: params.content.heroHeading.trim(),
      hero_description: params.content.heroDescription.trim(),
      hero_primary_cta: params.content.heroPrimaryCta.trim() || "BOOK YOUR TURF",
      hero_secondary_cta:
        params.content.heroSecondaryCta.trim() || "EXPLORE OUR TURFS",
      about_heading: params.content.aboutHeading.trim(),
      about_description: params.content.aboutDescription.trim(),
      about_supporting_content: params.content.aboutSupportingContent.trim(),
      updated_at: new Date().toISOString(),
      updated_by: admin.userId,
    },
    { onConflict: "id" }
  );

  if (contentErr) {
    return { ok: false, error: contentErr.message };
  }

  const { error: settingsErr } = await supabase
    .from("site_settings")
    .update({
      announcement_text: params.announcementText.trim(),
      contact_phone_display: params.contact.contactPhoneDisplay.trim(),
      contact_phone_raw: phoneDigits,
      whatsapp_number: waDigits,
      contact_email: params.contact.contactEmail.trim(),
      google_maps_url: params.contact.googleMapsUrl.trim(),
      opening_hours_display: params.contact.openingHoursDisplay.trim(),
      updated_at: new Date().toISOString(),
      updated_by: admin.userId,
    })
    .eq("id", 1);

  if (settingsErr) {
    return { ok: false, error: settingsErr.message };
  }

  for (const t of params.turfs) {
    const { error: turfErr } = await supabase
      .from("turf_configs")
      .update({
        name: t.name.trim() || (t.id === "turf-1" ? "Big Turf" : "Small Turf"),
        description: t.description.trim(),
        capacity_label: t.capacityLabel.trim(),
        surface_type: t.surfaceType.trim(),
        is_maintenance: Boolean(t.isMaintenance),
        maintenance_note: t.maintenanceNote.trim(),
        updated_at: new Date().toISOString(),
        updated_by: admin.userId,
      })
      .eq("id", t.id);

    if (turfErr) {
      return { ok: false, error: turfErr.message };
    }
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminUploadGalleryImageAction(
  formData: FormData
): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const file = formData.get("file");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "Cricket Matches") as GalleryCategory;
  const altText =
    String(formData.get("altText") ?? "").trim() ||
    title ||
    "Nexgen Box Cricket venue photo";

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Please choose an image file to upload." };
  }

  const allowedMime = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  if (!allowedMime.includes(file.type)) {
    return {
      ok: false,
      error: "Only JPG, PNG, WebP, or AVIF images are supported.",
    };
  }

  if (file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      error: "Image size must be 5 MB or smaller.",
    };
  }

  if (title.length < 2) {
    return {
      ok: false,
      error: "Please enter a short caption/title for this gallery image.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  const ext = extMap[file.type] ?? "webp";
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 32);
  const storagePath = `gallery/${Date.now()}-${slug || "photo"}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadErr } = await supabase.storage
    .from("gallery")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return {
      ok: false,
      error: `Storage upload failed: ${uploadErr.message}`,
    };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("gallery").getPublicUrl(storagePath);

  const { data: maxRow } = await supabase
    .from("gallery_items")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSort = ((maxRow?.sort_order as number | undefined) ?? 0) + 1;

  const { error: insertErr } = await supabase.from("gallery_items").insert({
    title,
    category,
    image_url: publicUrl,
    storage_path: storagePath,
    alt_text: altText,
    sort_order: nextSort,
    is_active: true,
  });

  if (insertErr) {
    await supabase.storage.from("gallery").remove([storagePath]);
    return { ok: false, error: insertErr.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminUpdateGalleryItemAction(params: {
  id: number;
  title: string;
  category: GalleryCategory;
  altText: string;
  isActive: boolean;
}): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  if (params.title.trim().length < 2) {
    return { ok: false, error: "Caption cannot be empty." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("gallery_items")
    .update({
      title: params.title.trim(),
      category: params.category,
      alt_text: params.altText.trim() || params.title.trim(),
      is_active: Boolean(params.isActive),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminReorderGalleryAction(
  orderedIds: number[]
): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase
      .from("gallery_items")
      .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
      .eq("id", orderedIds[i]);
    if (error) {
      return { ok: false, error: error.message };
    }
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}

export async function adminDeleteGalleryItemAction(params: {
  id: number;
  storagePath: string | null;
}): Promise<AdminControlPanelResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const supabase = await createServerSupabaseClient();

  if (params.storagePath) {
    await supabase.storage.from("gallery").remove([params.storagePath]);
  }

  const { error } = await supabase
    .from("gallery_items")
    .delete()
    .eq("id", params.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidateAllPublicAndAdminPaths();
  const config = await loadWebsiteConfigWithClient(supabase, {
    includeInactiveOffers: true,
  });
  return { ok: true, config };
}
