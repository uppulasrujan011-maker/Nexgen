"use client";

import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, CalendarDays, Clock, Trophy } from "lucide-react";
import { HERO_STATS, SITE_CONTENT } from "@/lib/config/site-data";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";
import { CricketBall3D } from "@/components/home/CricketBall3D";
import type { SiteContentRecord, SiteSettingsRecord } from "@/types/domain";

export function HeroSection({
  content,
  settings,
}: {
  content?: SiteContentRecord;
  settings?: SiteSettingsRecord;
}) {
  const { hero } = SITE_CONTENT;
  const heroHeadingLines = (
    content?.heroHeading || "YOUR GAME.\nYOUR TURF.\nYOUR RULES."
  )
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const heroDescription = content?.heroDescription || hero.supportingText;
  const heroPrimaryCta = content?.heroPrimaryCta || hero.primaryCta;
  const heroSecondaryCta = content?.heroSecondaryCta || hero.secondaryCta;
  const announcementText = settings?.announcementText?.trim() || "";
  const isSiteClosed = settings?.siteStatus === "closed";
  const heroRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const bgParallaxY = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  const ballScale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);

  const statIcons = [Trophy, Clock, CalendarDays];

  return (
    <section
      ref={heroRef}
      className="relative min-h-[90vh] flex flex-col justify-between overflow-hidden bg-[#0D0D0D] pt-24 sm:pt-28"
    >
      {/* Background Compressed WebP Arena Image with Iron Black Overlay */}
      <motion.div
        style={{ y: bgParallaxY }}
        className="absolute inset-0 z-0 will-change-transform"
      >
        <Image
          src={hero.backgroundImage}
          alt={hero.backgroundAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D0D] via-[#0D0D0D]/85 to-[#0D0D0D]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-transparent to-[#0D0D0D]/75" />
      </motion.div>

      {/* Main Two-Column Hero Content */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 flex-1 flex items-center py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10 w-full">
          {/* Left Copy Column */}
          <div className="lg:col-span-7">
            <EditorialReveal>
              {(isSiteClosed || announcementText) && (
                <div
                  className={`mb-4 rounded-md border px-3.5 py-2 text-xs font-semibold ${
                    isSiteClosed
                      ? "border-rose-500/45 bg-rose-500/15 text-rose-200"
                      : "border-[#D4FF3A]/45 bg-[#D4FF3A]/10 text-[#F5F5F5]"
                  }`}
                >
                  {isSiteClosed
                    ? "Notice: Nexgen Box Cricket is temporarily closed."
                    : announcementText}
                </div>
              )}

              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#262626] px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D4FF3A]" />
                <span>{hero.eyebrow}</span>
              </div>

              <h1 className="mt-5 font-display text-6xl sm:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.92] tracking-tight text-[#F5F5F5]">
                {heroHeadingLines.map((line, i) => (
                  <span
                    key={`${line}-${i}`}
                    className={`block ${i === 1 ? "text-[#D4FF3A]" : ""}`}
                  >
                    {line}
                  </span>
                ))}
              </h1>

              <p className="mt-5 max-w-xl text-base sm:text-lg font-medium text-[#A3A3A3] leading-relaxed">
                {heroDescription}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/booking"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#D4FF3A] px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28] active:scale-95"
                >
                  <span>{heroPrimaryCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/#turfs"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-white/20 bg-[#262626]/80 px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-[#F5F5F5] transition-colors hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                >
                  {heroSecondaryCta}
                </Link>
              </div>
            </EditorialReveal>
          </div>

          {/* Right 3D Cricket Ball Column (with automatic static fallback on slow phones) */}
          <motion.div
            style={{ scale: ballScale }}
            className="lg:col-span-5 flex flex-col items-center justify-center"
          >
            <CricketBall3D
              scrollProgress={scrollYProgress}
              fallbackImageSrc="/images/stumps-detail.webp"
              fallbackImageAlt="Cricket stumps and leather ball detail at Nexgen"
            />
          </motion.div>
        </div>
      </div>

      {/* Editable Factual Stats Strip */}
      <div className="relative z-10 border-t border-white/12 bg-[#0D0D0D]/95 py-4">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center gap-8 sm:gap-14 text-sm">
            {HERO_STATS.map((stat, idx) => {
              const Icon = statIcons[idx % statIcons.length];
              return (
                <div key={stat.id} className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5 text-[#D4FF3A]" />
                  <div>
                    <span className="font-display text-xl font-bold text-[#F5F5F5] leading-none block">
                      {stat.value}
                    </span>
                    <span className="text-xs text-[#A3A3A3] font-medium">
                      {stat.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
