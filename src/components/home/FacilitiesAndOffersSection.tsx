"use client";

import { ArrowUpRight, MessageCircle } from "lucide-react";
import { FACILITIES, OFFERS } from "@/lib/config/site-data";
import { buildWhatsAppOfferUrl } from "@/lib/whatsapp/links";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

export function FacilitiesAndOffersSection() {
  const confirmedFacilities = FACILITIES.filter((f) => f.confirmedByOwner);
  const activeOffers = OFFERS.filter((o) => o.isActive);

  return (
    <>
      {/* CONFIRMED FACILITIES — Clean Editorial Ledger on Warm Cream */}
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
                Configurable venue amenities managed directly from the owner
                dashboard.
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

      {/* ACTIVE OFFERS — Charcoal Editorial Bands */}
      <section id="offers" className="bg-[#111111] py-20 text-white sm:py-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <EditorialReveal className="flex flex-col gap-4 border-b border-white/15 pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
                PROMOTIONS &amp; DEALS
              </p>
              <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] sm:text-5xl lg:text-6xl">
                ACTIVE OFFERS.
              </h2>
            </div>
            <p className="max-w-sm text-xs uppercase tracking-[0.16em] text-white/55">
              Synced dynamically with owner-published offers in /admin
            </p>
          </EditorialReveal>

          <div className="mt-8 divide-y divide-white/15 border-b border-white/15">
            {activeOffers.map((offer) => (
              <EditorialReveal
                key={offer.id}
                className="grid grid-cols-1 gap-6 py-8 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-3">
                  <span className="inline-block bg-[#FF5A0A] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                    {offer.badge}
                  </span>
                  <p className="mt-3 font-display text-4xl font-bold uppercase text-white sm:text-5xl">
                    {offer.discountLabel}
                  </p>
                </div>

                <div className="lg:col-span-5">
                  <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                    {offer.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/75">
                    {offer.description}
                  </p>
                  <p className="mt-3 text-xs text-white/50">{offer.terms}</p>
                </div>

                <div className="flex flex-col gap-3 text-xs lg:col-span-4 lg:items-end">
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-white/75 lg:justify-end">
                    <span>
                      Turf:{" "}
                      <strong className="text-white">
                        {offer.applicableTurf}
                      </strong>
                    </span>
                    <span>
                      Code:{" "}
                      <strong className="font-mono text-[#FF5A0A]">
                        {offer.couponCode}
                      </strong>
                    </span>
                    <span>
                      Valid:{" "}
                      <strong className="text-white">{offer.validUntil}</strong>
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-3">
                    <a
                      href={buildWhatsAppOfferUrl(
                        offer.title,
                        offer.couponCode
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#FF5A0A] hover:text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Claim on WhatsApp</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
