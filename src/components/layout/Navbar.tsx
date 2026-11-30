"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { buildWhatsAppBookingUrl } from "@/lib/whatsapp/links";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/#about" },
  { label: "Our Turfs", href: "/#turfs" },
  { label: "Gallery", href: "/#gallery" },
  { label: "Contact", href: "/#contact" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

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
            ? "bg-[#071321]/95 backdrop-blur-md border-b border-white/10 shadow-lg"
            : "bg-gradient-to-b from-[#071321]/90 via-[#071321]/60 to-transparent"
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
                  className={`text-sm font-medium transition-colors hover:text-[#B7F52A] ${
                    isCurrent ? "text-[#B7F52A]" : "text-[#A7B1BC]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right CTA */}
          <div className="hidden md:flex items-center gap-4">
            <Link
              href="/booking"
              className="inline-flex items-center justify-center rounded-md bg-[#B7F52A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#071321] transition-all duration-200 hover:bg-[#A4DF1E] hover:shadow-[0_0_20px_rgba(183,245,42,0.35)] active:scale-95"
            >
              Book Now
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-3">
            <Link
              href="/booking"
              className="rounded-md bg-[#B7F52A] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#071321] transition-colors hover:bg-[#A4DF1E]"
            >
              Book Now
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#102235] text-white hover:border-[#B7F52A] hover:text-[#B7F52A]"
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
          <div className="relative z-10 flex h-full w-full max-w-xs flex-col justify-between bg-[#071321] border-l border-white/10 p-6 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/10">
                <NexgenLogo size="sm" href="/" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#102235] text-white hover:border-[#B7F52A] hover:text-[#B7F52A]"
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
                    className="flex items-center justify-between rounded-lg px-4 py-3 text-base font-semibold text-[#F3F5F2] hover:bg-[#102235] hover:text-[#B7F52A] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#A7B1BC]" />
                  </Link>
                ))}
              </nav>
            </div>

            <div className="mt-8 space-y-3 pt-6 border-t border-white/10">
              <Link
                href="/booking"
                onClick={() => setDrawerOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#B7F52A] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#071321] hover:bg-[#A4DF1E]"
              >
                <span>Book Your Turf</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a
                href={buildWhatsAppBookingUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-[#102235] px-5 py-2.5 text-xs font-semibold text-[#F3F5F2] hover:border-white/30"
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
