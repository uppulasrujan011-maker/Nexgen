import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { TurfId } from "@/types/domain";

export type BookingStatus = "pending" | "confirmed" | "rejected" | "cancelled";

export interface BookingRecord {
  id: number;
  reference_id: string;
  turf_id: TurfId;
  turf_name: string;
  booking_date: string;
  start_hour: number;
  start_time: string;
  end_time: string;
  selected_duration_minutes: number;
  effective_playing_minutes: number;
  playing_duration_label: string;
  customer_name: string;
  customer_phone: string;
  player_count: string | null;
  special_requests: string | null;
  pricing_tier: "weekday" | "weekend";
  hourly_rate: number | null;
  applied_offer: string | null;
  estimated_total: number | null;
  status: BookingStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  confirmed_at: string | null;
  confirmed_by: string | null;
}

export interface ActiveSlotHourRow {
  slot_hour: number;
  status: "pending" | "confirmed";
}

export interface SlotAvailabilityResult {
  configured: boolean;
  pendingHours: number[];
  confirmedHours: number[];
  error: string | null;
}

export interface SubmitBookingInput {
  turfId: TurfId;
  bookingDate: string;
  startHour: number;
  durationMinutes: number;
  customerName: string;
  customerPhone: string;
  playerCount?: string;
  specialRequests?: string;
  website?: string; // Honeypot field
}

export interface SubmitBookingResponse {
  ok: boolean;
  referenceId?: string;
  error?: string;
  conflict?: boolean;
  statusCode?: number;
}

let cachedClient: SupabaseClient | null = null;

function getSupabaseCredentials(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) return null;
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
 * Fetches active (`pending` and `confirmed`) slot hours for a given turf & ISO date
 * from the public-safe `booked_slot_hours` table (exposes zero customer PII).
 */
export async function fetchSlotAvailability(
  turfId: TurfId,
  bookingDateIso: string
): Promise<SlotAvailabilityResult> {
  const client = getSupabaseCredentials() ? getSupabaseClient() : null;
  if (!client) {
    return {
      configured: false,
      pendingHours: [],
      confirmedHours: [],
      error: null,
    };
  }

  const { data, error } = await client
    .from("booked_slot_hours")
    .select("slot_hour, status")
    .eq("turf_id", turfId)
    .eq("booking_date", bookingDateIso)
    .in("status", ["pending", "confirmed"]);

  if (error) {
    return {
      configured: true,
      pendingHours: [],
      confirmedHours: [],
      error: error.message,
    };
  }

  const rows = (data as ActiveSlotHourRow[] | null) ?? [];
  const pendingSet = new Set<number>();
  const confirmedSet = new Set<number>();

  for (const row of rows) {
    if (row.status === "confirmed") {
      confirmedSet.add(row.slot_hour);
    } else if (row.status === "pending") {
      pendingSet.add(row.slot_hour);
    }
  }

  return {
    configured: true,
    pendingHours: Array.from(pendingSet),
    confirmedHours: Array.from(confirmedSet),
    error: null,
  };
}

/**
 * Submits a customer booking request through `/api/bookings` so it undergoes
 * server-side validation, honeypot check, rate limiting, and Supabase insert
 * with initial status PENDING before WhatsApp opens.
 */
export async function submitBookingRequest(
  input: SubmitBookingInput
): Promise<SubmitBookingResponse> {
  try {
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    const data = (await res.json()) as SubmitBookingResponse;
    return {
      ok: Boolean(res.ok && data.ok),
      referenceId: data.referenceId,
      error: data.error,
      conflict: data.conflict,
      statusCode: res.status,
    };
  } catch {
    return {
      ok: false,
      error:
        "Network error while saving your booking request. Please check your connection and try again.",
    };
  }
}
