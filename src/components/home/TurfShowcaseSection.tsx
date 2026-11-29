"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { TURFS } from "@/lib/config/site-data";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";
import { TurfId } from "@/types/domain";
import { EditorialReveal, ImageReveal } from "@/components/motion/MotionPrimitives";

interface TurfShowcaseSectionProps {
  onSelectTurfForBooking?: (turfId: TurfId) => void;
}

export function TurfShowcaseSection({
  onSelectTurfForBooking,
}: TurfShowcaseSectionProps) {
  const turf1 = TURFS[0];
  const turf2 = TURFS[1];

  const handleBookClick = (turfId: TurfId) => {
    onSelectTurfForBooking?.(turfId);
  };

  return (
    <section id="turfs" className="bg-[#080808] text-white">
      {/* TURF 01 — Charcoal Surface, Left Architectural Photography */}
      <div className="bg-[#111111] py-20 sm:py-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-7">
              <ImageReveal className="relative aspect-[16/11] w-full border border-white/10 bg-[#080808]">
                <Image
                  src={turf1.image}
                  alt={turf1.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
                <div className="absolute left-4 top-4 bg-[#080808]/90 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white border border-white/15">
                  {turf1.code}
                </div>
              </ImageReveal>
            </div>

            <div className="lg:col-span-5">
              <EditorialReveal>
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FF5A0A]">
                    {turf1.code} • INDEPENDENT SCHEDULE
                  </span>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-emerald-400">
                    {turf1.isMaintenanceMode ? "Maintenance" : "Active"}
                  </span>
                </div>

                <h2 className="mt-5 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] text-white sm:text-5xl">
                  {turf1.editorialTitle}
                </h2>
                <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/55">
                  {turf1.name}
                </p>

                <p className="mt-5 text-sm leading-relaxed text-white/75 sm:text-base">
                  {turf1.description}
                </p>

                {/* Facilities & Capacity */}
                <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 border-y border-white/10 py-5 text-xs">
                  <div>
                    <span className="block uppercase tracking-[0.14em] text-[#888888]">
                      Format / Capacity
                    </span>
                    <span className="mt-1 block font-medium text-white">
                      {turf1.capacityLabel}
                    </span>
                  </div>
                  <div>
                    <span className="block uppercase tracking-[0.14em] text-[#888888]">
                      Availability
                    </span>
                    <span className="mt-1 block font-medium text-white">
                      {turf1.nextAvailableHint}
                    </span>
                  </div>
                </div>

                {/* Confirmed Turf Facilities */}
                <div className="mt-5 flex flex-wrap gap-2">
                  {turf1.facilities.map((item) => (
                    <span
                      key={item}
                      className="border border-white/15 px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-white/80"
                    >
                      {item}
                    </span>
                  ))}
                </div>

                {/* Hourly Pricing Table (Placeholder editable in /admin) */}
                <div className="mt-7 bg-[#080808] p-5 border border-white/10">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#888888]">
                    <span>Hourly Pricing</span>
                    <span>
                      {turf1.hourlyRates.isPlaceholderPricing
                        ? "Placeholder Rates (Editable)"
                        : "Live Rates"}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3 tabular-nums">
                    <div>
                      <span className="block text-[11px] text-white/55">
                        Weekday Day
                      </span>
                      <span className="mt-1 block font-display text-2xl font-bold text-white">
                        ₹{turf1.hourlyRates.weekdayOffPeak}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-white/55">
                        Weekday Peak
                      </span>
                      <span className="mt-1 block font-display text-2xl font-bold text-[#FF5A0A]">
                        ₹{turf1.hourlyRates.weekdayPeak}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-white/55">
                        Weekend
                      </span>
                      <span className="mt-1 block font-display text-2xl font-bold text-white">
                        ₹{turf1.hourlyRates.weekend}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="#quick-book"
                    onClick={() => handleBookClick(turf1.id)}
                    className="inline-flex items-center gap-2 bg-[#FF5A0A] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#E04A00]"
                  >
                    <span>Book Turf 01</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <a
                    href={buildWhatsAppBookingUrl({ turfName: turf1.name })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-white/20 px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:border-white"
                  >
                    <MessageCircle className="h-4 w-4 text-[#FF5A0A]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </div>
      </div>

      {/* TURF 02 — Deep Black Surface, Reversed Bowler's-Eye Composition */}
      <div className="bg-[#080808] py-20 sm:py-28 border-t border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            {/* Left Copy Column */}
            <div className="order-2 lg:order-1 lg:col-span-5">
              <EditorialReveal>
                <div className="flex items-baseline justify-between border-b border-white/10 pb-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FF5A0A]">
                    {turf2.code} • INDEPENDENT SCHEDULE
                  </span>
                  <span className="font-display text-3xl font-bold text-white/15">
                    02
                  </span>
                </div>

                <h2 className="mt-5 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] text-white sm:text-5xl">
                  {turf2.editorialTitle}
                </h2>
                <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/55">
                  {turf2.name}
                </p>

                <p className="mt-5 text-sm leading-relaxed text-white/75 sm:text-base">
                  {turf2.description}
                </p>

                <div className="mt-6 space-y-3 border-y border-white/10 py-5 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <span className="uppercase tracking-[0.14em] text-[#888888]">
                      Format / Capacity
                    </span>
                    <span className="font-medium text-white text-right">
                      {turf2.capacityLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="uppercase tracking-[0.14em] text-[#888888]">
                      Surface
                    </span>
                    <span className="font-medium text-white text-right">
                      {turf2.surfaceType}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="uppercase tracking-[0.14em] text-[#888888]">
                      Availability
                    </span>
                    <span className="font-medium text-emerald-400 text-right">
                      {turf2.nextAvailableHint}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {turf2.facilities.map((item) => (
                    <span
                      key={item}
                      className="border border-white/15 px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-white/80"
                    >
                      {item}
                    </span>
                  ))}
                </div>

                <div className="mt-7 bg-[#111111] p-5 border border-white/10">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#888888]">
                    <span>Hourly Pricing</span>
                    <span>
                      {turf2.hourlyRates.isPlaceholderPricing
                        ? "Placeholder Rates (Editable)"
                        : "Live Rates"}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3 tabular-nums">
                    <div>
                      <span className="block text-[11px] text-white/55">
                        Weekday Day
                      </span>
                      <span className="mt-1 block font-display text-2xl font-bold text-white">
                        ₹{turf2.hourlyRates.weekdayOffPeak}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-white/55">
                        Weekday Peak
                      </span>
                      <span className="mt-1 block font-display text-2xl font-bold text-[#FF5A0A]">
                        ₹{turf2.hourlyRates.weekdayPeak}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-white/55">
                        Weekend
                      </span>
                      <span className="mt-1 block font-display text-2xl font-bold text-white">
                        ₹{turf2.hourlyRates.weekend}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="#quick-book"
                    onClick={() => handleBookClick(turf2.id)}
                    className="inline-flex items-center gap-2 bg-[#FF5A0A] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#E04A00]"
                  >
                    <span>Book Turf 02</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <a
                    href={buildWhatsAppBookingUrl({ turfName: turf2.name })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-white/20 px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:border-white"
                  >
                    <MessageCircle className="h-4 w-4 text-[#FF5A0A]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </EditorialReveal>
            </div>

            {/* Right Image Column */}
            <div className="order-1 lg:order-2 lg:col-span-7">
              <ImageReveal className="relative aspect-[4/3] w-full border border-white/10 bg-[#111111]">
                <Image
                  src={turf2.image}
                  alt={turf2.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
                <div className="absolute right-4 top-4 bg-[#080808]/90 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white border border-white/15">
                  {turf2.code}
                </div>
              </ImageReveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
