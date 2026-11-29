import type { Metadata } from "next";
import { Oswald, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { NexgenMotionProvider } from "@/components/motion/MotionPrimitives";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-oswald",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BUSINESS_CONTACT.brandName} | Indoor Box Cricket Turfs & Cafe`,
  description:
    "Play under stadium floodlights at Nexgen Box Cricket & Cafe. Book Turf 01 or Turf 02, explore hourly rates, active offers, and refuel at our courtside cafe.",
  openGraph: {
    title: `${BUSINESS_CONTACT.brandName} | Play Your Game. Own Your Moment.`,
    description:
      "Two independent indoor box cricket turfs with stadium floodlights and a courtside cafe lounge.",
    type: "website",
    images: ["/images/hero-arena.jpg"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${oswald.variable} ${plusJakartaSans.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#080808] text-white font-sans">
        <NexgenMotionProvider>{children}</NexgenMotionProvider>
      </body>
    </html>
  );
}
