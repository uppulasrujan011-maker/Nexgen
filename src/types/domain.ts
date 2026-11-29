export type TurfId = "turf-1" | "turf-2";

export type PricingSlotType = "weekday" | "weekend" | "peak" | "off_peak" | "special";

export type SlotStatus =
  | "available"
  | "selected"
  | "booked"
  | "held"
  | "unavailable";

export interface BusinessContactConfig {
  brandName: string;
  tagline: string;
  /** Clearly marked placeholder defaults editable from /admin later */
  isPlaceholderContact: boolean;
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
  googleReviewUrl: string | null;
  instagramHandle: string;
  instagramUrl: string;
  logoDarkPath: string | null;
  logoLightPath: string | null;
}

export interface TurfSpec {
  id: TurfId;
  code: string;
  name: string;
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
  hourlyRates: {
    weekdayOffPeak: number;
    weekdayPeak: number;
    weekend: number;
    isPlaceholderPricing: boolean;
  };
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
  applicableTurf: "Both Turfs" | "Turf 01" | "Turf 02";
  couponCode: string;
  validUntil: string;
  terms: string;
  isActive: boolean;
}

export interface CafeMenuItem {
  id: string;
  name: string;
  category: "Food" | "Snacks" | "Beverages" | "Combos" | "Special Items";
  description: string;
  price: number;
  image: string;
  isFeatured: boolean;
  isAvailable: boolean;
}

export interface GalleryItem {
  id: string;
  title: string;
  category:
    | "Turf 1"
    | "Turf 2"
    | "Cricket Matches"
    | "Events"
    | "Cafe"
    | "Customer Moments";
  image: string;
  alt: string;
  aspect: "wide" | "portrait" | "square";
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
    cafeStory: string;
    whyVisitPoints: string[];
    image: string;
    imageAlt: string;
  };
}
