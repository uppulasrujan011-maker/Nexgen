"use client";

import Link from "next/link";
import {
  MapPin,
  Phone,
  Clock,
  ArrowUpRight,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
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
      {/* LOCATION & ADDRESS SECTION */}
      <section id="contact" className="bg-[#141414] py-20 border-t border-white/12">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Address & Contact Info */}
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
                LOCATION &amp; CONTACT
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                FIND US.
              </h2>
              <p className="mt-2 text-sm text-[#A3A3A3]">
                Reach out directly for bookings, slot queries, or directions.
              </p>

              <div className="mt-8 space-y-4 text-sm text-[#F5F5F5]">
                <div className="flex items-start gap-3 rounded-lg bg-[#262626] p-4 border border-white/12">
                  <MapPin className="h-5 w-5 text-[#D4FF3A] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">
                      {BUSINESS_CONTACT.brandName}
                    </span>
                    <span className="text-xs text-[#A3A3A3] mt-0.5 block">
                      {BUSINESS_CONTACT.addressLine1}
                      <br />
                      {BUSINESS_CONTACT.addressLine2},{" "}
                      {BUSINESS_CONTACT.cityStatePin}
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
                    <span className="font-bold block">Phone / WhatsApp Desk</span>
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
                  <span>WhatsApp Desk</span>
                </a>
              </div>
            </div>

            {/* Right Google Maps Embed Preview */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15 bg-[#262626]">
                <iframe
                  title="Nexgen Box Cricket Location"
                  src={BUSINESS_CONTACT.googleMapsEmbedUrl}
                  className="h-full w-full border-0 grayscale invert opacity-80"
                  allowFullScreen
                  loading="lazy"
                />
                <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-[#0D0D0D]/95 p-4 border border-white/15 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F5F5F5] uppercase tracking-wider truncate">
                      {BUSINESS_CONTACT.brandName}
                    </p>
                    <p className="text-[11px] text-[#A3A3A3] truncate">
                      {BUSINESS_CONTACT.isAddressVerified
                        ? `${BUSINESS_CONTACT.addressLine1}, ${BUSINESS_CONTACT.cityStatePin}`
                        : "Address configurable in site-data.ts — open map pin for directions"}
                    </p>
                  </div>
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded bg-[#D4FF3A] px-3 py-1.5 text-[11px] font-bold uppercase text-[#111111] hover:bg-[#C0EB28]"
                  >
                    Open Maps
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#0D0D0D] border-t border-white/12 pt-16 pb-12 text-[#A3A3A3]">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/12">
            {/* Brand column */}
            <div className="lg:col-span-4">
              <NexgenLogo size="lg" href="/" />
              <p className="mt-4 max-w-sm text-sm text-[#A3A3A3] leading-relaxed">
                Play, Compete, Repeat. Premier indoor box cricket arena with Big Turf (Turf 1) and Small Turf (Turf 2).
              </p>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                Quick Links
              </h3>
              <ul className="mt-4 space-y-2 text-sm">
                <li>
                  <Link href="/" className="hover:text-[#D4FF3A] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/#about" className="hover:text-[#D4FF3A] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/#turfs" className="hover:text-[#D4FF3A] transition-colors">
                    Our Turfs &amp; Rates
                  </Link>
                </li>
                <li>
                  <Link href="/#gallery" className="hover:text-[#D4FF3A] transition-colors">
                    Gallery
                  </Link>
                </li>
                <li>
                  <Link href="/booking" className="hover:text-[#D4FF3A] transition-colors">
                    Book a Turf
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Details */}
            <div className="lg:col-span-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                Contact &amp; Social
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <a
                    href={`tel:${phoneRaw}`}
                    className="hover:text-[#D4FF3A] transition-colors"
                  >
                    Call: {phoneDisplay}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${email}`}
                    className="hover:text-[#D4FF3A] transition-colors"
                  >
                    {email}
                  </a>
                </li>
                <li>
                  <a
                    href={buildWhatsAppBookingUrl({
                      targetWhatsappNumber: whatsappNumber,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#D4FF3A] transition-colors"
                  >
                    WhatsApp Turf Desk
                  </a>
                </li>
                <li className="pt-2 flex flex-wrap items-center gap-4">
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                  >
                    <span>Google Business</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={BUSINESS_CONTACT.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-3.5 w-3.5 text-[#D4FF3A]"
                      aria-hidden="true"
                    >
                      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                    </svg>
                    <span>Instagram</span>
                  </a>
                </li>
              </ul>
            </div>

            {/* CTA Column */}
            <div className="lg:col-span-2 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                  Get Playing
                </h3>
                <p className="mt-2 text-xs text-[#A3A3A3]">
                  Reserve your slot online and confirm via WhatsApp.
                </p>
              </div>
              <Link
                href="/booking"
                className="mt-4 inline-flex items-center justify-center rounded-md bg-[#D4FF3A] py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28] transition-colors"
              >
                Book Now →
              </Link>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#A3A3A3]/70 gap-4">
            <p>© 2026 {BUSINESS_CONTACT.brandName}. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/admin" className="hover:text-[#D4FF3A] transition-colors">
                Admin Management
              </Link>
              <span>{openingHoursDisplay}</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
