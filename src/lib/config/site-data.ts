import {
  BusinessContactConfig,
  FacilityItem,
  GalleryItem,
  HeroStatItem,
  OfferItem,
  SiteContentConfig,
  TestimonialItem,
  TurfSpec,
} from "@/types/domain";
import { PRICING_CONFIG } from "@/lib/config/pricing";

/**
 * Modular Frontend Data Layer
 * ---------------------------------------------------------------------------
 * Single source of truth for contact info, address, stats, turfs, and gallery.
 * Uses compressed WebP assets and centralized PRICING_CONFIG.
 */

export const BUSINESS_CONTACT: BusinessContactConfig = {
  brandName: "NEXGEN BOX CRICKET",
  tagline: "Premier Indoor Box Cricket Arena",
  websiteUrl: "https://nexgen-lake.vercel.app",
  isPlaceholderContact: false,
  isAddressVerified: false,
  addressLine1: "Nexgen Box Cricket Arena",
  addressLine2: "Exact venue location pin verified via official Google Maps link",
  cityStatePin: "Full street address awaiting final owner update",
  phoneDisplay: "+91 6303-423885",
  phoneRaw: "916303423885",
  whatsappNumber: "916303423885",
  email: "Nexgenboxcricket@gmail.com",
  openingHoursDisplay: "06:00 AM – 12:00 AM Daily",
  openingTime24: "06:00",
  closingTime24: "24:00",
  googleMapsUrl: "https://maps.app.goo.gl/aASYJATpP8TwpuxX9",
  googleMapsEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3806.8!2d78.4!3d17.4!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMTfCsDI0JzAwLjAiTiA3OMKwMjQnMDAuMCJF!5e0!3m2!1sen!2sin!4v1600000000000!5m2!1sen!2sin",
  googleBusinessUrl: "https://maps.app.goo.gl/aASYJATpP8TwpuxX9",
  googleReviewUrl: null,
  instagramHandle: "@nexgenboxcricket",
  instagramUrl: "https://instagram.com",
  logoDarkPath: "/brand/nexgen-logo-tight-trans.png",
  logoLightPath: "/brand/nexgen-logo-tight-trans.png",
};

/** Editable venue stats — factual figures only, no unproven claims */
export const HERO_STATS: HeroStatItem[] = [
  { id: "stat-turfs", value: "2", label: "Indoor Cricket Turfs" },
  { id: "stat-hours", value: "6 AM – 12 AM", label: "Daily Match Hours" },
  { id: "stat-offer", value: "9 AM – 3 PM", label: "Morning 1 Hr = 2 Hrs" },
];

export const SITE_CONTENT: SiteContentConfig = {
  hero: {
    eyebrow: "INDOOR BOX CRICKET ARENA",
    headlineLine1: "YOUR GAME.",
    headlineLine2: "YOUR TURF. YOUR RULES.",
    supportingText: "Book your match. Bring your squad. Own the pitch.",
    primaryCta: "BOOK YOUR TURF",
    secondaryCta: "EXPLORE OUR TURFS",
    backgroundImage: "/images/hero-arena.webp",
    backgroundAlt:
      "Floodlit indoor box cricket arena at Nexgen with stadium lighting and green turf",
  },
  editorial: {
    eyebrow: "WHY CHOOSE US",
    primaryHeadline: "MORE THAN JUST A TURF.",
    supportingHeadline: "BUILT FOR PLAYERS WHO DEMAND THE BEST.",
    body: "Engineered for crisp bounce, high-intensity competition, and zero glare under stadium LEDs. Two independent turfs — Big Turf (Turf 1) and Small Turf (Turf 2).",
    image: "/images/editorial-batsman.webp",
    imageAlt: "Batsman ready for delivery under arena spotlights",
  },
  about: {
    eyebrow: "ABOUT NEXGEN",
    headline: "TWO TURFS. ENDLESS POSSIBILITIES.",
    lead: "Choose the perfect turf for your game. Whether it's a big-squad tournament on Big Turf (Turf 1) or a fast-paced casual clash on Small Turf (Turf 2), we've got you covered.",
    cricketStory:
      "Nexgen Box Cricket operates two independent, high-performance turfs with professional-grade turf surface, anti-glare floodlights, 10-minute temporary slot holds, and 10% advance online booking.",
    whyVisitPoints: [
      "Quality synthetic cricket turf with consistent bounce",
      "Bright overhead stadium floodlights for evening matches",
      "Dugout seating & spectator benches",
      "Enclosed perimeter netting for uninterrupted play",
    ],
    image: "/images/stumps-detail.webp",
    imageAlt: "Cricket stumps and pitch detail at Nexgen",
  },
};

export const TURFS: TurfSpec[] = [
  {
    id: "turf-1",
    code: "TURF 1",
    shortName: "Big Turf",
    name: "Big Turf",
    displayLabel: "Big Turf (Turf 1)",
    editorialTitle: "IDEAL FOR LARGER SQUADS, TOURNAMENTS & BIG MATCHES.",
    subtitle: "Spacious tournament & full-squad arena",
    description:
      "Our flagship full-size indoor box cricket enclosure designed for larger squads, competitive leagues, and high-intensity weekend rivalries.",
    image: "/images/turf-1.webp",
    imageAlt: "Nexgen Big Turf (Turf 1) indoor box cricket arena with bright floodlights",
    capacityLabel: "Larger Squads & Tournaments",
    dimensionsLabel: "Full-Size Box Enclosure",
    surfaceType: "Pro-Bounce Championship Turf",
    isMaintenanceMode: false,
    hourlyRates: PRICING_CONFIG.turfRates["turf-1"],
    facilities: [
      "Overhead Floodlights",
      "Sideline Seating",
      "Full Enclosure Nets",
      "Independent Schedule",
    ],
    allowedDurationsMinutes: [60, 120, 180, 240],
    nextAvailableHint: "Open daily • 06:00 AM – 12:00 AM",
  },
  {
    id: "turf-2",
    code: "TURF 2",
    shortName: "Small Turf",
    name: "Small Turf",
    displayLabel: "Small Turf (Turf 2)",
    editorialTitle: "PERFECT FOR SMALL GROUPS & FAST-PACED MATCHES.",
    subtitle: "Compact high-tempo cricket box",
    description:
      "Dedicated second indoor cricket turf tailored for quick evening overs, small-group matches, and focused net rivalries.",
    image: "/images/turf-2.webp",
    imageAlt: "Nexgen Small Turf (Turf 2) viewed down the pitch line",
    capacityLabel: "Small Groups & Casual Matches",
    dimensionsLabel: "Compact Box Enclosure",
    surfaceType: "High-Density Cricket Turf",
    isMaintenanceMode: false,
    hourlyRates: PRICING_CONFIG.turfRates["turf-2"],
    facilities: [
      "Overhead Floodlights",
      "Dugout Benches",
      "Full Enclosure Nets",
      "Independent Schedule",
    ],
    allowedDurationsMinutes: [60, 120, 180, 240],
    nextAvailableHint: "Open daily • 06:00 AM – 12:00 AM",
  },
];

export const FACILITIES: FacilityItem[] = [
  {
    id: "fac-turf",
    title: "Top Quality Turf",
    detail: "Well-maintained multi-filament synthetic cricket turf.",
    confirmedByOwner: true,
  },
  {
    id: "fac-lights",
    title: "Bright Floodlights",
    detail: "High-lumen overhead LEDs for clear ball tracking.",
    confirmedByOwner: true,
  },
  {
    id: "fac-security",
    title: "Safe & Enclosed",
    detail: "Controlled indoor enclosure with full perimeter netting.",
    confirmedByOwner: true,
  },
  {
    id: "fac-seating",
    title: "Team Seating",
    detail: "Sideline dugout benches for waiting players.",
    confirmedByOwner: true,
  },
  {
    id: "fac-schedule",
    title: "Independent Schedules",
    detail: "Big Turf (Turf 1) and Small Turf (Turf 2) book independently.",
    confirmedByOwner: true,
  },
];

export const OFFERS: OfferItem[] = [
  {
    id: PRICING_CONFIG.morningOffer.id,
    title: PRICING_CONFIG.morningOffer.title,
    badge: PRICING_CONFIG.morningOffer.badge,
    description: PRICING_CONFIG.morningOffer.description,
    discountLabel: "BOOK 1 HR • PLAY 2 HRS",
    applicableTurf: "Both Turfs",
    couponCode: "MORNING 9AM-3PM",
    validUntil: PRICING_CONFIG.morningOffer.validUntil,
    terms: PRICING_CONFIG.morningOffer.terms,
    isActive: PRICING_CONFIG.morningOffer.isActive,
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "gal-1",
    title: "Floodlit Pitch Center",
    category: "Turf 1",
    image: "/images/hero-arena.webp",
    alt: "Wide floodlit indoor box cricket arena at Nexgen",
    aspect: "wide",
  },
  {
    id: "gal-2",
    title: "Big Turf (Turf 1) Enclosure",
    category: "Turf 1",
    image: "/images/turf-1.webp",
    alt: "Big Turf (Turf 1) pitch with sideline seating benches",
    aspect: "square",
  },
  {
    id: "gal-3",
    title: "Small Turf (Turf 2) Bowler's View",
    category: "Turf 2",
    image: "/images/turf-2.webp",
    alt: "Small Turf (Turf 2) viewed down the wicket line",
    aspect: "square",
  },
  {
    id: "gal-4",
    title: "Match Play — In the Spotlight",
    category: "Cricket Matches",
    image: "/images/editorial-batsman.webp",
    alt: "Cricketer with bat under stadium floodlights",
    aspect: "portrait",
  },
  {
    id: "gal-5",
    title: "Crease & Stumps Detail",
    category: "Cricket Matches",
    image: "/images/stumps-detail.webp",
    alt: "Timber stumps set along the white crease on artificial turf",
    aspect: "square",
  },
  {
    id: "gal-6",
    title: "Evening Squad Session",
    category: "Events",
    image: "/images/hero-arena.webp",
    alt: "Evening match under overhead LED lights",
    aspect: "wide",
  },
];

export const TESTIMONIALS: TestimonialItem[] = [];
