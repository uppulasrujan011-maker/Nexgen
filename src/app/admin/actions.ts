"use server";

import { revalidatePath } from "next/cache";
import {
  calculateBookingQuote,
  formatHour12,
} from "@/lib/config/pricing";
import {
  createServerSupabaseClient,
  getVerifiedAdmin,
} from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/supabase/client";
import type { TurfId } from "@/types/domain";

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
  durationMinutes: number;
}): Promise<AdminActionResult> {
  const { admin } = await getVerifiedAdmin();
  if (!admin) {
    return { ok: false, error: "Unauthorized: admin access required." };
  }

  const quote = calculateBookingQuote({
    turfId: params.turfId,
    dateIso: params.bookingDate,
    startHour24: params.startHour,
    selectedDurationMinutes: params.durationMinutes,
  });

  if (!quote.isValidSlotWindow) {
    return {
      ok: false,
      error: "Selected slot extends past closing time (12:00 AM).",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("admin_reschedule_booking", {
    p_booking_id: params.bookingId,
    p_turf_id: params.turfId,
    p_turf_name: `${quote.turfName} (${quote.turfCode})`,
    p_booking_date: params.bookingDate,
    p_start_hour: params.startHour,
    p_start_time: formatHour12(params.startHour),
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

export async function adminSignOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  revalidatePath("/admin");
}
