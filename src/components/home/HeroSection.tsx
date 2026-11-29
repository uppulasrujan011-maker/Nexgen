"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { motion } from "framer-motion";
import { BUSINESS_CONTACT, SITE_CONTENT } from "@/lib/config/site-data";

export function HeroSection() {
  const { hero } = SITE_CONTENT;

  return (
    <section
      id="top"
      className="relative flex min-h-svh w-full flex-col justify-end overflow-hidden bg-[#080808] pt-24"
    >
      {/* Full-bleed Arena Photography */}
      <div className="absolute inset-0 z-0">
        <Image
          src={hero.backgroundImage}
          alt={hero.backgroundAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        {/* Intentional directional scrim: darkens lower-left for headline legibility while keeping floodlights dramatic */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/55 to-[#080808]/45"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#080808]/90 via-[#080808]/35 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-10 pt-16 sm:px-8 sm:pb-14 lg:px-12 lg:pb-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-3xl"
        >
          <div className="mb-5 flex items-center gap-3">
            <span className="h-[2px] w-8 bg-[#FF5A0A]" aria-hidden="true" />
            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.24em] text-white/80">
              {hero.eyebrow}
            </p>
          </div>

          <h1 className="font-display text-[3.25rem] leading-[0.92] font-bold uppercase tracking-[-0.02em] text-white sm:text-7xl lg:text-[5.75rem]">
            <span className="block">{hero.headlineLine1}</span>
            <span className="block text-[#FF5A0A]">{hero.headlineLine2}</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
            {hero.supportingText}
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link
              href="#quick-book"
              className="inline-flex items-center justify-center gap-2.5 bg-[#FF5A0A] px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#E04A00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>{hero.primaryCta}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <Link
              href="#editorial"
              className="inline-flex items-center justify-center border border-white/35 bg-[#080808]/40 px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
            >
              {hero.secondaryCta}
            </Link>
          </div>
        </motion.div>

        {/* Bottom Arena Metadata Strip */}
        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-5 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 uppercase tracking-[0.16em]">
            <span>
              <strong className="text-white font-semibold">01</strong> Turf 01
              &amp; <strong className="text-white font-semibold">02</strong>{" "}
              Turf 02
            </span>
            <span className="hidden sm:inline text-white/30">/</span>
            <span>{BUSINESS_CONTACT.openingHoursDisplay}</span>
          </div>

          <a
            href={BUSINESS_CONTACT.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 uppercase tracking-[0.16em] text-white/80 transition-colors hover:text-[#FF5A0A]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#FF5A0A]" />
            <span>Directions on Google Maps</span>
          </a>
        </div>
      </div>
    </section>
  );
}
