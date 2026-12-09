"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight, Phone } from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";
import type { SiteSettingsRecord } from "@/types/domain";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/#about" },
  { label: "Our Turfs", href: "/#turfs" },
  { label: "Gallery", href: "/#gallery" },
  { label: "Contact", href: "/#contact" },
];

export function Navbar({ settings }: { settings?: SiteSettingsRecord }) {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const phoneRaw = settings?.contactPhoneRaw || BUSINESS_CONTACT.phoneRaw;
  const phoneDisplay =
    settings?.contactPhoneDisplay || BUSINESS_CONTACT.phoneDisplay;
  const whatsappNumber =
    settings?.whatsappNumber || BUSINESS_CONTACT.whatsappNumber;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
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
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#0D0D0D]/95 backdrop-blur-md border-b border-white/12 shadow-lg"
            : "bg-gradient-to-b from-[#0D0D0D]/90 via-[#0D0D0D]/55 to-transparent"
        }`}
      >
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          {/* Brand Logo */}
          <NexgenLogo size="md" href="/" />

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-8"
          >
            {NAV_ITEMS.map((item) => {
              const isCurrent =
                pathname === item.href ||
                (item.href === "/" && pathname === "/");
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`text-sm font-medium transition-colors hover:text-[#D4FF3A] ${
                    isCurrent ? "text-[#D4FF3A]" : "text-[#A3A3A3]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right CTA */}
          <div className="hidden md:flex items-center gap-4">
            <a
              href={`tel:${phoneRaw}`}
              className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F5] hover:text-[#D4FF3A] transition-colors"
            >
              <Phone className="h-3.5 w-3.5 text-[#D4FF3A]" />
              <span>{phoneDisplay}</span>
            </a>
            <Link
              href="/booking"
              className="inline-flex items-center justify-center rounded-md bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28] active:scale-95"
            >
              Book Now
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-3">
            <Link
              href="/booking"
              className="rounded-md bg-[#D4FF3A] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28]"
            >
              Book Now
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#262626] text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-full max-w-xs flex-col justify-between bg-[#0D0D0D] border-l border-white/12 p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/12">
                <NexgenLogo size="sm" href="/" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#262626] text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="mt-8 flex flex-col space-y-2">
                {NAV_ITEMS.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center justify-between rounded-lg px-4 py-3 text-base font-semibold text-[#F5F5F5] hover:bg-[#262626] hover:text-[#D4FF3A] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#A3A3A3]" />
                  </Link>
                ))}
              </nav>
            </div>

            <div className="mt-8 space-y-3 pt-6 border-t border-white/12">
              <Link
                href="/booking"
                onClick={() => setDrawerOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#D4FF3A] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
              >
                <span>Book Your Turf</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a
                href={`tel:${phoneRaw}`}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-[#262626] px-5 py-2.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A]"
              >
                <Phone className="h-3.5 w-3.5 text-[#D4FF3A]" />
                <span>{phoneDisplay}</span>
              </a>
              <a
                href={buildWhatsAppBookingUrl({
                  targetWhatsappNumber: whatsappNumber,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-[#262626] px-5 py-2.5 text-xs font-semibold text-[#F5F5F5] hover:border-white/30"
              >
                WhatsApp Desk
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
