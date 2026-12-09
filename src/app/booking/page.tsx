import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { BookingPageClient } from "@/components/booking/BookingPageClient";
import {
  DEFAULT_PUBLIC_WEBSITE_CONFIG,
  getPublicWebsiteConfig,
} from "@/lib/supabase/site-config";

export const metadata: Metadata = {
  title: "Book Your Turf",
  description:
    "Check open hourly slots for Big Turf (Turf 1) and Small Turf (Turf 2), view weekday/weekend rates, and submit your booking request via WhatsApp.",
  openGraph: {
    title: "Book Your Turf | NEXGEN BOX CRICKET",
    description:
      "Reserve your indoor cricket slot between 6 AM and 12 AM at Nexgen Box Cricket.",
    images: ["/images/turf-1.webp"],
  },
};

async function BookingConfigLoader() {
  await connection();
  const config = await getPublicWebsiteConfig();
  return <BookingPageClient initialConfig={config} />;
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <BookingPageClient initialConfig={DEFAULT_PUBLIC_WEBSITE_CONFIG} />
      }
    >
      <BookingConfigLoader />
    </Suspense>
  );
}
