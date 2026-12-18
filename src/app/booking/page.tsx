import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { BookingPageClient } from "@/components/booking/BookingPageClient";
import { getRazorpayConfigStatus } from "@/lib/payments/razorpay";
import {
  DEFAULT_PUBLIC_WEBSITE_CONFIG,
  getPublicWebsiteConfig,
} from "@/lib/supabase/site-config";

export const metadata: Metadata = {
  title: "Book Your Turf",
  description:
    "Check live availability for Big Turf (Turf 1) and Small Turf (Turf 2), view weekday & weekend rates, hold slots for 10 minutes, and view 10% online advance pricing.",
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
  const razorpayConfigured = getRazorpayConfigStatus().checkoutConfigured;
  return (
    <BookingPageClient
      initialConfig={config}
      razorpayConfigured={razorpayConfigured}
    />
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <BookingPageClient
          initialConfig={DEFAULT_PUBLIC_WEBSITE_CONFIG}
          razorpayConfigured={false}
        />
      }
    >
      <BookingConfigLoader />
    </Suspense>
  );
}
