"use client";

import { FACILITIES } from "@/lib/config/site-data";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

export function FacilitiesSection() {
  const confirmedFacilities = FACILITIES.filter((f) => f.confirmedByOwner);

  return (
    <section className="border-t border-[#080808]/12 bg-[#F5F3ED] py-20 text-[#080808] sm:py-24">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <EditorialReveal className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
              ARENA FACILITIES
            </p>
            <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] sm:text-5xl">
              BUILT FOR CLEAN PLAY.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#080808]/70">
              Venue amenities managed directly from the owner dashboard.
            </p>
          </div>

          <div className="lg:col-span-8">
            <div className="grid grid-cols-1 divide-y divide-[#080808]/15 border-y border-[#080808]/15 sm:grid-cols-2 sm:divide-y-0">
              {confirmedFacilities.map((facility, idx) => (
                <div
                  key={facility.id}
                  className={`py-6 sm:px-6 ${
                    idx >= 2 ? "sm:border-t sm:border-[#080808]/15" : ""
                  } ${idx % 2 === 1 ? "sm:border-l sm:border-[#080808]/15" : ""}`}
                >
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-xs font-bold text-[#FF5A0A] tabular-nums">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-[#080808]">
                      {facility.title}
                    </h3>
                  </div>
                  <p className="mt-2 pl-7 text-sm leading-relaxed text-[#080808]/70">
                    {facility.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}
