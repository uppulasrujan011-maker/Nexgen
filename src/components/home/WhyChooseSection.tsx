"use client";

import { CheckCircle2, Shield, Zap, Users, CalendarCheck2 } from "lucide-react";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

export function WhyChooseSection() {
  const features = [
    {
      icon: CheckCircle2,
      title: "Top Quality Turf",
      desc: "Well-maintained & clean pro synthetic turf.",
    },
    {
      icon: Zap,
      title: "Bright Floodlights",
      desc: "High-bay anti-glare LEDs for night matches.",
    },
    {
      icon: Shield,
      title: "Safe & Secure",
      desc: "Fully enclosed perimeter netting & CCTV.",
    },
    {
      icon: Users,
      title: "Comfortable Amenities",
      desc: "Team seating benches, drinking water & dugouts.",
    },
    {
      icon: CalendarCheck2,
      title: "Independent Schedules",
      desc: "Both turfs run separate live booking schedules.",
    },
  ];

  const steps = [
    {
      num: "1",
      title: "Choose Turf",
      desc: "Small or Big Turf",
    },
    {
      num: "2",
      title: "Select Date & Time",
      desc: "Check real-time slot window",
    },
    {
      num: "3",
      title: "Fill Details",
      desc: "Name, phone & squad details",
    },
    {
      num: "4",
      title: "Confirm Booking",
      desc: "Instant prefilled WhatsApp request",
    },
  ];

  return (
    <section id="about" className="bg-[#0D1B2A] py-20 sm:py-28 border-t border-white/10">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* WHY CHOOSE US */}
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest text-[#B7F52A]">
            WHY CHOOSE US
          </p>
          <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F3F5F2]">
            MORE THAN JUST A TURF.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#A7B1BC]">
            Built by sports enthusiasts for players who value authentic bounce, crisp lighting, and hassle-free match booking.
          </p>
        </div>

        {/* Feature Icons Grid */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <EditorialReveal
                key={item.title}
                className="flex flex-col items-center text-center p-6 rounded-xl bg-[#102235] border border-white/10 transition-all hover:border-[#B7F52A]/50"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#071321] text-[#B7F52A] border border-[#B7F52A]/20">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold uppercase text-[#F3F5F2]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#A7B1BC] leading-relaxed">
                  {item.desc}
                </p>
              </EditorialReveal>
            );
          })}
        </div>

        {/* HOW IT WORKS (Reference inspired 4-step layout) */}
        <div className="mt-24 pt-16 border-t border-white/10">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-widest text-[#B7F52A]">
              HOW IT WORKS
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F3F5F2]">
              BOOK IN 4 SIMPLE STEPS
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st) => (
              <div
                key={st.num}
                className="relative flex flex-col items-center text-center p-6 rounded-xl bg-[#071321] border border-white/10"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#B7F52A] text-[#071321] font-display text-lg font-extrabold shadow-sm">
                  {st.num}
                </div>
                <h3 className="mt-4 font-display text-xl font-bold uppercase text-[#F3F5F2]">
                  {st.title}
                </h3>
                <p className="mt-1 text-xs text-[#A7B1BC]">
                  {st.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
