"use client";

import { Clock, ShieldAlert, Sun, Moon, Sunrise } from "lucide-react";
import { BOOKING_RULES, PRICING_CONFIG } from "@/lib/config/pricing";
import { TURFS } from "@/lib/config/site-data";

interface RateTableAndRulesProps {
  compact?: boolean;
}

export function RateTableAndRules({ compact = false }: RateTableAndRulesProps) {
  const bigTurf = TURFS[0]; // Turf 1 = Big Turf
  const smallTurf = TURFS[1]; // Turf 2 = Small Turf

  const rows = [
    {
      label: "Off-Peak (06:00 AM – 04:00 PM)",
      tag: "Official Board",
      icon: Sunrise,
      bigWeekday: `₹${bigTurf.hourlyRates.weekdayOffPeak}`,
      bigWeekend: `₹${bigTurf.hourlyRates.weekendOffPeak}`,
      smallWeekday: `₹${smallTurf.hourlyRates.weekdayOffPeak}`,
      smallWeekend: `₹${smallTurf.hourlyRates.weekendOffPeak}`,
      isPlaceholder: false,
    },
    {
      label: "Peak Hours (04:00 PM – 07:00 PM)",
      tag: "Editable Placeholder",
      icon: Sun,
      bigWeekday: `₹${bigTurf.hourlyRates.weekdayPeak}`,
      bigWeekend: `₹${bigTurf.hourlyRates.weekendPeak}`,
      smallWeekday: `₹${smallTurf.hourlyRates.weekdayPeak}`,
      smallWeekend: `₹${smallTurf.hourlyRates.weekendPeak}`,
      isPlaceholder: bigTurf.hourlyRates.isPlaceholderPeakPricing,
    },
    {
      label: "Night Hours (07:00 PM – 12:00 AM)",
      tag: "Editable Placeholder",
      icon: Moon,
      bigWeekday: `₹${bigTurf.hourlyRates.weekdayNight}`,
      bigWeekend: `₹${bigTurf.hourlyRates.weekendNight}`,
      smallWeekday: `₹${smallTurf.hourlyRates.weekdayNight}`,
      smallWeekend: `₹${smallTurf.hourlyRates.weekendNight}`,
      isPlaceholder: bigTurf.hourlyRates.isPlaceholderNightPricing,
    },
  ];

  return (
    <div className={compact ? "space-y-6" : "space-y-10"}>
      {/* RATE TABLE */}
      <div className="rounded-xl border border-white/12 bg-[#262626] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/12 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
              HOURLY TARIFF SCHEDULE
            </span>
            <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#F5F5F5]">
              TURF RATES &amp; TIME BANDS (PER HOUR)
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded bg-[#0D0D0D] px-3 py-1.5 text-[11px] font-semibold text-[#A3A3A3] border border-white/12 w-fit">
            <Clock className="h-3.5 w-3.5 text-[#D4FF3A]" />
            <span>
              Morning Special ({PRICING_CONFIG.morningOffer.scheduleLabel}): Pay
              1 Hr, Play 2 Hrs
            </span>
          </span>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/12 text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                <th className="py-3 pr-4">Time Band</th>
                <th className="py-3 px-3">Big Turf (Turf 1) Weekday</th>
                <th className="py-3 px-3">Big Turf (Turf 1) Weekend</th>
                <th className="py-3 px-3">Small Turf (Turf 2) Weekday</th>
                <th className="py-3 pl-3">Small Turf (Turf 2) Weekend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map((row) => {
                const Icon = row.icon;
                return (
                  <tr key={row.label} className="hover:bg-white/[0.02]">
                    <td className="py-4 pr-4">
                      <div className="flex items-center gap-2 font-semibold text-[#F5F5F5]">
                        <Icon className="h-4 w-4 text-[#D4FF3A] shrink-0" />
                        <span>{row.label}</span>
                      </div>
                      <span className="mt-0.5 block pl-6 text-[10px] uppercase tracking-wider text-[#A3A3A3]">
                        {row.tag}
                      </span>
                    </td>
                    <td className="py-4 px-3 font-display text-xl font-bold text-[#F5F5F5] tabular-nums">
                      {row.bigWeekday}
                      <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                        /hr
                      </span>
                    </td>
                    <td className="py-4 px-3 font-display text-xl font-bold text-[#D4FF3A] tabular-nums">
                      {row.bigWeekend}
                      <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                        /hr
                      </span>
                    </td>
                    <td className="py-4 px-3 font-display text-xl font-bold text-[#F5F5F5] tabular-nums">
                      {row.smallWeekday}
                      <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                        /hr
                      </span>
                    </td>
                    <td className="py-4 pl-3 font-display text-xl font-bold text-[#D4FF3A] tabular-nums">
                      {row.smallWeekend}
                      <span className="text-xs font-sans font-normal text-[#A3A3A3]">
                        /hr
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* BOOKING RULES & POLICIES BLOCK */}
      <div className="rounded-xl border border-white/12 bg-[#262626] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/12 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
              VENUE GUIDELINES
            </span>
            <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase text-[#F5F5F5]">
              BOOKING RULES &amp; POLICIES
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A3A3A3]">
            <ShieldAlert className="h-3.5 w-3.5 text-[#D4FF3A]" />
            <span>Editable placeholder terms — confirm final details on WhatsApp</span>
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BOOKING_RULES.map((rule) => (
            <div
              key={rule.id}
              className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4FF3A] block">
                {rule.title}
              </span>
              <p className="mt-1 font-display text-xl font-bold uppercase text-[#F5F5F5]">
                {rule.summary}
              </p>
              <p className="mt-2 text-xs text-[#A3A3A3] leading-relaxed">
                {rule.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
