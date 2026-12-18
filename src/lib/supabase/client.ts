import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingSourceType,
  BookingWorkflowStatus,
  ExtensionRequestStatus,
  PaymentStatusType,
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
  booking_source?: BookingSourceType;
  payment_gateway?: string;
  payment_status?: PaymentStatusType;
  payment_reference?: string | null;
  payment_order_id?: string | null;
  advance_percent?: number;
  advance_amount?: number;
  remaining_amount?: number;
  payment_verified_at?: string | null;
  reservation_expires_at?: string | null;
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
  status: "reserved" | "pending" | "confirmed";
  expires_at?: string | null;
  block_kind?: string | null;
}

export interface SlotAvailabilityResult {
  configured: boolean;
  reservedMinutes: number[];
  blockedMinutes: number[];
  bookedMinutes: number[];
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
    advancePercent: number;
    advanceAmount: number;
    remainingAmount: number;
    paymentStatus: PaymentStatusType;
    paymentGateway: string;
    reservationExpiresAt: string | null;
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
      reservedMinutes: [],
      blockedMinutes: [],
      bookedMinutes: [],
      pendingMinutes: [],
      confirmedMinutes: [],
      pendingHours: [],
      confirmedHours: [],
      error: null,
    };
  }

  let rowsData: ActiveSlotHourRow[] | null = null;
  let error: { code?: string; message: string } | null = null;

  // Prefer server-side RPC which cleans expired 10-minute reservations first
  const rpcRes = await client.rpc("get_public_slot_availability", {
    p_turf_id: turfId,
    p_booking_date: bookingDateIso,
  });

  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    rowsData = rpcRes.data as ActiveSlotHourRow[];
  } else {
    const primary = await client
      .from("booked_slot_hours")
      .select("slot_hour, slot_minute, status, expires_at, block_kind")
      .eq("turf_id", turfId)
      .eq("booking_date", bookingDateIso)
      .in("status", ["reserved", "pending", "confirmed"]);

    rowsData = primary.data as ActiveSlotHourRow[] | null;
    error = primary.error;

    if (
      error &&
      (error.code === "42703" ||
        error.code === "PGRST204" ||
        error.message.includes("expires_at") ||
        error.message.includes("block_kind"))
    ) {
      const legacy = await client
        .from("booked_slot_hours")
        .select("slot_hour, slot_minute, status")
        .eq("turf_id", turfId)
        .eq("booking_date", bookingDateIso)
        .in("status", ["pending", "confirmed"]);
      rowsData = legacy.data as ActiveSlotHourRow[] | null;
      error = legacy.error;
    }
  }

  if (error) {
    return {
      configured: true,
      reservedMinutes: [],
      blockedMinutes: [],
      bookedMinutes: [],
      pendingMinutes: [],
      confirmedMinutes: [],
      pendingHours: [],
      confirmedHours: [],
      error: error.message,
    };
  }

  const nowMs = Date.now();
  const rows = rowsData ?? [];
  const reservedMinSet = new Set<number>();
  const blockedMinSet = new Set<number>();
  const bookedMinSet = new Set<number>();
  const pendingMinSet = new Set<number>();
  const confirmedMinSet = new Set<number>();
  const pendingHrSet = new Set<number>();
  const confirmedHrSet = new Set<number>();

  for (const row of rows) {
    if (
      row.status === "reserved" &&
      row.expires_at &&
      Date.parse(row.expires_at) <= nowMs
    ) {
      continue;
    }

    const minsList =
      typeof row.slot_minute === "number"
        ? [row.slot_minute]
        : [row.slot_hour * 60, row.slot_hour * 60 + 30];

    if (row.status === "confirmed") {
      confirmedHrSet.add(row.slot_hour);
      for (const m of minsList) {
        confirmedMinSet.add(m);
        if (row.block_kind === "admin_block") {
          blockedMinSet.add(m);
        } else {
          bookedMinSet.add(m);
        }
      }
    } else if (row.status === "reserved") {
      pendingHrSet.add(row.slot_hour);
      for (const m of minsList) {
        reservedMinSet.add(m);
        pendingMinSet.add(m);
      }
    } else if (row.status === "pending") {
      pendingHrSet.add(row.slot_hour);
      for (const m of minsList) pendingMinSet.add(m);
    }
  }

  return {
    configured: true,
    reservedMinutes: Array.from(reservedMinSet),
    blockedMinutes: Array.from(blockedMinSet),
    bookedMinutes: Array.from(bookedMinSet),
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
