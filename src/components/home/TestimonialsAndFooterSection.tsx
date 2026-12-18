"use client";

import Image from "next/image";
import {
  MapPin,
  Phone,
  Clock,
  ArrowUpRight,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";
import type { SiteSettingsRecord } from "@/types/domain";

export function TestimonialsAndFooterSection({
  settings,
}: {
  settings?: SiteSettingsRecord;
}) {
  const phoneDisplay =
    settings?.contactPhoneDisplay || BUSINESS_CONTACT.phoneDisplay;
  const phoneRaw = settings?.contactPhoneRaw || BUSINESS_CONTACT.phoneRaw;
  const whatsappNumber =
    settings?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber;
  const email = settings?.contactEmail || BUSINESS_CONTACT.email;
  const googleMapsUrl =
    settings?.googleMapsUrl || BUSINESS_CONTACT.googleMapsUrl;
  const openingHoursDisplay =
    settings?.openingHoursDisplay || BUSINESS_CONTACT.openingHoursDisplay;
  return (
    <>
      {/* LOCATION & CONTACT SECTION */}
      <section id="contact" className="bg-[#141414] py-20 border-t border-white/12">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Location & Contact Info */}
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
                LOCATION &amp; CONTACT
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                FIND US.
              </h2>
              <p className="mt-2 text-sm text-[#A3A3A3]">
                Reach out directly for customer support, slot queries, or Google
                Maps directions to the arena.
              </p>

              <div className="mt-8 space-y-4 text-sm text-[#F5F5F5]">
                <div className="flex items-start gap-3 rounded-lg bg-[#262626] p-4 border border-white/12">
                  <MapPin className="h-5 w-5 text-[#D4FF3A] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">
                      {BUSINESS_CONTACT.brandName}
                    </span>
                    <span className="text-xs text-[#A3A3A3] mt-0.5 block leading-relaxed">
                      Exact arena location pin available via{" "}
                      <a
                        href={googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#D4FF3A] underline underline-offset-2"
                      >
                        official Google Maps link
                      </a>
                      . Full street address text is awaiting final owner
                      confirmation.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-[#262626] p-4 border border-white/12">
                  <Clock className="h-5 w-5 text-[#D4FF3A] shrink-0" />
                  <div>
                    <span className="font-bold block">Opening Hours</span>
                    <span className="text-xs text-[#A3A3A3] mt-0.5 block">
                      {openingHoursDisplay}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-[#262626] p-4 border border-white/12">
                  <Phone className="h-5 w-5 text-[#D4FF3A] shrink-0" />
                  <div>
                    <span className="font-bold block">Phone / WhatsApp Support</span>
                    <a
                      href={`tel:${phoneRaw}`}
                      className="text-xs text-[#D4FF3A] mt-0.5 block hover:underline"
                    >
                      {phoneDisplay}
                    </a>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-[#262626] p-4 border border-white/12">
                  <span className="flex h-5 w-5 items-center justify-center text-[#D4FF3A] shrink-0 font-bold text-xs">
                    @
                  </span>
                  <div>
                    <span className="font-bold block">Official Email</span>
                    <a
                      href={`mailto:${email}`}
                      className="text-xs text-[#D4FF3A] mt-0.5 block hover:underline"
                    >
                      {email}
                    </a>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-4">
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28]"
                >
                  <span>Get Directions</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <a
                  href={buildWhatsAppBookingUrl({
                    targetWhatsappNumber: whatsappNumber,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#262626] px-5 py-2.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                >
                  <MessageCircle className="h-4 w-4 text-[#D4FF3A]" />
                  <span>WhatsApp Support</span>
                </a>
              </div>
            </div>

            {/* Right Venue Directions Visual Card */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15 bg-[#262626]">
                <Image
                  src="/images/hero-arena.webp"
                  alt="Nexgen Box Cricket Arena — open Google Maps for venue directions"
                  fill
                  sizes="(max-width: 1024px) 100vw, 55vw"
                  className="object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-[#0D0D0D]/55 to-transparent" />
                <div className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-md border border-[#D4FF3A]/40 bg-[#0D0D0D]/90 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4FF3A]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Google Maps Venue Pin</span>
                </div>
                <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-[#0D0D0D]/95 p-4 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F5F5F5] uppercase tracking-wider">
                      {BUSINESS_CONTACT.brandName}
                    </p>
                    <p className="text-[11px] text-[#A3A3A3] mt-0.5">
                      Open our official Google Maps link for exact route
                      navigation ({openingHoursDisplay}).
                    </p>
                  </div>
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded bg-[#D4FF3A] px-3.5 py-2 text-[11px] font-bold uppercase text-[#111111] hover:bg-[#C0EB28]"
                  >
                    <span>Open Google Maps</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer settings={settings} />
    </>
  );
}
