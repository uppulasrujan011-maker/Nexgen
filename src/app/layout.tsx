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

export const metadata: Metadata = {
  title: `${BUSINESS_CONTACT.brandName} | Premier Indoor Box Cricket Turfs`,
  description:
    "Experience elite indoor box cricket under stadium floodlights. Book Turf 01 or Turf 02, view real-time slot pricing, and bring your squad to the pitch.",
  openGraph: {
    title: `${BUSINESS_CONTACT.brandName} | Your Game. Your Turf. Your Rules.`,
    description:
      "Two independent indoor box cricket turfs equipped with quality turf, bright floodlights, and team seating.",
    type: "website",
    images: ["/images/hero-arena.jpg"],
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
      <body className="min-h-full bg-[#071321] text-[#F3F5F2] font-sans antialiased selection:bg-[#B7F52A] selection:text-[#071321]">
        <NexgenMotionProvider>{children}</NexgenMotionProvider>
      </body>
    </html>
  );
}
