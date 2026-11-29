"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SITE_CONTENT } from "@/lib/config/site-data";
import { EditorialReveal, ImageReveal } from "@/components/motion/MotionPrimitives";

export function EditorialIntroSection() {
  const { editorial } = SITE_CONTENT;

  return (
    <section
      id="editorial"
      className="relative overflow-hidden bg-[#080808] py-20 sm:py-28 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Asymmetrical Athlete Portrait */}
          <div className="lg:col-span-5 lg:col-start-1">
            <ImageReveal className="relative aspect-[3/4] w-full max-w-md border border-white/10 bg-[#111111]">
              <Image
                src={editorial.image}
                alt={editorial.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover object-top"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080808]/60 via-transparent to-transparent"
                aria-hidden="true"
              />
            </ImageReveal>
          </div>

          {/* Giant Editorial Typography */}
          <div className="lg:col-span-7 lg:pl-6">
            <EditorialReveal>
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 bg-[#FF5A0A]" aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#888888]">
                  {editorial.eyebrow}
                </p>
              </div>

              <h2 className="mt-6 font-display text-5xl leading-[0.93] font-bold uppercase tracking-[-0.02em] text-white sm:text-6xl lg:text-7xl xl:text-[5.25rem]">
                {editorial.primaryHeadline}
              </h2>

              <p className="mt-4 font-display text-3xl leading-[0.98] font-bold uppercase tracking-[-0.01em] text-[#FF5A0A] sm:text-4xl lg:text-5xl">
                {editorial.supportingHeadline}
              </p>

              <p className="mt-8 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                {editorial.body}
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-8 border-t border-white/10 pt-8">
                <Link
                  href="#turfs"
                  className="group inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:text-[#FF5A0A]"
                >
                  <span>Explore Turf 01 &amp; Turf 02</span>
                  <ArrowRight className="h-4 w-4 text-[#FF5A0A] transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  href="#quick-book"
                  className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60 underline underline-offset-8 decoration-[#FF5A0A]/60 transition-colors hover:text-white"
                >
                  Check Live Slot Window
                </Link>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
