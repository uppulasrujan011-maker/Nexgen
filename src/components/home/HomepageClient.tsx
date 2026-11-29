"use client";

import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { EditorialIntroSection } from "@/components/home/EditorialIntroSection";
import { AboutSection } from "@/components/home/AboutSection";
import { TurfShowcaseSection } from "@/components/home/TurfShowcaseSection";
import { FacilitiesSection } from "@/components/home/FacilitiesSection";
import { GallerySection } from "@/components/home/GallerySection";
import { TestimonialsAndFooterSection } from "@/components/home/TestimonialsAndFooterSection";

export function HomepageClient() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <Navbar />
      <main>
        <HeroSection />
        <EditorialIntroSection />
        <AboutSection />
        <TurfShowcaseSection />
        <FacilitiesSection />
        <GallerySection />
      </main>
      <TestimonialsAndFooterSection />
    </div>
  );
}
