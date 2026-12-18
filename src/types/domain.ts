export type TurfId = "turf-1" | "turf-2";

export type DayRateType = "weekday" | "weekend";

export type TimeBandType = "off_peak" | "peak" | "night";

export type SlotStatus =
  | "available"
  | "selected"
  | "booked"
  | "held"
  | "unavailable";

export interface HeroStatItem {
  id: string;
  value: string;
  label: string;
}

export interface BookingRuleItem {
  id: "advance" | "confirmation" | "schedules" | "morning_offer";
  title: string;
  summary: string;
  detail: string;
  isPlaceholder: boolean;
}

export interface BusinessContactConfig {
  brandName: string;
  tagline: string;
  websiteUrl: string;
  isPlaceholderContact: boolean;
  isAddressVerified: boolean;
  addressLine1: string;
  addressLine2: string;
  cityStatePin: string;
  phoneDisplay: string;
  phoneRaw: string;
  whatsappNumber: string;
  email: string;
  openingHoursDisplay: string;
  openingTime24: string;
  closingTime24: string;
  googleMapsUrl: string;
  googleMapsEmbedUrl: string;
  googleBusinessUrl: string;
  googleReviewUrl: string | null;
  instagramHandle: string;
  instagramUrl: string;
  logoDarkPath: string | null;
  logoLightPath: string | null;
}

export interface TurfPricingRates {
  weekdayOffPeak: number;
  weekendOffPeak: number;
  weekdayPeak: number;
  weekendPeak: number;
  weekdayNight: number;
  weekendNight: number;
  isPlaceholderPeakPricing: boolean;
  isPlaceholderNightPricing: boolean;
}

export interface MorningOfferConfig {
  id: string;
  title: string;
  badge: string;
  headline: string;
  scheduleLabel: string;
  description: string;
  /** 24-hour inclusive start (e.g. 9 = 9:00 AM) */
  startHour24: number;
  /** 24-hour exclusive end (e.g. 15 = 3:00 PM) */
  endHour24: number;
  applicableDays: "everyday" | "weekday" | "weekend";
  applicableTurfs: TurfId[];
  chargeableDurationMinutes: number;
  playingDurationMinutes: number;
  eligibleSelectedDurationsMinutes: number[];
  validUntil: string;
  terms: string;
  isActive: boolean;
}

export interface PricingSystemConfig {
  openingHour24: number;
  closingHour24: number;
  /** 24-hour start of evening peak rates (e.g. 16 = 4:00 PM) */
  peakStartHour24: number;
  /** 24-hour start of night tariff window (e.g. 19 = 7:00 PM onwards) */
  nightStartHour24: number;
  peakRateNote: string;
  nightRateNote: string;
  turfRates: Record<TurfId, TurfPricingRates>;
  morningOffer: MorningOfferConfig;
}

export interface BookingQuoteResult {
  turfId: TurfId;
  turfCode: string;
  turfName: string;
  dayRateType: DayRateType;
  dayRateLabel: string;
  timeBand: TimeBandType;
  timeBandLabel: string;
  isPlaceholderRate: boolean;
  rateNotice: string | null;
  hourlyRate: number;
  selectedDurationMinutes: number;
  effectivePlayingMinutes: number;
  effectivePlayingLabel: string;
  chargeableMinutes: number;
  normalPrice: number;
  isMorningOfferEligible: boolean;
  appliedOfferTitle: string | null;
  savingsAmount: number;
  estimatedTotal: number;
  advancePercent: number;
  advanceAmount: number;
  remainingAmount: number;
  endTimeFormatted: string;
  isValidSlotWindow: boolean;
}

export interface TurfSpec {
  id: TurfId;
  code: string;
  shortName: string;
  name: string;
  displayLabel: string;
  editorialTitle: string;
  subtitle: string;
  description: string;
  image: string;
  imageAlt: string;
  secondaryImage?: string;
  capacityLabel: string;
  dimensionsLabel: string;
  surfaceType: string;
  isMaintenanceMode: boolean;
  hourlyRates: TurfPricingRates;
  facilities: string[];
  allowedDurationsMinutes: number[];
  nextAvailableHint: string;
}

export interface FacilityItem {
  id: string;
  title: string;
  detail: string;
  confirmedByOwner: boolean;
}

export interface OfferItem {
  id: string;
  title: string;
  badge: string;
  description: string;
  discountLabel: string;
  applicableTurf: "Both Turfs" | "Turf 1" | "Turf 2";
  couponCode: string;
  validUntil: string;
  terms: string;
  isActive: boolean;
}

export interface GalleryItem {
  id: string;
  title: string;
  category:
    | "Turf 1"
    | "Turf 2"
    | "Cricket Matches"
    | "Events"
    | "Facilities"
    | "Customer Moments";
  image: string;
  alt: string;
  aspect: "wide" | "portrait" | "square";
}

export interface SiteSettingsRecord {
  id: number;
  siteStatus: "open" | "closed";
  bookingEnabled: boolean;
  openingHour24: number;
  closingHour24: number;
  announcementText: string;
  contactPhoneDisplay: string;
  contactPhoneRaw: string;
  whatsappNumber: string;
  contactEmail: string;
  googleMapsUrl: string;
  openingHoursDisplay: string;
  updatedAt: string | null;
}

export interface TurfConfigRecord {
  id: TurfId;
  code: string;
  name: string;
  description: string;
  capacityLabel: string;
  surfaceType: string;
  weekdayRate: number;
  weekendRate: number;
  allowedDurationsMinutes: number[];
  isMaintenance: boolean;
  maintenanceNote: string;
  updatedAt: string | null;
}

export type OfferRuleType = "bonus_play_duration" | "percent_off" | "flat_off";

export interface ManagedOffer {
  id: string;
  title: string;
  badge: string;
  description: string;
  applicableTurf: "both" | TurfId;
  applicableDays: "everyday" | "weekday" | "weekend";
  startHour24: number;
  endHour24: number;
  startDate: string | null;
  expiryDate: string | null;
  eligibleDurations: number[];
  ruleType: OfferRuleType;
  bonusPlayingMinutes: number | null;
  discountPercent: number | null;
  discountFlat: number | null;
  isActive: boolean;
  sortOrder: number;
  updatedAt: string | null;
}

export interface SiteContentRecord {
  id: number;
  heroHeading: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  aboutHeading: string;
  aboutDescription: string;
  aboutSupportingContent: string;
  updatedAt: string | null;
}

export type GalleryCategory =
  | "Turf 1"
  | "Turf 2"
  | "Cricket Matches"
  | "Events"
  | "Facilities";

export interface ManagedGalleryItem {
  id: number;
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  storagePath: string | null;
  altText: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string | null;
}

export interface PublicWebsiteConfig {
  settings: SiteSettingsRecord;
  turfs: TurfConfigRecord[];
  offers: ManagedOffer[];
  content: SiteContentRecord;
  gallery: ManagedGalleryItem[];
  source: "database" | "fallback";
  missingTables: string[];
}

export interface TestimonialItem {
  id: string;
  author: string;
  context: string;
  quote: string;
  isVerifiedOwnerEntry: boolean;
}

export interface SiteContentConfig {
  hero: {
    eyebrow: string;
    headlineLine1: string;
    headlineLine2: string;
    supportingText: string;
    primaryCta: string;
    secondaryCta: string;
    backgroundImage: string;
    backgroundAlt: string;
  };
  editorial: {
    eyebrow: string;
    primaryHeadline: string;
    supportingHeadline: string;
    body: string;
    image: string;
    imageAlt: string;
  };
  about: {
    eyebrow: string;
    headline: string;
    lead: string;
    cricketStory: string;
    whyVisitPoints: string[];
    image: string;
    imageAlt: string;
  };
}

export type BookingWorkflowStatus =
  | "reserved"
  | "pending"
  | "confirmed"
  | "cancellation_requested"
  | "rejected"
  | "cancelled"
  | "expired";

export type BookingSourceType = "online" | "offline" | "admin_block";

export type PaymentStatusType =
  | "unpaid"
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "not_required";

export type ExtensionRequestStatus =
  | "none"
  | "pending"
  | "approved"
  | "rejected";

export interface BookingAuditLogRecord {
  id: number;
  booking_id: number;
  action: string;
  actor_type: "customer" | "admin" | "system";
  actor_label: string;
  summary: string;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
}

export interface CustomerManagedBooking {
  id: number;
  reference_id: string;
  turf_id: TurfId;
  turf_name: string;
  booking_date: string;
  start_hour: number;
  start_minute: number | null;
  start_time: string;
  end_time: string;
  selected_duration_minutes: number;
  effective_playing_minutes: number;
  playing_duration_label: string;
  customer_name: string;
  customer_phone: string;
  player_count: string | null;
  special_requests: string | null;
  pricing_tier: DayRateType;
  hourly_rate: number | null;
  applied_offer: string | null;
  estimated_total: number | null;
  booking_source: BookingSourceType;
  payment_gateway: string;
  payment_status: PaymentStatusType;
  payment_reference: string | null;
  payment_order_id: string | null;
  advance_percent: number;
  advance_amount: number;
  remaining_amount: number;
  payment_verified_at: string | null;
  reservation_expires_at: string | null;
  status: BookingWorkflowStatus;
  cancellation_reason: string | null;
  cancellation_requested_at: string | null;
  extension_status: ExtensionRequestStatus;
  extension_minutes: number | null;
  extension_start_minute: number | null;
  extension_end_time: string | null;
  extension_charge: number | null;
  extension_requested_at: string | null;
  extension_resolved_at: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  confirmed_at: string | null;
}
