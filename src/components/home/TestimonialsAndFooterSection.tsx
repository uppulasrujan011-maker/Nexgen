"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { BUSINESS_CONTACT, TESTIMONIALS } from "@/lib/config/site-data";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

export function TestimonialsAndFooterSection() {
  const verifiedTestimonials = TESTIMONIALS.filter(
    (t) => t.isVerifiedOwnerEntry
  );

  return (
    <>
      {/* TESTIMONIALS — Warm Cream, Zero Fabricated Reviews */}
      <section className="bg-[#F5F3ED] py-20 text-[#080808] sm:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <EditorialReveal className="flex flex-col gap-6 border-b border-[#080808]/15 pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
                PLAYER FEEDBACK
              </p>
              <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] sm:text-5xl">
                FROM THE CREASE.
              </h2>
            </div>

            {BUSINESS_CONTACT.googleReviewUrl ? (
              <a
                href={BUSINESS_CONTACT.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border-b-2 border-[#080808] pb-1 text-xs font-bold uppercase tracking-[0.16em] hover:border-[#FF5A0A] hover:text-[#FF5A0A]"
              >
                <span>Read Google Reviews</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            ) : (
              <a
                href={BUSINESS_CONTACT.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border-b-2 border-[#080808] pb-1 text-xs font-bold uppercase tracking-[0.16em] hover:border-[#FF5A0A] hover:text-[#FF5A0A]"
              >
                <span>View Venue on Google Maps</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </EditorialReveal>

          {verifiedTestimonials.length > 0 ? (
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {verifiedTestimonials.map((item) => (
                <blockquote
                  key={item.id}
                  className="border border-[#080808]/15 bg-white p-7"
                >
                  <p className="text-base leading-relaxed text-[#080808]/85">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <footer className="mt-6 border-t border-[#080808]/10 pt-4 text-xs">
                    <span className="block font-bold uppercase tracking-[0.14em] text-[#080808]">
                      {item.author}
                    </span>
                    <span className="mt-1 block text-[#080808]/60">
                      {item.context}
                    </span>
                  </footer>
                </blockquote>
              ))}
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 items-center gap-6 border border-[#080808]/15 bg-[#FAF8F4] p-8 sm:p-10 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#080808]/60">
                  Owner-Curated Reviews
                </p>
                <p className="mt-2 text-base leading-relaxed text-[#080808]/80">
                  Genuine player reviews and verified Google feedback will be
                  displayed here once added through the owner dashboard. We
                  never publish fabricated ratings or invented player quotes.
                </p>
              </div>
              <div className="lg:col-span-4 lg:text-right">
                <a
                  href={BUSINESS_CONTACT.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-[#080808] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#FF5A0A]"
                >
                  <MapPin className="h-4 w-4 text-[#FF5A0A]" />
                  <span>Open Google Maps Pin</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CONTACT & FOOTER — Deep Black */}
      <footer
        id="contact"
        className="border-t border-white/10 bg-[#080808] pt-20 pb-10 text-white"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          {/* Top CTA Row */}
          <div className="grid grid-cols-1 gap-8 border-b border-white/15 pb-14 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
                STEP ONTO THE PITCH
              </p>
              <h2 className="mt-3 font-display text-5xl leading-[0.92] font-bold uppercase tracking-[-0.02em] sm:text-6xl lg:text-7xl">
                READY FOR YOUR NEXT MATCH?
              </h2>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                href="#quick-book"
                className="inline-flex items-center gap-2 bg-[#FF5A0A] px-7 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#E04A00]"
              >
                <span>Book a Turf</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a
                href={buildWhatsAppBookingUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-white/25 px-6 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:border-white"
              >
                <MessageCircle className="h-4 w-4 text-[#FF5A0A]" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Middle Info Columns */}
          <div className="grid grid-cols-1 gap-10 py-14 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <NexgenLogo variant="dark" size="lg" href="#top" />
              <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/65">
                {BUSINESS_CONTACT.brandName} — Two independent indoor cricket
                turfs paired with a courtside cafe lounge.
              </p>
              {BUSINESS_CONTACT.isPlaceholderContact && (
                <p className="mt-4 inline-block border border-white/15 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-white/55">
                  Placeholder contact details — editable in /admin
                </p>
              )}
            </div>

            <div className="lg:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF5A0A]">
                Location &amp; Hours
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-white/75">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A0A]" />
                  <span>
                    {BUSINESS_CONTACT.addressLine1}
                    <br />
                    {BUSINESS_CONTACT.addressLine2}
                    <br />
                    {BUSINESS_CONTACT.cityStatePin}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A0A]" />
                  <span>{BUSINESS_CONTACT.openingHoursDisplay}</span>
                </li>
              </ul>
              <a
                href={BUSINESS_CONTACT.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white underline underline-offset-4 decoration-[#FF5A0A] hover:text-[#FF5A0A]"
              >
                <span>Get Directions</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="lg:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF5A0A]">
                Direct Desk
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-white/75">
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#FF5A0A]" />
                  <a
                    href={`tel:${BUSINESS_CONTACT.phoneRaw}`}
                    className="hover:text-white"
                  >
                    {BUSINESS_CONTACT.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <MessageCircle className="h-4 w-4 shrink-0 text-[#FF5A0A]" />
                  <a
                    href={buildWhatsAppBookingUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white"
                  >
                    WhatsApp Turf Desk
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0 text-[#FF5A0A]"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  <a
                    href={BUSINESS_CONTACT.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white"
                  >
                    {BUSINESS_CONTACT.instagramHandle}
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF5A0A]">
                Explore
              </h3>
              <ul className="mt-4 space-y-2.5 text-xs font-medium uppercase tracking-[0.16em] text-white/75">
                <li>
                  <Link href="#top" className="hover:text-white">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="#quick-book" className="hover:text-white">
                    Book a Turf
                  </Link>
                </li>
                <li>
                  <Link href="#turfs" className="hover:text-white">
                    Turfs &amp; Pricing
                  </Link>
                </li>
                <li>
                  <Link href="#offers" className="hover:text-white">
                    Offers
                  </Link>
                </li>
                <li>
                  <Link href="#cafe" className="hover:text-white">
                    Cafe
                  </Link>
                </li>
                <li>
                  <Link href="#gallery" className="hover:text-white">
                    Gallery
                  </Link>
                </li>
                <li>
                  <Link href="#about" className="hover:text-white">
                    About Us
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="flex flex-col gap-3 border-t border-white/10 pt-8 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © 2026 {BUSINESS_CONTACT.brandName}. All rights reserved.
            </p>
            <p>Timezone: Asia/Kolkata (IST)</p>
          </div>
        </div>
      </footer>
    </>
  );
}
