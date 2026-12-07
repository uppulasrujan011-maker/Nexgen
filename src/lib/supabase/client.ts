import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TurfId } from "@/types/domain";

export interface BookingInsertPayload {
  reference_id: string;
  turf_id: TurfId;
  booking_date: string;
  start_hour: number;
  selected_duration_minutes: number;
  effective_playing_minutes: number;
  customer_name: string;
  customer_phone: string;
  player_count?: string | null;
  special_requests?: string | null;
  pricing_tier: "weekday" | "weekend";
  applied_offer?: string | null;
  estimated_total?: number | null;
}

export interface BookedSlotHourRow {
  slot_hour: number;
  status: "pending" | "confirmed" | "cancelled";
}

let cachedClient: SupabaseClient | null = null;

function getSupabaseCredentials(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) {
    return null;
  }
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseCredentials() !== null;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const creds = getSupabaseCredentials();
  if (!creds) return null;

  cachedClient = createClient(creds.url, creds.key);
  return cachedClient;
}

/**
 * Fetches occupied hours for a given turf & ISO date from the public-safe
 * `booked_slot_hours` table (exposes zero customer PII).
 */
export async function fetchBookedSlotHours(
  turfId: TurfId,
  bookingDateIso: string
): Promise<{
  configured: boolean;
  bookedHours: number[];
  error: string | null;
}> {
  const client = getSupabaseCredentials() ? getSupabaseClient() : null;
  if (!client) {
    return { configured: false, bookedHours: [], error: null };
  }

  const { data, error } = await client
    .from("booked_slot_hours")
    .select("slot_hour, status")
    .eq("turf_id", turfId)
    .eq("booking_date", bookingDateIso)
    .neq("status", "cancelled");

  if (error) {
    return { configured: true, bookedHours: [], error: error.message };
  }

  const hours = Array.from(
    new Set((data as BookedSlotHourRow[] | null)?.map((row) => row.slot_hour) ?? [])
  );
  return { configured: true, bookedHours: hours, error: null };
}

/**
 * Inserts a new booking request into `public.bookings`.
 * Note: intentionally avoids `.select()` so anonymous callers never need SELECT
 * permissions on customer PII. Conflicts trigger Postgres 23505 via trigger.
 */
export async function insertBookingRequest(
  payload: BookingInsertPayload
): Promise<{
  configured: boolean;
  ok: boolean;
  conflict: boolean;
  error: string | null;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { configured: false, ok: false, conflict: false, error: null };
  }

  const { error } = await client.from("bookings").insert({
    reference_id: payload.reference_id,
    turf_id: payload.turf_id,
    booking_date: payload.booking_date,
    start_hour: payload.start_hour,
    selected_duration_minutes: payload.selected_duration_minutes,
    effective_playing_minutes: payload.effective_playing_minutes,
    customer_name: payload.customer_name,
    customer_phone: payload.customer_phone,
    player_count: payload.player_count ?? null,
    special_requests: payload.special_requests ?? null,
    pricing_tier: payload.pricing_tier,
    applied_offer: payload.applied_offer ?? null,
    estimated_total: payload.estimated_total ?? null,
    status: "pending",
  });

  if (error) {
    const isConflict =
      error.code === "23505" ||
      error.message.toLowerCase().includes("duplicate");
    return {
      configured: true,
      ok: false,
      conflict: isConflict,
      error: isConflict
        ? "One or more hours in this slot were just booked. Please pick another time."
        : error.message,
    };
  }

  return { configured: true, ok: true, conflict: false, error: null };
}
