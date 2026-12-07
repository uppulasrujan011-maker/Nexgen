import Link from "next/link";
import Image from "next/image";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";

interface NexgenLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg" | "xl";
  href?: string;
  className?: string;
}

/**
 * Official Nexgen Brand Logo
 * ---------------------------------------------------------------------------
 * Uses the genuine original Nexgen logo asset cropped to exact content bounds,
 * framed on a clean rounded badge with subtle border. This guarantees:
 * - 100% original typography, proportions, colors, and design (no AI recreation)
 * - Pristine contrast against the dark midnight-blue header
 * - Crisp, undistorted rendering on both desktop and mobile
 */
export function NexgenLogo({
  size = "md",
  href = "/",
  className = "",
}: NexgenLogoProps) {
  // Height sizing for responsive scaling
  const heightClass =
    size === "sm"
      ? "h-11 sm:h-12"
      : size === "lg"
      ? "h-16 sm:h-20"
      : size === "xl"
      ? "h-20 sm:h-24"
      : "h-13 sm:h-14";

  const content = (
    <div
      className={`relative inline-flex items-center justify-center rounded-lg bg-white p-1 sm:p-1.5 shadow-md border border-white/20 transition-transform duration-200 hover:scale-[1.02] ${heightClass} ${className}`}
    >
      <Image
        src="/brand/nexgen-logo-card.png"
        alt={BUSINESS_CONTACT.brandName}
        width={360}
        height={490}
        className="h-full w-auto object-contain select-none"
        priority
      />
    </div>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4FF3A]"
      aria-label={BUSINESS_CONTACT.brandName}
    >
      {content}
    </Link>
  );
}
