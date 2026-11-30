"use client";

import Link from "next/link";
import {
  MapPin,
  Phone,
  Clock,
  ArrowUpRight,
  MessageCircle,
} from "lucide-react";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";

export function TestimonialsAndFooterSection() {
  return (
    <>
      {/* LOCATION & FIND US SECTION (Matching Reference) */}
      <section id="contact" className="bg-[#0D1B2A] py-20 border-t border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Info */}
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B7F52A]">
                LOCATION
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F3F5F2]">
                FIND US.
              </h2>
              <p className="mt-2 text-sm text-[#A7B1BC]">
                Easy to reach. Ample parking. Great cricket vibes.
              </p>

              <div className="mt-8 space-y-4 text-sm text-[#F3F5F2]">
                <div className="flex items-start gap-3 rounded-lg bg-[#102235] p-4 border border-white/10">
                  <MapPin className="h-5 w-5 text-[#B7F52A] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Nexgen Box Cricket Arena</span>
                    <span className="text-xs text-[#A7B1BC] mt-0.5 block">
                      {BUSINESS_CONTACT.addressLine1}, {BUSINESS_CONTACT.cityStatePin}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-[#102235] p-4 border border-white/10">
                  <Clock className="h-5 w-5 text-[#B7F52A] shrink-0" />
                  <div>
                    <span className="font-bold block">Opening Hours</span>
                    <span className="text-xs text-[#A7B1BC] mt-0.5 block">
                      {BUSINESS_CONTACT.openingHoursDisplay}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-[#102235] p-4 border border-white/10">
                  <Phone className="h-5 w-5 text-[#B7F52A] shrink-0" />
                  <div>
                    <span className="font-bold block">Phone / Booking Desk</span>
                    <a
                      href={`tel:${BUSINESS_CONTACT.phoneRaw}`}
                      className="text-xs text-[#B7F52A] mt-0.5 block hover:underline"
                    >
                      {BUSINESS_CONTACT.phoneDisplay}
                    </a>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-4">
                <a
                  href={BUSINESS_CONTACT.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#B7F52A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#071321] transition-all hover:bg-[#A4DF1E]"
                >
                  <span>Get Directions</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <a
                  href={buildWhatsAppBookingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#102235] px-5 py-2.5 text-xs font-semibold text-[#F3F5F2] hover:border-[#B7F52A] hover:text-[#B7F52A]"
                >
                  <MessageCircle className="h-4 w-4 text-[#B7F52A]" />
                  <span>WhatsApp Desk</span>
                </a>
              </div>
            </div>

            {/* Right Map Card Preview */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15 bg-[#102235] shadow-xl">
                {/* Embed Map Pin Display */}
                <iframe
                  title="Nexgen Box Cricket Location"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3806.8!2d78.4!3d17.4!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMTfCsDI0JzAwLjAiTiA3OMKwMjQnMDAuMCJF!5e0!3m2!1sen!2sin!4v1600000000000!5m2!1sen!2sin"
                  className="h-full w-full border-0 grayscale invert opacity-75"
                  allowFullScreen
                  loading="lazy"
                />
                <div className="absolute bottom-4 left-4 right-4 rounded-lg bg-[#071321]/90 backdrop-blur-md p-4 border border-white/15 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#F3F5F2] uppercase tracking-wider">
                      Nexgen Box Cricket Arena
                    </p>
                    <p className="text-[11px] text-[#A7B1BC]">
                      Official Location Verified
                    </p>
                  </div>
                  <a
                    href={BUSINESS_CONTACT.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded bg-[#B7F52A] px-3 py-1.5 text-[11px] font-bold uppercase text-[#071321] hover:bg-[#A4DF1E]"
                  >
                    Open Maps
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROFESSIONAL DARK FOOTER (Matching Reference) */}
      <footer className="bg-[#071321] border-t border-white/10 pt-16 pb-12 text-[#A7B1BC]">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            {/* Brand column */}
            <div className="lg:col-span-5">
              <NexgenLogo size="lg" href="/" />
              <p className="mt-4 max-w-sm text-sm text-[#A7B1BC] leading-relaxed">
                Play, Compete, Repeat. Premier indoor box cricket arena with championship synthetic turf, overhead stadium LEDs, and independent booking schedules.
              </p>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F3F5F2]">
                Quick Links
              </h3>
              <ul className="mt-4 space-y-2 text-sm">
                <li>
                  <Link href="/" className="hover:text-[#B7F52A] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/#about" className="hover:text-[#B7F52A] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/#turfs" className="hover:text-[#B7F52A] transition-colors">
                    Our Turfs
                  </Link>
                </li>
                <li>
                  <Link href="/#gallery" className="hover:text-[#B7F52A] transition-colors">
                    Gallery
                  </Link>
                </li>
                <li>
                  <Link href="/booking" className="hover:text-[#B7F52A] transition-colors">
                    Book a Turf
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Details */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F3F5F2]">
                Contact
              </h3>
              <ul className="mt-4 space-y-2 text-sm">
                <li>
                  <a
                    href={`tel:${BUSINESS_CONTACT.phoneRaw}`}
                    className="hover:text-[#B7F52A] transition-colors"
                  >
                    {BUSINESS_CONTACT.phoneDisplay}
                  </a>
                </li>
                <li>
                  <a
                    href={buildWhatsAppBookingUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#B7F52A] transition-colors"
                  >
                    WhatsApp Turf Desk
                  </a>
                </li>
                <li>
                  <span className="text-xs text-[#A7B1BC] block mt-1">
                    {BUSINESS_CONTACT.openingHoursDisplay}
                  </span>
                </li>
              </ul>
            </div>

            {/* CTA action column */}
            <div className="lg:col-span-2 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F3F5F2]">
                  Get Playing
                </h3>
                <p className="mt-2 text-xs text-[#A7B1BC]">
                  Reserve your slot in seconds via WhatsApp.
                </p>
              </div>
              <Link
                href="/booking"
                className="mt-4 inline-flex items-center justify-center rounded-md bg-[#B7F52A] py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-[#071321] hover:bg-[#A4DF1E] transition-colors"
              >
                Book Now →
              </Link>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#A7B1BC]/60 gap-4">
            <p>© 2026 NEXGEN BOX CRICKET. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/admin" className="hover:text-[#B7F52A] transition-colors">
                Admin Management
              </Link>
              <span>Privacy Policy</span>
              <span>Terms &amp; Conditions</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
