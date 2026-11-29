"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SITE_CONTENT } from "@/lib/config/site-data";
import { EditorialReveal, ImageReveal } from "@/components/motion/MotionPrimitives";

export function AboutSection() {
  const { about } = SITE_CONTENT;

  return (
    <section
      id="about"
      className="bg-[#F5F3ED] py-20 text-[#080808] sm:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Top Row: Eyebrow + Headline */}
        <EditorialReveal className="grid grid-cols-1 gap-8 border-b border-[#080808]/15 pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
              {about.eyebrow}
            </p>
            <h2 className="mt-4 font-display text-4xl leading-[0.96] font-bold uppercase tracking-[-0.015em] text-[#080808] sm:text-5xl lg:text-6xl">
              {about.headline}
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-base leading-relaxed text-[#080808]/80 sm:text-lg">
              {about.lead}
            </p>
          </div>
        </EditorialReveal>

        {/* Bottom Asymmetrical Split: Dual Experience + Stumps Still Life */}
        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <ImageReveal className="relative aspect-[4/3] w-full bg-[#111111]">
              <Image
                src={about.image}
                alt={about.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </ImageReveal>
          </div>

          <div className="flex flex-col justify-between lg:col-span-6">
            <EditorialReveal delay={0.1} className="space-y-8">
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#080808]">
                    The Cricket Experience
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#080808]/75">
                    {about.cricketStory}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#080808]">
                    The Cafe Experience
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#080808]/75">
                    {about.cafeStory}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#080808]/15 pt-7">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#080808]/60">
                  Why Teams Choose Nexgen
                </p>
                <ul className="mt-4 divide-y divide-[#080808]/10">
                  {about.whyVisitPoints.map((point, idx) => (
                    <li
                      key={point}
                      className="flex items-baseline gap-4 py-3 text-sm font-medium text-[#080808]"
                    >
                      <span className="font-display text-xs font-bold text-[#FF5A0A] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </EditorialReveal>

            <div className="mt-8 pt-2">
              <Link
                href="#quick-book"
                className="inline-flex items-center gap-2 border-b-2 border-[#080808] pb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:border-[#FF5A0A] hover:text-[#FF5A0A]"
              >
                <span>Reserve Your Match Slot</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
