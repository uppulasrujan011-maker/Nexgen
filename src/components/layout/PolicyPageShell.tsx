"use client";

import Link from "next/link";
import { ArrowLeft, ExternalLink, Mail, MapPin, Phone, Clock } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import type { PublicWebsiteConfig } from "@/types/domain";

export function PolicyPageShell({
  config,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  config: PublicWebsiteConfig;
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { settings } = config;
  const phoneDisplay = settings.contactPhoneDisplay || BUSINESS_CONTACT.phoneDisplay;
  const phoneRaw = settings.contactPhoneRaw || BUSINESS_CONTACT.phoneRaw;
  const email = settings.contactEmail || BUSINESS_CONTACT.email;
  const googleMapsUrl = settings.googleMapsUrl || BUSINESS_CONTACT.googleMapsUrl;
  const openingHoursDisplay =
    settings.openingHoursDisplay || BUSINESS_CONTACT.openingHoursDisplay;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased">
      <Navbar settings={settings} />

      <main className="mx-auto max-w-4xl px-5 sm:px-8 pt-28 pb-20">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#141414] px-3.5 py-2 text-xs font-semibold text-[#A3A3A3] hover:border-[#D4FF3A] hover:text-[#D4FF3A] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/terms"
              className="rounded border border-white/12 bg-[#141414] px-3 py-1.5 text-[#A3A3A3] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/privacy"
              className="rounded border border-white/12 bg-[#141414] px-3 py-1.5 text-[#A3A3A3] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
            >
              Privacy Policy
            </Link>
          </div>
        </div>

        <header className="border-b border-white/12 pb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
            {title}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#A3A3A3] leading-relaxed">
            {subtitle}
          </p>
        </header>

        <div className="mt-10 space-y-8 text-sm text-[#A3A3A3] leading-relaxed">
          {children}

          {/* Consistent Customer Support Block */}
          <section className="rounded-xl border border-white/12 bg-[#141414] p-6">
            <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
              Customer Support &amp; Business Details
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4 space-y-1.5">
                <p className="font-bold text-[#F5F5F5]">
                  {BUSINESS_CONTACT.brandName}
                </p>
                <p>
                  Website:{" "}
                  <a
                    href={BUSINESS_CONTACT.websiteUrl}
                    className="text-[#D4FF3A] hover:underline"
                  >
                    {BUSINESS_CONTACT.websiteUrl}
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#D4FF3A] shrink-0" />
                  <span>{openingHoursDisplay}</span>
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4 space-y-1.5">
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#D4FF3A] shrink-0" />
                  <a
                    href={`tel:${phoneRaw}`}
                    className="text-[#F5F5F5] hover:text-[#D4FF3A]"
                  >
                    {phoneDisplay}
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#D4FF3A] shrink-0" />
                  <a
                    href={`mailto:${email}`}
                    className="text-[#F5F5F5] hover:text-[#D4FF3A] break-all"
                  >
                    {email}
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#D4FF3A] shrink-0" />
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#D4FF3A] hover:underline"
                  >
                    <span>Google Maps Venue Pin</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer settings={settings} />
    </div>
  );
}
