import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingWorkflowStatus,
  ExtensionRequestStatus,
  TurfId,
} from "@/types/domain";

export type BookingStatus = BookingWorkflowStatus;
export type ExtensionStatus = ExtensionRequestStatus;

export interface BookingRecord {
  id: number;
  reference_id: string;
  turf_id: TurfId;
  turf_name: string;
  booking_date: string;
  start_hour: number;
  start_minute?: number | null;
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
  cancellation_reason?: string | null;
  cancellation_requested_at?: string | null;
  extension_status?: ExtensionStatus;
  extension_minutes?: number | null;
  extension_start_minute?: number | null;
  extension_end_time?: string | null;
  extension_charge?: number | null;
  extension_requested_at?: string | null;
  extension_resolved_at?: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  confirmed_at: string | null;
  confirmed_by: string | null;
}

export interface ActiveSlotHourRow {
  slot_hour: number;
  slot_minute?: number | null;
  status: "pending" | "confirmed";
}

export interface SlotAvailabilityResult {
  configured: boolean;
  pendingMinutes: number[];
  confirmedMinutes: number[];
  pendingHours: number[];
  confirmedHours: number[];
  error: string | null;
}

export interface SubmitBookingInput {
  turfId: TurfId;
  bookingDate: string;
  startHour: number;
  startMinute?: number;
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
  managementToken?: string;
  managementUrl?: string;
  booking?: {
    referenceId: string;
    turfName: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    playingDurationLabel: string;
    estimatedTotal: number;
    status: BookingStatus;
  };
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
      pendingMinutes: [],
      confirmedMinutes: [],
      pendingHours: [],
      confirmedHours: [],
      error: null,
    };
  }

  const primary = await client
    .from("booked_slot_hours")
    .select("slot_hour, slot_minute, status")
    .eq("turf_id", turfId)
    .eq("booking_date", bookingDateIso)
    .in("status", ["pending", "confirmed"]);

  let rowsData = primary.data as ActiveSlotHourRow[] | null;
  let error = primary.error;

  // Graceful fallback if DB hasn't yet run the slot_minute schema upgrade
  if (
    error &&
    (error.code === "42703" ||
      error.code === "PGRST204" ||
      error.message.includes("slot_minute"))
  ) {
    const legacy = await client
      .from("booked_slot_hours")
      .select("slot_hour, status")
      .eq("turf_id", turfId)
      .eq("booking_date", bookingDateIso)
      .in("status", ["pending", "confirmed"]);
    rowsData = legacy.data as ActiveSlotHourRow[] | null;
    error = legacy.error;
  }

  if (error) {
    return {
      configured: true,
      pendingMinutes: [],
      confirmedMinutes: [],
      pendingHours: [],
      confirmedHours: [],
      error: error.message,
    };
  }

  const rows = rowsData ?? [];
  const pendingMinSet = new Set<number>();
  const confirmedMinSet = new Set<number>();
  const pendingHrSet = new Set<number>();
  const confirmedHrSet = new Set<number>();

  for (const row of rows) {
    const minsList =
      typeof row.slot_minute === "number"
        ? [row.slot_minute]
        : [row.slot_hour * 60, row.slot_hour * 60 + 30];

    if (row.status === "confirmed") {
      confirmedHrSet.add(row.slot_hour);
      for (const m of minsList) confirmedMinSet.add(m);
    } else if (row.status === "pending") {
      pendingHrSet.add(row.slot_hour);
      for (const m of minsList) pendingMinSet.add(m);
    }
  }

  return {
    configured: true,
    pendingMinutes: Array.from(pendingMinSet),
    confirmedMinutes: Array.from(confirmedMinSet),
    pendingHours: Array.from(pendingHrSet),
    confirmedHours: Array.from(confirmedHrSet),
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
      managementToken: data.managementToken,
      managementUrl: data.managementUrl,
      booking: data.booking,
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
