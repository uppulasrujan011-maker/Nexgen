import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_MANAGED_MORNING_OFFER,
  PRICING_CONFIG,
  formatHour12,
} from "@/lib/config/pricing";
import {
  BUSINESS_CONTACT,
  GALLERY_ITEMS,
  SITE_CONTENT,
  TURFS,
} from "@/lib/config/site-data";
import type {
  GalleryCategory,
  ManagedGalleryItem,
  ManagedOffer,
  OfferRuleType,
  PublicWebsiteConfig,
  SiteContentRecord,
  SiteSettingsRecord,
  TurfConfigRecord,
  TurfId,
} from "@/types/domain";

function readSupabasePublicEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) return null;
  return { url, key };
}

export const DEFAULT_PUBLIC_WEBSITE_CONFIG: PublicWebsiteConfig = {
  settings: {
    id: 1,
    siteStatus: "open",
    bookingEnabled: true,
    openingHour24: PRICING_CONFIG.openingHour24,
    closingHour24: PRICING_CONFIG.closingHour24,
    announcementText: "",
    contactPhoneDisplay: BUSINESS_CONTACT.phoneDisplay,
    contactPhoneRaw: BUSINESS_CONTACT.phoneRaw,
    whatsappNumber: BUSINESS_CONTACT.whatsappNumber,
    contactEmail: BUSINESS_CONTACT.email,
    googleMapsUrl: BUSINESS_CONTACT.googleMapsUrl,
    openingHoursDisplay: BUSINESS_CONTACT.openingHoursDisplay,
    updatedAt: null,
  },
  turfs: TURFS.map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    description: t.description,
    capacityLabel: t.capacityLabel,
    surfaceType: t.surfaceType,
    weekdayRate: t.hourlyRates.weekdayOffPeak,
    weekendRate: t.hourlyRates.weekendOffPeak,
    allowedDurationsMinutes: [...t.allowedDurationsMinutes],
    isMaintenance: t.isMaintenanceMode,
    maintenanceNote: "",
    updatedAt: null,
  })),
  offers: [DEFAULT_MANAGED_MORNING_OFFER],
  content: {
    id: 1,
    heroHeading: "YOUR GAME.\nYOUR TURF.\nYOUR RULES.",
    heroDescription: SITE_CONTENT.hero.supportingText,
    heroPrimaryCta: SITE_CONTENT.hero.primaryCta,
    heroSecondaryCta: SITE_CONTENT.hero.secondaryCta,
    aboutHeading: SITE_CONTENT.editorial.primaryHeadline,
    aboutDescription:
      "Built for players who value true bounce, crisp overhead lighting, and hassle-free slot booking.",
    aboutSupportingContent:
      "Nexgen Box Cricket operates two independent indoor turfs (Big Turf & Small Turf) with bright floodlights, perimeter netting, and sideline dugout seating.",
    updatedAt: null,
  },
  gallery: GALLERY_ITEMS.map((item, idx) => ({
    id: idx + 1,
    title: item.title,
    category: (item.category === "Customer Moments"
      ? "Cricket Matches"
      : item.category) as GalleryCategory,
    imageUrl: item.image,
    storagePath: null,
    altText: item.alt,
    sortOrder: idx + 1,
    isActive: true,
    createdAt: null,
  })),
  source: "fallback",
  missingTables: [],
};

function formatOperatingHoursDisplay(openHr: number, closeHr: number): string {
  const endLabel = closeHr === 24 ? "12:00 AM" : formatHour12(closeHr);
  return `${formatHour12(openHr)} – ${endLabel} Daily`;
}

function normalizeTurfRow(row: Record<string, unknown>): TurfConfigRecord {
  const id = (row.id === "turf-2" ? "turf-2" : "turf-1") as TurfId;
  const fallback =
    DEFAULT_PUBLIC_WEBSITE_CONFIG.turfs.find((t) => t.id === id) ??
    DEFAULT_PUBLIC_WEBSITE_CONFIG.turfs[0];

  const durations = Array.isArray(row.allowed_durations)
    ? row.allowed_durations
        .map((n) => Number(n))
        .filter((n) => [60, 120, 180, 240].includes(n))
    : fallback.allowedDurationsMinutes;

  return {
    id,
    code: typeof row.code === "string" && row.code ? row.code : fallback.code,
    name: typeof row.name === "string" && row.name ? row.name : fallback.name,
    description:
      typeof row.description === "string" ? row.description : fallback.description,
    capacityLabel:
      typeof row.capacity_label === "string" && row.capacity_label
        ? row.capacity_label
        : fallback.capacityLabel,
    surfaceType:
      typeof row.surface_type === "string" && row.surface_type
        ? row.surface_type
        : fallback.surfaceType,
    weekdayRate:
      typeof row.weekday_rate === "number" && row.weekday_rate > 0
        ? row.weekday_rate
        : fallback.weekdayRate,
    weekendRate:
      typeof row.weekend_rate === "number" && row.weekend_rate > 0
        ? row.weekend_rate
        : fallback.weekendRate,
    allowedDurationsMinutes:
      durations.length > 0 ? durations : fallback.allowedDurationsMinutes,
    isMaintenance: Boolean(row.is_maintenance),
    maintenanceNote:
      typeof row.maintenance_note === "string" ? row.maintenance_note : "",
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
  };
}

function normalizeOfferRow(row: Record<string, unknown>): ManagedOffer {
  const durations = Array.isArray(row.eligible_durations)
    ? row.eligible_durations
        .map((n) => Number(n))
        .filter((n) => [60, 120, 180, 240].includes(n))
    : [60, 120];

  return {
    id: String(row.id ?? ""),
    title: String(row.title ?? ""),
    badge: String(row.badge ?? "SPECIAL OFFER"),
    description: String(row.description ?? ""),
    applicableTurf:
      row.applicable_turf === "turf-1" || row.applicable_turf === "turf-2"
        ? row.applicable_turf
        : "both",
    applicableDays:
      row.applicable_days === "weekday" || row.applicable_days === "weekend"
        ? row.applicable_days
        : "everyday",
    startHour24: Number(row.start_hour_24 ?? 9),
    endHour24: Number(row.end_hour_24 ?? 15),
    startDate: typeof row.start_date === "string" ? row.start_date : null,
    expiryDate: typeof row.expiry_date === "string" ? row.expiry_date : null,
    eligibleDurations: durations.length > 0 ? durations : [60],
    ruleType:
      row.rule_type === "percent_off" || row.rule_type === "flat_off"
        ? (row.rule_type as OfferRuleType)
        : "bonus_play_duration",
    bonusPlayingMinutes:
      row.bonus_playing_minutes !== null &&
      row.bonus_playing_minutes !== undefined
        ? Number(row.bonus_playing_minutes)
        : null,
    discountPercent:
      row.discount_percent !== null && row.discount_percent !== undefined
        ? Number(row.discount_percent)
        : null,
    discountFlat:
      row.discount_flat !== null && row.discount_flat !== undefined
        ? Number(row.discount_flat)
        : null,
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 1),
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
  };
}

function normalizeGalleryRow(row: Record<string, unknown>): ManagedGalleryItem {
  const cat = String(row.category ?? "Cricket Matches");
  const validCategories: GalleryCategory[] = [
    "Turf 1",
    "Turf 2",
    "Cricket Matches",
    "Events",
    "Facilities",
  ];
  return {
    id: Number(row.id ?? 0),
    title: String(row.title ?? ""),
    category: validCategories.includes(cat as GalleryCategory)
      ? (cat as GalleryCategory)
      : "Cricket Matches",
    imageUrl: String(row.image_url ?? ""),
    storagePath: typeof row.storage_path === "string" ? row.storage_path : null,
    altText: String(row.alt_text ?? "Nexgen Box Cricket venue photo"),
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active ?? true),
    createdAt: typeof row.created_at === "string" ? row.created_at : null,
  };
}

export async function loadWebsiteConfigWithClient(
  supabase: SupabaseClient,
  options: { includeInactiveOffers?: boolean } = {}
): Promise<PublicWebsiteConfig> {
  const missingTables: string[] = [];

  const [settingsRes, turfsRes, offersRes, contentRes, galleryRes] =
    await Promise.all([
      supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("turf_configs").select("*").order("id", { ascending: true }),
      supabase
        .from("offers")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase.from("site_content").select("*").eq("id", 1).maybeSingle(),
      supabase
        .from("gallery_items")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true }),
    ]);

  if (settingsRes.error) missingTables.push("site_settings");
  if (turfsRes.error) missingTables.push("turf_configs");
  if (offersRes.error) missingTables.push("offers");
  if (contentRes.error) missingTables.push("site_content");
  if (galleryRes.error) missingTables.push("gallery_items");

  let settings: SiteSettingsRecord = { ...DEFAULT_PUBLIC_WEBSITE_CONFIG.settings };
  if (!settingsRes.error && settingsRes.data) {
    const d = settingsRes.data as Record<string, unknown>;
    const openHr = Number(d.opening_hour_24 ?? 6);
    const closeHr = Number(d.closing_hour_24 ?? 24);
    settings = {
      id: 1,
      siteStatus: d.site_status === "closed" ? "closed" : "open",
      bookingEnabled: d.booking_enabled !== false,
      openingHour24: openHr,
      closingHour24: closeHr,
      announcementText: String(d.announcement_text ?? ""),
      contactPhoneDisplay: String(
        d.contact_phone_display ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.settings.contactPhoneDisplay
      ),
      contactPhoneRaw: String(
        d.contact_phone_raw ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.settings.contactPhoneRaw
      ),
      whatsappNumber: String(
        d.whatsapp_number ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.settings.whatsappNumber
      ),
      contactEmail: String(
        d.contact_email ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.settings.contactEmail
      ),
      googleMapsUrl: String(
        d.google_maps_url ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.settings.googleMapsUrl
      ),
      openingHoursDisplay:
        typeof d.opening_hours_display === "string" && d.opening_hours_display
          ? d.opening_hours_display
          : formatOperatingHoursDisplay(openHr, closeHr),
      updatedAt: typeof d.updated_at === "string" ? d.updated_at : null,
    };
  }

  let turfs = DEFAULT_PUBLIC_WEBSITE_CONFIG.turfs;
  if (!turfsRes.error && Array.isArray(turfsRes.data) && turfsRes.data.length > 0) {
    const mapped = (turfsRes.data as Record<string, unknown>[]).map(normalizeTurfRow);
    // Keep turf-1 first, turf-2 second
    mapped.sort((a, b) => a.id.localeCompare(b.id));
    turfs = mapped;
  }

  let offers = DEFAULT_PUBLIC_WEBSITE_CONFIG.offers;
  if (!offersRes.error && Array.isArray(offersRes.data)) {
    const allOffers = (offersRes.data as Record<string, unknown>[]).map(
      normalizeOfferRow
    );
    offers = options.includeInactiveOffers
      ? allOffers
      : allOffers.filter((o) => o.isActive);
  }

  let content: SiteContentRecord = { ...DEFAULT_PUBLIC_WEBSITE_CONFIG.content };
  if (!contentRes.error && contentRes.data) {
    const c = contentRes.data as Record<string, unknown>;
    content = {
      id: 1,
      heroHeading: String(
        c.hero_heading ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.content.heroHeading
      ),
      heroDescription: String(
        c.hero_description ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.content.heroDescription
      ),
      heroPrimaryCta: String(
        c.hero_primary_cta ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.content.heroPrimaryCta
      ),
      heroSecondaryCta: String(
        c.hero_secondary_cta ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.content.heroSecondaryCta
      ),
      aboutHeading: String(
        c.about_heading ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.content.aboutHeading
      ),
      aboutDescription: String(
        c.about_description ?? DEFAULT_PUBLIC_WEBSITE_CONFIG.content.aboutDescription
      ),
      aboutSupportingContent: String(
        c.about_supporting_content ??
          DEFAULT_PUBLIC_WEBSITE_CONFIG.content.aboutSupportingContent
      ),
      updatedAt: typeof c.updated_at === "string" ? c.updated_at : null,
    };
  }

  let gallery = DEFAULT_PUBLIC_WEBSITE_CONFIG.gallery;
  if (!galleryRes.error && Array.isArray(galleryRes.data)) {
    gallery = (galleryRes.data as Record<string, unknown>[])
      .map(normalizeGalleryRow)
      .filter((g) => (options.includeInactiveOffers ? true : g.isActive));
  }

  return {
    settings,
    turfs,
    offers,
    content,
    gallery,
    source: missingTables.length === 0 ? "database" : "fallback",
    missingTables,
  };
}

export async function getPublicWebsiteConfig(): Promise<PublicWebsiteConfig> {
  const env = readSupabasePublicEnv();
  if (!env) {
    return DEFAULT_PUBLIC_WEBSITE_CONFIG;
  }

  const supabase = createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return loadWebsiteConfigWithClient(supabase, { includeInactiveOffers: false });
}
