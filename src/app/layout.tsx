import type { Metadata } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";
import { NexgenMotionProvider } from "@/components/motion/MotionPrimitives";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://nexgenboxcricket.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${BUSINESS_CONTACT.brandName} | Indoor Box Cricket Arena`,
    template: `%s | ${BUSINESS_CONTACT.brandName}`,
  },
  description:
    "Book Big Turf (Turf 1) or Small Turf (Turf 2) at Nexgen Box Cricket. View weekday, weekend, peak, and off-peak rates, check live slots, and request bookings via WhatsApp.",
  keywords: [
    "Nexgen Box Cricket",
    "Box Cricket Turf",
    "Indoor Cricket Arena",
    "Cricket Turf Booking",
    "Big Turf",
    "Small Turf",
  ],
  openGraph: {
    title: `${BUSINESS_CONTACT.brandName} | Your Game. Your Turf. Your Rules.`,
    description:
      "Two independent indoor box cricket turfs — Big Turf (Turf 1) and Small Turf (Turf 2). Check real-time slot windows and request your match via WhatsApp.",
    type: "website",
    url: "/",
    siteName: BUSINESS_CONTACT.brandName,
    images: [
      {
        url: "/images/hero-arena.webp",
        width: 1376,
        height: 768,
        alt: "Floodlit indoor box cricket arena at Nexgen Box Cricket",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BUSINESS_CONTACT.brandName} | Indoor Box Cricket Arena`,
    description:
      "Book Big Turf (Turf 1) or Small Turf (Turf 2) online and confirm via WhatsApp.",
    images: ["/images/hero-arena.webp"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased selection:bg-[#D4FF3A] selection:text-[#111111]">
        <NexgenMotionProvider>{children}</NexgenMotionProvider>
      </body>
    </html>
  );
}
