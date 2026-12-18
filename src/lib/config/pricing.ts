import {
  BookingQuoteResult,
  BookingRuleItem,
  DayRateType,
  ManagedOffer,
  PricingSystemConfig,
  TimeBandType,
  TurfConfigRecord,
  TurfId,
} from "@/types/domain";

export const ADVANCE_PAYMENT_PERCENT = 10;
export const RESERVATION_HOLD_MINUTES = 10;

export function calculatePaymentSplit(totalAmount: number): {
  advancePercent: number;
  advanceAmount: number;
  remainingAmount: number;
} {
  const safeTotal = Math.max(0, Number.isFinite(totalAmount) ? totalAmount : 0);
  const advanceAmount = Math.round(safeTotal * (ADVANCE_PAYMENT_PERCENT / 100) * 100) / 100;
  const remainingAmount = Math.round((safeTotal - advanceAmount) * 100) / 100;
  return {
    advancePercent: ADVANCE_PAYMENT_PERCENT,
    advanceAmount,
    remainingAmount,
  };
}

/**
 * Standard simplified booking duration choices for /booking
 */
export const BOOKING_DURATION_OPTIONS: ReadonlyArray<{
  minutes: number;
  label: string;
  hoursCount: number;
}> = [
  { minutes: 60, label: "1 Hour", hoursCount: 1 },
  { minutes: 120, label: "2 Hours", hoursCount: 2 },
  { minutes: 180, label: "3 Hours", hoursCount: 3 },
  { minutes: 240, label: "4 Hours", hoursCount: 4 },
];

/**
 * Centralized Nexgen Pricing, Rules & Morning Offer Configuration
 * ---------------------------------------------------------------------------
 * Confirmed Venue Board Pricing (All hours 06:00 AM – 12:00 AM):
 *   - Big Turf (Turf 1): Mon–Fri ₹800/hr | Sat–Sun ₹1,000/hr
 *   - Small Turf (Turf 2): Mon–Fri ₹600/hr | Sat–Sun ₹700/hr
 * No invented night surcharges are applied.
 */
export const PRICING_CONFIG: PricingSystemConfig = {
  openingHour24: 6, // 06:00 AM
  closingHour24: 24, // 12:00 AM Midnight
  peakStartHour24: 16, // Standard schedule window reference
  nightStartHour24: 19, // Standard schedule window reference
  peakRateNote:
    "Standard confirmed turf tariff applies across all open hours (06:00 AM – 12:00 AM).",
  nightRateNote:
    "Standard confirmed turf tariff applies across all open hours (06:00 AM – 12:00 AM).",
  turfRates: {
    "turf-1": {
      weekdayOffPeak: 800,
      weekendOffPeak: 1000,
      weekdayPeak: 800,
      weekendPeak: 1000,
      weekdayNight: 800,
      weekendNight: 1000,
      isPlaceholderPeakPricing: false,
      isPlaceholderNightPricing: false,
    },
    "turf-2": {
      weekdayOffPeak: 600,
      weekendOffPeak: 700,
      weekdayPeak: 600,
      weekendPeak: 700,
      weekdayNight: 600,
      weekendNight: 700,
      isPlaceholderPeakPricing: false,
      isPlaceholderNightPricing: false,
    },
  },
  morningOffer: {
    id: "morning-special",
    title: "Morning Special — Book 1 Hour, Play 2 Hours",
    badge: "MORNING SPECIAL",
    headline: "BOOK 1 HOUR. PLAY 2 HOURS.",
    scheduleLabel: "EVERY DAY | 9 AM – 3 PM",
    description:
      "Book 1 hour between 9:00 AM and 3:00 PM on any day and play 2 full hours at the applicable 1-hour weekday or weekend rate.",
    startHour24: 9,
    endHour24: 15, // Bookings starting 09:00 AM up to 02:59 PM
    applicableDays: "everyday",
    applicableTurfs: ["turf-1", "turf-2"],
    chargeableDurationMinutes: 60,
    playingDurationMinutes: 120,
    eligibleSelectedDurationsMinutes: [60, 120],
    validUntil: "Every Day • 9:00 AM – 3:00 PM",
    terms:
      "Applicable on bookings starting between 9:00 AM and 3:00 PM daily. Pay the applicable 1-hour turf rate and get 2 hours of playing time.",
    isActive: true,
  },
};

export const BOOKING_RULES: BookingRuleItem[] = [
  {
    id: "advance",
    title: "10% Advance & Venue Balance",
    summary: "10% Online / 90% Venue",
    detail:
      "Pay 10% of the total turf booking amount online (e.g., ₹60 on ₹600, ₹80 on ₹800, ₹100 on ₹1,000, ₹160 on ₹1,600, ₹200 on ₹2,000). The remaining 90% is payable at the venue.",
    isPlaceholder: false,
  },
  {
    id: "confirmation",
    title: "10-Min Hold & Auto-Confirm",
    summary: "Instant on Verification",
    detail:
      "Selected slots are held temporarily for 10 minutes during checkout and confirm automatically after backend payment verification — no manual admin approval required. Unpaid or failed holds release automatically.",
    isPlaceholder: false,
  },
  {
    id: "schedules",
    title: "Independent Turf Schedules",
    summary: "Big Turf & Small Turf",
    detail:
      "Turf 1 (Big Turf) and Turf 2 (Small Turf) operate daily from 06:00 AM to 12:00 AM on separate schedules. Offline bookings and blocked slots stay locked.",
    isPlaceholder: false,
  },
  {
    id: "morning_offer",
    title: "Morning Special Offer",
    summary: "Book 1 Hr, Play 2 Hrs",
    detail:
      "Available every day from 9:00 AM to 3:00 PM on either turf. Pay the applicable 1-hour weekday or weekend rate and get 2 hours of playing time.",
    isPlaceholder: false,
  },
];

export const TURF_META: Record<TurfId, { code: string; name: string }> = {
  "turf-1": { code: "Turf 1", name: "Big Turf" },
  "turf-2": { code: "Turf 2", name: "Small Turf" },
};

export function formatHour12(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  const period = normalized >= 12 ? "PM" : "AM";
  const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${String(h12).padStart(2, "0")}:00 ${period}`;
}

export function formatTime12FromMinutes(totalMinutes: number): string {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

export function formatEndTime(startHour: number, durationMinutes: number): string {
  return formatTime12FromMinutes(startHour * 60 + durationMinutes);
}

export function formatDurationLabel(minutes: number): string {
  if (minutes === 60) return "1 Hour";
  if (minutes === 90) return "1.5 Hours";
  if (minutes === 120) return "2 Hours";
  const hrs = minutes / 60;
  return `${hrs} Hours`;
}

export function getDayRateTypeFromIso(dateIso: string): DayRateType {
  if (!dateIso) return "weekday";
  const parsed = new Date(`${dateIso}T12:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return "weekday";
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
  }).format(parsed);
  return weekday === "Sat" || weekday === "Sun" ? "weekend" : "weekday";
}

export function getTimeBandForHour(
  hour24: number,
  config: PricingSystemConfig = PRICING_CONFIG
): TimeBandType {
  if (hour24 >= config.nightStartHour24) return "night";
  if (hour24 >= config.peakStartHour24) return "peak";
  return "off_peak";
}

export function isMorningOfferWindow(
  startHour24: number,
  turfId: TurfId,
  dayRateType: DayRateType,
  selectedDurationMinutes: number,
  config: PricingSystemConfig = PRICING_CONFIG
): boolean {
  const offer = config.morningOffer;
  if (!offer.isActive) return false;
  if (!offer.applicableTurfs.includes(turfId)) return false;
  if (offer.applicableDays !== "everyday" && offer.applicableDays !== dayRateType) {
    return false;
  }
  if (startHour24 < offer.startHour24 || startHour24 >= offer.endHour24) {
    return false;
  }
  return offer.eligibleSelectedDurationsMinutes.includes(selectedDurationMinutes);
}

export function isOfferActiveForBooking(
  offer: ManagedOffer,
  params: {
    turfId: TurfId;
    dateIso: string;
    dayRateType: DayRateType;
    startHour24: number;
    startMinute?: number;
    selectedDurationMinutes: number;
    closingHour24: number;
  }
): boolean {
  if (!offer.isActive) return false;
  if (offer.applicableTurf !== "both" && offer.applicableTurf !== params.turfId) {
    return false;
  }
  if (
    offer.applicableDays !== "everyday" &&
    offer.applicableDays !== params.dayRateType
  ) {
    return false;
  }
  const startMins = params.startMinute ?? params.startHour24 * 60;
  if (startMins < offer.startHour24 * 60 || startMins >= offer.endHour24 * 60) {
    return false;
  }
  if (!offer.eligibleDurations.includes(params.selectedDurationMinutes)) {
    return false;
  }
  if (params.dateIso) {
    if (offer.startDate && params.dateIso < offer.startDate) return false;
    if (offer.expiryDate && params.dateIso > offer.expiryDate) return false;
  }

  const playingMins =
    offer.ruleType === "bonus_play_duration"
      ? Math.max(
          params.selectedDurationMinutes,
          offer.bonusPlayingMinutes ?? PRICING_CONFIG.morningOffer.playingDurationMinutes
        )
      : params.selectedDurationMinutes;

  return startMins + playingMins <= params.closingHour24 * 60;
}

export const DEFAULT_MANAGED_MORNING_OFFER: ManagedOffer = {
  id: PRICING_CONFIG.morningOffer.id,
  title: PRICING_CONFIG.morningOffer.title,
  badge: PRICING_CONFIG.morningOffer.badge,
  description: PRICING_CONFIG.morningOffer.description,
  applicableTurf: "both",
  applicableDays: "everyday",
  startHour24: PRICING_CONFIG.morningOffer.startHour24,
  endHour24: PRICING_CONFIG.morningOffer.endHour24,
  startDate: null,
  expiryDate: null,
  eligibleDurations: [...PRICING_CONFIG.morningOffer.eligibleSelectedDurationsMinutes],
  ruleType: "bonus_play_duration",
  bonusPlayingMinutes: PRICING_CONFIG.morningOffer.playingDurationMinutes,
  discountPercent: null,
  discountFlat: null,
  isActive: PRICING_CONFIG.morningOffer.isActive,
  sortOrder: 1,
  updatedAt: null,
};

/**
 * Pure booking quote calculator supporting live Supabase turf rates, operating
 * hours, and active promotional offers while defaulting cleanly to static config.
 */
export function calculateBookingQuote(params: {
  turfId: TurfId;
  dateIso: string;
  startHour24: number;
  startMinute?: number;
  selectedDurationMinutes: number;
  config?: PricingSystemConfig;
  turfConfig?: TurfConfigRecord;
  offers?: ManagedOffer[];
  openingHour24?: number;
  closingHour24?: number;
}): BookingQuoteResult {
  const {
    turfId,
    dateIso,
    startHour24,
    startMinute,
    selectedDurationMinutes,
    config = PRICING_CONFIG,
    turfConfig,
    offers,
    openingHour24 = config.openingHour24,
    closingHour24 = config.closingHour24,
  } = params;

  const startTotalMinutes = startMinute ?? startHour24 * 60;
  const effectiveHourFloor = Math.floor(startTotalMinutes / 60);

  const meta = TURF_META[turfId];
  const rates = config.turfRates[turfId];
  const dayRateType = getDayRateTypeFromIso(dateIso);
  const dayRateLabel =
    dayRateType === "weekend"
      ? "Weekend Rate (Sat–Sun)"
      : "Weekday Rate (Mon–Fri)";

  const hourlyRate = turfConfig
    ? dayRateType === "weekend"
      ? turfConfig.weekendRate
      : turfConfig.weekdayRate
    : dayRateType === "weekend"
    ? rates.weekendOffPeak
    : rates.weekdayOffPeak;

  const candidateOffers = offers ?? [DEFAULT_MANAGED_MORNING_OFFER];

  let bestOffer: ManagedOffer | null = null;
  let bestSavings = -1;
  let bestEffectivePlayingMinutes = selectedDurationMinutes;
  let bestChargeableMinutes = selectedDurationMinutes;
  let bestEstimatedTotal = Math.round((hourlyRate * selectedDurationMinutes) / 60);
  let bestNormalPrice = bestEstimatedTotal;

  for (const offer of candidateOffers) {
    if (
      !isOfferActiveForBooking(offer, {
        turfId,
        dateIso,
        dayRateType,
        startHour24: effectiveHourFloor,
        startMinute: startTotalMinutes,
        selectedDurationMinutes,
        closingHour24,
      })
    ) {
      continue;
    }

    let playingMins = selectedDurationMinutes;
    let chargeableMins = selectedDurationMinutes;
    let total = Math.round((hourlyRate * selectedDurationMinutes) / 60);
    let normal = total;

    if (offer.ruleType === "bonus_play_duration") {
      playingMins = Math.max(
        selectedDurationMinutes,
        offer.bonusPlayingMinutes ?? config.morningOffer.playingDurationMinutes
      );
      chargeableMins = Math.min(selectedDurationMinutes, 60);
      normal = Math.round((hourlyRate * playingMins) / 60);
      total = Math.round((hourlyRate * chargeableMins) / 60);
    } else if (offer.ruleType === "percent_off" && offer.discountPercent) {
      const discount = Math.round((normal * Number(offer.discountPercent)) / 100);
      total = Math.max(0, normal - discount);
    } else if (offer.ruleType === "flat_off" && offer.discountFlat) {
      total = Math.max(0, normal - Number(offer.discountFlat));
    }

    const savings = Math.max(0, normal - total);
    if (savings > bestSavings) {
      bestSavings = savings;
      bestOffer = offer;
      bestEffectivePlayingMinutes = playingMins;
      bestChargeableMinutes = chargeableMins;
      bestEstimatedTotal = total;
      bestNormalPrice = normal;
    }
  }

  const endTotalMinutes = startTotalMinutes + bestEffectivePlayingMinutes;
  const isValidSlotWindow =
    startTotalMinutes >= openingHour24 * 60 &&
    endTotalMinutes <= closingHour24 * 60;

  const timeBand = getTimeBandForHour(effectiveHourFloor, config);

  const timeBandLabel =
    dayRateType === "weekend"
      ? "Weekend Rate (Sat–Sun)"
      : "Weekday Rate (Mon–Fri)";

  const paymentSplit = calculatePaymentSplit(bestEstimatedTotal);

  return {
    turfId,
    turfCode: turfConfig?.code ?? meta.code,
    turfName: turfConfig?.name ?? meta.name,
    dayRateType,
    dayRateLabel,
    timeBand,
    timeBandLabel,
    isPlaceholderRate: false,
    rateNotice: null,
    hourlyRate,
    selectedDurationMinutes,
    effectivePlayingMinutes: bestEffectivePlayingMinutes,
    effectivePlayingLabel: formatDurationLabel(bestEffectivePlayingMinutes),
    chargeableMinutes: bestChargeableMinutes,
    normalPrice: bestNormalPrice,
    isMorningOfferEligible: Boolean(bestOffer),
    appliedOfferTitle: bestOffer ? bestOffer.title : null,
    savingsAmount: bestOffer ? Math.max(0, bestNormalPrice - bestEstimatedTotal) : 0,
    estimatedTotal: bestEstimatedTotal,
    advancePercent: paymentSplit.advancePercent,
    advanceAmount: paymentSplit.advanceAmount,
    remainingAmount: paymentSplit.remainingAmount,
    endTimeFormatted: formatTime12FromMinutes(endTotalMinutes),
    isValidSlotWindow,
  };
}
