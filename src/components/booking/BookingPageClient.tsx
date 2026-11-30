"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Info,
  MessageCircle,
  Tag,
  User,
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

/* ------------------------------------------------------------------ */
/*  Helpers & Time Slot Utilities                                     */
/* ------------------------------------------------------------------ */

interface DayOption {
  iso: string;
  dayShort: string;
  dateNum: string;
  monthShort: string;
  monthFull: string;
  year: string;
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
  return `${String(h12).padStart(2, "0")}:${String(endMin).padStart(2, "0")} ${period}`;
}

function buildUpcomingKolkataDays(count = 14): DayOption[] {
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
    const monthFull = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      month: "long",
    }).format(d);
    const year = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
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
      monthFull,
      year,
      isWeekend: weekday === "Sat" || weekday === "Sun",
      fullLabel,
    });
  }
  return days;
}

const emptySubscribe = () => () => {};

/* ------------------------------------------------------------------ */
/*  Booking Page Client Component                                     */
/* ------------------------------------------------------------------ */

export function BookingPageClient() {
  const [selectedTurfId, setSelectedTurfId] = useState<TurfId>("turf-2"); // Default to Big Turf (Popular)
  const [currentStep, setCurrentStep] = useState<number>(1);

  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const days = useMemo(() => (isClient ? buildUpcomingKolkataDays(14) : []), [isClient]);

  const [selectedDateIso, setSelectedDateIso] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [selectedStartHour, setSelectedStartHour] = useState<number>(19); // 07:00 PM evening slot
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [playersCount, setPlayersCount] = useState<string>("");
  const [specialNotes, setSpecialNotes] = useState<string>("");

  const activeDateIso = selectedDateIso || days[0]?.iso || "";
  const activeTurf = TURFS.find((t) => t.id === selectedTurfId) ?? TURFS[1];
  const activeDay = days.find((d) => d.iso === activeDateIso) ?? days[0];

  const getSlotStatus = (hour: number): SlotStatus => {
    if (selectedStartHour === hour) return "selected";
    if (selectedTurfId === "turf-1") {
      if (hour === 18 || hour === 20) return "booked";
      if (hour === 21) return "held";
    } else {
      if (hour === 17 || hour === 21) return "booked";
      if (hour === 18) return "held";
    }
    return "available";
  };

  const estimatedHourlyRate = activeDay?.isWeekend
    ? activeTurf.hourlyRates.weekend
    : selectedStartHour >= 17
    ? activeTurf.hourlyRates.weekdayPeak
    : activeTurf.hourlyRates.weekdayOffPeak;

  const estimatedTotal = Math.round((estimatedHourlyRate * durationMinutes) / 60);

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
    notes: specialNotes.trim() || undefined,
  });

  const STEPS = [
    { num: 1, title: "Turf" },
    { num: 2, title: "Date & Time" },
    { num: 3, title: "Details" },
    { num: 4, title: "Summary" },
    { num: 5, title: "Confirm" },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#071321] text-[#F3F5F2]">
      <Navbar />

      {/* Main Container */}
      <main className="pt-28 pb-20 sm:pt-32 sm:pb-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          {/* Header Title */}
          <div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F3F5F2]">
              BOOK YOUR TURF
            </h1>
            <p className="mt-1 text-sm text-[#A7B1BC]">
              Direct booking desk. Reserve your preferred slot and confirm via WhatsApp.
            </p>
          </div>

          {/* Active Offers Banner (Only on /booking page as instructed) */}
          {OFFERS.length > 0 && (
            <div className="mt-8 rounded-xl border border-[#B7F52A]/30 bg-[#102235] p-5 sm:p-6 shadow-md">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B7F52A]">
                <Tag className="h-4 w-4" />
                <span>ACTIVE OFFERS &amp; DISCOUNTS</span>
              </div>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {OFFERS.map((off) => (
                  <div
                    key={off.id}
                    className="flex items-center justify-between rounded-lg bg-[#071321] border border-white/10 p-4"
                  >
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#071321] bg-[#B7F52A] px-2 py-0.5 rounded">
                        {off.discountLabel}
                      </span>
                      <h4 className="mt-2 font-display text-lg font-bold uppercase text-[#F3F5F2]">
                        {off.title}
                      </h4>
                      <p className="text-xs text-[#A7B1BC] mt-0.5">
                        Code: <strong className="text-[#B7F52A] font-mono">{off.couponCode}</strong> • {off.applicableTurf}
                      </p>
                    </div>
                    <a
                      href={buildWhatsAppOfferUrl(off.title, off.couponCode)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded bg-[#162B42] hover:bg-[#B7F52A] hover:text-[#071321] text-xs font-bold px-3 py-2 transition-colors shrink-0 ml-3"
                    >
                      Claim
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reference-Styled 5-Step Progress Bar */}
          <div className="mt-10 rounded-xl bg-[#0D1B2A] border border-white/10 p-4 sm:p-6">
            <div className="flex items-center justify-between max-w-3xl mx-auto">
              {STEPS.map((st, i) => {
                const isPassed = currentStep > st.num;
                const isCurrent = currentStep === st.num;
                return (
                  <div key={st.num} className="flex items-center flex-1 last:flex-none">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(st.num)}
                      className="flex flex-col items-center gap-1.5 focus:outline-none"
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold transition-all ${
                          isCurrent
                            ? "bg-[#B7F52A] text-[#071321] shadow-[0_0_15px_rgba(183,245,42,0.5)] scale-110"
                            : isPassed
                            ? "bg-[#B7F52A]/20 text-[#B7F52A] border border-[#B7F52A]"
                            : "bg-[#102235] text-[#A7B1BC] border border-white/10"
                        }`}
                      >
                        {isPassed ? <Check className="h-4 w-4" /> : st.num}
                      </div>
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider hidden sm:block ${
                          isCurrent ? "text-[#B7F52A]" : "text-[#A7B1BC]"
                        }`}
                      >
                        {st.title}
                      </span>
                    </button>
                    {i < STEPS.length - 1 && (
                      <div
                        className={`h-0.5 flex-1 mx-2 sm:mx-4 transition-colors ${
                          currentStep > st.num ? "bg-[#B7F52A]" : "bg-white/10"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Main Booking Interface Grid */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Interactive Selection Panel (Steps 1, 2, 3) */}
            <div className="lg:col-span-8 space-y-8">
              {/* Step 1: Select Turf */}
              <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7F52A] text-[#071321] text-xs font-bold">
                      1
                    </span>
                    <h2 className="font-display text-xl sm:text-2xl font-bold uppercase text-[#F3F5F2]">
                      Select Turf
                    </h2>
                  </div>
                  <span className="text-xs text-[#A7B1BC]">
                    Choose between small or big turf
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {TURFS.map((turf) => {
                    const isSelected = turf.id === selectedTurfId;
                    return (
                      <div
                        key={turf.id}
                        onClick={() => setSelectedTurfId(turf.id)}
                        className={`cursor-pointer rounded-xl border p-4 transition-all ${
                          isSelected
                            ? "border-2 border-[#B7F52A] bg-[#102235] shadow-[0_0_20px_rgba(183,245,42,0.15)]"
                            : "border-white/10 bg-[#071321] hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-[#071321]">
                            <Image
                              src={turf.image}
                              alt={turf.name}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h3 className="font-display text-lg font-bold uppercase text-[#F3F5F2]">
                                {turf.name.split("—")[0]}
                              </h3>
                              {isSelected && (
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#B7F52A] text-[#071321]">
                                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#A7B1BC] mt-0.5">
                              Capacity: {turf.capacityLabel}
                            </p>
                            <p className="mt-2 text-sm font-bold text-[#B7F52A]">
                              ₹{turf.hourlyRates.weekdayOffPeak} <span className="text-xs font-normal text-[#A7B1BC]">/ hour</span>
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Date, Duration & Time Slot Picker */}
              <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-4 gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7F52A] text-[#071321] text-xs font-bold">
                      2
                    </span>
                    <h2 className="font-display text-xl sm:text-2xl font-bold uppercase text-[#F3F5F2]">
                      Select Date &amp; Time
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#A7B1BC]">Duration:</span>
                    <div className="flex gap-1.5">
                      {[60, 90, 120].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDurationMinutes(mins)}
                          className={`rounded px-3 py-1 text-xs font-bold transition-colors ${
                            durationMinutes === mins
                              ? "bg-[#B7F52A] text-[#071321]"
                              : "bg-[#102235] text-[#A7B1BC] border border-white/10 hover:text-white"
                          }`}
                        >
                          {mins === 60 ? "1 Hr" : mins === 90 ? "1.5 Hrs" : "2 Hrs"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Calendar Day Strip */}
                <div className="mt-6">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A7B1BC] mb-3">
                    <Calendar className="h-4 w-4 text-[#B7F52A]" />
                    <span>Select Date ({activeDay?.monthFull} {activeDay?.year})</span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {days.slice(0, 7).map((d) => {
                      const isSelected = d.iso === activeDateIso;
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() => setSelectedDateIso(d.iso)}
                          className={`flex flex-col items-center justify-center rounded-lg p-3 transition-all ${
                            isSelected
                              ? "bg-[#B7F52A] text-[#071321] font-bold shadow-[0_0_15px_rgba(183,245,42,0.35)] scale-105"
                              : "bg-[#102235] text-[#F3F5F2] border border-white/10 hover:border-white/30"
                          }`}
                        >
                          <span className={`text-[10px] uppercase font-semibold ${isSelected ? "text-[#071321]" : "text-[#A7B1BC]"}`}>
                            {d.dayShort}
                          </span>
                          <span className="font-display text-2xl font-bold mt-0.5">
                            {d.dateNum}
                          </span>
                          <span className={`text-[9px] uppercase ${isSelected ? "text-[#071321]" : "text-[#A7B1BC]"}`}>
                            {d.monthShort}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots Grid */}
                <div className="mt-8 pt-6 border-t border-white/10">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A7B1BC]">
                      <Clock className="h-4 w-4 text-[#B7F52A]" />
                      <span>Available Time Slots ({activeTurf.code})</span>
                    </div>

                    {/* Status Legend */}
                    <div className="flex items-center gap-4 text-xs text-[#A7B1BC]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full border border-white/30 bg-[#102235]" />
                        Available
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#B7F52A]" />
                        Selected
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                        Booked
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {SLOT_START_HOURS.map((hr) => {
                      const status = getSlotStatus(hr);
                      const isSelected = status === "selected";
                      const isBooked = status === "booked" || status === "held";

                      return (
                        <button
                          key={hr}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setSelectedStartHour(hr)}
                          className={`rounded-lg py-3 px-2 text-center transition-all ${
                            isSelected
                              ? "bg-[#B7F52A] text-[#071321] font-bold shadow-[0_0_15px_rgba(183,245,42,0.35)]"
                              : isBooked
                              ? "bg-white/5 text-white/30 cursor-not-allowed line-through"
                              : "bg-[#102235] text-[#F3F5F2] border border-white/10 hover:border-[#B7F52A] hover:text-[#B7F52A]"
                          }`}
                        >
                          <span className="block text-xs font-semibold tabular-nums">
                            {formatHour12(hr)}
                          </span>
                          <span className={`block text-[9px] uppercase mt-0.5 ${isSelected ? "text-[#071321]" : "text-[#A7B1BC]"}`}>
                            {isSelected ? "Selected" : isBooked ? "Booked" : "Open"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Step 3: Player & Customer Details */}
              <div className="rounded-xl border border-white/10 bg-[#0D1B2A] p-6 sm:p-8">
                <div className="flex items-center gap-2 border-b border-white/10 pb-4">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7F52A] text-[#071321] text-xs font-bold">
                    3
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-bold uppercase text-[#F3F5F2]">
                    Customer &amp; Squad Details
                  </h2>
                </div>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="cust-name"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#A7B1BC]"
                    >
                      Captain / Booker Name *
                    </label>
                    <div className="relative mt-1.5">
                      <User className="absolute left-3.5 top-3 h-4 w-4 text-[#A7B1BC]" />
                      <input
                        id="cust-name"
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="John Doe"
                        className="w-full rounded-lg border border-white/10 bg-[#102235] py-2.5 pl-10 pr-4 text-sm text-[#F3F5F2] placeholder:text-white/30 focus:border-[#B7F52A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cust-phone"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#A7B1BC]"
                    >
                      Phone / WhatsApp Number *
                    </label>
                    <input
                      id="cust-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#102235] py-2.5 px-4 text-sm text-[#F3F5F2] placeholder:text-white/30 focus:border-[#B7F52A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cust-players"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#A7B1BC]"
                    >
                      Expected Players (Optional)
                    </label>
                    <div className="relative mt-1.5">
                      <Users className="absolute left-3.5 top-3 h-4 w-4 text-[#A7B1BC]" />
                      <input
                        id="cust-players"
                        type="text"
                        value={playersCount}
                        onChange={(e) => setPlayersCount(e.target.value)}
                        placeholder="e.g. 12 players (6v6)"
                        className="w-full rounded-lg border border-white/10 bg-[#102235] py-2.5 pl-10 pr-4 text-sm text-[#F3F5F2] placeholder:text-white/30 focus:border-[#B7F52A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="cust-notes"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#A7B1BC]"
                    >
                      Special Requests / Notes
                    </label>
                    <input
                      id="cust-notes"
                      type="text"
                      value={specialNotes}
                      onChange={(e) => setSpecialNotes(e.target.value)}
                      placeholder="e.g. Need tournament balls"
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#102235] py-2.5 px-4 text-sm text-[#F3F5F2] placeholder:text-white/30 focus:border-[#B7F52A] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Sticky Booking Summary (Steps 4 & 5) */}
            <div className="lg:col-span-4 sticky top-28">
              <div className="rounded-xl border border-white/15 bg-[#0D1B2A] p-6 shadow-xl">
                <div className="border-b border-white/10 pb-4">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#B7F52A]">
                    Step 4 &amp; 5
                  </span>
                  <h3 className="font-display text-2xl font-extrabold uppercase text-[#F3F5F2] mt-1">
                    Booking Summary
                  </h3>
                </div>

                {/* Selected Turf Pill */}
                <div className="mt-5 flex items-center justify-between rounded-lg bg-[#102235] p-3 border border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-[#071321]">
                      <Image
                        src={activeTurf.image}
                        alt={activeTurf.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div>
                      <span className="font-display text-base font-bold text-[#F3F5F2] block">
                        {activeTurf.name.split("—")[0]}
                      </span>
                      <span className="text-[11px] text-[#A7B1BC] block">
                        {activeTurf.capacityLabel}
                      </span>
                    </div>
                  </div>
                  <span className="rounded bg-[#B7F52A]/20 px-2 py-0.5 text-xs font-bold text-[#B7F52A]">
                    {activeTurf.code}
                  </span>
                </div>

                {/* Ledger Breakdown */}
                <dl className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between text-[#A7B1BC]">
                    <span>Date:</span>
                    <span className="font-semibold text-[#F3F5F2]">
                      {activeDay?.fullLabel ?? "Selected Date"}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#A7B1BC]">
                    <span>Time Window:</span>
                    <span className="font-semibold text-[#F3F5F2]">
                      {startTimeFormatted} – {endTimeFormatted}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#A7B1BC]">
                    <span>Duration:</span>
                    <span className="font-semibold text-[#F3F5F2]">
                      {durationLabel}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#A7B1BC]">
                    <span>Booker:</span>
                    <span className="font-semibold text-[#F3F5F2]">
                      {customerName.trim() || "Guest"}
                    </span>
                  </div>

                  <div className="border-t border-white/10 pt-4 flex items-baseline justify-between">
                    <div>
                      <span className="font-bold text-[#F3F5F2] block">Total Amount</span>
                      <span className="text-[11px] text-[#A7B1BC] block">Pay at venue on arrival</span>
                    </div>
                    <span className="font-display text-3xl font-extrabold text-[#B7F52A]">
                      ₹{estimatedTotal}
                    </span>
                  </div>
                </dl>

                {/* WhatsApp Booking CTA */}
                <div className="mt-6">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#B7F52A] py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-[#071321] transition-all hover:bg-[#A4DF1E] hover:shadow-[0_0_20px_rgba(183,245,42,0.4)] active:scale-95"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Confirm Booking via WhatsApp</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>

                {/* Clarification Notice */}
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#071321] p-3 text-[11px] text-[#A7B1BC] border border-white/5">
                  <Info className="h-4 w-4 text-[#B7F52A] shrink-0 mt-0.5" />
                  <span>
                    A booking is officially reserved once our turf management desk confirms your WhatsApp slot request.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <TestimonialsAndFooterSection />
    </div>
  );
}
