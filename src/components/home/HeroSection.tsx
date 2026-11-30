"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Trophy, Users, ShieldCheck } from "lucide-react";
import { SITE_CONTENT } from "@/lib/config/site-data";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

export function HeroSection() {
  const { hero } = SITE_CONTENT;

  return (
    <section className="relative min-h-[92vh] flex flex-col justify-between overflow-hidden bg-[#071321] pt-24 sm:pt-28">
      {/* Background Arena Image with Dark Sports Overlay */}
      <div className="absolute inset-0 z-0">
        <Image
          src={hero.backgroundImage}
          alt={hero.backgroundAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-center scale-105 transition-transform duration-1000"
        />
        {/* Deep Midnight Blue/Charcoal sports gradient */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#071321]/95 via-[#071321]/80 to-[#071321]/50" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071321] via-transparent to-[#071321]/70" />
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 flex-1 flex flex-col justify-center py-12 sm:py-16">
        <div className="max-w-3xl">
          <EditorialReveal>
            {/* Tagline */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B7F52A]/30 bg-[#102235]/70 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#B7F52A] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B7F52A] animate-pulse" />
              <span>{hero.eyebrow}</span>
            </div>

            {/* Headline as requested:
                YOUR GAME.
                YOUR TURF.
                YOUR RULES.
            */}
            <h1 className="mt-6 font-display text-6xl sm:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.92] tracking-tight text-[#F3F5F2]">
              YOUR GAME..
              <br />
              <span className="text-[#B7F52A]">YOUR TURF.</span>
              <br />
              YOUR RULES.
            </h1>

            {/* Supporting Text */}
            <p className="mt-6 max-w-xl text-base sm:text-lg font-medium text-[#A7B1BC] leading-relaxed">
              {hero.supportingText}
            </p>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/booking"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#B7F52A] px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-[#071321] transition-all hover:bg-[#A4DF1E] hover:shadow-[0_0_25px_rgba(183,245,42,0.4)] active:scale-95"
              >
                <span>BOOK YOUR TURF</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/#turfs"
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/20 bg-[#102235]/60 px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-[#F3F5F2] backdrop-blur-sm transition-colors hover:border-[#B7F52A] hover:text-[#B7F52A]"
              >
                EXPLORE OUR TURFS
              </Link>
            </div>
          </EditorialReveal>
        </div>
      </div>

      {/* Verified Business Stats Strip (as shown in reference) */}
      <div className="relative z-10 border-t border-white/10 bg-[#071321]/90 backdrop-blur-md py-4">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center gap-8 sm:gap-14 text-sm">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 text-[#B7F52A]" />
              <div>
                <span className="font-display text-xl font-bold text-[#F3F5F2] leading-none block">
                  2
                </span>
                <span className="text-xs text-[#A7B1BC] font-medium">
                  Premium Turfs
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-[#B7F52A]" />
              <div>
                <span className="font-display text-xl font-bold text-[#F3F5F2] leading-none block">
                  100+
                </span>
                <span className="text-xs text-[#A7B1BC] font-medium">
                  Active Teams
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#B7F52A]" />
              <div>
                <span className="font-display text-xl font-bold text-[#F3F5F2] leading-none block">
                  100%
                </span>
                <span className="text-xs text-[#A7B1BC] font-medium">
                  Game On Rain or Shine
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
