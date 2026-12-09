"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { TurfShowcaseSection } from "@/components/home/TurfShowcaseSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { GallerySection } from "@/components/home/GallerySection";
import { TestimonialsAndFooterSection } from "@/components/home/TestimonialsAndFooterSection";
import { DEFAULT_PUBLIC_WEBSITE_CONFIG } from "@/lib/supabase/site-config";
import type { PublicWebsiteConfig } from "@/types/domain";

export function HomepageClient({
  initialConfig = DEFAULT_PUBLIC_WEBSITE_CONFIG,
}: {
  initialConfig?: PublicWebsiteConfig;
}) {
  const { settings, turfs, offers, content, gallery } = initialConfig;
  const minHourlyRate = Math.min(
    ...turfs.map((t) => Math.min(t.weekdayRate, t.weekendRate))
  );

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0D0D0D] text-[#F5F5F5] pb-20 md:pb-0">
      <Navbar settings={settings} />
      <main>
        <HeroSection content={content} settings={settings} />
        <TurfShowcaseSection turfs={turfs} offers={offers} />
        <WhyChooseSection content={content} />
        <GallerySection gallery={gallery} />
      </main>
      <TestimonialsAndFooterSection settings={settings} />

      {/* Mobile Sticky Book Now Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/15 bg-[#0D0D0D]/95 backdrop-blur-md px-4 py-3 md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5] block">
              Big &amp; Small Turfs
            </span>
            <span className="text-[11px] text-[#A3A3A3] block">
              From ₹{minHourlyRate}/hr • {settings.openingHoursDisplay}
            </span>
          </div>
          <Link
            href="/booking"
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
          >
            <span>Book Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
