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
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://nexgen-lake.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${BUSINESS_CONTACT.brandName} | Indoor Box Cricket Arena`,
    template: `%s | ${BUSINESS_CONTACT.brandName}`,
  },
  description:
    "Book Big Turf (Turf 1) or Small Turf (Turf 2) at Nexgen Box Cricket. View weekday & weekend rates, check real-time slot availability, hold slots for 10 minutes, and pay 10% online advance.",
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
      "Two independent indoor box cricket turfs — Big Turf (Turf 1) and Small Turf (Turf 2). Check live slot availability, 10-minute checkout holds, and 10% advance pricing.",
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
      "Book Big Turf (Turf 1) or Small Turf (Turf 2) online with 10-minute temporary slot holds and 10% advance payment.",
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
