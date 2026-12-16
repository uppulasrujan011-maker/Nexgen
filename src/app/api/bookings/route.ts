import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  calculateBookingQuote,
  formatTime12FromMinutes,
} from "@/lib/config/pricing";
import { getSupabasePublicEnv } from "@/lib/supabase/server";
import { getPublicWebsiteConfig } from "@/lib/supabase/site-config";
import type { TurfId } from "@/types/domain";

// Lightweight burst limiter per phone/IP inside the Node process (paired with Postgres trigger)
const recentSubmissionBuckets = new Map<string, number[]>();

function isBurstLimited(key: string, maxRequests = 5, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const timestamps = (recentSubmissionBuckets.get(key) ?? []).filter(
    (ts) => now - ts < windowMs
  );
  if (timestamps.length >= maxRequests) {
    recentSubmissionBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  recentSubmissionBuckets.set(key, timestamps);
  return false;
}

function getTodayKolkataIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getCurrentKolkataMinutes(): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return (Number.isNaN(h) ? 0 : h) * 60 + (Number.isNaN(m) ? 0 : m);
}

function generateBookingReference(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString(36).slice(-3).toUpperCase();
  return `NX-${suffix}${rand}`;
}

export async function POST(request: Request) {
  try {
    const env = getSupabasePublicEnv();
    if (!env) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Booking database is not configured yet. Please contact Nexgen directly.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;

    // 1. Honeypot spam trap
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid booking submission." },
        { status: 400 }
      );
    }

    // 2. Validate required inputs
    const turfId = body.turfId as TurfId;
    const bookingDate =
      typeof body.bookingDate === "string" ? body.bookingDate.trim() : "";
    const startHour = Number(body.startHour);
    const startMinute =
      body.startMinute !== undefined && body.startMinute !== null
        ? Number(body.startMinute)
        : startHour * 60;
    const durationMinutes = Number(body.durationMinutes);
    const customerName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";
    const customerPhone =
      typeof body.customerPhone === "string" ? body.customerPhone.trim() : "";
    const playerCount =
      typeof body.playerCount === "string" ? body.playerCount.trim() : "";
    const specialRequests =
      typeof body.specialRequests === "string"
        ? body.specialRequests.trim()
        : "";

    if (turfId !== "turf-1" && turfId !== "turf-2") {
      return NextResponse.json(
        { ok: false, error: "Please select Big Turf (Turf 1) or Small Turf (Turf 2)." },
        { status: 400 }
      );
    }

    const liveConfig = await getPublicWebsiteConfig();
    if (liveConfig.settings.siteStatus === "closed") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "The venue website is currently closed. Online bookings are temporarily unavailable.",
        },
        { status: 403 }
      );
    }

    if (!liveConfig.settings.bookingEnabled) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Online bookings are currently disabled by Nexgen Admin. Please call the venue desk.",
        },
        { status: 403 }
      );
    }

    const activeTurfCfg = liveConfig.turfs.find((t) => t.id === turfId);
    if (activeTurfCfg?.isMaintenance) {
      return NextResponse.json(
        {
          ok: false,
          error:
            activeTurfCfg.maintenanceNote ||
            `${activeTurfCfg.name} is currently under maintenance and temporarily unavailable.`,
        },
        { status: 409 }
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
      return NextResponse.json(
        { ok: false, error: "Please select a valid booking date." },
        { status: 400 }
      );
    }

    const todayKolkata = getTodayKolkataIso();
    if (bookingDate < todayKolkata) {
      return NextResponse.json(
        { ok: false, error: "Past dates cannot be booked." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(startMinute) ||
      startMinute % 30 !== 0 ||
      startMinute < liveConfig.settings.openingHour24 * 60 ||
      startMinute >= liveConfig.settings.closingHour24 * 60
    ) {
      return NextResponse.json(
        { ok: false, error: "Please select a valid 30-minute starting time within operating hours." },
        { status: 400 }
      );
    }

    if (bookingDate === todayKolkata && startMinute < getCurrentKolkataMinutes()) {
      return NextResponse.json(
        { ok: false, error: "Past time slots for today cannot be selected." },
        { status: 400 }
      );
    }

    const allowedDurations =
      activeTurfCfg?.allowedDurationsMinutes ?? [60, 120, 180, 240];
    if (!allowedDurations.includes(durationMinutes)) {
      return NextResponse.json(
        { ok: false, error: "Please select a permitted booking duration for this turf." },
        { status: 400 }
      );
    }

    if (customerName.length < 2 || customerName.length > 80) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid customer name (at least 2 characters)." },
        { status: 400 }
      );
    }

    const phoneDigits = customerPhone.replace(/\D/g, "");
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    // 3. Server-side burst rate limiting
    const forwardedIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (isBurstLimited(`phone:${phoneDigits}`, 4) || isBurstLimited(`ip:${forwardedIp}`, 10)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Too many booking requests submitted recently. Please wait a few minutes or call Nexgen directly.",
        },
        { status: 429 }
      );
    }

    const startHourFloor = Math.floor(startMinute / 60);

    // 4. Authoritative server-side quote calculation from live pricing & offers
    const quote = calculateBookingQuote({
      turfId,
      dateIso: bookingDate,
      startHour24: startHourFloor,
      startMinute,
      selectedDurationMinutes: durationMinutes,
      turfConfig: activeTurfCfg,
      offers: liveConfig.offers,
      openingHour24: liveConfig.settings.openingHour24,
      closingHour24: liveConfig.settings.closingHour24,
    });

    if (!quote.isValidSlotWindow) {
      return NextResponse.json(
        {
          ok: false,
          error: "Selected duration extends past arena closing time.",
        },
        { status: 400 }
      );
    }

    // Use only public publishable/anon key (respects RLS)
    const supabase = createClient(env.url, env.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 5. Check active (pending OR confirmed) 30-minute slot availability on the server
    const halfHoursNeeded = Math.max(
      1,
      Math.ceil(quote.effectivePlayingMinutes / 30)
    );
    const requestedSlotMinutes = Array.from(
      { length: halfHoursNeeded },
      (_, idx) => startMinute + idx * 30
    );

    let { data: activeConflicts, error: checkErr } = await supabase
      .from("booked_slot_hours")
      .select("slot_minute, status")
      .eq("turf_id", turfId)
      .eq("booking_date", bookingDate)
      .in("status", ["pending", "confirmed"])
      .in("slot_minute", requestedSlotMinutes);

    // Graceful fallback if DB hasn't been upgraded with `slot_minute` yet
    if (
      checkErr &&
      (checkErr.code === "42703" ||
        checkErr.code === "PGRST204" ||
        checkErr.message.includes("slot_minute"))
    ) {
      const requestedHours = Array.from(
        new Set(requestedSlotMinutes.map((m) => Math.floor(m / 60)))
      );
      const legacyCheck = await supabase
        .from("booked_slot_hours")
        .select("slot_hour, status")
        .eq("turf_id", turfId)
        .eq("booking_date", bookingDate)
        .in("status", ["pending", "confirmed"])
        .in("slot_hour", requestedHours);
      activeConflicts =
        legacyCheck.data?.map((r) => ({
          slot_minute: r.slot_hour * 60,
          status: r.status,
        })) ?? null;
      checkErr = legacyCheck.error;
    }

    if (checkErr) {
      return NextResponse.json(
        {
          ok: false,
          error: `Unable to verify turf availability: ${checkErr.message}`,
        },
        { status: 500 }
      );
    }

    if (activeConflicts && activeConflicts.length > 0) {
      const hasConfirmed = activeConflicts.some((r) => r.status === "confirmed");
      return NextResponse.json(
        {
          ok: false,
          conflict: true,
          error: hasConfirmed
            ? "One or more time slots in this range are already BOOKED. Please choose another time."
            : "One or more time slots in this range are currently PENDING review by another customer. Please choose another time.",
        },
        { status: 409 }
      );
    }

    // 6. Atomically save booking request (PENDING) & lock all 30-min blocks in Postgres
    const referenceId = generateBookingReference();
    const startTimeFormatted = formatTime12FromMinutes(startMinute);
    const turfDisplayName = `${quote.turfName} (${quote.turfCode})`;
    const managementToken = crypto.randomBytes(32).toString("hex");
    const managementTokenHash = crypto
      .createHash("sha256")
      .update(managementToken)
      .digest("hex");

    const { error: insertError } = await supabase.rpc("create_booking_request", {
      p_reference_id: referenceId,
      p_turf_id: turfId,
      p_turf_name: turfDisplayName,
      p_booking_date: bookingDate,
      p_start_hour: startHourFloor,
      p_start_minute: startMinute,
      p_start_time: startTimeFormatted,
      p_end_time: quote.endTimeFormatted,
      p_selected_duration_minutes: durationMinutes,
      p_effective_playing_minutes: quote.effectivePlayingMinutes,
      p_playing_duration_label: quote.effectivePlayingLabel,
      p_customer_name: customerName,
      p_customer_phone: customerPhone,
      p_player_count: playerCount || null,
      p_special_requests: specialRequests || null,
      p_pricing_tier: quote.dayRateType,
      p_hourly_rate: quote.hourlyRate,
      p_applied_offer: quote.appliedOfferTitle,
      p_estimated_total: quote.estimatedTotal,
      p_token_hash: managementTokenHash,
    });

    if (insertError) {
      const isConflict = insertError.code === "23505";
      const isMissingRpc = insertError.code === "PGRST202";
      const isRateOrDup = insertError.code === "P0001";

      if (isMissingRpc) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Atomic slot reservation database function is not installed yet. Please run updated supabase/schema.sql in SQL Editor.",
          },
          { status: 503 }
        );
      }

      return NextResponse.json(
        {
          ok: false,
          conflict: isConflict,
          error: isConflict
            ? "Another customer just requested an overlapping time range. Please pick another available slot."
            : isRateOrDup
            ? insertError.message
            : `Failed to save booking request: ${insertError.message}`,
        },
        { status: isConflict ? 409 : isRateOrDup ? 429 : 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        referenceId,
        managementToken,
        managementUrl: `/booking/manage/${managementToken}`,
        booking: {
          referenceId,
          turfName: turfDisplayName,
          bookingDate,
          startTime: startTimeFormatted,
          endTime: quote.endTimeFormatted,
          playingDurationLabel: quote.effectivePlayingLabel,
          estimatedTotal: quote.estimatedTotal,
          status: "pending",
        },
        status: "pending",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
