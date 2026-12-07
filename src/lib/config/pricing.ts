import {
  BookingQuoteResult,
  BookingRuleItem,
  DayRateType,
  PricingSystemConfig,
  TimeBandType,
  TurfId,
} from "@/types/domain";

/**
 * Centralized Nexgen Pricing, Rules & Morning Offer Configuration
 * ---------------------------------------------------------------------------
 * Official daytime rates (06:00 AM – 04:00 PM) serve as Off-Peak rates.
 * Peak (04:00 PM – 07:00 PM) and Night (07:00 PM – 12:00 AM) rates are
 * editable placeholder values until owner finalization.
 */
export const PRICING_CONFIG: PricingSystemConfig = {
  openingHour24: 6, // 06:00 AM
  closingHour24: 24, // 12:00 AM Midnight
  peakStartHour24: 16, // 04:00 PM onwards = Peak
  nightStartHour24: 19, // 07:00 PM onwards = Night
  peakRateNote:
    "Placeholder Peak tariff (04:00 PM – 07:00 PM) — final rate confirmed on WhatsApp.",
  nightRateNote:
    "Placeholder Night tariff (07:00 PM – 12:00 AM) — final rate confirmed on WhatsApp.",
  turfRates: {
    "turf-1": {
      weekdayOffPeak: 800,
      weekendOffPeak: 1000,
      weekdayPeak: 1000,
      weekendPeak: 1200,
      weekdayNight: 1200,
      weekendNight: 1400,
      isPlaceholderPeakPricing: true,
      isPlaceholderNightPricing: true,
    },
    "turf-2": {
      weekdayOffPeak: 600,
      weekendOffPeak: 700,
      weekdayPeak: 800,
      weekendPeak: 900,
      weekdayNight: 900,
      weekendNight: 1000,
      isPlaceholderPeakPricing: true,
      isPlaceholderNightPricing: true,
    },
  },
  morningOffer: {
    id: "morning-special",
    title: "Morning Special — Book 1 Hour, Play 2 Hours",
    badge: "MORNING SPECIAL",
    headline: "BOOK 1 HOUR. PLAY 2 HOURS.",
    scheduleLabel: "EVERY DAY | 9 AM – 3 PM",
    description:
      "Book 1 hour between 9:00 AM and 3:00 PM on any day and play 2 full hours at the applicable 1-hour weekday or weekend off-peak rate.",
    startHour24: 9,
    endHour24: 15, // Bookings starting 09:00 AM up to 02:59 PM
    applicableDays: "everyday",
    applicableTurfs: ["turf-1", "turf-2"],
    chargeableDurationMinutes: 60,
    playingDurationMinutes: 120,
    eligibleSelectedDurationsMinutes: [60, 90, 120],
    validUntil: "Every Day • 9:00 AM – 3:00 PM",
    terms:
      "Applicable on bookings starting between 9:00 AM and 3:00 PM daily. Pay the applicable 1-hour turf rate and get 2 hours of playing time.",
    isActive: true,
  },
};

export const BOOKING_RULES: BookingRuleItem[] = [
  {
    id: "advance",
    title: "Advance Amount",
    summary: "₹300 per booking",
    detail:
      "Confirm your slot with a ₹300 advance (placeholder rule) upon WhatsApp acknowledgement; balance payable at venue before kickoff.",
    isPlaceholder: true,
  },
  {
    id: "cancellation",
    title: "Cancellation Policy",
    summary: "6+ hours notice",
    detail:
      "Free cancellation or credit up to 6 hours before match start. Cancellations inside 6 hours forfeit the advance (placeholder rule).",
    isPlaceholder: true,
  },
  {
    id: "reschedule",
    title: "Reschedule Policy",
    summary: "4+ hours notice",
    detail:
      "One complimentary reschedule allowed at least 4 hours prior to kickoff, subject to open turf availability (placeholder rule).",
    isPlaceholder: true,
  },
  {
    id: "rain",
    title: "Rain & Weather Policy",
    summary: "Full unused credit",
    detail:
      "If heavy weather interrupts play in uncovered zones or prevents kickoff, unused minutes are credited toward a new slot (placeholder rule).",
    isPlaceholder: true,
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

export function formatEndTime(startHour: number, durationMinutes: number): string {
  const totalMins = startHour * 60 + durationMinutes;
  const endHour = Math.floor(totalMins / 60) % 24;
  const endMin = totalMins % 60;
  const period = endHour >= 12 ? "PM" : "AM";
  const h12 = endHour % 12 === 0 ? 12 : endHour % 12;
  return `${String(h12).padStart(2, "0")}:${String(endMin).padStart(2, "0")} ${period}`;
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

/**
 * Pure booking quote calculator used across Homepage Rate Table, Booking Page,
 * tests, and WhatsApp message generation.
 */
export function calculateBookingQuote(params: {
  turfId: TurfId;
  dateIso: string;
  startHour24: number;
  selectedDurationMinutes: number;
  config?: PricingSystemConfig;
}): BookingQuoteResult {
  const {
    turfId,
    dateIso,
    startHour24,
    selectedDurationMinutes,
    config = PRICING_CONFIG,
  } = params;

  const meta = TURF_META[turfId];
  const rates = config.turfRates[turfId];
  const dayRateType = getDayRateTypeFromIso(dateIso);
  const dayRateLabel =
    dayRateType === "weekend"
      ? "Weekend Rate (Sat–Sun)"
      : "Weekday Rate (Mon–Fri)";

  const isMorningOfferEligible = isMorningOfferWindow(
    startHour24,
    turfId,
    dayRateType,
    selectedDurationMinutes,
    config
  );

  const effectivePlayingMinutes = isMorningOfferEligible
    ? config.morningOffer.playingDurationMinutes
    : selectedDurationMinutes;

  const chargeableMinutes = isMorningOfferEligible
    ? config.morningOffer.chargeableDurationMinutes
    : selectedDurationMinutes;

  const startTotalMinutes = startHour24 * 60;
  const endTotalMinutes = startTotalMinutes + effectivePlayingMinutes;
  const isValidSlotWindow =
    startHour24 >= config.openingHour24 &&
    endTotalMinutes <= config.closingHour24 * 60;

  const timeBand = getTimeBandForHour(startHour24, config);

  let hourlyRate =
    dayRateType === "weekend" ? rates.weekendOffPeak : rates.weekdayOffPeak;
  let timeBandLabel = "Off-Peak (06:00 AM – 04:00 PM)";
  let isPlaceholderRate = false;
  let rateNotice: string | null = null;

  if (timeBand === "peak") {
    hourlyRate =
      dayRateType === "weekend" ? rates.weekendPeak : rates.weekdayPeak;
    timeBandLabel = "Peak Hours (04:00 PM – 07:00 PM)";
    isPlaceholderRate = rates.isPlaceholderPeakPricing;
    rateNotice = rates.isPlaceholderPeakPricing ? config.peakRateNote : null;
  } else if (timeBand === "night") {
    hourlyRate =
      dayRateType === "weekend" ? rates.weekendNight : rates.weekdayNight;
    timeBandLabel = "Night Hours (07:00 PM – 12:00 AM)";
    isPlaceholderRate = rates.isPlaceholderNightPricing;
    rateNotice = rates.isPlaceholderNightPricing ? config.nightRateNote : null;
  }

  const normalPrice = Math.round((hourlyRate * effectivePlayingMinutes) / 60);
  const estimatedTotal = Math.round((hourlyRate * chargeableMinutes) / 60);
  const savingsAmount = isMorningOfferEligible
    ? Math.max(0, normalPrice - estimatedTotal)
    : 0;

  return {
    turfId,
    turfCode: meta.code,
    turfName: meta.name,
    dayRateType,
    dayRateLabel,
    timeBand,
    timeBandLabel,
    isPlaceholderRate,
    rateNotice,
    hourlyRate,
    selectedDurationMinutes,
    effectivePlayingMinutes,
    effectivePlayingLabel: formatDurationLabel(effectivePlayingMinutes),
    chargeableMinutes,
    normalPrice,
    isMorningOfferEligible,
    appliedOfferTitle: isMorningOfferEligible ? config.morningOffer.title : null,
    savingsAmount,
    estimatedTotal,
    endTimeFormatted: formatEndTime(startHour24, effectivePlayingMinutes),
    isValidSlotWindow,
  };
}
