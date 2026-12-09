"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { TURFS } from "@/lib/config/site-data";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";
import { RateTableAndRules } from "@/components/pricing/RateTableAndRules";
import type { ManagedOffer, TurfConfigRecord } from "@/types/domain";

export function TurfShowcaseSection({
  turfs,
  offers,
}: {
  turfs?: TurfConfigRecord[];
  offers?: ManagedOffer[];
}) {
  const bigCfg = turfs?.find((t) => t.id === "turf-1");
  const smallCfg = turfs?.find((t) => t.id === "turf-2");
  const bigTurf = {
    ...TURFS[0],
    name: bigCfg?.name ?? TURFS[0].name,
    description: bigCfg?.description ?? TURFS[0].description,
    capacityLabel: bigCfg?.capacityLabel ?? TURFS[0].capacityLabel,
    surfaceType: bigCfg?.surfaceType ?? TURFS[0].surfaceType,
    isMaintenanceMode: bigCfg?.isMaintenance ?? TURFS[0].isMaintenanceMode,
    weekdayRate: bigCfg?.weekdayRate ?? TURFS[0].hourlyRates.weekdayOffPeak,
    weekendRate: bigCfg?.weekendRate ?? TURFS[0].hourlyRates.weekendOffPeak,
  };
  const smallTurf = {
    ...TURFS[1],
    name: smallCfg?.name ?? TURFS[1].name,
    description: smallCfg?.description ?? TURFS[1].description,
    capacityLabel: smallCfg?.capacityLabel ?? TURFS[1].capacityLabel,
    surfaceType: smallCfg?.surfaceType ?? TURFS[1].surfaceType,
    isMaintenanceMode: smallCfg?.isMaintenance ?? TURFS[1].isMaintenanceMode,
    weekdayRate: smallCfg?.weekdayRate ?? TURFS[1].hourlyRates.weekdayOffPeak,
    weekendRate: smallCfg?.weekendRate ?? TURFS[1].hourlyRates.weekendOffPeak,
  };

  return (
    <section id="turfs" className="bg-[#0D0D0D] py-20 sm:py-28 border-t border-white/12">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
            OUR TURFS
          </p>
          <h2 className="mt-2 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
            TWO TURFS. ENDLESS POSSIBILITIES.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#A3A3A3]">
            Choose between Big Turf (Turf 1) for larger squads or Small Turf (Turf 2) for fast-paced casual play.
          </p>
        </div>

        {/* Side by Side Grid */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* TURF 1 — BIG TURF */}
          <EditorialReveal className="relative flex flex-col justify-between rounded-xl border-2 border-[#D4FF3A] bg-[#262626] p-6 sm:p-8">
            <div className="absolute -top-3.5 right-8 rounded-full bg-[#D4FF3A] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[#111111]">
              BIG TURF • TURF 1
            </div>

            <div>
              {/* Image */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#0D0D0D]">
                <Image
                  src={bigTurf.image}
                  alt={bigTurf.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className="object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute top-3 left-3 rounded-md bg-[#0D0D0D]/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#D4FF3A] border border-[#D4FF3A]/40">
                  {bigTurf.code}
                </div>
              </div>

              {/* Title & Description */}
              <div className="mt-6">
                <h3 className="font-display text-3xl font-extrabold uppercase text-[#F5F5F5]">
                  {bigTurf.name} — {bigTurf.code}
                </h3>
                <p className="mt-2 text-sm text-[#A3A3A3]">
                  {bigTurf.description}
                </p>
              </div>

              {/* Format & Surface */}
              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-[#0D0D0D] p-4 text-xs border border-white/10">
                <div>
                  <span className="text-[#A3A3A3] block">Ideal For</span>
                  <span className="font-bold text-[#F5F5F5] mt-0.5 block">
                    {bigTurf.capacityLabel}
                  </span>
                </div>
                <div>
                  <span className="text-[#A3A3A3] block">Surface</span>
                  <span className="font-bold text-[#F5F5F5] mt-0.5 block">
                    {bigTurf.surfaceType}
                  </span>
                </div>
              </div>

              {/* Confirmed Daily Pricing */}
              <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-white/12 bg-[#0D0D0D] p-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] block">
                    Mon – Fri (Weekday)
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[#D4FF3A] mt-0.5 block tabular-nums">
                    ₹{bigTurf.weekdayRate}
                    <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                      {" "}
                      / hour
                    </span>
                  </span>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] block">
                    Sat – Sun (Weekend)
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[#F5F5F5] mt-0.5 block tabular-nums">
                    ₹{bigTurf.weekendRate}
                    <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                      {" "}
                      / hour
                    </span>
                  </span>
                </div>
              </div>
              {bigTurf.isMaintenanceMode && (
                <div className="mt-3 rounded bg-amber-400/15 border border-amber-400/40 px-3 py-2 text-xs font-semibold text-amber-200">
                  Temporarily under maintenance
                </div>
              )}

              {/* Amenities */}
              <div className="mt-5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A3A3A3] block mb-2.5">
                  Amenities
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#F5F5F5]">
                  {bigTurf.facilities.map((fac) => (
                    <div key={fac} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#D4FF3A] shrink-0" />
                      <span>{fac}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* CTA Button */}
            <div className="mt-8 pt-6 border-t border-white/12">
              <Link
                href="/booking?turf=turf-1"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4FF3A] py-3 text-sm font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28] active:scale-95"
              >
                <span>BOOK BIG TURF (TURF 1)</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </EditorialReveal>

          {/* TURF 2 — SMALL TURF */}
          <EditorialReveal className="relative flex flex-col justify-between rounded-xl border border-white/15 bg-[#262626] p-6 sm:p-8 transition-colors hover:border-white/30">
            <div>
              {/* Image */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#0D0D0D]">
                <Image
                  src={smallTurf.image}
                  alt={smallTurf.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className="object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute top-3 left-3 rounded-md bg-[#0D0D0D]/90 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#D4FF3A] border border-[#D4FF3A]/40">
                  {smallTurf.code}
                </div>
              </div>

              {/* Title & Description */}
              <div className="mt-6">
                <h3 className="font-display text-3xl font-extrabold uppercase text-[#F5F5F5]">
                  {smallTurf.name} — {smallTurf.code}
                </h3>
                <p className="mt-2 text-sm text-[#A3A3A3]">
                  {smallTurf.description}
                </p>
              </div>

              {/* Format & Surface */}
              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-[#0D0D0D] p-4 text-xs border border-white/10">
                <div>
                  <span className="text-[#A3A3A3] block">Ideal For</span>
                  <span className="font-bold text-[#F5F5F5] mt-0.5 block">
                    {smallTurf.capacityLabel}
                  </span>
                </div>
                <div>
                  <span className="text-[#A3A3A3] block">Surface</span>
                  <span className="font-bold text-[#F5F5F5] mt-0.5 block">
                    {smallTurf.surfaceType}
                  </span>
                </div>
              </div>

              {/* Confirmed Daily Pricing */}
              <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-white/12 bg-[#0D0D0D] p-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] block">
                    Mon – Fri (Weekday)
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[#D4FF3A] mt-0.5 block tabular-nums">
                    ₹{smallTurf.weekdayRate}
                    <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                      {" "}
                      / hour
                    </span>
                  </span>
                </div>
                <div className="border-l border-white/12 pl-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A3A3A3] block">
                    Sat – Sun (Weekend)
                  </span>
                  <span className="font-display text-3xl font-extrabold text-[#F5F5F5] mt-0.5 block tabular-nums">
                    ₹{smallTurf.weekendRate}
                    <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                      {" "}
                      / hour
                    </span>
                  </span>
                </div>
              </div>
              {smallTurf.isMaintenanceMode && (
                <div className="mt-3 rounded bg-amber-400/15 border border-amber-400/40 px-3 py-2 text-xs font-semibold text-amber-200">
                  Temporarily under maintenance
                </div>
              )}

              {/* Amenities */}
              <div className="mt-5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A3A3A3] block mb-2.5">
                  Amenities
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#F5F5F5]">
                  {smallTurf.facilities.map((fac) => (
                    <div key={fac} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#D4FF3A] shrink-0" />
                      <span>{fac}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* CTA Button */}
            <div className="mt-8 pt-6 border-t border-white/12">
              <Link
                href="/booking?turf=turf-2"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4FF3A] py-3 text-sm font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28] active:scale-95"
              >
                <span>BOOK SMALL TURF (TURF 2)</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </EditorialReveal>
        </div>

        {/* Rate Table & Booking Rules Block */}
        <div className="mt-14">
          <RateTableAndRules turfs={turfs} offers={offers} />
        </div>
      </div>
    </section>
  );
}
