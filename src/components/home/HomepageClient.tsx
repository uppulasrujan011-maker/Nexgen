"use client";

import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { TurfShowcaseSection } from "@/components/home/TurfShowcaseSection";
import { WhyChooseSection } from "@/components/home/WhyChooseSection";
import { GallerySection } from "@/components/home/GallerySection";
import { TestimonialsAndFooterSection } from "@/components/home/TestimonialsAndFooterSection";

export function HomepageClient() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#071321] text-[#F3F5F2]">
      <Navbar />
      <main>
        <HeroSection />
        <TurfShowcaseSection />
        <WhyChooseSection />
        <GallerySection />
      </main>
      <TestimonialsAndFooterSection />
    </div>
  );
}
