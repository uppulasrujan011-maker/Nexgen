"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { TURFS } from "@/lib/config/site-data";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

export function TurfShowcaseSection() {
  const turf1 = TURFS[0]; // Small Turf
  const turf2 = TURFS[1]; // Big Turf

  return (
    <section id="turfs" className="bg-[#071321] py-20 sm:py-28 border-t border-white/10">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest text-[#B7F52A]">
            OUR TURFS
          </p>
          <h2 className="mt-2 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-[#F3F5F2]">
            TWO TURFS. ENDLESS POSSIBILITIES.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#A7B1BC]">
            Choose the perfect turf for your game. Whether it&apos;s a casual match or a competitive tournament, we&apos;ve got you covered.
          </p>
        </div>

        {/* Side by Side Grid (as depicted in reference) */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Turf 01 — Small Turf */}
          <EditorialReveal className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#0D1B2A] p-6 sm:p-8 transition-all hover:border-white/30">
            <div>
              {/* Image */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#102235]">
                <Image
                  src={turf1.image}
                  alt={turf1.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className="object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute top-3 left-3 rounded-md bg-[#071321]/80 backdrop-blur-sm px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F52A] border border-[#B7F52A]/30">
                  {turf1.code}
                </div>
              </div>

              {/* Title & Description */}
              <div className="mt-6">
                <h3 className="font-display text-3xl font-extrabold uppercase text-[#F3F5F2]">
                  {turf1.name}
                </h3>
                <p className="mt-2 text-sm text-[#A7B1BC]">
                  {turf1.description}
                </p>
              </div>

              {/* Capacity & Dimensions */}
              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-[#102235] p-4 text-xs">
                <div>
                  <span className="text-[#A7B1BC] block">Capacity</span>
                  <span className="font-bold text-[#F3F5F2] mt-0.5 block">
                    {turf1.capacityLabel}
                  </span>
                </div>
                <div>
                  <span className="text-[#A7B1BC] block">Dimensions</span>
                  <span className="font-bold text-[#F3F5F2] mt-0.5 block">
                    {turf1.dimensionsLabel}
                  </span>
                </div>
              </div>

              {/* Price Highlight */}
              <div className="mt-6 flex items-baseline gap-2">
                <span className="font-display text-4xl font-extrabold text-[#B7F52A]">
                  ₹{turf1.hourlyRates.weekdayOffPeak}
                </span>
                <span className="text-sm font-medium text-[#A7B1BC]">
                  / hour (Starts from)
                </span>
              </div>

              {/* Amenities */}
              <div className="mt-5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A7B1BC] block mb-2.5">
                  Amenities
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#F3F5F2]">
                  {turf1.facilities.map((fac) => (
                    <div key={fac} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#B7F52A] shrink-0" />
                      <span>{fac}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* CTA Button */}
            <div className="mt-8 pt-6 border-t border-white/10">
              <Link
                href="/booking"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#B7F52A] py-3 text-sm font-bold uppercase tracking-wider text-[#071321] transition-all hover:bg-[#A4DF1E] active:scale-95"
              >
                <span>BOOK THIS TURF</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </EditorialReveal>

          {/* Turf 02 — Big Turf (Featured / Popular) */}
          <EditorialReveal className="relative flex flex-col justify-between rounded-xl border-2 border-[#B7F52A] bg-[#0D1B2A] p-6 sm:p-8 shadow-[0_0_30px_rgba(183,245,42,0.15)]">
            {/* Popular Badge */}
            <div className="absolute -top-3.5 right-8 rounded-full bg-[#B7F52A] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-[#071321] shadow-md">
              POPULAR
            </div>

            <div>
              {/* Image */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#102235]">
                <Image
                  src={turf2.image}
                  alt={turf2.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  className="object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute top-3 left-3 rounded-md bg-[#071321]/80 backdrop-blur-sm px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F52A] border border-[#B7F52A]/30">
                  {turf2.code}
                </div>
              </div>

              {/* Title & Description */}
              <div className="mt-6">
                <h3 className="font-display text-3xl font-extrabold uppercase text-[#F3F5F2]">
                  {turf2.name}
                </h3>
                <p className="mt-2 text-sm text-[#A7B1BC]">
                  {turf2.description}
                </p>
              </div>

              {/* Capacity & Dimensions */}
              <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-[#102235] p-4 text-xs">
                <div>
                  <span className="text-[#A7B1BC] block">Capacity</span>
                  <span className="font-bold text-[#F3F5F2] mt-0.5 block">
                    {turf2.capacityLabel}
                  </span>
                </div>
                <div>
                  <span className="text-[#A7B1BC] block">Dimensions</span>
                  <span className="font-bold text-[#F3F5F2] mt-0.5 block">
                    {turf2.dimensionsLabel}
                  </span>
                </div>
              </div>

              {/* Price Highlight */}
              <div className="mt-6 flex items-baseline gap-2">
                <span className="font-display text-4xl font-extrabold text-[#B7F52A]">
                  ₹{turf2.hourlyRates.weekdayOffPeak}
                </span>
                <span className="text-sm font-medium text-[#A7B1BC]">
                  / hour (Starts from)
                </span>
              </div>

              {/* Amenities */}
              <div className="mt-5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A7B1BC] block mb-2.5">
                  Amenities
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#F3F5F2]">
                  {turf2.facilities.map((fac) => (
                    <div key={fac} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#B7F52A] shrink-0" />
                      <span>{fac}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* CTA Button */}
            <div className="mt-8 pt-6 border-t border-white/10">
              <Link
                href="/booking"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#B7F52A] py-3 text-sm font-bold uppercase tracking-wider text-[#071321] transition-all hover:bg-[#A4DF1E] active:scale-95"
              >
                <span>BOOK THIS TURF</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
