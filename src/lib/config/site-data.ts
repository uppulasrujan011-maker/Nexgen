import {
  BusinessContactConfig,
  FacilityItem,
  GalleryItem,
  OfferItem,
  SiteContentConfig,
  TestimonialItem,
  TurfSpec,
} from "@/types/domain";

/**
 * Modular Frontend Data Layer
 * ---------------------------------------------------------------------------
 * Single-source configuration updated for the modern Smashbox-style redesign.
 */

export const BUSINESS_CONTACT: BusinessContactConfig = {
  brandName: "NEXGEN BOX CRICKET",
  tagline: "Premier Indoor Box Cricket Arena",
  isPlaceholderContact: true,
  addressLine1: "Nexgen Box Cricket Arena",
  addressLine2: "Main Sports Hub Area",
  cityStatePin: "Telangana, India",
  phoneDisplay: "+91 98765 43210",
  phoneRaw: "919876543210",
  whatsappNumber: "919876543210",
  email: "bookings@nexgenboxcricket.in",
  openingHoursDisplay: "06:00 AM – 12:00 AM Daily",
  openingTime24: "06:00",
  closingTime24: "24:00",
  googleMapsUrl: "https://maps.app.goo.gl/aASYJATpP8TwpuxX9",
  googleReviewUrl: null,
  instagramHandle: "@nexgenboxcricket",
  instagramUrl: "https://instagram.com",
  logoDarkPath: "/brand/nexgen-logo.png",
  logoLightPath: "/brand/nexgen-logo.png",
};

export const SITE_CONTENT: SiteContentConfig = {
  hero: {
    eyebrow: "PREMIER INDOOR CRICKET ARENA",
    headlineLine1: "YOUR GAME.",
    headlineLine2: "YOUR TURF. YOUR RULES.",
    supportingText:
      "Book your match. Bring your squad. Own the pitch.",
    primaryCta: "BOOK YOUR TURF",
    secondaryCta: "EXPLORE OUR TURFS",
    backgroundImage: "/images/hero-arena.jpg",
    backgroundAlt:
      "Floodlit indoor box cricket arena at Nexgen with stadium lighting and green turf",
  },
  editorial: {
    eyebrow: "WHY CHOOSE US",
    primaryHeadline: "MORE THAN JUST A TURF.",
    supportingHeadline: "BUILT FOR PLAYERS WHO DEMAND THE BEST.",
    body: "Engineered for crisp bounce, high-intensity competition, and zero glare under stadium LEDs. Two independent turfs with separate bookings.",
    image: "/images/editorial-batsman.jpg",
    imageAlt: "Batsman ready for delivery under arena spotlights",
  },
  about: {
    eyebrow: "ABOUT NEXGEN",
    headline: "TWO TURFS. ENDLESS POSSIBILITIES.",
    lead: "Choose the perfect turf for your game. Whether it's a casual evening match or an intense squad tournament, we've got you covered.",
    cricketStory:
      "Nexgen Box Cricket operates two independent, high-performance turfs with professional grade turf surface, anti-glare floodlights, and direct WhatsApp booking.",
    whyVisitPoints: [
      "Quality synthetic cricket turf with true bounce",
      "Bright overhead stadium floodlights for night matches",
      "Dugout seating & shaded spectator benches",
      "Safe and secure enclosed netting all around",
    ],
    image: "/images/stumps-detail.jpg",
    imageAlt: "Cricket stumps and pitch detail at Nexgen",
  },
};

export const TURFS: TurfSpec[] = [
  {
    id: "turf-1",
    code: "TURF 01",
    name: "Small Turf (Turf 01)",
    editorialTitle: "PERFECT FOR SMALL GROUPS & CASUAL MATCHES.",
    subtitle: "Ideal for 6-10 players",
    description:
      "Engineered for fast-paced short-format box cricket. Features high-density pro turf, perimeter safety netting, and dedicated team benches.",
    image: "/images/turf-1.jpg",
    imageAlt: "Nexgen Small Turf 01 with bright floodlights",
    capacityLabel: "6–10 Players",
    dimensionsLabel: "20m × 10m",
    surfaceType: "High-Density Cricket Turf",
    isMaintenanceMode: false,
    hourlyRates: {
      weekdayOffPeak: 600,
      weekdayPeak: 800,
      weekend: 1000,
      isPlaceholderPricing: true,
    },
    facilities: [
      "Floodlights",
      "Parking",
      "Seating",
      "Safety Nets",
    ],
    allowedDurationsMinutes: [60, 90, 120],
    nextAvailableHint: "Open today • 06:00 AM – 12:00 AM",
  },
  {
    id: "turf-2",
    code: "TURF 02",
    name: "Big Turf (Turf 02)",
    editorialTitle: "IDEAL FOR LARGER GROUPS, TOURNAMENTS & MATCHES.",
    subtitle: "Ideal for 12-20 players",
    description:
      "Spacious championship enclosure designed for full-squad competitive cricket, tournament playoffs, and intense weekend leagues.",
    image: "/images/turf-2.jpg",
    imageAlt: "Nexgen Big Turf 02 viewed down the pitch line",
    capacityLabel: "12–20 Players",
    dimensionsLabel: "40m × 20m",
    surfaceType: "Pro-Bounce Championship Turf",
    isMaintenanceMode: false,
    hourlyRates: {
      weekdayOffPeak: 1000,
      weekdayPeak: 1200,
      weekend: 1400,
      isPlaceholderPricing: true,
    },
    facilities: [
      "Floodlights",
      "Seating",
      "Changing Room",
      "Drinking Water",
    ],
    allowedDurationsMinutes: [60, 90, 120],
    nextAvailableHint: "Open today • 06:00 AM – 12:00 AM",
  },
];

export const FACILITIES: FacilityItem[] = [
  {
    id: "fac-turf",
    title: "Top Quality Turf",
    detail: "Well-maintained & clean multi-filament synthetic cricket turf.",
    confirmedByOwner: true,
  },
  {
    id: "fac-lights",
    title: "Bright Floodlights",
    detail: "Professional high-lumen LEDs for clear sight day or night.",
    confirmedByOwner: true,
  },
  {
    id: "fac-security",
    title: "Safe & Secure",
    detail: "CCTV monitored venue with controlled squad access.",
    confirmedByOwner: true,
  },
  {
    id: "fac-seating",
    title: "Comfortable Amenities",
    detail: "Spacious team dugouts, changing rooms & drinking water.",
    confirmedByOwner: true,
  },
  {
    id: "fac-schedule",
    title: "Independent Schedules",
    detail: "Both turfs run separate live booking schedules simultaneously.",
    confirmedByOwner: true,
  },
];

export const OFFERS: OfferItem[] = [
  {
    id: "off-weekday",
    title: "Morning & Afternoon Pass",
    badge: "WEEKDAY SAVINGS",
    description:
      "Special discounted off-peak turf slots between 06:00 AM and 04:00 PM Monday through Friday.",
    discountLabel: "20% OFF",
    applicableTurf: "Both Turfs",
    couponCode: "NEXGEN20",
    validUntil: "Ongoing Promo",
    terms: "Valid on weekday morning and afternoon slots. Mention code during WhatsApp booking.",
    isActive: true,
  },
  {
    id: "off-squad",
    title: "2-Hour Squad Match Special",
    badge: "GROUP MATCH",
    description:
      "Book any 2-hour continuous match slot on Turf 01 or Turf 02 and receive an instant flat discount.",
    discountLabel: "₹300 OFF",
    applicableTurf: "Both Turfs",
    couponCode: "SQUAD2HR",
    validUntil: "Ongoing Promo",
    terms: "Applicable on 120-minute continuous match bookings.",
    isActive: true,
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "gal-1",
    title: "Floodlit Pitch Center",
    category: "Turf 1",
    image: "/images/hero-arena.jpg",
    alt: "Wide floodlit indoor box cricket arena at Nexgen",
    aspect: "wide",
  },
  {
    id: "gal-2",
    title: "Small Turf Enclosure",
    category: "Turf 1",
    image: "/images/turf-1.jpg",
    alt: "Small turf pitch with sideline seating benches",
    aspect: "square",
  },
  {
    id: "gal-3",
    title: "Big Turf Bowler's View",
    category: "Turf 2",
    image: "/images/turf-2.jpg",
    alt: "Championship cricket turf viewed down the wicket line",
    aspect: "square",
  },
  {
    id: "gal-4",
    title: "Match Play — In the Spotlight",
    category: "Cricket Matches",
    image: "/images/editorial-batsman.jpg",
    alt: "Cricketer with bat under stadium floodlights",
    aspect: "portrait",
  },
  {
    id: "gal-5",
    title: "Crease & Stumps Detail",
    category: "Cricket Matches",
    image: "/images/stumps-detail.jpg",
    alt: "Timber stumps set along the white crease on artificial turf",
    aspect: "square",
  },
  {
    id: "gal-6",
    title: "Evening Squad Session",
    category: "Events",
    image: "/images/hero-arena.jpg",
    alt: "Evening match under overhead LED lights",
    aspect: "wide",
  },
];

export const TESTIMONIALS: TestimonialItem[] = [];
