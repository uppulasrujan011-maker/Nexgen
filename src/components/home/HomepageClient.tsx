"use client";

import { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/home/HeroSection";
import { EditorialIntroSection } from "@/components/home/EditorialIntroSection";
import { AboutSection } from "@/components/home/AboutSection";
import { TurfShowcaseSection } from "@/components/home/TurfShowcaseSection";
import { QuickBookingSection } from "@/components/home/QuickBookingSection";
import { FacilitiesAndOffersSection } from "@/components/home/FacilitiesAndOffersSection";
import { CafeAndGallerySection } from "@/components/home/CafeAndGallerySection";
import { TestimonialsAndFooterSection } from "@/components/home/TestimonialsAndFooterSection";
import { TurfId } from "@/types/domain";

export function HomepageClient() {
  const [selectedTurfId, setSelectedTurfId] = useState<TurfId>("turf-1");

  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      <Navbar />
      <main>
        <HeroSection />
        <EditorialIntroSection />
        <AboutSection />
        <TurfShowcaseSection onSelectTurfForBooking={setSelectedTurfId} />
        <QuickBookingSection
          selectedTurfId={selectedTurfId}
          onSelectTurfId={setSelectedTurfId}
        />
        <FacilitiesAndOffersSection />
        <CafeAndGallerySection />
      </main>
      <TestimonialsAndFooterSection />
    </div>
  );
}
