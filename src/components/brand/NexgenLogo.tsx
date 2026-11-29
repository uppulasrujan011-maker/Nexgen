import Link from "next/link";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";

interface NexgenLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  href?: string;
}

/**
 * Official Nexgen Logo Wrapper
 * ---------------------------------------------------------------------------
 * Uses the exact uploaded brand file when `logoDarkPath` / `logoLightPath` is
 * configured in site-data.ts, preserving proportions and surrounding clear space.
 * Falls back to a clean typographic slot (never an AI-recreated emblem) until
 * the original logo file is placed in public/brand/.
 */
export function NexgenLogo({
  variant = "dark",
  size = "md",
  href = "/",
}: NexgenLogoProps) {
  const logoSrc =
    variant === "dark"
      ? BUSINESS_CONTACT.logoDarkPath
      : BUSINESS_CONTACT.logoLightPath;

  const heightClass =
    size === "sm" ? "h-8" : size === "lg" ? "h-12" : "h-10";

  const isDarkSurface = variant === "dark";

  const content = logoSrc ? (
    <span className="inline-flex items-center py-1 pr-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc}
        alt={BUSINESS_CONTACT.brandName}
        className={`${heightClass} w-auto object-contain select-none`}
      />
    </span>
  ) : (
    <span
      className="inline-flex items-center gap-3 py-1 pr-2 select-none"
      aria-label={BUSINESS_CONTACT.brandName}
    >
      <span
        className={`h-7 w-1 shrink-0 bg-[#FF5A0A]`}
        aria-hidden="true"
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-xl sm:text-2xl font-bold tracking-[0.12em] uppercase ${
            isDarkSurface ? "text-white" : "text-[#080808]"
          }`}
        >
          NEXGEN
        </span>
        <span
          className={`text-[9px] sm:text-[10px] font-medium tracking-[0.26em] uppercase mt-1 ${
            isDarkSurface ? "text-white/70" : "text-[#080808]/65"
          }`}
        >
          BOX CRICKET &amp; CAFE
        </span>
      </span>
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF5A0A]"
    >
      {content}
    </Link>
  );
}
