"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Database,
  ExternalLink,
  Info,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  Sparkles,
  Sun,
  User,
  Users,
} from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { BUSINESS_CONTACT, TURFS } from "@/lib/config/site-data";
import {
  PRICING_CONFIG,
  calculateBookingQuote,
  formatHour12,
  getDayRateTypeFromIso,
  getTimeBandForHour,
} from "@/lib/config/pricing";
import {
  fetchBookedSlotHours,
  insertBookingRequest,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { buildWhatsAppBookingRequestUrl } from "@/lib/whatsapp/links";
import { RateTableAndRules } from "@/components/pricing/RateTableAndRules";
import { TurfId } from "@/types/domain";

/* ------------------------------------------------------------------ */
/*  Calendar / Date Helpers (Asia/Kolkata)                            */
/* ------------------------------------------------------------------ */

interface DayOption {
  iso: string;
  dayShort: string;
  dayName: string;
  dateNum: string;
  monthShort: string;
  monthFull: string;
  year: string;
  isWeekend: boolean;
  fullLabel: string;
}

const SLOT_START_HOURS = Array.from(
  { length: PRICING_CONFIG.closingHour24 - PRICING_CONFIG.openingHour24 },
  (_, idx) => PRICING_CONFIG.openingHour24 + idx
);

function buildUpcomingKolkataDays(count = 21): DayOption[] {
  const days: DayOption[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const dayName = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "long",
    }).format(d);
    const dayShort = new Intl.DateTimeFormat("en-US", {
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
      iso,
      dayShort: i === 0 ? "Today" : dayShort,
      dayName,
      dateNum,
      monthShort,
      monthFull,
      year,
      isWeekend: dayShort === "Sat" || dayShort === "Sun",
      fullLabel,
    });
  }
  return days;
}

function formatCustomDateLabel(dateIso: string): string {
  if (!dateIso) return "Selected Date";
  const parsed = new Date(`${dateIso}T12:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

const emptySubscribe = () => () => {};

/* ------------------------------------------------------------------ */
/*  BookingPageClient                                                 */
/* ------------------------------------------------------------------ */

export function BookingPageClient() {
  const [selectedTurfId, setSelectedTurfId] = useState<TurfId | null>(null);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const days = useMemo(
    () => (isClient ? buildUpcomingKolkataDays(21) : []),
    [isClient]
  );

  const [selectedDateIso, setSelectedDateIso] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [selectedStartHour, setSelectedStartHour] = useState<number | null>(
    null
  );

  // Supabase Booked Slots State
  const [bookedHours, setBookedHours] = useState<number[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [slotSyncError, setSlotSyncError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Customer details
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [playerCount, setPlayerCount] = useState<string>("");
  const [specialRequests, setSpecialRequests] = useState<string>("");
  const [touchedFields, setTouchedFields] = useState<{
    name: boolean;
    phone: boolean;
  }>({ name: false, phone: false });

  // WhatsApp Handoff UI
  const [showHandoffModal, setShowHandoffModal] = useState<boolean>(false);
  const [generatedRefId, setGeneratedRefId] = useState<string>("");
  const [savedToSupabase, setSavedToSupabase] = useState<boolean>(false);

  const supabaseEnabled = isClient && isSupabaseConfigured();

  const activeDateIso = selectedDateIso || (days[0]?.iso ?? "");
  const activeDayOption = days.find((d) => d.iso === activeDateIso);
  const activeDateLabel =
    activeDayOption?.fullLabel ?? formatCustomDateLabel(activeDateIso);
  const activeDayRateType = getDayRateTypeFromIso(activeDateIso);
  const isWeekendSelected = activeDayRateType === "weekend";

  const selectedTurf = TURFS.find((t) => t.id === selectedTurfId) ?? null;

  // Fetch booked slot hours from Supabase when turf + date changes
  useEffect(() => {
    if (!selectedTurfId || !activeDateIso || !supabaseEnabled) return;

    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (!cancelled) {
        setLoadingSlots(true);
        setSlotSyncError(null);
      }
    });

    fetchBookedSlotHours(selectedTurfId, activeDateIso).then((res) => {
      if (cancelled) return;
      setLoadingSlots(false);
      if (res.error) {
        setSlotSyncError(res.error);
        setBookedHours([]);
      } else {
        setBookedHours(res.bookedHours);
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [selectedTurfId, activeDateIso, supabaseEnabled]);

  const effectiveBookedHours = selectedTurfId ? bookedHours : [];

  // Dynamic calculation via centralized pricing module
  const quote = useMemo(() => {
    if (!selectedTurfId || !activeDateIso || selectedStartHour === null) {
      return null;
    }
    return calculateBookingQuote({
      turfId: selectedTurfId,
      dateIso: activeDateIso,
      startHour24: selectedStartHour,
      selectedDurationMinutes: durationMinutes,
    });
  }, [selectedTurfId, activeDateIso, selectedStartHour, durationMinutes]);

  // Helper to check if a start hour overlaps any booked hour
  const checkSlotOverlapsBooked = (
    startHr: number,
    playingMinutes: number
  ): boolean => {
    const hoursNeeded = Math.max(1, Math.ceil(playingMinutes / 60));
    for (let offset = 0; offset < hoursNeeded; offset++) {
      if (effectiveBookedHours.includes(startHr + offset)) {
        return true;
      }
    }
    return false;
  };

  // Validation checks
  const cleanedDigits = customerPhone.replace(/\D/g, "");
  const isNameValid = customerName.trim().length >= 2;
  const isPhoneValid = cleanedDigits.length >= 10 && cleanedDigits.length <= 15;
  const isSlotValid = quote
    ? quote.isValidSlotWindow &&
      !checkSlotOverlapsBooked(
        selectedStartHour!,
        quote.effectivePlayingMinutes
      )
    : false;

  const isFormComplete = Boolean(
    selectedTurf &&
      activeDateIso &&
      durationMinutes > 0 &&
      selectedStartHour !== null &&
      isSlotValid &&
      isNameValid &&
      isPhoneValid
  );

  const missingRequirements = useMemo(() => {
    const items: string[] = [];
    if (!selectedTurf) items.push("Choose Big Turf or Small Turf");
    if (selectedStartHour === null) items.push("Pick an available slot");
    if (!isNameValid) items.push("Enter your name");
    if (!isPhoneValid) items.push("Enter valid 10-digit mobile");
    return items;
  }, [selectedTurf, selectedStartHour, isNameValid, isPhoneValid]);

  const handleDurationChange = (newDuration: number) => {
    setDurationMinutes(newDuration);
    setSubmitError(null);
    if (selectedStartHour !== null) {
      const targetTurfId = selectedTurfId ?? "turf-1";
      const previewQuote = calculateBookingQuote({
        turfId: targetTurfId,
        dateIso: activeDateIso,
        startHour24: selectedStartHour,
        selectedDurationMinutes: newDuration,
      });
      if (
        !previewQuote.isValidSlotWindow ||
        checkSlotOverlapsBooked(
          selectedStartHour,
          previewQuote.effectivePlayingMinutes
        )
      ) {
        setSelectedStartHour(null);
      }
    }
  };

  const handleTurfSelect = (turfId: TurfId) => {
    setSelectedTurfId(turfId);
    setSelectedStartHour(null);
    setSubmitError(null);
  };

  const handleDateSelect = (dateIso: string) => {
    setSelectedDateIso(dateIso);
    setSelectedStartHour(null);
    setSubmitError(null);
  };

  const handleRequestBooking = async () => {
    setTouchedFields({ name: true, phone: true });
    setSubmitError(null);

    if (
      !isFormComplete ||
      !selectedTurf ||
      selectedStartHour === null ||
      !quote
    ) {
      return;
    }

    const refId = `NX-${Math.floor(1000 + Math.random() * 9000)}`;
    setGeneratedRefId(refId);
    setIsSubmitting(true);

    let saved = false;
    if (supabaseEnabled) {
      const insertRes = await insertBookingRequest({
        reference_id: refId,
        turf_id: selectedTurf.id,
        booking_date: activeDateIso,
        start_hour: selectedStartHour,
        selected_duration_minutes: durationMinutes,
        effective_playing_minutes: quote.effectivePlayingMinutes,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        player_count: playerCount.trim() || null,
        special_requests: specialRequests.trim() || null,
        pricing_tier: quote.dayRateType,
        applied_offer: quote.appliedOfferTitle,
        estimated_total: quote.estimatedTotal,
      });

      if (!insertRes.ok) {
        setIsSubmitting(false);
        setSubmitError(
          insertRes.error ?? "Unable to reserve slot right now. Please try again."
        );
        if (insertRes.conflict) {
          const refreshed = await fetchBookedSlotHours(
            selectedTurf.id,
            activeDateIso
          );
          setBookedHours(refreshed.bookedHours);
          setSelectedStartHour(null);
        }
        return;
      }

      saved = true;
      // Immediately mark the booked hours locally as well
      const hoursNeeded = Math.max(
        1,
        Math.ceil(quote.effectivePlayingMinutes / 60)
      );
      const newlyBooked = Array.from(
        { length: hoursNeeded },
        (_, i) => selectedStartHour + i
      );
      setBookedHours((prev) => Array.from(new Set([...prev, ...newlyBooked])));
    }

    setSavedToSupabase(saved);
    setIsSubmitting(false);

    const url = buildWhatsAppBookingRequestUrl({
      referenceId: refId,
      turfName: selectedTurf.name,
      turfCode: selectedTurf.code === "TURF 1" ? "Turf 1" : "Turf 2",
      dateLabel: activeDateLabel,
      dayRateLabel: quote.dayRateLabel,
      timeBandLabel: quote.timeBandLabel,
      startTime: formatHour12(selectedStartHour),
      endTime: quote.endTimeFormatted,
      playingDurationLabel: quote.effectivePlayingLabel,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      playerCount: playerCount.trim() || undefined,
      specialRequests: specialRequests.trim() || undefined,
      hourlyRate: quote.hourlyRate,
      isPlaceholderRate: quote.isPlaceholderRate,
      appliedOfferTitle: quote.appliedOfferTitle,
      estimatedTotal: quote.estimatedTotal,
    });

    window.open(url, "_blank", "noopener,noreferrer");
    setShowHandoffModal(true);
  };

  const { morningOffer } = PRICING_CONFIG;

  return (
    <div className="min-h-screen w-full bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased pb-28 lg:pb-16 selection:bg-[#D4FF3A] selection:text-[#111111]">
      {/* ============================================================ */}
      {/* A. COMPACT BOOKING HEADER                                    */}
      {/* ============================================================ */}
      <header className="sticky top-0 z-40 border-b border-white/12 bg-[#0D0D0D]/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <NexgenLogo size="sm" href="/" />

          <div className="flex items-center gap-3 sm:gap-6">
            <nav
              aria-label="Booking header navigation"
              className="hidden md:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
            >
              <Link href="/" className="hover:text-[#D4FF3A] transition-colors">
                Home
              </Link>
              <Link
                href="/#turfs"
                className="hover:text-[#D4FF3A] transition-colors"
              >
                Our Turfs
              </Link>
              <Link
                href="/#contact"
                className="hover:text-[#D4FF3A] transition-colors"
              >
                Contact
              </Link>
            </nav>

            <div className="flex items-center gap-2.5 md:border-l md:border-white/12 md:pl-6">
              <a
                href={`tel:${BUSINESS_CONTACT.phoneRaw}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A] transition-colors"
              >
                <Phone className="h-3.5 w-3.5 text-[#D4FF3A]" />
                <span>{BUSINESS_CONTACT.phoneDisplay}</span>
              </a>

              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#A3A3A3] hover:text-[#F5F5F5] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Website</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12 pt-8 sm:pt-10">
        {/* Heading Strip */}
        <div className="border-b border-white/12 pb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
              NEXGEN BOX CRICKET • SLOT RESERVATION
            </span>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
              BOOK YOUR TURF.
            </h1>
          </div>
          <p className="max-w-md text-xs sm:text-sm text-[#A3A3A3] leading-relaxed">
            Choose your turf, select an available hourly slot from 6 AM to 12 AM,
            and confirm via WhatsApp.
          </p>
        </div>

        {/* ============================================================ */}
        {/* B. MORNING SPECIAL OFFER BANNER                              */}
        {/* ============================================================ */}
        {morningOffer.isActive && (
          <section className="mt-6 overflow-hidden rounded-xl border border-[#D4FF3A]/40 bg-[#262626]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded bg-[#D4FF3A] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                      <Sun className="h-3.5 w-3.5" />
                      {morningOffer.badge}
                    </span>
                    <span className="rounded border border-white/15 bg-[#0D0D0D] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F5F5F5]">
                      {morningOffer.scheduleLabel}
                    </span>
                    {quote?.isMorningOfferEligible && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#D4FF3A]/20 border border-[#D4FF3A] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D4FF3A]">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        MORNING OFFER APPLIED
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                    {morningOffer.headline}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#A3A3A3] max-w-2xl leading-relaxed">
                    {morningOffer.description}
                  </p>
                </div>

                {/* Official Offer Rate Strip */}
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekday • Big Turf
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{PRICING_CONFIG.turfRates["turf-1"].weekdayOffPeak}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / 2 hrs play
                    </span>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekday • Small Turf
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{PRICING_CONFIG.turfRates["turf-2"].weekdayOffPeak}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / 2 hrs play
                    </span>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekend • Big Turf
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{PRICING_CONFIG.turfRates["turf-1"].weekendOffPeak}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / 2 hrs play
                    </span>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekend • Small Turf
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{PRICING_CONFIG.turfRates["turf-2"].weekendOffPeak}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / 2 hrs play
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative hidden lg:block lg:col-span-4 min-h-[210px] bg-[#0D0D0D] border-l border-white/12">
                <Image
                  src="/images/hero-arena.webp"
                  alt="Nexgen Box Cricket morning turf session arena"
                  fill
                  sizes="33vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#262626] via-[#262626]/40 to-transparent" />
                <div className="absolute bottom-4 right-4 rounded bg-[#0D0D0D]/90 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-[#F5F5F5]">
                  Auto-applied for 9 AM – 3 PM starts
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================ */}
        {/* MAIN TWO-COLUMN BOOKING WORKSPACE (65% LEFT / 35% STICKY)   */}
        {/* ============================================================ */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT 65% */}
          <div className="lg:col-span-8 space-y-8">
            {/* C. 01 — CHOOSE YOUR TURF */}
            <section className="rounded-xl border border-white/12 bg-[#141414] p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-white/12 pb-4 gap-2">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                    01 — CHOOSE YOUR TURF
                  </h2>
                  <p className="text-xs text-[#A3A3A3] mt-0.5">
                    Select Big Turf (Turf 1) or Small Turf (Turf 2). Off-peak rates
                    highlight for{" "}
                    <span className="text-[#F5F5F5] font-semibold">
                      {isWeekendSelected
                        ? "Weekend (Sat–Sun)"
                        : "Weekday (Mon–Fri)"}
                    </span>
                    .
                  </p>
                </div>
                {selectedTurf && (
                  <span className="inline-flex items-center gap-1.5 rounded bg-[#D4FF3A]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#D4FF3A] border border-[#D4FF3A]/45 w-fit">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    {selectedTurf.name} — {selectedTurf.code}
                  </span>
                )}
              </div>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                {TURFS.map((turf) => {
                  const isSelected = selectedTurfId === turf.id;
                  const activeDateRate = isWeekendSelected
                    ? turf.hourlyRates.weekendOffPeak
                    : turf.hourlyRates.weekdayOffPeak;

                  return (
                    <div
                      key={turf.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleTurfSelect(turf.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleTurfSelect(turf.id);
                        }
                      }}
                      className={`group cursor-pointer rounded-xl border p-5 transition-all duration-150 flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-[#D4FF3A] ${
                        isSelected
                          ? "border-2 border-[#D4FF3A] bg-[#262626]"
                          : "border-white/12 bg-[#262626]/70 hover:border-white/30"
                      }`}
                    >
                      <div>
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#0D0D0D]">
                          <Image
                            src={turf.image}
                            alt={turf.imageAlt}
                            fill
                            sizes="(max-width: 768px) 100vw, 35vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div className="absolute top-2.5 left-2.5 rounded bg-[#0D0D0D]/90 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#D4FF3A] border border-[#D4FF3A]/35">
                            {turf.code}
                          </div>
                          {isSelected && (
                            <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded bg-[#D4FF3A] px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#111111]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              Selected
                            </div>
                          )}
                        </div>

                        <div className="mt-4">
                          <h3 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                            {turf.name.toUpperCase()} — {turf.code}
                          </h3>
                          <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                            {turf.description}
                          </p>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 text-xs rounded-lg bg-[#0D0D0D] p-3 border border-white/10">
                          <div>
                            <span className="text-[#A3A3A3] block text-[11px]">
                              Format
                            </span>
                            <span className="font-semibold text-[#F5F5F5]">
                              {turf.capacityLabel}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#A3A3A3] block text-[11px]">
                              Surface
                            </span>
                            <span className="font-semibold text-[#F5F5F5]">
                              {turf.surfaceType}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {turf.facilities.map((fac) => (
                            <span
                              key={fac}
                              className="rounded bg-[#0D0D0D] px-2 py-0.5 text-[11px] text-[#A3A3A3] border border-white/10"
                            >
                              {fac}
                            </span>
                          ))}
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                          <div
                            className={`rounded p-2 transition-colors ${
                              !isWeekendSelected
                                ? "bg-[#262626] border border-[#D4FF3A]/45"
                                : "opacity-65"
                            }`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                              Weekday Day
                            </span>
                            <span className="font-display text-xl font-extrabold text-[#F5F5F5]">
                              ₹{turf.hourlyRates.weekdayOffPeak}
                              <span className="text-[11px] font-sans font-normal text-[#A3A3A3]">
                                /hr
                              </span>
                            </span>
                          </div>
                          <div
                            className={`rounded p-2 transition-colors ${
                              isWeekendSelected
                                ? "bg-[#262626] border border-[#D4FF3A]/45"
                                : "opacity-65"
                            }`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                              Weekend Day
                            </span>
                            <span className="font-display text-xl font-extrabold text-[#F5F5F5]">
                              ₹{turf.hourlyRates.weekendOffPeak}
                              <span className="text-[11px] font-sans font-normal text-[#A3A3A3]">
                                /hr
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-white/12 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                            {isWeekendSelected ? "Weekend Off-Peak" : "Weekday Off-Peak"}
                          </span>
                          <span className="font-display text-2xl font-extrabold text-[#D4FF3A] tabular-nums">
                            ₹{activeDateRate}
                            <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                              /hour
                            </span>
                          </span>
                        </div>

                        <span
                          className={`rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                            isSelected
                              ? "bg-[#D4FF3A] text-[#111111]"
                              : "bg-[#0D0D0D] text-[#F5F5F5] border border-white/20 group-hover:border-[#D4FF3A] group-hover:text-[#D4FF3A]"
                          }`}
                        >
                          {isSelected ? "Turf Selected" : "Select Turf"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* D. 02 — PICK YOUR MATCH TIME (Date, Duration, Slots) */}
            <section className="rounded-xl border border-white/12 bg-[#141414] p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-white/12 pb-4 gap-2">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                    02 — PICK YOUR MATCH TIME
                  </h2>
                  <p className="text-xs text-[#A3A3A3] mt-0.5">
                    Select a date, match duration, and open hourly slot from 6 AM
                    to 12 AM.
                  </p>
                </div>
                <span
                  className={`rounded px-3 py-1 text-[11px] font-bold uppercase tracking-wider border w-fit ${
                    isWeekendSelected
                      ? "bg-[#D4FF3A]/15 border-[#D4FF3A]/45 text-[#D4FF3A]"
                      : "bg-[#262626] border-white/15 text-[#F5F5F5]"
                  }`}
                >
                  {isWeekendSelected
                    ? "Weekend Pricing (Sat–Sun)"
                    : "Weekday Pricing (Mon–Fri)"}
                </span>
              </div>

              {/* Date Picker Strip */}
              <div className="mt-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                    <Calendar className="h-4 w-4 text-[#D4FF3A]" />
                    <span>Match Date — {activeDateLabel}</span>
                  </div>

                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#D4FF3A] hover:border-[#D4FF3A] transition-colors">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Open Calendar</span>
                    <input
                      type="date"
                      aria-label="Choose future match date"
                      min={days[0]?.iso}
                      value={activeDateIso}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleDateSelect(e.target.value);
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-2">
                  {days.length === 0
                    ? Array.from({ length: 7 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="h-[82px] min-w-[72px] rounded-lg border border-white/10 bg-[#262626]"
                          aria-hidden="true"
                        />
                      ))
                    : days.slice(0, 14).map((d) => {
                        const isSelected = d.iso === activeDateIso;
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            onClick={() => handleDateSelect(d.iso)}
                            className={`flex min-w-[74px] shrink-0 flex-col items-center justify-center rounded-lg p-2.5 transition-colors ${
                              isSelected
                                ? "bg-[#D4FF3A] text-[#111111] font-bold"
                                : "bg-[#262626] text-[#F5F5F5] border border-white/12 hover:border-white/30"
                            }`}
                          >
                            <span
                              className={`text-[10px] uppercase font-semibold ${
                                isSelected ? "text-[#111111]" : "text-[#A3A3A3]"
                              }`}
                            >
                              {d.dayShort}
                            </span>
                            <span className="font-display text-2xl font-extrabold leading-none mt-1 tabular-nums">
                              {d.dateNum}
                            </span>
                            <span
                              className={`text-[10px] uppercase font-medium mt-1 ${
                                isSelected ? "text-[#111111]" : "text-[#A3A3A3]"
                              }`}
                            >
                              {d.monthShort}
                            </span>
                          </button>
                        );
                      })}
                </div>
              </div>

              {/* Duration Selector */}
              <div className="mt-7 pt-6 border-t border-white/12">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                    <Clock className="h-4 w-4 text-[#D4FF3A]" />
                    <span>Booking Duration</span>
                  </div>
                  {morningOffer.isActive && (
                    <span className="text-[11px] text-[#D4FF3A]">
                      9 AM – 3 PM starts include 2 hours play at the 1-hour rate
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 max-w-lg">
                  {(selectedTurf?.allowedDurationsMinutes ?? [60, 90, 120]).map(
                    (mins) => {
                      const isSelected = durationMinutes === mins;
                      const label =
                        mins === 60
                          ? "1 Hour"
                          : mins === 90
                          ? "1.5 Hours"
                          : "2 Hours";
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => handleDurationChange(mins)}
                          className={`rounded-lg py-3 px-3 text-center transition-colors ${
                            isSelected
                              ? "bg-[#D4FF3A] text-[#111111] font-bold"
                              : "bg-[#262626] text-[#F5F5F5] border border-white/12 hover:border-white/30"
                          }`}
                        >
                          <span className="block font-display text-lg font-bold">
                            {label}
                          </span>
                          <span
                            className={`block text-[10px] uppercase mt-0.5 ${
                              isSelected ? "text-[#111111]" : "text-[#A3A3A3]"
                            }`}
                          >
                            {mins} mins
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Hourly Slot Grid (6 AM – 12 AM) */}
              <div className="mt-7 pt-6 border-t border-white/12">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                    <Clock className="h-4 w-4 text-[#D4FF3A]" />
                    <span>Hourly Time Slots (6:00 AM – 12:00 AM)</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#A3A3A3]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D4FF3A]" />
                      Selected
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#3A3A3A] border border-white/15" />
                      Booked (Unavailable)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sun className="h-3 w-3 text-[#D4FF3A]" />
                      Morning Offer
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Moon className="h-3 w-3 text-[#A3A3A3]" />
                      Peak / Night
                    </span>
                  </div>
                </div>

                {/* Supabase Live Slot Status Bar */}
                <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-[#0D0D0D] px-3.5 py-2.5 border border-white/10 text-xs">
                  <div className="flex items-center gap-2 text-[#A3A3A3]">
                    <Database className="h-3.5 w-3.5 text-[#D4FF3A]" />
                    {!selectedTurf ? (
                      <span>Select a turf above to load booked slots for {activeDateLabel}.</span>
                    ) : !supabaseEnabled ? (
                      <span>
                        Supabase slot storage ready — add{" "}
                        <code className="text-[#F5F5F5]">NEXT_PUBLIC_SUPABASE_URL</code> &amp;{" "}
                        <code className="text-[#F5F5F5]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                        in <code className="text-[#F5F5F5]">.env.local</code> to activate live slot blocking.
                      </span>
                    ) : loadingSlots ? (
                      <span>Checking booked slots for {selectedTurf.name}...</span>
                    ) : slotSyncError ? (
                      <span className="text-red-400">
                        Could not sync slots ({slotSyncError}).
                      </span>
                    ) : (
                      <span>
                        Synced with Supabase for {selectedTurf.name} on {activeDateLabel} •{" "}
                        <strong className="text-[#F5F5F5]">
                          {effectiveBookedHours.length} booked hour(s)
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {SLOT_START_HOURS.map((hr) => {
                    const isSelected = selectedStartHour === hr;
                    const isMorningSlot =
                      hr >= morningOffer.startHour24 &&
                      hr < morningOffer.endHour24;
                    const timeBand = getTimeBandForHour(hr);

                    const effectiveMinsIfChosen = isMorningSlot
                      ? morningOffer.playingDurationMinutes
                      : durationMinutes;

                    const exceedsClosing =
                      hr * 60 + effectiveMinsIfChosen >
                      PRICING_CONFIG.closingHour24 * 60;

                    const overlapsBooked =
                      selectedTurf !== null &&
                      checkSlotOverlapsBooked(hr, effectiveMinsIfChosen);

                    const isHourDirectlyBooked =
                      effectiveBookedHours.includes(hr);
                    const disabled = exceedsClosing || overlapsBooked;

                    let badge = "Off-Peak";
                    if (isHourDirectlyBooked) {
                      badge = "Booked";
                    } else if (overlapsBooked) {
                      badge = "Overlap Booked";
                    } else if (exceedsClosing) {
                      badge = "Past Closing";
                    } else if (isSelected) {
                      badge = isMorningSlot ? "2 Hrs • Offer" : "Selected";
                    } else if (isMorningSlot) {
                      badge = "1 Hr = 2 Hrs";
                    } else if (timeBand === "peak") {
                      badge = "Peak";
                    } else if (timeBand === "night") {
                      badge = "Night";
                    }

                    return (
                      <button
                        key={hr}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedStartHour(hr);
                          setSubmitError(null);
                        }}
                        className={`rounded-lg py-3 px-2.5 text-left transition-colors ${
                          overlapsBooked
                            ? "bg-[#1A1A1A] text-white/30 border border-white/5 cursor-not-allowed line-through"
                            : exceedsClosing
                            ? "bg-white/5 text-white/25 border border-white/5 cursor-not-allowed"
                            : isSelected
                            ? "bg-[#D4FF3A] text-[#111111] font-bold"
                            : isMorningSlot
                            ? "bg-[#262626] text-[#F5F5F5] border border-[#D4FF3A]/40 hover:border-[#D4FF3A]"
                            : "bg-[#262626] text-[#F5F5F5] border border-white/12 hover:border-white/40"
                        }`}
                      >
                        <span className="block text-xs font-semibold tabular-nums">
                          {formatHour12(hr)}
                        </span>
                        <span
                          className={`mt-1 block text-[10px] uppercase tracking-wider ${
                            overlapsBooked || exceedsClosing
                              ? "text-white/30"
                              : isSelected
                              ? "text-[#111111] font-bold"
                              : isMorningSlot
                              ? "text-[#D4FF3A]"
                              : "text-[#A3A3A3]"
                          }`}
                        >
                          {badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-[#0D0D0D] p-3.5 text-xs text-[#A3A3A3] border border-white/10">
                  <Info className="h-4 w-4 text-[#D4FF3A] shrink-0 mt-0.5" />
                  <span>
                    Booked hours are greyed out and unselectable. Bookings are
                    officially confirmed after Nexgen verifies your WhatsApp
                    request and advance confirmation.
                  </span>
                </div>
              </div>
            </section>

            {/* E. 03 — WHO'S PLAYING? */}
            <section className="rounded-xl border border-white/12 bg-[#141414] p-5 sm:p-8">
              <div className="border-b border-white/12 pb-4">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                  03 — WHO&apos;S PLAYING?
                </h2>
                <p className="text-xs text-[#A3A3A3] mt-0.5">
                  Enter captain details to reserve your slot and build the WhatsApp
                  confirmation message.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="bk-cust-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
                  >
                    Captain / Customer Name{" "}
                    <span className="text-[#D4FF3A]">*</span>
                  </label>
                  <div className="relative mt-1.5">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-[#A3A3A3]" />
                    <input
                      id="bk-cust-name"
                      type="text"
                      value={customerName}
                      onBlur={() =>
                        setTouchedFields((prev) => ({ ...prev, name: true }))
                      }
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className={`w-full rounded-lg border bg-[#262626] py-2.5 pl-10 pr-4 text-sm text-[#F5F5F5] placeholder:text-white/30 focus:border-[#D4FF3A] focus:outline-none ${
                        touchedFields.name && !isNameValid
                          ? "border-red-400"
                          : "border-white/12"
                      }`}
                    />
                  </div>
                  {touchedFields.name && !isNameValid && (
                    <span className="text-[11px] text-red-400 mt-1 block">
                      Please enter at least 2 characters for your name.
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="bk-cust-phone"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
                  >
                    Mobile / WhatsApp Number{" "}
                    <span className="text-[#D4FF3A]">*</span>
                  </label>
                  <div className="relative mt-1.5">
                    <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#A3A3A3]" />
                    <input
                      id="bk-cust-phone"
                      type="tel"
                      value={customerPhone}
                      onBlur={() =>
                        setTouchedFields((prev) => ({ ...prev, phone: true }))
                      }
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="e.g. +91 6303-423885"
                      className={`w-full rounded-lg border bg-[#262626] py-2.5 pl-10 pr-4 text-sm text-[#F5F5F5] placeholder:text-white/30 focus:border-[#D4FF3A] focus:outline-none ${
                        touchedFields.phone && !isPhoneValid
                          ? "border-red-400"
                          : "border-white/12"
                      }`}
                    />
                  </div>
                  {touchedFields.phone && !isPhoneValid && (
                    <span className="text-[11px] text-red-400 mt-1 block">
                      Please enter a valid 10-digit mobile number.
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="bk-cust-players"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
                  >
                    Number of Players{" "}
                    <span className="text-white/40">(Optional)</span>
                  </label>
                  <div className="relative mt-1.5">
                    <Users className="absolute left-3.5 top-3 h-4 w-4 text-[#A3A3A3]" />
                    <input
                      id="bk-cust-players"
                      type="text"
                      value={playerCount}
                      onChange={(e) => setPlayerCount(e.target.value)}
                      placeholder="e.g. 12 players (6v6)"
                      className="w-full rounded-lg border border-white/12 bg-[#262626] py-2.5 pl-10 pr-4 text-sm text-[#F5F5F5] placeholder:text-white/30 focus:border-[#D4FF3A] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="bk-cust-notes"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
                  >
                    Special Requests{" "}
                    <span className="text-white/40">(Optional)</span>
                  </label>
                  <input
                    id="bk-cust-notes"
                    type="text"
                    value={specialRequests}
                    onChange={(e) => setSpecialRequests(e.target.value)}
                    placeholder="e.g. Tennis ball match, corporate game"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#262626] py-2.5 px-4 text-sm text-[#F5F5F5] placeholder:text-white/30 focus:border-[#D4FF3A] focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Full Rate Table & Rules Block */}
            <RateTableAndRules compact />
          </div>

          {/* ============================================================ */}
          {/* F. STICKY RIGHT BOOKING SUMMARY PANEL (35% DESKTOP)          */}
          {/* ============================================================ */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-xl border border-white/15 bg-[#262626] p-6">
              <div className="flex items-center justify-between border-b border-white/12 pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4FF3A]">
                    BOOKING SUMMARY
                  </span>
                  <h3 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5] mt-0.5">
                    Slot Breakdown
                  </h3>
                </div>
                {quote?.isMorningOfferEligible && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#D4FF3A] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
                    <Sparkles className="h-3 w-3" />
                    MORNING OFFER
                  </span>
                )}
              </div>

              {/* Selected Turf Badge */}
              <div className="mt-5 rounded-lg bg-[#0D0D0D] p-3.5 border border-white/10">
                {selectedTurf ? (
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-[#262626]">
                      <Image
                        src={selectedTurf.image}
                        alt={selectedTurf.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-bold text-[#F5F5F5] truncate">
                          {selectedTurf.name}
                        </span>
                        <span className="rounded bg-[#D4FF3A] px-2 py-0.5 text-[10px] font-extrabold text-[#111111]">
                          {selectedTurf.code}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#A3A3A3] block mt-0.5">
                        {isWeekendSelected
                          ? `Weekend Off-Peak: ₹${selectedTurf.hourlyRates.weekendOffPeak}/hr`
                          : `Weekday Off-Peak: ₹${selectedTurf.hourlyRates.weekdayOffPeak}/hr`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <span className="text-xs font-semibold text-[#D4FF3A] block">
                      No Turf Selected Yet
                    </span>
                    <span className="text-[11px] text-[#A3A3A3]">
                      Select Big Turf (Turf 1) or Small Turf (Turf 2) in Step 01.
                    </span>
                  </div>
                )}
              </div>

              {/* Ledger */}
              <dl className="mt-5 space-y-3 text-xs sm:text-sm">
                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Selected Date</dt>
                  <dd className="font-semibold text-[#F5F5F5] text-right">
                    {activeDateLabel}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Rate Band</dt>
                  <dd className="font-semibold text-[#F5F5F5] text-right">
                    {quote
                      ? `${isWeekendSelected ? "Weekend" : "Weekday"} • ${
                          quote.timeBand === "off_peak"
                            ? "Off-Peak"
                            : quote.timeBand === "peak"
                            ? "Peak"
                            : "Night"
                        }`
                      : isWeekendSelected
                      ? "Weekend Rate"
                      : "Weekday Rate"}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Starting Time</dt>
                  <dd className="font-semibold text-[#F5F5F5] tabular-nums text-right">
                    {selectedStartHour !== null
                      ? formatHour12(selectedStartHour)
                      : "Select slot"}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Calculated End Time</dt>
                  <dd className="font-semibold text-[#F5F5F5] tabular-nums text-right">
                    {quote ? quote.endTimeFormatted : "—"}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Playing Duration</dt>
                  <dd className="font-semibold text-[#F5F5F5] text-right">
                    {quote ? (
                      <span>
                        {quote.effectivePlayingLabel}
                        {quote.isMorningOfferEligible && (
                          <span className="ml-1.5 text-[11px] text-[#D4FF3A]">
                            (2 hrs play!)
                          </span>
                        )}
                      </span>
                    ) : (
                      `${
                        durationMinutes === 60
                          ? "1 Hour"
                          : durationMinutes === 90
                          ? "1.5 Hours"
                          : "2 Hours"
                      }`
                    )}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Hourly Rate</dt>
                  <dd className="font-semibold text-[#F5F5F5] tabular-nums text-right">
                    {quote
                      ? `₹${quote.hourlyRate}/hour`
                      : selectedTurf
                      ? `₹${
                          isWeekendSelected
                            ? selectedTurf.hourlyRates.weekendOffPeak
                            : selectedTurf.hourlyRates.weekdayOffPeak
                        }/hour`
                      : "—"}
                  </dd>
                </div>

                {quote?.isMorningOfferEligible && (
                  <div className="rounded-lg border border-[#D4FF3A]/45 bg-[#0D0D0D] p-3 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#D4FF3A]">
                      <span>MORNING OFFER APPLIED</span>
                      <span>-₹{quote.savingsAmount}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#A3A3A3]">
                      Book 1 Hr, Play 2 Hrs (9 AM–3 PM). Normal 2-hr price ₹
                      {quote.normalPrice} reduced to 1-hr rate ₹
                      {quote.estimatedTotal}.
                    </p>
                  </div>
                )}

                {quote?.isPlaceholderRate && quote.rateNotice && (
                  <div className="rounded-lg border border-white/15 bg-[#0D0D0D] p-3 text-xs text-[#A3A3A3]">
                    <span className="font-bold text-[#F5F5F5] block">
                      Placeholder Peak/Night Rate
                    </span>
                    <p className="mt-1 text-[11px] leading-relaxed">
                      {quote.rateNotice}
                    </p>
                  </div>
                )}

                <div className="border-t border-white/12 pt-4 flex items-baseline justify-between gap-4">
                  <div>
                    <span className="font-bold text-base text-[#F5F5F5] block">
                      Estimated Total
                    </span>
                    <span className="text-[11px] text-[#A3A3A3] block">
                      {quote?.isPlaceholderRate
                        ? "Estimated placeholder • confirm via WhatsApp"
                        : "Pay at venue upon arrival"}
                    </span>
                  </div>
                  <span className="font-display text-3xl sm:text-4xl font-extrabold text-[#D4FF3A] tabular-nums text-right">
                    {quote ? `₹${quote.estimatedTotal}` : "₹0"}
                  </span>
                </div>
              </dl>

              {submitError && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-400/40 bg-red-500/10 p-3 text-xs text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="mt-6">
                <button
                  type="button"
                  disabled={!isFormComplete || isSubmitting}
                  onClick={handleRequestBooking}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg py-4 px-4 text-xs font-bold uppercase tracking-wider transition-colors ${
                    isFormComplete && !isSubmitting
                      ? "bg-[#D4FF3A] text-[#111111] hover:bg-[#C0EB28] cursor-pointer"
                      : "bg-[#0D0D0D] text-white/40 border border-white/12 cursor-not-allowed"
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {isSubmitting
                      ? "RESERVING SLOT..."
                      : "CONFIRM & OPEN WHATSAPP"}
                  </span>
                </button>

                {!isFormComplete && missingRequirements.length > 0 && (
                  <p className="mt-2.5 text-[11px] text-[#A3A3A3] text-center">
                    Remaining: {missingRequirements.join(" • ")}
                  </p>
                )}

                <p className="mt-3 text-center text-[11px] text-[#A3A3A3] leading-relaxed">
                  Opens WhatsApp with your turf, date, time, and name prefilled.
                  Booking finalizes after Nexgen confirms your request.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/12 bg-[#262626] p-5 text-xs text-[#A3A3A3]">
              <span className="font-bold uppercase tracking-wider text-[#F5F5F5] block mb-1.5">
                Direct Venue Desk
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`tel:${BUSINESS_CONTACT.phoneRaw}`}
                  className="font-bold text-[#D4FF3A] hover:underline"
                >
                  {BUSINESS_CONTACT.phoneDisplay}
                </a>
                <a
                  href={BUSINESS_CONTACT.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#A3A3A3] hover:text-[#F5F5F5]"
                >
                  <span>Directions</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </aside>
        </div>

        {/* ============================================================ */}
        {/* 4. HOW BOOKING WORKS & CONTACT STRIP                         */}
        {/* ============================================================ */}
        <section className="mt-12 rounded-xl border border-white/12 bg-[#141414] p-6 sm:p-10">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
              TRANSPARENT RESERVATION PROCESS
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
              HOW BOOKING WORKS
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                1
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Select Turf &amp; Open Slot
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Pick Big Turf or Small Turf, date, duration, and any unbooked
                hour between 6 AM and 12 AM.
              </p>
            </div>

            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                2
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Enter Contact Details
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Add your name and WhatsApp mobile number so the venue team can
                confirm quickly.
              </p>
            </div>

            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                3
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Send via WhatsApp
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Confirm stores your slot request and opens a prefilled WhatsApp
                chat with your details.
              </p>
            </div>

            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                4
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Nexgen Acknowledges
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Our team verifies advance &amp; schedule and confirms your final
                slot on WhatsApp.
              </p>
            </div>
          </div>

          <div className="mt-7 pt-6 border-t border-white/12 flex flex-wrap items-center justify-between text-xs text-[#A3A3A3] gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <span className="flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-[#D4FF3A]" />
                <a
                  href={`tel:${BUSINESS_CONTACT.phoneRaw}`}
                  className="text-[#F5F5F5] hover:text-[#D4FF3A]"
                >
                  {BUSINESS_CONTACT.phoneDisplay}
                </a>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="font-bold text-[#D4FF3A]">@</span>
                <a
                  href={`mailto:${BUSINESS_CONTACT.email}`}
                  className="text-[#F5F5F5] hover:text-[#D4FF3A]"
                >
                  {BUSINESS_CONTACT.email}
                </a>
              </span>
              <Link
                href="/#contact"
                className="text-[#F5F5F5] underline underline-offset-4 hover:text-[#D4FF3A]"
              >
                Contact Nexgen
              </Link>
            </div>

            <a
              href={BUSINESS_CONTACT.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#D4FF3A] font-semibold hover:underline"
            >
              <MapPin className="h-4 w-4" />
              <span>Google Maps Directions</span>
            </a>
          </div>
        </section>

        {/* Post-Handoff Instruction Modal */}
        {showHandoffModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="max-w-md w-full rounded-xl border border-[#D4FF3A]/45 bg-[#262626] p-6 shadow-2xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D4FF3A]/20 text-[#D4FF3A] border border-[#D4FF3A]">
                <MessageCircle className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                Send Your WhatsApp Request
              </h3>
              <p className="mt-1 text-xs font-mono text-[#D4FF3A]">
                Reference: #{generatedRefId}
              </p>

              <div className="mt-4 rounded-lg bg-[#0D0D0D] p-4 text-xs text-[#A3A3A3] text-left space-y-2 border border-white/10">
                <p className="font-semibold text-[#F5F5F5]">
                  {savedToSupabase
                    ? "Slot request recorded — confirmation pending:"
                    : "WhatsApp request prepared — confirmation pending:"}
                </p>
                <p>
                  1. Review the prefilled message in your opened WhatsApp chat
                  and tap <strong>Send</strong>.
                </p>
                <p>
                  2. Wait for the Nexgen team to confirm availability and
                  advance details before kickoff.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowHandoffModal(false)}
                className="mt-5 w-full rounded-lg bg-[#D4FF3A] py-3 text-xs font-bold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </main>

      {/* MOBILE STICKY BOTTOM BAR */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-[#0D0D0D]/95 backdrop-blur-md border-t border-white/15 px-4 py-3 lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs text-[#F5F5F5] truncate">
                {selectedTurf
                  ? `${selectedTurf.name} (${selectedTurf.code})`
                  : "Select Turf"}
              </span>
              {quote?.isMorningOfferEligible && (
                <span className="rounded bg-[#D4FF3A] px-1.5 py-0.5 text-[9px] font-extrabold text-[#111111]">
                  2 HRS
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-display text-2xl font-extrabold text-[#D4FF3A] tabular-nums">
                {quote ? `₹${quote.estimatedTotal}` : "₹0"}
              </span>
              {quote && (
                <span className="text-[10px] text-[#A3A3A3] truncate">
                  {quote.effectivePlayingLabel}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!isFormComplete || isSubmitting}
            onClick={handleRequestBooking}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg py-3 px-4 text-xs font-bold uppercase tracking-wider transition-colors ${
              isFormComplete && !isSubmitting
                ? "bg-[#D4FF3A] text-[#111111] hover:bg-[#C0EB28]"
                : "bg-[#262626] text-white/40 border border-white/12 cursor-not-allowed"
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            <span>{isSubmitting ? "Saving..." : "Book Now"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
