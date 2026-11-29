"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  MessageCircle,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { TestimonialsAndFooterSection } from "@/components/home/TestimonialsAndFooterSection";
import { TURFS, OFFERS } from "@/lib/config/site-data";
import {
  buildWhatsAppBookingUrl,
  buildWhatsAppOfferUrl,
} from "@/lib/whatsapp/links";
import { SlotStatus, TurfId } from "@/types/domain";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

interface DayOption {
  iso: string;
  dayShort: string;
  dateNum: string;
  monthShort: string;
  isWeekend: boolean;
  fullLabel: string;
}

const SLOT_START_HOURS = [
  6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
];

function formatHour12(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  const period = normalized >= 12 ? "PM" : "AM";
  const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${String(h12).padStart(2, "0")}:00 ${period}`;
}

function formatEndTime(startHour: number, durationMinutes: number): string {
  const totalMins = startHour * 60 + durationMinutes;
  const endHour = Math.floor(totalMins / 60) % 24;
  const endMin = totalMins % 60;
  const period = endHour >= 12 ? "PM" : "AM";
  const h12 = endHour % 12 === 0 ? 12 : endHour % 12;
  return `${String(h12).padStart(2, "0")}:${String(endMin).padStart(
    2,
    "0"
  )} ${period}`;
}

function buildUpcomingKolkataDays(count = 7): DayOption[] {
  const days: DayOption[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
    }).format(d);
    const dateNum = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
    }).format(d);
    const monthShort = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      month: "short",
    }).format(d);
    const fullLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);

    days.push({
      iso: parts,
      dayShort: i === 0 ? "Today" : weekday,
      dateNum,
      monthShort,
      isWeekend: weekday === "Sat" || weekday === "Sun",
      fullLabel,
    });
  }
  return days;
}

const emptySubscribe = () => () => {};

/* ------------------------------------------------------------------ */
/*  Offers Panel                                                      */
/* ------------------------------------------------------------------ */

function OffersPanel() {
  const activeOffers = OFFERS.filter((o) => o.isActive);
  if (activeOffers.length === 0) return null;

  return (
    <section className="bg-[#111111] py-16 text-white sm:py-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <EditorialReveal className="flex flex-col gap-4 border-b border-white/15 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
              PROMOTIONS &amp; DEALS
            </p>
            <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] sm:text-5xl">
              ACTIVE OFFERS.
            </h2>
          </div>
          <p className="max-w-sm text-xs uppercase tracking-[0.16em] text-white/55">
            Claim any offer via WhatsApp — mention the code when booking
          </p>
        </EditorialReveal>

        <div className="mt-8 divide-y divide-white/15 border-b border-white/15">
          {activeOffers.map((offer) => (
            <EditorialReveal
              key={offer.id}
              className="grid grid-cols-1 gap-6 py-8 lg:grid-cols-12 lg:items-center"
            >
              <div className="lg:col-span-3">
                <span className="inline-block bg-[#FF5A0A] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                  {offer.badge}
                </span>
                <p className="mt-3 font-display text-4xl font-bold uppercase text-white sm:text-5xl">
                  {offer.discountLabel}
                </p>
              </div>

              <div className="lg:col-span-5">
                <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                  {offer.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  {offer.description}
                </p>
                <p className="mt-3 text-xs text-white/50">{offer.terms}</p>
              </div>

              <div className="flex flex-col gap-3 text-xs lg:col-span-4 lg:items-end">
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-white/75 lg:justify-end">
                  <span>
                    Turf:{" "}
                    <strong className="text-white">
                      {offer.applicableTurf}
                    </strong>
                  </span>
                  <span>
                    Code:{" "}
                    <strong className="font-mono text-[#FF5A0A]">
                      {offer.couponCode}
                    </strong>
                  </span>
                  <span>
                    Valid:{" "}
                    <strong className="text-white">{offer.validUntil}</strong>
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-3">
                  <a
                    href={buildWhatsAppOfferUrl(offer.title, offer.couponCode)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#FF5A0A] hover:text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Claim on WhatsApp</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </EditorialReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Booking Page Client                                               */
/* ------------------------------------------------------------------ */

export function BookingPageClient() {
  const [selectedTurfId, setSelectedTurfId] = useState<TurfId>("turf-1");
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const days = useMemo(
    () => (isClient ? buildUpcomingKolkataDays(7) : []),
    [isClient]
  );
  const [selectedDateIso, setSelectedDateIso] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [selectedStartHour, setSelectedStartHour] = useState<number>(19);
  const [customerName, setCustomerName] = useState<string>("");
  const [playersCount, setPlayersCount] = useState<string>("");

  const activeDateIso = selectedDateIso || days[0]?.iso || "";
  const activeTurf = TURFS.find((t) => t.id === selectedTurfId) ?? TURFS[0];
  const activeDay = days.find((d) => d.iso === activeDateIso) ?? days[0];

  const getSlotStatus = (hour: number): SlotStatus => {
    if (selectedStartHour === hour) return "selected";
    if (selectedTurfId === "turf-1") {
      if (hour === 18 || hour === 20) return "booked";
      if (hour === 21) return "held";
      if (hour === 13) return "unavailable";
    } else {
      if (hour === 17 || hour === 20) return "booked";
      if (hour === 19) return "held";
      if (hour === 12) return "unavailable";
    }
    return "available";
  };

  const estimatedHourlyRate = activeDay?.isWeekend
    ? activeTurf.hourlyRates.weekend
    : selectedStartHour >= 17
      ? activeTurf.hourlyRates.weekdayPeak
      : activeTurf.hourlyRates.weekdayOffPeak;

  const estimatedTotal = Math.round(
    (estimatedHourlyRate * durationMinutes) / 60
  );

  const startTimeFormatted = formatHour12(selectedStartHour);
  const endTimeFormatted = formatEndTime(selectedStartHour, durationMinutes);
  const durationLabel =
    durationMinutes === 60
      ? "1 Hour"
      : durationMinutes === 90
        ? "1.5 Hours"
        : "2 Hours";

  const whatsappUrl = buildWhatsAppBookingUrl({
    turfName: activeTurf.name,
    date: activeDay?.fullLabel ?? "Upcoming Date",
    timeSlot: `${startTimeFormatted} - ${endTimeFormatted}`,
    duration: durationLabel,
    customerName: customerName.trim() || undefined,
    players: playersCount.trim() || undefined,
  });

  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <Navbar />

      {/* Page Header */}
      <section className="bg-[#080808] pt-28 pb-10 sm:pt-32 sm:pb-14">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
            NEXGEN BOX CRICKET
          </p>
          <h1 className="mt-3 font-display text-5xl leading-[0.92] font-bold uppercase tracking-[-0.02em] text-white sm:text-6xl lg:text-7xl">
            BOOK YOUR TURF.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
            Choose your turf, pick a date and slot, then send your booking
            request directly via WhatsApp.
          </p>
        </div>
      </section>

      {/* Active Offers */}
      <OffersPanel />

      {/* Booking Flow */}
      <main>
        <section className="bg-[#F5F3ED] py-20 text-[#080808] sm:py-28 lg:py-32">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
            {/* Section Header */}
            <EditorialReveal className="flex flex-col gap-5 border-b border-[#080808]/15 pb-10 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
                  DIRECT SLOT REQUEST • ASIA/KOLKATA
                </p>
                <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] text-[#080808] sm:text-5xl lg:text-6xl">
                  SELECT YOUR TURF &amp; TIME.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#080808]/70">
                Choose Turf 01 or Turf 02, pick a date and match duration, and
                send your prefilled slot request directly to our desk via
                WhatsApp.
              </p>
            </EditorialReveal>

            {/* Booking Grid */}
            <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Selection Column */}
              <div className="space-y-8 lg:col-span-8">
                {/* Step 1: Turf Switcher */}
                <div className="border border-[#080808]/12 bg-[#FAF8F4] p-5 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#080808]/60">
                      01 / Select Turf
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.14em] text-[#080808]/50">
                      Independent Schedules
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {TURFS.map((turf) => {
                      const isSelected = turf.id === selectedTurfId;
                      return (
                        <button
                          key={turf.id}
                          type="button"
                          onClick={() => {
                            setSelectedTurfId(turf.id);
                            if (
                              turf.id === "turf-2" &&
                              selectedStartHour === 19
                            ) {
                              setSelectedStartHour(18);
                            }
                          }}
                          className={`flex flex-col items-start border p-4 text-left transition-colors ${
                            isSelected
                              ? "border-[#080808] bg-[#080808] text-white"
                              : "border-[#080808]/15 bg-white text-[#080808] hover:border-[#080808]/45"
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FF5A0A]">
                              {turf.code}
                            </span>
                            <span
                              className={`text-xs font-medium tabular-nums ${
                                isSelected
                                  ? "text-white/75"
                                  : "text-[#080808]/65"
                              }`}
                            >
                              From ₹{turf.hourlyRates.weekdayOffPeak}/hr
                            </span>
                          </div>
                          <span className="mt-2 font-display text-xl font-bold uppercase tracking-wide">
                            {turf.name}
                          </span>
                          <span
                            className={`mt-1 text-xs ${
                              isSelected
                                ? "text-white/70"
                                : "text-[#080808]/60"
                            }`}
                          >
                            {turf.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2 & 3: Date + Duration */}
                <div className="border border-[#080808]/12 bg-[#FAF8F4] p-5 sm:p-7">
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-[#FF5A0A]" />
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#080808]/60">
                        02 / Select Date
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-[#FF5A0A]" />
                      <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#080808]/60">
                        03 / Duration:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {activeTurf.allowedDurationsMinutes.map((mins) => {
                          const active = durationMinutes === mins;
                          return (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setDurationMinutes(mins)}
                              className={`px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                                active
                                  ? "bg-[#FF5A0A] text-white"
                                  : "border border-[#080808]/15 bg-white text-[#080808] hover:border-[#080808]"
                              }`}
                            >
                              {mins === 60
                                ? "1 Hr"
                                : mins === 90
                                  ? "1.5 Hrs"
                                  : "2 Hrs"}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {days.length === 0
                      ? Array.from({ length: 7 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="h-[88px] border border-[#080808]/10 bg-white/60"
                            aria-hidden="true"
                          />
                        ))
                      : days.map((day) => {
                          const active = day.iso === activeDateIso;
                          return (
                            <button
                              key={day.iso}
                              type="button"
                              onClick={() => setSelectedDateIso(day.iso)}
                              className={`flex flex-col items-center border py-3 px-2 transition-colors ${
                                active
                                  ? "border-[#080808] bg-[#080808] text-white"
                                  : "border-[#080808]/15 bg-white text-[#080808] hover:border-[#080808]/50"
                              }`}
                            >
                              <span
                                className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
                                  active
                                    ? "text-[#FF5A0A]"
                                    : "text-[#080808]/55"
                                }`}
                              >
                                {day.dayShort}
                              </span>
                              <span className="mt-1 font-display text-2xl font-bold tabular-nums leading-none">
                                {day.dateNum}
                              </span>
                              <span
                                className={`mt-1 text-[10px] uppercase ${
                                  active ? "text-white/70" : "text-[#080808]/55"
                                }`}
                              >
                                {day.monthShort}
                              </span>
                            </button>
                          );
                        })}
                  </div>
                </div>

                {/* Step 4: Time Slots */}
                <div className="border border-[#080808]/12 bg-[#FAF8F4] p-5 sm:p-7">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#080808]/60">
                      04 / Select Time Slot ({activeTurf.code})
                    </span>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#080808]/70">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 border border-[#080808]/30 bg-white" />
                        Available
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 bg-[#FF5A0A]" />
                        Selected
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 bg-[#080808]/15" />
                        Booked
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 border border-amber-600 bg-amber-100" />
                        Held
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
                    {SLOT_START_HOURS.map((hour) => {
                      const status = getSlotStatus(hour);
                      const disabled =
                        status === "booked" ||
                        status === "held" ||
                        status === "unavailable";

                      let stateStyle =
                        "border-[#080808]/15 bg-white text-[#080808] hover:border-[#080808]";
                      let badgeText = "Open";

                      if (status === "selected") {
                        stateStyle =
                          "border-[#FF5A0A] bg-[#FF5A0A] text-white shadow-none";
                        badgeText = "Selected";
                      } else if (status === "booked") {
                        stateStyle =
                          "border-[#080808]/10 bg-[#080808]/8 text-[#080808]/40 cursor-not-allowed line-through";
                        badgeText = "Booked";
                      } else if (status === "held") {
                        stateStyle =
                          "border-amber-600/35 bg-amber-50 text-amber-900/75 cursor-not-allowed";
                        badgeText = "Held";
                      } else if (status === "unavailable") {
                        stateStyle =
                          "border-[#080808]/8 bg-[#E9E6DF] text-[#080808]/35 cursor-not-allowed";
                        badgeText = "Closed";
                      }

                      return (
                        <button
                          key={hour}
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedStartHour(hour)}
                          className={`flex flex-col items-start border px-3 py-3 text-left transition-colors ${stateStyle}`}
                        >
                          <span className="text-xs font-semibold tabular-nums">
                            {formatHour12(hour)}
                          </span>
                          <span
                            className={`mt-1 text-[10px] uppercase tracking-[0.12em] ${
                              status === "selected"
                                ? "text-white/90"
                                : "opacity-65"
                            }`}
                          >
                            {badgeText}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-4 text-[11px] text-[#080808]/55">
                    Frontend Preview: Live database slot synchronization
                    activates in Phase 2. Selecting a slot builds a prefilled
                    WhatsApp booking request.
                  </p>
                </div>
              </div>

              {/* Right Booking Summary Panel */}
              <div className="lg:col-span-4">
                <div className="sticky top-24 border border-[#080808] bg-white p-6 sm:p-8">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FF5A0A]">
                    Booking Summary
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-bold uppercase text-[#080808]">
                    {activeTurf.code}
                  </h3>

                  {/* Player Details */}
                  <div className="mt-6 space-y-4 border-t border-[#080808]/12 pt-5">
                    <div>
                      <label
                        htmlFor="bk-name"
                        className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#080808]/70"
                      >
                        Your Name (Optional)
                      </label>
                      <input
                        id="bk-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Captain / Player Name"
                        className="mt-1.5 w-full border border-[#080808]/20 bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#080808] placeholder:text-[#080808]/35 focus:border-[#FF5A0A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="bk-players"
                        className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#080808]/70"
                      >
                        Approx. Players (Optional)
                      </label>
                      <div className="relative mt-1.5">
                        <Users className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#080808]/40" />
                        <input
                          id="bk-players"
                          type="text"
                          value={playersCount}
                          onChange={(e) => setPlayersCount(e.target.value)}
                          placeholder="e.g. 12 players (6v6)"
                          className="w-full border border-[#080808]/20 bg-[#FAF8F4] py-2.5 pl-9 pr-3.5 text-sm text-[#080808] placeholder:text-[#080808]/35 focus:border-[#FF5A0A] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ledger Breakdown */}
                  <dl className="mt-6 space-y-3 border-t border-[#080808]/12 pt-5 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#080808]/60">Turf</dt>
                      <dd className="font-semibold text-right">
                        {activeTurf.name}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#080808]/60">Date</dt>
                      <dd className="font-semibold text-right">
                        {activeDay?.fullLabel ?? "Today (IST)"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#080808]/60">Time</dt>
                      <dd className="font-semibold tabular-nums text-right">
                        {startTimeFormatted} – {endTimeFormatted}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#080808]/60">Duration</dt>
                      <dd className="font-semibold text-right">
                        {durationLabel}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 border-t border-[#080808]/15 pt-4">
                      <dt className="font-semibold text-[#080808]">
                        Estimated Amount
                        <span className="block text-[10px] font-normal text-[#080808]/55">
                          Placeholder rate • Pay at venue / confirm on WhatsApp
                        </span>
                      </dt>
                      <dd className="font-display text-3xl font-bold text-[#080808] tabular-nums">
                        ₹{estimatedTotal}
                      </dd>
                    </div>
                  </dl>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 flex w-full items-center justify-center gap-2.5 bg-[#FF5A0A] px-6 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#E04A00]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Book Slot via WhatsApp</span>
                  </a>

                  <p className="mt-3 text-center text-[11px] text-[#080808]/55">
                    Opens WhatsApp with your turf, date, time, and duration
                    prefilled.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <TestimonialsAndFooterSection />
    </div>
  );
}
