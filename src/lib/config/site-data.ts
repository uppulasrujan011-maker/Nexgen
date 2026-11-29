import {
  BusinessContactConfig,
  CafeMenuItem,
  FacilityItem,
  GalleryItem,
  OfferItem,
  SiteContentConfig,
  TestimonialItem,
  TurfSpec,
} from "@/types/domain";

/**
 * Modular Frontend Data Layer (Phase 1)
 * ---------------------------------------------------------------------------
 * All values below act as single-source frontend defaults until Phase 2
 * connects PostgreSQL / Supabase and the /admin CMS editor.
 * Placeholder contact details & pricing are explicitly flagged so the owner
 * can update them in /admin without touching component code.
 */

export const BUSINESS_CONTACT: BusinessContactConfig = {
  brandName: "NEXGEN BOX CRICKET & CAFE",
  tagline: "Indoor Box Cricket Arena & Lounge",
  isPlaceholderContact: true,
  addressLine1: "Nexgen Sports Arena (Placeholder Street Address — Edit in Admin)",
  addressLine2: "Near Main Sports Complex",
  cityStatePin: "India — Update City & PIN in Admin",
  phoneDisplay: "+91 98765 43210 (Placeholder)",
  phoneRaw: "919876543210",
  whatsappNumber: "919876543210",
  email: "bookings@nexgenboxcricket.in",
  openingHoursDisplay: "06:00 AM – 12:00 AM Daily (Placeholder Hours)",
  openingTime24: "06:00",
  closingTime24: "24:00",
  googleMapsUrl: "https://maps.app.goo.gl/aASYJATpP8TwpuxX9",
  googleReviewUrl: null,
  instagramHandle: "@nexgenboxcricket",
  instagramUrl: "https://instagram.com",
  // Drop official Nexgen logo files into public/brand/ and set paths here
  logoDarkPath: null,
  logoLightPath: null,
};

export const SITE_CONTENT: SiteContentConfig = {
  hero: {
    eyebrow: "TWO INDEPENDENT INDOOR TURFS • CAFE LOUNGE",
    headlineLine1: "PLAY YOUR GAME.",
    headlineLine2: "OWN YOUR MOMENT.",
    supportingText:
      "Step onto the turf. Bring your team. Experience cricket like never before at Nexgen Box Cricket & Cafe.",
    primaryCta: "BOOK YOUR TURF",
    secondaryCta: "EXPLORE NEXGEN",
    backgroundImage: "/images/hero-arena.jpg",
    backgroundAlt:
      "Floodlit indoor box cricket arena at Nexgen with green artificial turf, wooden stumps, and black enclosure nets",
  },
  editorial: {
    eyebrow: "THE ARENA STANDARD",
    primaryHeadline: "THIS IS MORE THAN A GAME.",
    supportingHeadline: "THIS IS WHERE THE GAME BEGINS.",
    body: "Built for crisp bounce, zero glare under stadium LEDs, and high-intensity evening overs with your squad — paired with a dedicated courtside cafe.",
    image: "/images/editorial-batsman.jpg",
    imageAlt:
      "Cricketer holding a wooden cricket bat under dramatic overhead spotlighting",
  },
  about: {
    eyebrow: "ABOUT NEXGEN",
    headline: "BUILT FOR CRICKET. DESIGNED FOR THE SQUAD.",
    lead: "Nexgen Box Cricket & Cafe brings together two independently bookable indoor turfs and a courtside cafe under one roof.",
    cricketStory:
      "Whether it is an after-work 6-over clash, weekend squad practice, or a late-night knockout session, both Turf 01 and Turf 02 feature weather-proof indoor enclosures, high-visibility floodlights, and consistent synthetic turf.",
    cafeStory:
      "Steps away from the boundary net, our cafe serves chilled coolers, cold brew, toasted sandwiches, and post-match platters so teams can refuel without leaving the arena.",
    whyVisitPoints: [
      "Two separate indoor cricket turfs with independent live schedules",
      "Consistent overhead LED lighting for day and late-night play",
      "Courtside cafe seating for players, friends, and spectators",
      "Direct WhatsApp slot booking & fast team check-ins",
    ],
    image: "/images/stumps-detail.jpg",
    imageAlt:
      "Wooden cricket stumps and bails set along the white crease on artificial turf",
  },
};

export const TURFS: TurfSpec[] = [
  {
    id: "turf-1",
    code: "TURF 01",
    name: "Turf 01 — Main Box Arena",
    editorialTitle: "DISCOVER THE GAME.",
    subtitle: "Wide indoor enclosure with spectator walkway",
    description:
      "Our primary indoor box cricket court featuring lush multi-tone synthetic turf, crisp crease markings, shock-absorbing underlay, and dedicated sideline bench seating.",
    image: "/images/turf-1.jpg",
    imageAlt:
      "Nexgen Turf 01 indoor box cricket court with bright floodlights and sideline seating benches",
    capacityLabel: "6v6 – 8v8 Box Format (Editable in Admin)",
    dimensionsLabel: "Standard Indoor Box Enclosure",
    surfaceType: "High-Density Cricket Turf",
    isMaintenanceMode: false,
    hourlyRates: {
      weekdayOffPeak: 1000,
      weekdayPeak: 1400,
      weekend: 1600,
      isPlaceholderPricing: true,
    },
    facilities: [
      "Overhead Stadium LEDs",
      "Wooden Stumps & Bats",
      "Sideline Team Benches",
      "Taut Black Safety Nets",
    ],
    allowedDurationsMinutes: [60, 90, 120],
    nextAvailableHint: "Open today • 06:00 AM – 12:00 AM",
  },
  {
    id: "turf-2",
    code: "TURF 02",
    name: "Turf 02 — Bowler's Lane",
    editorialTitle: "TAKE YOUR GAME FURTHER.",
    subtitle: "Focused pitch alignment with full-height netting",
    description:
      "A dedicated independent turf engineered for true pace and clean sightlines from the bowler's run-up, ideal for simultaneous group sessions and competitive rivalries.",
    image: "/images/turf-2.jpg",
    imageAlt:
      "Nexgen Turf 02 viewed from behind the bowler's end stumps looking down the indoor cricket pitch",
    capacityLabel: "6v6 – 8v8 Box Format (Editable in Admin)",
    dimensionsLabel: "Dedicated Twin Enclosure",
    surfaceType: "Pro-Bounce Cricket Turf",
    isMaintenanceMode: false,
    hourlyRates: {
      weekdayOffPeak: 1000,
      weekdayPeak: 1400,
      weekend: 1600,
      isPlaceholderPricing: true,
    },
    facilities: [
      "Anti-Glare Floodlighting",
      "Independent Match Schedule",
      "Bats, Balls & Stumps Included",
      "Direct Cafe Access",
    ],
    allowedDurationsMinutes: [60, 90, 120],
    nextAvailableHint: "Open today • 06:00 AM – 12:00 AM",
  },
];

export const FACILITIES: FacilityItem[] = [
  {
    id: "fac-turf",
    title: "Twin Indoor Cricket Turfs",
    detail: "Turf 01 and Turf 02 run on separate schedules for parallel matches.",
    confirmedByOwner: true,
  },
  {
    id: "fac-lights",
    title: "Arena Floodlighting",
    detail: "High-bay overhead LEDs engineered for clear ball tracking at night.",
    confirmedByOwner: true,
  },
  {
    id: "fac-gear",
    title: "Match Equipment",
    detail: "Stumps, bails, house bats, and soft/tennis cricket balls available.",
    confirmedByOwner: true,
  },
  {
    id: "fac-cafe",
    title: "Courtside Cafe Lounge",
    detail: "Fresh beverages, cold coffee, and quick hot bites beside the nets.",
    confirmedByOwner: true,
  },
  {
    id: "fac-seating",
    title: "Team & Spectator Seating",
    detail: "Comfortable dugout benches and viewing space for waiting squads.",
    confirmedByOwner: true,
  },
  {
    id: "fac-parking",
    title: "Convenient Parking & Access",
    detail: "Easy two-wheeler and car parking access right outside the venue.",
    confirmedByOwner: true,
  },
];

export const OFFERS: OfferItem[] = [
  {
    id: "off-weekday",
    title: "Morning & Afternoon Pitch Pass",
    badge: "WEEKDAY OFFER",
    description:
      "Discounted off-peak turf bookings between 06:00 AM and 04:00 PM on weekdays.",
    discountLabel: "20% OFF",
    applicableTurf: "Both Turfs",
    couponCode: "NEXGEN20",
    validUntil: "Editable in Admin",
    terms: "Valid Monday to Friday on off-peak daytime hours. Placeholder offer.",
    isActive: true,
  },
  {
    id: "off-combo",
    title: "2-Hour Squad Match + Cafe Refreshers",
    badge: "GROUP BOOKING",
    description:
      "Book a 2-hour continuous evening session on either turf and unlock group beverage combos.",
    discountLabel: "₹300 OFF",
    applicableTurf: "Both Turfs",
    couponCode: "SQUAD2HR",
    validUntil: "Editable in Admin",
    terms: "Applicable on 120-minute single-slot bookings. Placeholder offer.",
    isActive: true,
  },
];

export const CAFE_ITEMS: CafeMenuItem[] = [
  {
    id: "cafe-1",
    name: "Fresh Mint Lime Cooler",
    category: "Beverages",
    description: "Crushed ice, fresh garden mint, lime zest, and sparkling fizz.",
    price: 110,
    image: "/images/cafe-beverages.jpg",
    isFeatured: true,
    isAvailable: true,
  },
  {
    id: "cafe-2",
    name: "Iced House Cold Brew",
    category: "Beverages",
    description: "Slow-steeped dark roast coffee served chilled over clear ice.",
    price: 140,
    image: "/images/cafe-beverages.jpg",
    isFeatured: true,
    isAvailable: true,
  },
  {
    id: "cafe-3",
    name: "Loaded Peri-Peri Nachos",
    category: "Snacks",
    description: "Crisp corn tortillas topped with warm cheese sauce, salsa, and jalapenos.",
    price: 180,
    image: "/images/cafe-beverages.jpg",
    isFeatured: true,
    isAvailable: true,
  },
  {
    id: "cafe-4",
    name: "Twin Classic Sliders",
    category: "Food",
    description: "Toasted brioche buns stacked with grilled patties and house herb sauce.",
    price: 220,
    image: "/images/cafe-beverages.jpg",
    isFeatured: true,
    isAvailable: true,
  },
  {
    id: "cafe-5",
    name: "Post-Match Squad Combo",
    category: "Combos",
    description: "Loaded nachos paired with four chilled coolers for the dugout.",
    price: 540,
    image: "/images/cafe-beverages.jpg",
    isFeatured: false,
    isAvailable: true,
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "gal-1",
    title: "Center Pitch Under Floodlights",
    category: "Turf 1",
    image: "/images/hero-arena.jpg",
    alt: "Wide view of the indoor box cricket arena under floodlights",
    aspect: "wide",
  },
  {
    id: "gal-2",
    title: "Turf 01 Enclosure & Dugout",
    category: "Turf 1",
    image: "/images/turf-1.jpg",
    alt: "Turf 01 enclosure with green turf and side wooden benches",
    aspect: "square",
  },
  {
    id: "gal-3",
    title: "Turf 02 Bowler's Sightline",
    category: "Turf 2",
    image: "/images/turf-2.jpg",
    alt: "Bowler's end view down Turf 02 pitch toward wooden stumps",
    aspect: "square",
  },
  {
    id: "gal-4",
    title: "Match Ready — Willow & Lights",
    category: "Cricket Matches",
    image: "/images/editorial-batsman.jpg",
    alt: "Cricketer holding a bat in dramatic arena spotlight",
    aspect: "portrait",
  },
  {
    id: "gal-5",
    title: "Crease & Timber Detail",
    category: "Cricket Matches",
    image: "/images/stumps-detail.jpg",
    alt: "Close-up of wooden cricket stumps along the white crease",
    aspect: "square",
  },
  {
    id: "gal-6",
    title: "Post-Innings Cafe Counter",
    category: "Cafe",
    image: "/images/cafe-beverages.jpg",
    alt: "Fresh lime mint cooler, cold brew, nachos, and sliders at Nexgen Cafe",
    aspect: "wide",
  },
];

/**
 * Intentionally empty until verified customer reviews are added via /admin
 * or connected to the official Google Review listing — never fabricated.
 */
export const TESTIMONIALS: TestimonialItem[] = [];
