"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";
import type { SiteSettingsRecord } from "@/types/domain";

export function Footer({ settings }: { settings?: SiteSettingsRecord }) {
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
    <footer className="bg-[#0D0D0D] border-t border-white/12 pt-16 pb-12 text-[#A3A3A3]">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/12">
          {/* Brand column */}
          <div className="lg:col-span-3">
            <NexgenLogo size="lg" href="/" />
            <p className="mt-4 max-w-sm text-sm text-[#A3A3A3] leading-relaxed">
              Nexgen Box Cricket — Indoor box cricket arena operating Turf 1
              (Big Turf) and Turf 2 (Small Turf).
            </p>
            <p className="mt-2 text-xs text-[#A3A3A3]/80">
              Official Website:{" "}
              <a
                href={BUSINESS_CONTACT.websiteUrl}
                className="text-[#F5F5F5] hover:text-[#D4FF3A] transition-colors"
              >
                nexgen-lake.vercel.app
              </a>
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
                <Link
                  href="/#about"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  About
                </Link>
              </li>
              <li>
                <Link
                  href="/#turfs"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  Our Turfs &amp; Rates
                </Link>
              </li>
              <li>
                <Link
                  href="/#gallery"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  Gallery
                </Link>
              </li>
              <li>
                <Link
                  href="/booking"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  Book a Turf
                </Link>
              </li>
              <li>
                <Link
                  href="/#contact"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Policies & Legal */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
              Policies
            </h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <Link
                  href="/terms"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-[#D4FF3A] transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
              Contact &amp; Support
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
                  className="hover:text-[#D4FF3A] transition-colors break-all"
                >
                  {email}
                </a>
              </li>
              <li className="text-xs text-[#A3A3A3]">
                Hours: {openingHoursDisplay}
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
                  WhatsApp Support Desk
                </a>
              </li>
              <li className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                >
                  <span>Google Maps Directions</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* CTA Column */}
          <div className="lg:col-span-2 flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5F5F5]">
                Online Slot Hold
              </h3>
              <p className="mt-2 text-xs text-[#A3A3A3] leading-relaxed">
                10-minute temporary slot hold with 10% online advance &amp; 90%
                at venue (Razorpay checkout setup in progress).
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
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#A3A3A3]/75 gap-4">
          <p>© 2026 {BUSINESS_CONTACT.brandName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/terms" className="hover:text-[#D4FF3A] transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link
              href="/privacy"
              className="hover:text-[#D4FF3A] transition-colors"
            >
              Privacy Policy
            </Link>
            <Link href="/admin" className="hover:text-[#D4FF3A] transition-colors">
              Admin Management
            </Link>
            <span>{openingHoursDisplay}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
