"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X, ArrowUpRight, MapPin, User } from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";

const NAV_ITEMS = [
  { label: "Home", href: "#top" },
  { label: "Book a Turf", href: "#quick-book" },
  { label: "Pricing", href: "#turfs" },
  { label: "Offers", href: "#offers" },
  { label: "Cafe", href: "#cafe" },
  { label: "Gallery", href: "#gallery" },
  { label: "About Us", href: "#about" },
  { label: "Contact", href: "#contact" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          scrolled
            ? "bg-[#080808]/95 border-b border-white/10"
            : "bg-gradient-to-b from-[#080808]/85 via-[#080808]/45 to-transparent"
        }`}
      >
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          {/* Brand Logo */}
          <NexgenLogo variant="dark" size="md" href="#top" />

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-xs font-medium uppercase tracking-[0.16em] text-white/80 transition-colors hover:text-[#FF5A0A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF5A0A]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden xl:flex items-center gap-5">
            <Link
              href="#quick-book"
              className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-white/80 transition-colors hover:text-white"
            >
              <User className="h-3.5 w-3.5 text-[#FF5A0A]" />
              <span>My Bookings</span>
            </Link>
            <Link
              href="#quick-book"
              className="inline-flex items-center gap-2 bg-[#FF5A0A] px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#E04A00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>Book Now</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Mobile & Tablet Controls */}
          <div className="flex xl:hidden items-center gap-3">
            <Link
              href="#quick-book"
              className="bg-[#FF5A0A] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#E04A00]"
            >
              Book Now
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-10 w-10 items-center justify-center border border-white/20 text-white transition-colors hover:border-[#FF5A0A] hover:text-[#FF5A0A]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-full max-w-sm flex-col justify-between bg-[#080808] border-l border-white/10 p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/10">
                <NexgenLogo variant="dark" size="sm" href="#top" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-10 w-10 items-center justify-center border border-white/20 text-white hover:border-[#FF5A0A] hover:text-[#FF5A0A]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="mt-8 flex flex-col divide-y divide-white/10">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center justify-between py-4 font-display text-2xl font-semibold uppercase tracking-[0.06em] text-white transition-colors hover:text-[#FF5A0A]"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="h-4 w-4 text-white/40" />
                  </Link>
                ))}
                <Link
                  href="#quick-book"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center justify-between py-4 font-display text-2xl font-semibold uppercase tracking-[0.06em] text-white/80 transition-colors hover:text-[#FF5A0A]"
                >
                  <span>Login / My Bookings</span>
                  <User className="h-4 w-4 text-[#FF5A0A]" />
                </Link>
              </nav>
            </div>

            <div className="mt-8 space-y-3 pt-6 border-t border-white/10">
              <Link
                href="#quick-book"
                onClick={() => setDrawerOpen(false)}
                className="flex w-full items-center justify-center gap-2 bg-[#FF5A0A] px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white"
              >
                <span>Book Your Turf</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a
                href={buildWhatsAppBookingUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 border border-white/20 px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] text-white hover:border-white"
              >
                <span>WhatsApp Slot Inquiry</span>
              </a>
              <a
                href={BUSINESS_CONTACT.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 pt-2 text-xs text-white/65 hover:text-[#FF5A0A]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#FF5A0A]" />
                <span>Open Nexgen on Google Maps</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
