"use client";

import { CheckCircle2, Shield, Zap, Users, CalendarCheck2 } from "lucide-react";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";
import type { SiteContentRecord } from "@/types/domain";

export function WhyChooseSection({ content }: { content?: SiteContentRecord }) {
  const aboutHeading = content?.aboutHeading || "MORE THAN JUST A TURF.";
  const aboutDescription =
    content?.aboutDescription ||
    "Built for players who value true bounce, crisp overhead lighting, and hassle-free slot booking.";
  const aboutSupporting = content?.aboutSupportingContent || "";
  const features = [
    {
      icon: CheckCircle2,
      title: "Top Quality Turf",
      desc: "Well-maintained multi-filament synthetic cricket turf.",
    },
    {
      icon: Zap,
      title: "Bright Floodlights",
      desc: "High-lumen overhead LEDs for night matches.",
    },
    {
      icon: Shield,
      title: "Enclosed & Safe",
      desc: "Full perimeter netting around every pitch.",
    },
    {
      icon: Users,
      title: "Team Seating",
      desc: "Sideline dugout benches for waiting squads.",
    },
    {
      icon: CalendarCheck2,
      title: "Independent Schedules",
      desc: "Big Turf and Small Turf book independently.",
    },
  ];

  const steps = [
    {
      num: "1",
      title: "Choose Turf & Date",
      desc: "Select Big Turf (Turf 1) or Small Turf (Turf 2) and pick a match date",
    },
    {
      num: "2",
      title: "Pick Duration & Slot",
      desc: "Choose 1–4 hours and an available starting time (06:00 AM – 12:00 AM)",
    },
    {
      num: "3",
      title: "10-Min Hold & 10% Advance",
      desc: "Hold selected slots for 10 mins & pay 10% online (90% payable at venue)",
    },
    {
      num: "4",
      title: "Auto-Confirmed Instantly",
      desc: "Confirmed automatically once backend verifies payment — no admin wait",
    },
  ];

  return (
    <section id="about" className="bg-[#141414] py-20 sm:py-28 border-t border-white/12">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* WHY CHOOSE US */}
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
            WHY CHOOSE US
          </p>
          <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
            {aboutHeading}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#A3A3A3]">
            {aboutDescription}
          </p>
          {aboutSupporting && (
            <p className="mt-2 text-xs sm:text-sm text-[#A3A3A3]/80">
              {aboutSupporting}
            </p>
          )}
        </div>

        {/* Feature Icons Grid */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <EditorialReveal
                key={item.title}
                className="flex flex-col items-center text-center p-6 rounded-xl bg-[#262626] border border-white/12 transition-colors hover:border-[#D4FF3A]/50"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#0D0D0D] text-[#D4FF3A] border border-white/12">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold uppercase text-[#F5F5F5]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#A3A3A3] leading-relaxed">
                  {item.desc}
                </p>
              </EditorialReveal>
            );
          })}
        </div>

        {/* HOW IT WORKS */}
        <div className="mt-20 pt-16 border-t border-white/12">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
              HOW IT WORKS
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
              BOOK IN 4 SIMPLE STEPS
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st) => (
              <div
                key={st.num}
                className="relative flex flex-col items-center text-center p-6 rounded-xl bg-[#262626] border border-white/12"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111] font-display text-lg font-extrabold">
                  {st.num}
                </div>
                <h3 className="mt-4 font-display text-xl font-bold uppercase text-[#F5F5F5]">
                  {st.title}
                </h3>
                <p className="mt-1 text-xs text-[#A3A3A3]">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
