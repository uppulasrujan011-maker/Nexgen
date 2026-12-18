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
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  Info,
  KeyRound,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { Footer } from "@/components/layout/Footer";
import { TURFS } from "@/lib/config/site-data";
import {
  BOOKING_DURATION_OPTIONS,
  BOOKING_RULES,
  calculateBookingQuote,
  formatDurationLabel,
  formatHour12,
  formatTime12FromMinutes,
  getDayRateTypeFromIso,
  isOfferActiveForBooking,
} from "@/lib/config/pricing";
import {
  fetchSlotAvailability,
  isSupabaseConfigured,
  submitBookingRequest,
} from "@/lib/supabase/client";
import { DEFAULT_PUBLIC_WEBSITE_CONFIG } from "@/lib/supabase/site-config";
import { buildWhatsAppBookingRequestUrl } from "@/lib/whatsapp/links";
import type { PublicWebsiteConfig, TurfId } from "@/types/domain";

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

function buildOperatingHalfHourSlots(openHr: number, closeHr: number): number[] {
  const safeOpen = Math.max(0, Math.min(22, openHr));
  const safeClose = Math.max(safeOpen + 1, Math.min(24, closeHr));
  const totalSlots = (safeClose - safeOpen) * 2;
  return Array.from({ length: totalSlots }, (_, idx) => safeOpen * 60 + idx * 30);
}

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

const emptySubscribe = () => () => {};

/* ------------------------------------------------------------------ */
/*  BookingPageClient                                                 */
/* ------------------------------------------------------------------ */

export function BookingPageClient({
  initialConfig = DEFAULT_PUBLIC_WEBSITE_CONFIG,
  razorpayConfigured = false,
}: {
  initialConfig?: PublicWebsiteConfig;
  razorpayConfigured?: boolean;
}) {
  const { settings, turfs: configTurfs, offers: liveOffers } = initialConfig;
  const isBookingSuspended =
    settings.siteStatus === "closed" || !settings.bookingEnabled;

  const mergedTurfs = useMemo(() => {
    return TURFS.map((baseTurf) => {
      const dbTurf = configTurfs.find((t) => t.id === baseTurf.id);
      return {
        ...baseTurf,
        name: dbTurf?.name ?? baseTurf.name,
        code: dbTurf?.code ?? baseTurf.code,
        description: dbTurf?.description ?? baseTurf.description,
        capacityLabel: dbTurf?.capacityLabel ?? baseTurf.capacityLabel,
        surfaceType: dbTurf?.surfaceType ?? baseTurf.surfaceType,
        isMaintenanceMode: dbTurf?.isMaintenance ?? baseTurf.isMaintenanceMode,
        maintenanceNote: dbTurf?.maintenanceNote ?? "",
        allowedDurationsMinutes:
          dbTurf?.allowedDurationsMinutes ?? baseTurf.allowedDurationsMinutes,
        weekdayRate: dbTurf?.weekdayRate ?? baseTurf.hourlyRates.weekdayOffPeak,
        weekendRate: dbTurf?.weekendRate ?? baseTurf.hourlyRates.weekendOffPeak,
        dbConfig: dbTurf,
      };
    });
  }, [configTurfs]);

  const slotStartMinutes = useMemo(
    () =>
      buildOperatingHalfHourSlots(settings.openingHour24, settings.closingHour24),
    [settings.openingHour24, settings.closingHour24]
  );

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
  const [dateCleared, setDateCleared] = useState<boolean>(false);
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [selectedStartMinute, setSelectedStartMinute] = useState<number | null>(
    null
  );

  // Live active 30-minute slot locks from shared database (reserved + pending + confirmed)
  const [reservedMinutes, setReservedMinutes] = useState<number[]>([]);
  const [blockedMinutes, setBlockedMinutes] = useState<number[]>([]);
  const [pendingMinutes, setPendingMinutes] = useState<number[]>([]);
  const [confirmedMinutes, setConfirmedMinutes] = useState<number[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [slotSyncError, setSlotSyncError] = useState<string | null>(null);
  const [durationNotice, setDurationNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isReleasingHold, setIsReleasingHold] = useState<boolean>(false);

  // Customer details + Honeypot spam trap
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [playerCount, setPlayerCount] = useState<string>("");
  const [specialRequests, setSpecialRequests] = useState<string>("");
  const [honeypotWebsite, setHoneypotWebsite] = useState<string>("");
  const [touchedFields, setTouchedFields] = useState<{
    name: boolean;
    phone: boolean;
  }>({ name: false, phone: false });

  // Saved 10-Min Reservation & Payment Prep Modal + Manage My Booking persistence
  const [showHandoffModal, setShowHandoffModal] = useState<boolean>(false);
  const [generatedRefId, setGeneratedRefId] = useState<string>("");
  const [savedWhatsAppUrl, setSavedWhatsAppUrl] = useState<string>("");
  const [copiedManageUrl, setCopiedManageUrl] = useState<boolean>(false);
  const [reservationRemainingSec, setReservationRemainingSec] = useState<number | null>(null);
  const [submittedBooking, setSubmittedBooking] = useState<{
    referenceId: string;
    turfName: string;
    dateLabel: string;
    startTime: string;
    endTime: string;
    playingDurationLabel: string;
    estimatedTotal: number;
    advancePercent: number;
    advanceAmount: number;
    remainingAmount: number;
    reservationExpiresAt: string | null;
    status: string;
    managementToken: string;
    managementUrl: string;
  } | null>(null);

  const supabaseEnabled = isClient && isSupabaseConfigured();

  const activeDateIso = dateCleared ? "" : selectedDateIso || (days[0]?.iso ?? "");
  const todayIso = days[0]?.iso ?? "";
  const isTodaySelected = Boolean(todayIso && activeDateIso === todayIso);
  const currentKolkataMinutes = useMemo(
    () => (isClient ? getCurrentKolkataMinutes() : 0),
    [isClient]
  );
  const activeDayOption = activeDateIso
    ? days.find((d) => d.iso === activeDateIso)
    : undefined;
  const activeDateLabel = !activeDateIso
    ? "No Date Selected"
    : activeDayOption?.fullLabel ?? formatCustomDateLabel(activeDateIso);
  const activeDayRateType = activeDateIso
    ? getDayRateTypeFromIso(activeDateIso)
    : "weekday";
  const isWeekendSelected = Boolean(
    activeDateIso && activeDayRateType === "weekend"
  );

  const selectedTurf =
    mergedTurfs.find((t) => t.id === selectedTurfId) ?? null;

  const validActiveOffers = useMemo(() => {
    return liveOffers.filter((offer) => {
      if (!offer.isActive) return false;
      if (activeDateIso) {
        if (offer.startDate && activeDateIso < offer.startDate) return false;
        if (offer.expiryDate && activeDateIso > offer.expiryDate) return false;
      }
      return true;
    });
  }, [liveOffers, activeDateIso]);

  const featuredMorningOffer = useMemo(
    () => validActiveOffers[0] ?? null,
    [validActiveOffers]
  );

  // Fetch active (Pending + Booked/Confirmed) slot hours independently per turf & date
  useEffect(() => {
    if (!selectedTurfId || !activeDateIso || !supabaseEnabled) return;

    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (!cancelled) {
        setLoadingSlots(true);
        setSlotSyncError(null);
      }
    });

    fetchSlotAvailability(selectedTurfId, activeDateIso).then((res) => {
      if (cancelled) return;
      setLoadingSlots(false);
      if (res.error) {
        setSlotSyncError(res.error);
        setReservedMinutes([]);
        setBlockedMinutes([]);
        setPendingMinutes([]);
        setConfirmedMinutes([]);
      } else {
        setReservedMinutes(res.reservedMinutes);
        setBlockedMinutes(res.blockedMinutes);
        setPendingMinutes(res.pendingMinutes);
        setConfirmedMinutes(res.confirmedMinutes);
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [selectedTurfId, activeDateIso, supabaseEnabled]);

  useEffect(() => {
    const expiresIso = submittedBooking?.reservationExpiresAt;
    if (!expiresIso || submittedBooking?.status !== "reserved") {
      return;
    }

    const updateTick = () => {
      const diffSec = Math.max(
        0,
        Math.ceil((Date.parse(expiresIso) - Date.now()) / 1000)
      );
      setReservationRemainingSec(diffSec);
      if (diffSec === 0 && selectedTurfId && activeDateIso && supabaseEnabled) {
        fetchSlotAvailability(selectedTurfId, activeDateIso).then((res) => {
          if (!res.error) {
            setReservedMinutes(res.reservedMinutes);
            setBlockedMinutes(res.blockedMinutes);
            setPendingMinutes(res.pendingMinutes);
            setConfirmedMinutes(res.confirmedMinutes);
          }
        });
      }
    };

    const raf = requestAnimationFrame(updateTick);
    const interval = setInterval(updateTick, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
    };
  }, [
    submittedBooking?.reservationExpiresAt,
    submittedBooking?.status,
    selectedTurfId,
    activeDateIso,
    supabaseEnabled,
  ]);

  const effectiveReservedMinutes =
    selectedTurfId && activeDateIso ? reservedMinutes : [];
  const effectiveBlockedMinutes =
    selectedTurfId && activeDateIso ? blockedMinutes : [];
  const effectivePendingMinutes =
    selectedTurfId && activeDateIso ? pendingMinutes : [];
  const effectiveConfirmedMinutes =
    selectedTurfId && activeDateIso ? confirmedMinutes : [];

  const quote = useMemo(() => {
    if (!selectedTurfId || !activeDateIso || selectedStartMinute === null) {
      return null;
    }
    const turfObj = mergedTurfs.find((t) => t.id === selectedTurfId);
    return calculateBookingQuote({
      turfId: selectedTurfId,
      dateIso: activeDateIso,
      startHour24: Math.floor(selectedStartMinute / 60),
      startMinute: selectedStartMinute,
      selectedDurationMinutes: durationMinutes,
      turfConfig: turfObj?.dbConfig,
      offers: liveOffers,
      openingHour24: settings.openingHour24,
      closingHour24: settings.closingHour24,
    });
  }, [
    selectedTurfId,
    activeDateIso,
    selectedStartMinute,
    durationMinutes,
    mergedTurfs,
    liveOffers,
    settings.openingHour24,
    settings.closingHour24,
  ]);

  const getWindowConflict = (
    startMin: number,
    playingMinutes: number
  ): {
    overlapsConfirmed: boolean;
    overlapsPending: boolean;
    isStartConfirmed: boolean;
    isStartPending: boolean;
  } => {
    const halfHoursNeeded = Math.max(1, Math.ceil(playingMinutes / 30));
    let overlapsConfirmed = false;
    let overlapsPending = false;

    for (let offset = 0; offset < halfHoursNeeded; offset++) {
      const slotMin = startMin + offset * 30;
      if (effectiveConfirmedMinutes.includes(slotMin)) overlapsConfirmed = true;
      if (effectivePendingMinutes.includes(slotMin)) overlapsPending = true;
    }

    return {
      overlapsConfirmed,
      overlapsPending,
      isStartConfirmed: effectiveConfirmedMinutes.includes(startMin),
      isStartPending: effectivePendingMinutes.includes(startMin),
    };
  };

  const cleanedDigits = customerPhone.replace(/\D/g, "");
  const isNameValid = customerName.trim().length >= 2;
  const isPhoneValid = cleanedDigits.length >= 10 && cleanedDigits.length <= 15;
  const slotConflictForSelected =
    quote && selectedStartMinute !== null
      ? getWindowConflict(selectedStartMinute, quote.effectivePlayingMinutes)
      : null;

  const isSlotValid = Boolean(
    quote &&
      selectedStartMinute !== null &&
      quote.isValidSlotWindow &&
      !selectedTurf?.isMaintenanceMode &&
      !(isTodaySelected && selectedStartMinute < currentKolkataMinutes) &&
      !slotConflictForSelected?.overlapsConfirmed &&
      !slotConflictForSelected?.overlapsPending
  );

  const isFormComplete = Boolean(
    !isBookingSuspended &&
      selectedTurf &&
      activeDateIso &&
      durationMinutes > 0 &&
      selectedStartMinute !== null &&
      isSlotValid &&
      isNameValid &&
      isPhoneValid
  );

  const missingRequirements = useMemo(() => {
    const items: string[] = [];
    if (isBookingSuspended) items.push("Online booking temporarily disabled");
    if (!selectedTurf) items.push("Choose Big Turf or Small Turf");
    if (!activeDateIso) items.push("Select a match date");
    if (selectedStartMinute === null) items.push("Pick an available slot");
    if (!isNameValid) items.push("Enter your name");
    if (!isPhoneValid) items.push("Enter valid 10-digit mobile");
    return items;
  }, [
    isBookingSuspended,
    selectedTurf,
    activeDateIso,
    selectedStartMinute,
    isNameValid,
    isPhoneValid,
  ]);

  const handleDurationChange = (newDuration: number) => {
    setDurationMinutes(newDuration);
    setSubmitError(null);
    setDurationNotice(null);
    if (selectedStartMinute !== null) {
      const targetTurfId = selectedTurfId ?? "turf-1";
      const turfObj = mergedTurfs.find((t) => t.id === targetTurfId);
      const previewQuote = calculateBookingQuote({
        turfId: targetTurfId,
        dateIso: activeDateIso,
        startHour24: Math.floor(selectedStartMinute / 60),
        startMinute: selectedStartMinute,
        selectedDurationMinutes: newDuration,
        turfConfig: turfObj?.dbConfig,
        offers: liveOffers,
        openingHour24: settings.openingHour24,
        closingHour24: settings.closingHour24,
      });
      const conflict = getWindowConflict(
        selectedStartMinute,
        previewQuote.effectivePlayingMinutes
      );
      if (
        !previewQuote.isValidSlotWindow ||
        conflict.overlapsConfirmed ||
        conflict.overlapsPending
      ) {
        setSelectedStartMinute(null);
        setDurationNotice(
          !previewQuote.isValidSlotWindow
            ? "Your previous starting time was cleared because that duration extends past closing time."
            : "Your previous starting time was cleared because the new duration overlaps a pending or booked slot."
        );
      }
    }
  };

  const handleTurfSelect = (turfId: TurfId) => {
    if (selectedTurfId === turfId) {
      setSelectedTurfId(null);
      setSelectedStartMinute(null);
      setReservedMinutes([]);
      setBlockedMinutes([]);
      setPendingMinutes([]);
      setConfirmedMinutes([]);
      setSlotSyncError(null);
      setDurationNotice(null);
      setSubmitError(null);
      return;
    }

    const nextTurf = mergedTurfs.find((t) => t.id === turfId);
    setSelectedTurfId(turfId);
    setSelectedStartMinute(null);
    setReservedMinutes([]);
    setBlockedMinutes([]);
    setPendingMinutes([]);
    setConfirmedMinutes([]);
    setSlotSyncError(null);
    setDurationNotice(null);
    setSubmitError(null);
    if (
      nextTurf &&
      !nextTurf.allowedDurationsMinutes.includes(durationMinutes)
    ) {
      setDurationMinutes(nextTurf.allowedDurationsMinutes[0] ?? 60);
    }
  };

  const handleDateSelect = (dateIso: string) => {
    setDateCleared(false);
    setSelectedDateIso(dateIso);
    setSelectedStartMinute(null);
    setDurationNotice(null);
    setSubmitError(null);
  };

  const handleClearDate = () => {
    setDateCleared(true);
    setSelectedDateIso("");
    setSelectedStartMinute(null);
    setReservedMinutes([]);
    setBlockedMinutes([]);
    setPendingMinutes([]);
    setConfirmedMinutes([]);
    setSlotSyncError(null);
    setDurationNotice(null);
    setSubmitError(null);
  };

  const handleRequestBooking = async () => {
    setTouchedFields({ name: true, phone: true });
    setSubmitError(null);

    if (
      !isFormComplete ||
      !selectedTurf ||
      selectedStartMinute === null ||
      !quote
    ) {
      return;
    }

    if (!supabaseEnabled) {
      setSubmitError(
        "Booking database is not configured. Please check environment setup or call Nexgen directly."
      );
      return;
    }

    setIsSubmitting(true);

    const result = await submitBookingRequest({
      turfId: selectedTurf.id,
      bookingDate: activeDateIso,
      startHour: Math.floor(selectedStartMinute / 60),
      startMinute: selectedStartMinute,
      durationMinutes,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      playerCount: playerCount.trim() || undefined,
      specialRequests: specialRequests.trim() || undefined,
      website: honeypotWebsite,
    });

    setIsSubmitting(false);

    if (!result.ok || !result.referenceId) {
      setSubmitError(
        result.error ||
          "Could not reserve your booking slot. Please try again or call Nexgen."
      );
      if (result.conflict) {
        const refreshed = await fetchSlotAvailability(
          selectedTurf.id,
          activeDateIso
        );
        setReservedMinutes(refreshed.reservedMinutes);
        setBlockedMinutes(refreshed.blockedMinutes);
        setPendingMinutes(refreshed.pendingMinutes);
        setConfirmedMinutes(refreshed.confirmedMinutes);
        setSelectedStartMinute(null);
      }
      return;
    }

    // DB save succeeded with 10-min temporary hold (`reserved`) -> refresh availability & open payment-prep modal
    const refreshedAfterSave = await fetchSlotAvailability(
      selectedTurf.id,
      activeDateIso
    );
    setReservedMinutes(refreshedAfterSave.reservedMinutes);
    setBlockedMinutes(refreshedAfterSave.blockedMinutes);
    setPendingMinutes(refreshedAfterSave.pendingMinutes);
    setConfirmedMinutes(refreshedAfterSave.confirmedMinutes);
    setSelectedStartMinute(null);

    const startTimeFormatted = formatTime12FromMinutes(selectedStartMinute);
    const whatsappUrl = buildWhatsAppBookingRequestUrl({
      referenceId: result.referenceId,
      turfName: selectedTurf.name,
      turfCode: selectedTurf.code === "TURF 1" ? "Turf 1" : "Turf 2",
      dateLabel: activeDateLabel,
      dayRateLabel: quote.dayRateLabel,
      timeBandLabel: quote.timeBandLabel,
      startTime: startTimeFormatted,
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
      targetWhatsappNumber: settings.whatsappNumber,
    });

    const serverBooking = result.booking;
    setGeneratedRefId(result.referenceId);
    setSavedWhatsAppUrl(whatsappUrl);
    setCopiedManageUrl(false);
    setReservationRemainingSec(600);
    setSubmittedBooking({
      referenceId: result.referenceId,
      turfName:
        serverBooking?.turfName ||
        `${selectedTurf.name} (${selectedTurf.code === "TURF 1" ? "Turf 1" : "Turf 2"})`,
      dateLabel: activeDateLabel,
      startTime: serverBooking?.startTime || startTimeFormatted,
      endTime: serverBooking?.endTime || quote.endTimeFormatted,
      playingDurationLabel:
        serverBooking?.playingDurationLabel || quote.effectivePlayingLabel,
      estimatedTotal: Number(
        serverBooking?.estimatedTotal ?? quote.estimatedTotal
      ),
      advancePercent: Number(
        serverBooking?.advancePercent ?? quote.advancePercent
      ),
      advanceAmount: Number(
        serverBooking?.advanceAmount ?? quote.advanceAmount
      ),
      remainingAmount: Number(
        serverBooking?.remainingAmount ?? quote.remainingAmount
      ),
      reservationExpiresAt: serverBooking?.reservationExpiresAt ?? null,
      status: serverBooking?.status || "reserved",
      managementToken: result.managementToken ?? "",
      managementUrl: result.managementUrl ?? "",
    });
    setShowHandoffModal(true);
  };

  const handleReleaseReservationHold = async () => {
    if (!submittedBooking?.managementToken) return;
    setIsReleasingHold(true);
    try {
      const res = await fetch(
        `/api/bookings/manage/${submittedBooking.managementToken}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel_pending",
            reason: "Released temporary reservation hold before payment",
          }),
        }
      );
      if (res.ok) {
        setSubmittedBooking((prev) =>
          prev ? { ...prev, status: "cancelled", reservationExpiresAt: null } : null
        );
        setShowHandoffModal(false);
        if (selectedTurfId && activeDateIso && supabaseEnabled) {
          const refreshed = await fetchSlotAvailability(
            selectedTurfId,
            activeDateIso
          );
          setReservedMinutes(refreshed.reservedMinutes);
          setBlockedMinutes(refreshed.blockedMinutes);
          setPendingMinutes(refreshed.pendingMinutes);
          setConfirmedMinutes(refreshed.confirmedMinutes);
        }
      }
    } finally {
      setIsReleasingHold(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased pb-28 lg:pb-16 selection:bg-[#D4FF3A] selection:text-[#111111]">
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
                href={`tel:${settings.contactPhoneRaw}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A] transition-colors"
              >
                <Phone className="h-3.5 w-3.5 text-[#D4FF3A]" />
                <span>{settings.contactPhoneDisplay}</span>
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
              NEXGEN BOX CRICKET • ONLINE TURF BOOKING
            </span>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
              BOOK YOUR TURF.
            </h1>
          </div>
          <p className="max-w-lg text-xs sm:text-sm text-[#A3A3A3] leading-relaxed">
            Select your turf, date, duration, and an available starting time.
            Selected slots hold for 10 minutes during 10% online advance payment
            (90% at venue) and confirm automatically upon backend verification.
          </p>
        </div>

        {/* Website Status / Booking Suspended / Announcement Banner */}
        {(isBookingSuspended || settings.announcementText) && (
          <div
            className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-xs sm:text-sm ${
              isBookingSuspended
                ? "border-rose-500/45 bg-rose-500/15 text-rose-200"
                : "border-[#D4FF3A]/40 bg-[#D4FF3A]/10 text-[#F5F5F5]"
            }`}
          >
            <AlertCircle
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                isBookingSuspended ? "text-rose-400" : "text-[#D4FF3A]"
              }`}
            />
            <div>
              {isBookingSuspended ? (
                <>
                  <p className="font-bold uppercase tracking-wider text-rose-300">
                    {settings.siteStatus === "closed"
                      ? "Website Temporarily Closed"
                      : "Online Booking Temporarily Unavailable"}
                  </p>
                  <p className="mt-1">
                    Online bookings are currently disabled by Nexgen Box Cricket. Please call{" "}
                    <a
                      href={`tel:${settings.contactPhoneRaw}`}
                      className="font-bold underline text-[#D4FF3A]"
                    >
                      {settings.contactPhoneDisplay}
                    </a>{" "}
                    for assistance.
                  </p>
                </>
              ) : (
                <p>{settings.announcementText}</p>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* B. ACTIVE OFFERS BANNER (FROM ADMIN DASHBOARD)               */}
        {/* ============================================================ */}
        {featuredMorningOffer && (
          <section className="mt-6 overflow-hidden rounded-xl border border-[#D4FF3A]/40 bg-[#262626]">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded bg-[#D4FF3A] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                      <Sun className="h-3.5 w-3.5" />
                      {featuredMorningOffer.badge}
                    </span>
                    <span className="rounded border border-white/15 bg-[#0D0D0D] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F5F5F5]">
                      {featuredMorningOffer.applicableDays.toUpperCase()} •{" "}
                      {formatHour12(featuredMorningOffer.startHour24)} –{" "}
                      {featuredMorningOffer.endHour24 === 24
                        ? "12:00 AM"
                        : formatHour12(featuredMorningOffer.endHour24)}
                    </span>
                    {quote?.isMorningOfferEligible && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#D4FF3A]/20 border border-[#D4FF3A] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D4FF3A]">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        OFFER APPLIED AUTOMATICALLY
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                    {featuredMorningOffer.title}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#A3A3A3] max-w-2xl leading-relaxed">
                    {featuredMorningOffer.description}
                  </p>
                </div>

                {validActiveOffers.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {validActiveOffers.slice(1).map((extraOffer) => (
                      <span
                        key={extraOffer.id}
                        className="rounded border border-[#D4FF3A]/35 bg-[#0D0D0D] px-3 py-1.5 text-[11px] font-semibold text-[#D4FF3A]"
                      >
                        {extraOffer.badge}: {extraOffer.title}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekday • {mergedTurfs[0].name}
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{mergedTurfs[0].weekdayRate}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / hr base
                    </span>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekday • {mergedTurfs[1].name}
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{mergedTurfs[1].weekdayRate}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / hr base
                    </span>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekend • {mergedTurfs[0].name}
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{mergedTurfs[0].weekendRate}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / hr base
                    </span>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                    <span className="text-[10px] uppercase tracking-wider text-[#A3A3A3] block">
                      Weekend • {mergedTurfs[1].name}
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#D4FF3A]">
                      ₹{mergedTurfs[1].weekendRate}
                    </span>
                    <span className="text-[11px] text-[#F5F5F5] ml-1.5">
                      / hr base
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative hidden lg:block lg:col-span-4 min-h-[210px] bg-[#0D0D0D] border-l border-white/12">
                <Image
                  src="/images/hero-arena.webp"
                  alt="Nexgen Box Cricket venue session arena"
                  fill
                  sizes="33vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#262626] via-[#262626]/40 to-transparent" />
                <div className="absolute bottom-4 right-4 rounded bg-[#0D0D0D]/90 border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-[#F5F5F5]">
                  Auto-applied when booking matches offer rules
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================ */}
        {/* MAIN TWO-COLUMN BOOKING WORKSPACE (65% LEFT / 35% STICKY)   */}
        {/* ============================================================ */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            {/* C. 01 — CHOOSE YOUR TURF */}
            <section className="rounded-xl border border-white/12 bg-[#141414] p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-white/12 pb-4 gap-2">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                    01 — CHOOSE YOUR TURF
                  </h2>
                  <p className="text-xs text-[#A3A3A3] mt-0.5">
                    Select Big Turf (Turf 1) or Small Turf (Turf 2). Confirmed
                    hourly rates highlight for{" "}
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
                {mergedTurfs.map((turf) => {
                  const isSelected = selectedTurfId === turf.id;
                  const activeDateRate = isWeekendSelected
                    ? turf.weekendRate
                    : turf.weekdayRate;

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
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-[#0D0D0D] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#D4FF3A] border border-[#D4FF3A]/35">
                            {turf.code}
                          </span>
                          {turf.isMaintenanceMode ? (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#111111]">
                              Maintenance
                            </span>
                          ) : isSelected ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#D4FF3A] px-2.5 py-1 text-[11px] font-extrabold uppercase text-[#111111]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              Selected
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-4">
                          <h3 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#F5F5F5]">
                            {turf.name.toUpperCase()} — {turf.code}
                          </h3>
                          {turf.isMaintenanceMode && (
                            <p className="mt-2 rounded bg-amber-400/15 border border-amber-400/40 px-2.5 py-1.5 text-xs font-semibold text-amber-200">
                              {turf.maintenanceNote ||
                                "Temporarily unavailable for maintenance."}
                            </p>
                          )}
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-white/12 bg-[#0D0D0D] p-3">
                          <div
                            className={`rounded p-2 transition-colors ${
                              !isWeekendSelected
                                ? "bg-[#262626] border border-[#D4FF3A]/45"
                                : "opacity-65"
                            }`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                              Mon – Fri (Weekday)
                            </span>
                            <span className="font-display text-xl font-extrabold text-[#F5F5F5]">
                              ₹{turf.weekdayRate}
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
                              Sat – Sun (Weekend)
                            </span>
                            <span className="font-display text-xl font-extrabold text-[#F5F5F5]">
                              ₹{turf.weekendRate}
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
                            {isWeekendSelected ? "Weekend Rate" : "Weekday Rate"}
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
                          {isSelected ? "Selected (Tap to Clear)" : "Select Turf"}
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
                    Select a date, duration (1–4 hours), and an available starting
                    time between 6:00 AM and 12:00 AM. Booked, offline-blocked,
                    and temporarily held ranges are unavailable.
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
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                    <Calendar className="h-4 w-4 text-[#D4FF3A]" />
                    <span>
                      Match Date —{" "}
                      {activeDateIso ? activeDateLabel : "Not Selected"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeDateIso && (
                      <button
                        type="button"
                        onClick={handleClearDate}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0D0D0D] px-3 py-1.5 text-xs font-semibold text-[#A3A3A3] hover:border-white/35 hover:text-[#F5F5F5] transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Clear Date</span>
                      </button>
                    )}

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

              {/* Duration Selector — Large Touch-Friendly 1–4 Hour Buttons */}
              <div className="mt-7 pt-6 border-t border-white/12">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                    <Clock className="h-4 w-4 text-[#D4FF3A]" />
                    <span>Step B — Select Playing Duration</span>
                  </div>
                  {featuredMorningOffer && (
                    <span className="text-[11px] text-[#D4FF3A]">
                      {featuredMorningOffer.badge}: {featuredMorningOffer.title}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    selectedTurf?.allowedDurationsMinutes ??
                    BOOKING_DURATION_OPTIONS.map((d) => d.minutes)
                  ).map((mins) => {
                    const isSelected = durationMinutes === mins;
                    const label = formatDurationLabel(mins);
                    const previewHourly = selectedTurf
                      ? isWeekendSelected
                        ? selectedTurf.weekendRate
                        : selectedTurf.weekdayRate
                      : null;
                    const baseEstimate = previewHourly
                      ? Math.round((previewHourly * mins) / 60)
                      : null;

                    return (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleDurationChange(mins)}
                        className={`min-h-[76px] rounded-xl py-3.5 px-4 text-center transition-all duration-150 ${
                          isSelected
                            ? "bg-[#D4FF3A] text-[#111111] font-bold ring-2 ring-[#D4FF3A] shadow-lg shadow-[#D4FF3A]/15"
                            : "bg-[#262626] text-[#F5F5F5] border border-white/12 hover:border-[#D4FF3A]/60"
                        }`}
                      >
                        <span className="block font-display text-xl sm:text-2xl font-extrabold leading-tight">
                          {label}
                        </span>
                        <span
                          className={`mt-1 block text-xs font-semibold tabular-nums ${
                            isSelected ? "text-[#111111]/85" : "text-[#D4FF3A]"
                          }`}
                        >
                          {baseEstimate !== null
                            ? `₹${baseEstimate.toLocaleString("en-IN")}`
                            : `${mins / 60} ${mins === 60 ? "hr" : "hrs"}`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {durationNotice && (
                  <p className="mt-3 flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>{durationNotice}</span>
                  </p>
                )}
              </div>

              {/* Hourly Slot Grid (6 AM – 12 AM) */}
              <div className="mt-7 pt-6 border-t border-white/12">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                    <Clock className="h-4 w-4 text-[#D4FF3A]" />
                    <span>
                      Step C — Select Starting Time (
                      {formatHour12(settings.openingHour24)} –{" "}
                      {settings.closingHour24 === 24
                        ? "12:00 AM"
                        : formatHour12(settings.closingHour24)}
                      )
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#A3A3A3]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D4FF3A]" />
                      Available / Selected
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      Held (10m)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#3A3A3A] border border-white/25" />
                      Booked
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      Closed / Maintenance
                    </span>
                  </div>
                </div>

                {/* Live Availability Sync Banner */}
                <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-[#0D0D0D] px-3.5 py-2.5 border border-white/10 text-xs">
                  <div className="flex items-center gap-2 text-[#A3A3A3]">
                    <Database className="h-3.5 w-3.5 shrink-0 text-[#D4FF3A]" />
                    {!activeDateIso ? (
                      <span className="text-[#D4FF3A]">
                        Select a match date above to inspect live availability
                        and rate tiers.
                      </span>
                    ) : !selectedTurf ? (
                      <span>
                        Select Big Turf or Small Turf above to check live
                        availability for {activeDateLabel}.
                      </span>
                    ) : !supabaseEnabled ? (
                      <span className="text-amber-300">
                        Demo / Request Mode: Shared database availability is not
                        configured yet. Live conflicts cannot be verified until
                        Supabase is connected.
                      </span>
                    ) : loadingSlots ? (
                      <span>
                        Checking live availability for {selectedTurf.name}...
                      </span>
                    ) : slotSyncError ? (
                      <span className="text-red-400">
                        Live availability check failed ({slotSyncError}). Request
                        mode only — contact {settings.contactPhoneDisplay} to
                        confirm.
                      </span>
                    ) : (
                      <span>
                        Live availability for{" "}
                        <strong className="text-[#F5F5F5]">
                          {selectedTurf.name}
                        </strong>{" "}
                        on {activeDateLabel} •{" "}
                        <strong className="text-amber-300">
                          {effectivePendingMinutes.length} held 30-min slot(s)
                        </strong>{" "}
                        •{" "}
                        <strong className="text-[#F5F5F5]">
                          {effectiveConfirmedMinutes.length} booked / blocked
                          30-min slot(s)
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {!activeDateIso ? (
                  <div className="rounded-xl border border-dashed border-white/15 bg-[#0D0D0D] p-6 text-center">
                    <p className="text-sm font-semibold text-[#F5F5F5]">
                      No Match Date Selected
                    </p>
                    <p className="mt-1 text-xs text-[#A3A3A3]">
                      Choose a date from the date strip or Open Calendar above
                      to view available 30-minute starting slots.
                    </p>
                  </div>
                ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {slotStartMinutes.map((slotMin) => {
                    const isSelected = selectedStartMinute === slotMin;
                    const slotHourFloor = Math.floor(slotMin / 60);
                    const targetTurfId = selectedTurfId ?? "turf-1";
                    const matchedBonusOffer = validActiveOffers.find(
                      (o) =>
                        o.ruleType === "bonus_play_duration" &&
                        isOfferActiveForBooking(o, {
                          turfId: targetTurfId,
                          dateIso: activeDateIso,
                          dayRateType: activeDayRateType,
                          startHour24: slotHourFloor,
                          startMinute: slotMin,
                          selectedDurationMinutes: durationMinutes,
                          closingHour24: settings.closingHour24,
                        })
                    );
                    const matchedAnyOffer = validActiveOffers.some((o) =>
                      isOfferActiveForBooking(o, {
                        turfId: targetTurfId,
                        dateIso: activeDateIso,
                        dayRateType: activeDayRateType,
                        startHour24: slotHourFloor,
                        startMinute: slotMin,
                        selectedDurationMinutes: durationMinutes,
                        closingHour24: settings.closingHour24,
                      })
                    );

                    const effectiveMinsIfChosen = matchedBonusOffer
                      ? Math.max(
                          durationMinutes,
                          matchedBonusOffer.bonusPlayingMinutes ?? 120
                        )
                      : durationMinutes;

                    const isPastSlotToday =
                      isTodaySelected && slotMin < currentKolkataMinutes;
                    const isMaintenance = Boolean(
                      selectedTurf?.isMaintenanceMode
                    );
                    const exceedsClosing =
                      slotMin + effectiveMinsIfChosen >
                      settings.closingHour24 * 60;

                    const conflict =
                      selectedTurf !== null
                        ? getWindowConflict(slotMin, effectiveMinsIfChosen)
                        : {
                            overlapsConfirmed: false,
                            overlapsPending: false,
                            isStartConfirmed: false,
                            isStartPending: false,
                          };

                    const isClosedOrUnavailable =
                      isMaintenance || isPastSlotToday || exceedsClosing;
                    const disabled =
                      isBookingSuspended ||
                      !selectedTurf ||
                      isClosedOrUnavailable ||
                      conflict.overlapsConfirmed ||
                      conflict.overlapsPending;

                    let badge = "Available";
                    let buttonStyle =
                      "bg-[#262626] text-[#F5F5F5] border border-white/12 hover:border-[#D4FF3A]/70";
                    let subStyle = "text-[#A3A3A3]";

                    const isStartAdminBlocked =
                      effectiveBlockedMinutes.includes(slotMin);
                    const isStartTempReserved =
                      effectiveReservedMinutes.includes(slotMin);

                    if (isMaintenance) {
                      badge = "Unavailable";
                      buttonStyle =
                        "bg-white/5 text-white/30 border border-white/5 cursor-not-allowed";
                      subStyle = "text-white/30";
                    } else if (isStartAdminBlocked) {
                      badge = "Unavailable";
                      buttonStyle =
                        "bg-white/5 text-white/30 border border-white/10 cursor-not-allowed";
                      subStyle = "text-white/35";
                    } else if (conflict.isStartConfirmed) {
                      badge = "Booked";
                      buttonStyle =
                        "bg-[#1A1A1A] text-white/35 border border-white/10 cursor-not-allowed line-through";
                      subStyle = "text-white/35";
                    } else if (conflict.isStartPending) {
                      badge = isStartTempReserved
                        ? "Unavailable (Held)"
                        : "Unavailable (Held)";
                      buttonStyle =
                        "bg-amber-400/10 text-amber-200/70 border border-amber-400/30 cursor-not-allowed";
                      subStyle = "text-amber-300/80";
                    } else if (isPastSlotToday || exceedsClosing) {
                      badge = "Unavailable";
                      buttonStyle =
                        "bg-white/5 text-white/25 border border-white/5 cursor-not-allowed";
                      subStyle = "text-white/30";
                    } else if (conflict.overlapsConfirmed) {
                      badge = "Unavailable";
                      buttonStyle =
                        "bg-[#1A1A1A] text-white/30 border border-white/10 cursor-not-allowed";
                      subStyle = "text-white/35";
                    } else if (conflict.overlapsPending) {
                      badge = "Unavailable (Overlap)";
                      buttonStyle =
                        "bg-amber-400/10 text-amber-200/65 border border-amber-400/25 cursor-not-allowed";
                      subStyle = "text-amber-300/75";
                    } else if (isSelected) {
                      badge = matchedBonusOffer
                        ? "Selected • 2 Hrs (Tap Clear)"
                        : "Selected (Tap Clear)";
                      buttonStyle =
                        "bg-[#D4FF3A] text-[#111111] font-bold border border-[#D4FF3A]";
                      subStyle = "text-[#111111] font-bold";
                    } else if (matchedBonusOffer) {
                      badge = "Available • 1=2 Hrs";
                      buttonStyle =
                        "bg-[#262626] text-[#F5F5F5] border border-[#D4FF3A]/45 hover:border-[#D4FF3A]";
                      subStyle = "text-[#D4FF3A]";
                    } else if (matchedAnyOffer) {
                      badge = "Available • Offer";
                      buttonStyle =
                        "bg-[#262626] text-[#F5F5F5] border border-[#D4FF3A]/45 hover:border-[#D4FF3A]";
                      subStyle = "text-[#D4FF3A]";
                    }

                    return (
                      <button
                        key={slotMin}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          if (selectedStartMinute === slotMin) {
                            setSelectedStartMinute(null);
                          } else {
                            setSelectedStartMinute(slotMin);
                          }
                          setDurationNotice(null);
                          setSubmitError(null);
                        }}
                        className={`min-h-[68px] rounded-lg py-3 px-2.5 text-left transition-colors ${buttonStyle}`}
                      >
                        <span className="block text-xs font-semibold tabular-nums">
                          {formatTime12FromMinutes(slotMin)}
                        </span>
                        <span
                          className={`mt-1 block text-[10px] font-medium uppercase tracking-wider ${subStyle}`}
                        >
                          {badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
                )}

                {/* Clear Start -> End Time Range Display */}
                <div className="mt-5 rounded-xl border border-[#D4FF3A]/35 bg-[#0D0D0D] p-4 sm:p-5">
                  {selectedStartMinute !== null && quote ? (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#D4FF3A]">
                          SELECTED TIME RANGE
                        </span>
                        <p className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] tabular-nums">
                          {formatTime12FromMinutes(selectedStartMinute)} —{" "}
                          {quote.endTimeFormatted}
                        </p>
                        <p className="mt-0.5 text-xs text-[#A3A3A3]">
                          Playing duration:{" "}
                          <strong className="text-[#F5F5F5]">
                            {quote.effectivePlayingLabel}
                          </strong>
                          {quote.isMorningOfferEligible && (
                            <span className="ml-2 text-[#D4FF3A] font-semibold">
                              (Morning Offer: Book 1 Hr, Play 2 Hrs)
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#A3A3A3] block">
                          Estimated Total
                        </span>
                        <span className="font-display text-2xl sm:text-3xl font-extrabold text-[#D4FF3A] tabular-nums">
                          ₹{quote.estimatedTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 text-xs text-[#A3A3A3]">
                      <Clock className="h-4 w-4 text-[#D4FF3A] shrink-0" />
                      <span>
                        {selectedTurf
                          ? "Pick an Available starting time above to calculate your exact ending time and booking total."
                          : "Choose Big Turf (Turf 1) or Small Turf (Turf 2) in Step 01, then pick a starting time."}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-[#0D0D0D] p-3.5 text-xs text-[#A3A3A3] border border-white/10">
                  <Info className="h-4 w-4 text-[#D4FF3A] shrink-0 mt-0.5" />
                  <span>
                    Available slots can be held temporarily for 10 minutes
                    during 10% online advance payment. Failed or expired holds
                    automatically release the slots. Booked, offline-booked, and
                    admin-blocked slots remain unavailable.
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
                  Enter captain details. Your slot is reserved for 10 minutes
                  for payment verification — no manual admin approval needed.
                </p>
              </div>

              {/* Honeypot field for bot deterrence (visually hidden) */}
              <div
                aria-hidden="true"
                className="pointer-events-none fixed -left-[9999px] top-auto h-px w-px overflow-hidden opacity-0"
              >
                <label htmlFor="bk-website-field">Company Website</label>
                <input
                  id="bk-website-field"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypotWebsite}
                  onChange={(e) => setHoneypotWebsite(e.target.value)}
                />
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
                      placeholder="e.g. 9876543210 or +91 ..."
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

            {/* Confirmed Turf Tariff & Venue Rules */}
            <section className="space-y-6">
              <div className="rounded-xl border border-white/12 bg-[#262626] p-5 sm:p-7">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/12 pb-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
                      CONFIRMED VENUE PRICING
                    </span>
                    <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#F5F5F5]">
                      HOURLY TURF RATES ({settings.openingHoursDisplay})
                    </h3>
                  </div>
                  {featuredMorningOffer && (
                    <span className="inline-flex items-center gap-1.5 rounded bg-[#0D0D0D] px-3 py-1.5 text-[11px] font-semibold text-[#A3A3A3] border border-white/12 w-fit">
                      <Sun className="h-3.5 w-3.5 text-[#D4FF3A]" />
                      <span>{featuredMorningOffer.title}</span>
                    </span>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {mergedTurfs.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-lg border border-white/12 bg-[#0D0D0D] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xl font-extrabold uppercase text-[#F5F5F5]">
                          {t.name}
                        </span>
                        <span className="rounded bg-[#D4FF3A]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#D4FF3A] border border-[#D4FF3A]/35">
                          {t.code}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[#A3A3A3] block">Mon – Fri</span>
                          <span className="font-display text-2xl font-extrabold text-[#F5F5F5] tabular-nums">
                            ₹{t.weekdayRate}
                            <span className="text-[11px] font-sans font-normal text-[#A3A3A3]">
                              /hr
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[#A3A3A3] block">Sat – Sun</span>
                          <span className="font-display text-2xl font-extrabold text-[#D4FF3A] tabular-nums">
                            ₹{t.weekendRate}
                            <span className="text-[11px] font-sans font-normal text-[#A3A3A3]">
                              /hr
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/12 bg-[#262626] p-5 sm:p-7">
                <div className="border-b border-white/12 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
                      VENUE GUIDELINES
                    </span>
                    <h3 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                      BOOKING RULES &amp; POLICIES
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <Link href="/terms" className="text-[#D4FF3A] hover:underline">
                      Terms &amp; Conditions
                    </Link>
                    <Link href="/privacy" className="text-[#D4FF3A] hover:underline">
                      Privacy Policy
                    </Link>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {BOOKING_RULES.map((rule) => (
                    <div
                      key={rule.id}
                      className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4FF3A]">
                          {rule.title}
                        </span>
                        {rule.isPlaceholder && (
                          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/30">
                            Owner Review
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-display text-xl font-bold uppercase text-[#F5F5F5]">
                        {rule.summary}
                      </p>
                      <p className="mt-2 text-xs text-[#A3A3A3] leading-relaxed">
                        {rule.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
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

              <div className="mt-5 rounded-lg bg-[#0D0D0D] p-3.5 border border-white/10">
                {selectedTurf ? (
                  <div>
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
                        ? `Weekend Rate: ₹${selectedTurf.weekendRate}/hr`
                        : `Weekday Rate: ₹${selectedTurf.weekdayRate}/hr`}
                    </span>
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

              <dl className="mt-5 space-y-3 text-xs sm:text-sm">
                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Selected Date</dt>
                  <dd className="font-semibold text-[#F5F5F5] text-right">
                    {activeDateIso ? activeDateLabel : "Select date"}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Rate Tier</dt>
                  <dd className="font-semibold text-[#F5F5F5] text-right">
                    {!activeDateIso
                      ? "—"
                      : isWeekendSelected
                      ? "Weekend (Sat–Sun)"
                      : "Weekday (Mon–Fri)"}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Selected Time Range</dt>
                  <dd className="font-semibold text-[#F5F5F5] tabular-nums text-right">
                    {selectedStartMinute !== null && quote
                      ? `${formatTime12FromMinutes(selectedStartMinute)} — ${quote.endTimeFormatted}`
                      : "Select slot"}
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
                      formatDurationLabel(durationMinutes)
                    )}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 text-[#A3A3A3]">
                  <dt>Hourly Rate</dt>
                  <dd className="font-semibold text-[#F5F5F5] tabular-nums text-right">
                    {quote
                      ? `₹${quote.hourlyRate}/hour`
                      : selectedTurf && activeDateIso
                      ? `₹${
                          isWeekendSelected
                            ? selectedTurf.weekendRate
                            : selectedTurf.weekdayRate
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

                <div className="border-t border-white/12 pt-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <span className="font-bold text-base text-[#F5F5F5] block">
                        Total Booking Amount
                      </span>
                      <span className="text-[11px] text-[#A3A3A3] block">
                        Held for 10 mins upon proceeding to payment
                      </span>
                    </div>
                    <span className="font-display text-3xl sm:text-4xl font-extrabold text-[#D4FF3A] tabular-nums text-right">
                      {quote ? `₹${quote.estimatedTotal}` : "₹0"}
                    </span>
                  </div>

                  {quote && (
                    <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-3 text-xs space-y-1.5">
                      <div className="flex justify-between text-[#F5F5F5]">
                        <span>
                          10% Online Advance{" "}
                          {razorpayConfigured
                            ? "(Razorpay)"
                            : "(Gateway Setup Pending)"}
                        </span>
                        <span className="font-bold text-[#D4FF3A] tabular-nums">
                          ₹{quote.advanceAmount}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#A3A3A3]">
                        <span>90% Remaining (Payable at Venue)</span>
                        <span className="font-semibold text-[#F5F5F5] tabular-nums">
                          ₹{quote.remainingAmount}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </dl>

              {!razorpayConfigured && (
                <div className="mt-4 rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] text-amber-100 leading-relaxed">
                  <strong className="text-amber-300 block uppercase tracking-wider mb-0.5">
                    Online Payment Being Configured
                  </strong>
                  Razorpay checkout is not connected yet. Submitting below
                  places a 10-minute temporary slot hold only — no payment is
                  charged right now, and bookings do not confirm until online
                  payment is integrated and verified.
                </div>
              )}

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
                  <CreditCard className="h-4 w-4" />
                  <span>
                    {isSubmitting
                      ? "RESERVING 10-MIN HOLD..."
                      : razorpayConfigured
                      ? quote
                        ? `RESERVE & PAY ₹${quote.advanceAmount} (10%)`
                        : "RESERVE & PROCEED TO PAYMENT"
                      : quote
                      ? `HOLD SLOT 10 MINS (10% ADV: ₹${quote.advanceAmount} — GATEWAY PENDING)`
                      : "HOLD SLOT 10 MINS (PAYMENT SETUP PENDING)"}
                  </span>
                </button>

                {!isFormComplete && missingRequirements.length > 0 && (
                  <p className="mt-2.5 text-[11px] text-[#A3A3A3] text-center">
                    Remaining: {missingRequirements.join(" • ")}
                  </p>
                )}

                <p className="mt-3 text-center text-[11px] text-[#A3A3A3] leading-relaxed">
                  {razorpayConfigured
                    ? "Holds slots for 10 minutes during Razorpay 10% advance verification. Failed or expired holds release automatically; 90% payable at venue."
                    : "Holds slots for 10 minutes only. Failed or expired holds release automatically; 10% online payment / 90% venue balance applies once Razorpay goes live."}
                </p>
              </div>
            </div>

            {submittedBooking && (
              <div className="rounded-xl border border-[#D4FF3A]/45 bg-[#141414] p-5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold uppercase tracking-wider text-[#D4FF3A]">
                    Active Slot Reservation
                  </span>
                  <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300 border border-amber-400/30">
                    {submittedBooking.status === "reserved" &&
                    reservationRemainingSec !== null
                      ? `Hold ${Math.floor(reservationRemainingSec / 60)}:${String(reservationRemainingSec % 60).padStart(2, "0")}`
                      : submittedBooking.status.toUpperCase()}
                  </span>
                </div>
                <p className="mt-2 font-mono text-sm font-bold text-[#F5F5F5]">
                  #{submittedBooking.referenceId}
                </p>
                <p className="mt-1 text-[#A3A3A3]">
                  {submittedBooking.turfName} • {submittedBooking.dateLabel}
                </p>
                <p className="mt-0.5 text-[#F5F5F5] font-semibold">
                  {submittedBooking.startTime} — {submittedBooking.endTime} (
                  {submittedBooking.playingDurationLabel}) • Total ₹
                  {submittedBooking.estimatedTotal}
                </p>
                <p className="mt-1 text-[11px] text-[#A3A3A3]">
                  10% Advance: <strong className="text-[#D4FF3A]">₹{submittedBooking.advanceAmount}</strong> • Venue Balance:{" "}
                  <strong className="text-[#F5F5F5]">₹{submittedBooking.remainingAmount}</strong>
                </p>
                {submittedBooking.managementUrl && (
                  <Link
                    href={submittedBooking.managementUrl}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4FF3A] px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Manage My Booking</span>
                  </Link>
                )}
              </div>
            )}

            <div className="rounded-xl border border-white/12 bg-[#262626] p-5 text-xs text-[#A3A3A3]">
              <span className="font-bold uppercase tracking-wider text-[#F5F5F5] block mb-1.5">
                Direct Venue Desk
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`tel:${settings.contactPhoneRaw}`}
                  className="font-bold text-[#D4FF3A] hover:underline"
                >
                  {settings.contactPhoneDisplay}
                </a>
                <a
                  href={settings.googleMapsUrl}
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
                Select Turf &amp; Slot
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Pick Big Turf or Small Turf, date, duration (1–4 hours), and any
                available starting hour between 6 AM and 12 AM.
              </p>
            </div>

            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                2
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                10-Minute Slot Hold
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Proceeding reserves your selected 30-minute slot blocks for 10
                minutes so another player cannot take them during checkout.
              </p>
            </div>

            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                3
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Pay 10% Advance Online
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                10% of the total turf amount is paid online via Razorpay (
                {razorpayConfigured
                  ? "live checkout enabled"
                  : "online gateway currently being configured"}
                ); the remaining 90% is payable at the venue.
              </p>
            </div>

            <div className="rounded-lg bg-[#262626] p-5 border border-white/12">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] text-xs font-extrabold mb-3">
                4
              </span>
              <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                Auto-Confirmed on Verification
              </h3>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                Booking confirms automatically once backend payment verification
                succeeds (no admin approval wait). Failed or expired holds
                release the slots automatically.
              </p>
            </div>
          </div>

          <div className="mt-7 pt-6 border-t border-white/12 flex flex-wrap items-center justify-between text-xs text-[#A3A3A3] gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <span className="flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-[#D4FF3A]" />
                <a
                  href={`tel:${settings.contactPhoneRaw}`}
                  className="text-[#F5F5F5] hover:text-[#D4FF3A]"
                >
                  {settings.contactPhoneDisplay}
                </a>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="font-bold text-[#D4FF3A]">@</span>
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="text-[#F5F5F5] hover:text-[#D4FF3A]"
                >
                  {settings.contactEmail}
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
              href={settings.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#D4FF3A] font-semibold hover:underline"
            >
              <MapPin className="h-4 w-4" />
              <span>Google Maps Directions</span>
            </a>
          </div>
        </section>

        {/* Temporary 10-Minute Slot Reservation & Payment Prep Modal */}
        {showHandoffModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="max-w-md w-full rounded-xl border border-[#D4FF3A]/45 bg-[#262626] p-6 shadow-2xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D4FF3A]/15 text-[#D4FF3A] border border-[#D4FF3A]/40">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <span className="mt-3 inline-block rounded bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/30 tabular-nums">
                {reservationRemainingSec !== null && reservationRemainingSec > 0
                  ? `10-MIN HOLD ACTIVE • ${Math.floor(reservationRemainingSec / 60)}:${String(reservationRemainingSec % 60).padStart(2, "0")}`
                  : "RESERVATION HOLD EXPIRED"}
              </span>
              <h3 className="mt-2 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                10-Minute Slot Hold Created
              </h3>
              <p className="mt-1 text-xs font-mono text-[#D4FF3A]">
                Booking Reference: #{generatedRefId}
              </p>

              {submittedBooking && (
                <div className="mt-4 rounded-lg border border-white/12 bg-[#0D0D0D] p-3.5 text-left text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3A3A3]">Turf</span>
                    <span className="font-semibold text-[#F5F5F5]">
                      {submittedBooking.turfName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3A3A3]">Date</span>
                    <span className="font-semibold text-[#F5F5F5]">
                      {submittedBooking.dateLabel}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3A3A3]">Time &amp; Duration</span>
                    <span className="font-semibold text-[#F5F5F5] tabular-nums">
                      {submittedBooking.startTime} — {submittedBooking.endTime} (
                      {submittedBooking.playingDurationLabel})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-white/10 pt-1.5">
                    <span className="text-[#A3A3A3]">Total Booking Amount</span>
                    <span className="font-bold text-[#F5F5F5] tabular-nums">
                      ₹{submittedBooking.estimatedTotal}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3A3A3]">
                      10% Online Advance (Due Now)
                    </span>
                    <span className="font-bold text-[#D4FF3A] tabular-nums">
                      ₹{submittedBooking.advanceAmount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A3A3A3]">
                      90% Remaining (Pay at Venue)
                    </span>
                    <span className="font-semibold text-[#F5F5F5] tabular-nums">
                      ₹{submittedBooking.remainingAmount}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-3 rounded-lg bg-[#0D0D0D] p-4 text-xs text-[#A3A3A3] text-left space-y-2 border border-amber-400/30">
                <p className="font-semibold text-amber-300">
                  {razorpayConfigured
                    ? "Complete 10% Advance Verification:"
                    : "Online Payment Being Configured (No Charge Taken):"}
                </p>
                <p>
                  Your slot range is temporarily locked for{" "}
                  <strong>10 minutes</strong>.{" "}
                  {razorpayConfigured
                    ? "Complete your 10% Razorpay checkout to confirm this booking automatically."
                    : "Razorpay merchant credentials are not active yet, so no real payment has been taken and this booking is NOT confirmed."}
                </p>
                <p>
                  If payment fails or remains unverified after 10 minutes, the
                  temporary reservation expires automatically and releases the
                  slots.
                </p>
              </div>

              <div className="mt-4 flex flex-col gap-2.5">
                {submittedBooking?.managementUrl && (
                  <div className="flex gap-2">
                    <Link
                      href={submittedBooking.managementUrl}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#D4FF3A] py-3 px-3 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28] transition-colors"
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>Manage My Booking</span>
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const fullUrl = `${window.location.origin}${submittedBooking.managementUrl}`;
                          await navigator.clipboard.writeText(fullUrl);
                          setCopiedManageUrl(true);
                        } catch {
                          setCopiedManageUrl(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#0D0D0D] px-3 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A]"
                      title="Copy Manage My Booking link"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedManageUrl ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                )}

                {submittedBooking?.status === "reserved" && (
                  <button
                    type="button"
                    disabled={isReleasingHold}
                    onClick={handleReleaseReservationHold}
                    className="w-full rounded-lg border border-red-400/35 bg-red-500/10 py-2.5 text-xs font-bold uppercase tracking-wider text-red-200 hover:bg-red-500/20 disabled:opacity-40"
                  >
                    {isReleasingHold
                      ? "RELEASING SLOTS..."
                      : "Cancel Hold & Release Slots"}
                  </button>
                )}

                {savedWhatsAppUrl && (
                  <a
                    href={savedWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0D0D0D] py-2.5 text-xs font-semibold uppercase tracking-wider text-[#A3A3A3] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Contact Venue on WhatsApp</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setShowHandoffModal(false)}
                  className="w-full rounded-lg border border-white/15 bg-[#0D0D0D] py-2.5 text-xs font-semibold uppercase tracking-wider text-[#F5F5F5] hover:border-white/35"
                >
                  Close Window
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <div className="mt-12">
        <Footer settings={settings} />
      </div>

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
              {quote && selectedStartMinute !== null && (
                <span className="text-[10px] text-[#A3A3A3] truncate tabular-nums">
                  {formatTime12FromMinutes(selectedStartMinute)} —{" "}
                  {quote.endTimeFormatted} ({quote.effectivePlayingLabel})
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
            <CreditCard className="h-4 w-4" />
            <span>
              {isSubmitting
                ? "Reserving..."
                : razorpayConfigured
                ? quote
                  ? `Pay ₹${quote.advanceAmount}`
                  : "Proceed"
                : "Hold 10 Mins"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
