"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import {
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Phone,
  PlusSquare,
  User,
} from "lucide-react";
import { adminCreateOfflineBookingAction } from "@/app/admin/actions";
import {
  calculateBookingQuote,
  formatDurationLabel,
  formatTime12FromMinutes,
} from "@/lib/config/pricing";
import type { BookingRecord } from "@/lib/supabase/client";
import type { PublicWebsiteConfig, TurfId } from "@/types/domain";

interface AdminOfflineBookingPanelProps {
  bookings: BookingRecord[];
  siteConfig: PublicWebsiteConfig;
  onBookingCreated: (booking: BookingRecord, message: string) => void;
  onSelectBooking: (booking: BookingRecord) => void;
  onError: (err: string) => void;
}

function getTodayKolkataIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const DURATION_CHOICES = [
  { minutes: 60, label: "1 Hour" },
  { minutes: 120, label: "2 Hours" },
  { minutes: 180, label: "3 Hours" },
  { minutes: 240, label: "4 Hours" },
];

export function AdminOfflineBookingPanel({
  bookings,
  siteConfig,
  onBookingCreated,
  onSelectBooking,
  onError,
}: AdminOfflineBookingPanelProps) {
  const [mode, setMode] = useState<"offline" | "admin_block">("offline");
  const [turfId, setTurfId] = useState<TurfId>("turf-1");
  const [bookingDate, setBookingDate] = useState<string>(() =>
    getTodayKolkataIso()
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [startMinute, setStartMinute] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isPending, startTransition] = useTransition();
  const [clockMs, setClockMs] = useState<number>(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setClockMs(Date.now()));
    const interval = setInterval(() => setClockMs(Date.now()), 15000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
    };
  }, []);

  const slotStartMinutes = useMemo(() => {
    const openMin = siteConfig.settings.openingHour24 * 60;
    const closeMin = siteConfig.settings.closingHour24 * 60;
    if (closeMin <= openMin) return [];
    const list: number[] = [];
    for (let m = openMin; m < closeMin; m += 30) {
      list.push(m);
    }
    return list;
  }, [siteConfig.settings.openingHour24, siteConfig.settings.closingHour24]);

  const occupiedMap = useMemo(() => {
    const map = new Map<number, BookingRecord>();

    for (const b of bookings) {
      if (b.turf_id !== turfId || b.booking_date !== bookingDate) continue;
      if (
        b.status === "cancelled" ||
        b.status === "rejected" ||
        b.status === "expired"
      ) {
        continue;
      }
      if (
        clockMs > 0 &&
        b.status === "reserved" &&
        b.reservation_expires_at &&
        Date.parse(b.reservation_expires_at) <= clockMs
      ) {
        continue;
      }

      const bStart =
        typeof b.start_minute === "number" ? b.start_minute : b.start_hour * 60;
      const blocks = Math.max(
        1,
        Math.ceil(
          (b.effective_playing_minutes || b.selected_duration_minutes || 60) / 30
        )
      );
      for (let i = 0; i < blocks; i++) {
        map.set(bStart + i * 30, b);
      }

      if (
        b.status === "confirmed" &&
        b.extension_status === "pending" &&
        b.extension_minutes &&
        typeof b.extension_start_minute === "number"
      ) {
        const extBlocks = Math.max(1, Math.ceil(b.extension_minutes / 30));
        for (let i = 0; i < extBlocks; i++) {
          map.set(b.extension_start_minute + i * 30, b);
        }
      }
    }
    return map;
  }, [bookings, turfId, bookingDate, clockMs]);

  const selectedTurf = siteConfig.turfs.find((t) => t.id === turfId);

  const offlinePreview = useMemo(() => {
    if (startMinute === null) return null;
    const endMin = startMinute + durationMinutes;
    const closingMin = siteConfig.settings.closingHour24 * 60;
    const isWindowValid = endMin <= closingMin && endMin <= 1440;
    const blocks = durationMinutes / 30;
    let conflictBooking: BookingRecord | null = null;
    for (let i = 0; i < blocks; i++) {
      const hit = occupiedMap.get(startMinute + i * 30);
      if (hit) {
        conflictBooking = hit;
        break;
      }
    }

    const quote = calculateBookingQuote({
      turfId,
      dateIso: bookingDate,
      startHour24: Math.floor(startMinute / 60),
      startMinute,
      selectedDurationMinutes: durationMinutes,
      turfConfig: selectedTurf,
      offers: [], // Standard venue rate for offline booking
      openingHour24: siteConfig.settings.openingHour24,
      closingHour24: siteConfig.settings.closingHour24,
    });

    return {
      isWindowValid,
      conflictBooking,
      startFormatted: formatTime12FromMinutes(startMinute),
      endFormatted: formatTime12FromMinutes(endMin),
      total: mode === "admin_block" ? 0 : quote.estimatedTotal,
      hourlyRate: mode === "admin_block" ? 0 : quote.hourlyRate,
      tierLabel: quote.dayRateLabel,
    };
  }, [
    startMinute,
    durationMinutes,
    turfId,
    bookingDate,
    selectedTurf,
    mode,
    occupiedMap,
    siteConfig.settings.openingHour24,
    siteConfig.settings.closingHour24,
  ]);

  const recentOfflineAndBlocked = useMemo(
    () =>
      bookings.filter(
        (b) =>
          (b.booking_source === "offline" || b.booking_source === "admin_block") &&
          b.status !== "cancelled"
      ),
    [bookings]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (startMinute === null || !offlinePreview) {
      onError("Please choose an available starting time.");
      return;
    }
    if (!offlinePreview.isWindowValid) {
      onError("Selected duration extends past arena closing time.");
      return;
    }
    if (offlinePreview.conflictBooking) {
      onError(
        `Slot overlaps existing #${offlinePreview.conflictBooking.reference_id}.`
      );
      return;
    }

    startTransition(async () => {
      const res = await adminCreateOfflineBookingAction({
        turfId,
        bookingDate,
        startMinute,
        durationMinutes,
        mode,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      if (!res.ok || !res.booking) {
        onError(res.error || "Unable to save offline booking or slot block.");
        return;
      }

      const label =
        mode === "admin_block" ? "Slot block" : "Offline booking";
      setStartMinute(null);
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
      onBookingCreated(
        res.booking,
        `${label} #${res.booking.reference_id} saved and slots locked immediately on customer booking page.`
      );
    });
  }

  return (
    <section className="space-y-6">
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#F5F5F5]">
              Offline Booking &amp; Slot Blocking
            </h2>
            <p className="mt-1 text-xs text-[#A7B1BC]">
              Record walk-in / phone bookings or block slots for maintenance.
              Saved slots immediately lock on the customer booking page.
            </p>
          </div>

          <div className="inline-flex rounded-sm border border-white/15 bg-[#0D0D0D] p-1">
            <button
              type="button"
              onClick={() => setMode("offline")}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                mode === "offline"
                  ? "bg-[#D4FF3A] text-[#111111]"
                  : "text-[#A7B1BC] hover:text-[#F5F5F5]"
              }`}
            >
              <PlusSquare className="h-3.5 w-3.5" />
              Offline Booking
            </button>
            <button
              type="button"
              onClick={() => setMode("admin_block")}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                mode === "admin_block"
                  ? "bg-[#D4FF3A] text-[#111111]"
                  : "text-[#A7B1BC] hover:text-[#F5F5F5]"
              }`}
            >
              <Ban className="h-3.5 w-3.5" />
              Block Slot (No Customer)
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Row 1: Turf, Date, Duration */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-1.5">
                Select Turf
              </label>
              <div className="grid grid-cols-2 gap-2">
                {siteConfig.turfs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTurfId(t.id);
                      setStartMinute(null);
                    }}
                    className={`rounded-sm border px-3 py-2 text-left text-xs transition ${
                      turfId === t.id
                        ? "border-[#D4FF3A] bg-[#D4FF3A] font-bold text-[#111111]"
                        : "border-white/15 bg-[#0D0D0D] text-[#F5F5F5] hover:border-white/35"
                    }`}
                  >
                    <span className="block text-[10px] uppercase opacity-80">
                      {t.code}
                    </span>
                    <span className="font-bold">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="offline-date"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-1.5"
              >
                Date
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4FF3A]" />
                <input
                  id="offline-date"
                  type="date"
                  required
                  value={bookingDate}
                  onChange={(e) => {
                    setBookingDate(e.target.value);
                    setStartMinute(null);
                  }}
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] py-2.5 pl-9 pr-3 text-xs font-semibold text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-1.5">
                Duration
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {DURATION_CHOICES.map((d) => (
                  <button
                    key={d.minutes}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(d.minutes);
                      setStartMinute(null);
                    }}
                    className={`rounded-sm border px-2 py-2 text-xs font-bold transition ${
                      durationMinutes === d.minutes
                        ? "border-[#D4FF3A] bg-[#D4FF3A] text-[#111111]"
                        : "border-white/15 bg-[#0D0D0D] text-[#F5F5F5] hover:border-white/35"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Starting Time Grid */}
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-2">
              Starting Time ({formatDurationLabel(durationMinutes)} selected)
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2">
              {slotStartMinutes.map((slotMin) => {
                const closingLimit = siteConfig.settings.closingHour24 * 60;
                const exceedsClose =
                  slotMin + durationMinutes > closingLimit ||
                  slotMin + durationMinutes > 1440;
                let conflict: BookingRecord | null = null;
                const blocks = durationMinutes / 30;
                for (let i = 0; i < blocks; i++) {
                  const hit = occupiedMap.get(slotMin + i * 30);
                  if (hit) {
                    conflict = hit;
                    break;
                  }
                }
                const disabled = exceedsClose || conflict !== null;
                const isSelected = startMinute === slotMin;

                return (
                  <button
                    key={slotMin}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setStartMinute((prev) =>
                        prev === slotMin ? null : slotMin
                      )
                    }
                    className={`rounded-sm border px-2 py-2 text-left text-[11px] transition ${
                      conflict
                        ? "border-white/10 bg-[#141414] text-white/30 cursor-not-allowed line-through"
                        : exceedsClose
                        ? "border-white/5 bg-[#141414] text-white/25 cursor-not-allowed"
                        : isSelected
                        ? "border-[#D4FF3A] bg-[#D4FF3A] font-bold text-[#111111]"
                        : "border-white/12 bg-[#0D0D0D] text-[#F5F5F5] hover:border-[#D4FF3A]"
                    }`}
                  >
                    <span className="block font-semibold tabular-nums">
                      {formatTime12FromMinutes(slotMin)}
                    </span>
                    <span className="block text-[9px] uppercase opacity-75">
                      {conflict
                        ? conflict.booking_source === "admin_block"
                          ? "Blocked"
                          : conflict.status === "reserved"
                          ? "10m Hold"
                          : "Booked"
                        : exceedsClose
                        ? "Closed"
                        : isSelected
                        ? "Selected"
                        : "Open"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Optional Customer / Block Reason Fields */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="offline-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-1.5"
              >
                {mode === "admin_block"
                  ? "Block Label (Optional)"
                  : "Customer Name (Optional)"}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A7B1BC]" />
                <input
                  id="offline-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={
                    mode === "admin_block"
                      ? "e.g. Turf Maintenance"
                      : "e.g. Walk-in / Rahul"
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] py-2 pl-8 pr-3 text-xs text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                />
              </div>
            </div>

            {mode === "offline" && (
              <div>
                <label
                  htmlFor="offline-phone"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-1.5"
                >
                  Customer Phone (Optional)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A7B1BC]" />
                  <input
                    id="offline-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Optional 10-digit mobile"
                    className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] py-2 pl-8 pr-3 text-xs text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className={mode === "admin_block" ? "sm:col-span-2" : ""}>
              <label
                htmlFor="offline-notes"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] mb-1.5"
              >
                Admin Notes (Optional)
              </label>
              <input
                id="offline-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  mode === "admin_block"
                    ? "Reason for blocking slots (repair, league, coaching)..."
                    : "Cash received / desk note..."
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] py-2 px-3 text-xs text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
              />
            </div>
          </div>

          {/* Summary & Save */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-sm border border-white/10 bg-[#0D0D0D] p-4">
            <div className="text-xs space-y-1">
              {offlinePreview && startMinute !== null ? (
                <>
                  <div className="flex items-center gap-2 font-bold text-[#F5F5F5]">
                    <Clock className="h-4 w-4 text-[#D4FF3A]" />
                    <span>
                      {selectedTurf?.name} • {bookingDate} •{" "}
                      {offlinePreview.startFormatted} –{" "}
                      {offlinePreview.endFormatted} (
                      {formatDurationLabel(durationMinutes)})
                    </span>
                  </div>
                  <p className="text-[#A7B1BC]">
                    {mode === "admin_block"
                      ? "Admin slot block (₹0 • immediately blocks public slot)"
                      : `Standard ${offlinePreview.tierLabel}: ₹${offlinePreview.total} (Offline / Pay at venue)`}
                  </p>
                </>
              ) : (
                <span className="text-[#A7B1BC]">
                  Pick a starting time above to preview the time window.
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={
                isPending ||
                startMinute === null ||
                !offlinePreview?.isWindowValid ||
                Boolean(offlinePreview?.conflictBooking)
              }
              className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#D4FF3A] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {isPending
                  ? "Saving..."
                  : mode === "admin_block"
                  ? "Block Selected Slots"
                  : "Save Offline Booking"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Active Offline Bookings & Blocked Slots List */}
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 sm:p-6">
        <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
          Active Offline Bookings &amp; Blocked Slots ({recentOfflineAndBlocked.length})
        </h3>
        {recentOfflineAndBlocked.length === 0 ? (
          <p className="mt-2 text-xs text-[#A7B1BC]">
            No active offline bookings or admin-blocked slots.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentOfflineAndBlocked.map((b) => (
              <div
                key={b.id}
                className="rounded-sm border border-white/10 bg-[#0D0D0D] p-3.5 text-xs flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#F5F5F5]">
                      #{b.reference_id}
                    </span>
                    <span
                      className={`rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase ${
                        b.booking_source === "admin_block"
                          ? "bg-white/10 text-[#F5F5F5] ring-1 ring-white/25"
                          : "bg-sky-400/15 text-sky-300 ring-1 ring-sky-400/35"
                      }`}
                    >
                      {b.booking_source === "admin_block" ? "Blocked" : "Offline"}
                    </span>
                  </div>
                  <p className="mt-1.5 font-semibold text-[#F5F5F5]">
                    {b.customer_name}
                  </p>
                  <p className="mt-0.5 text-[#A7B1BC]">
                    {b.turf_name} • {b.booking_date}
                  </p>
                  <p className="text-[#A7B1BC]">
                    {b.start_time} – {b.end_time} ({b.playing_duration_label})
                  </p>
                  {b.admin_notes && (
                    <p className="mt-1 text-amber-200/80">Note: {b.admin_notes}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectBooking(b)}
                  className="w-full rounded-sm border border-white/15 bg-[#262626] py-1.5 text-xs font-bold uppercase tracking-wider text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                >
                  Manage / Release Slots
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
