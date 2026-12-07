import type { Metadata } from "next";
import { BookingPageClient } from "@/components/booking/BookingPageClient";

export const metadata: Metadata = {
  title: "Book Your Turf",
  description:
    "Check open hourly slots for Big Turf (Turf 1) and Small Turf (Turf 2), view weekday/weekend and peak/off-peak rates, and confirm your booking request via WhatsApp.",
  openGraph: {
    title: "Book Your Turf | NEXGEN BOX CRICKET",
    description:
      "Reserve your indoor cricket slot between 6 AM and 12 AM at Nexgen Box Cricket.",
    images: ["/images/turf-1.webp"],
  },
};

export default function BookingPage() {
  return <BookingPageClient />;
}
