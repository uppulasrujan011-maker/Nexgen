import Link from "next/link";
import Image from "next/image";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";

interface NexgenLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  href?: string;
  className?: string;
}

export function NexgenLogo({
  size = "md",
  href = "/",
  className = "",
}: NexgenLogoProps) {
  const height = size === "sm" ? 36 : size === "lg" ? 54 : 44;

  const content = (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Official Circular Multi-Sport Emblem */}
      <div className="relative shrink-0 overflow-hidden rounded-full border border-[#B7F52A]/30 bg-[#102235] p-0.5 shadow-sm">
        <Image
          src="/brand/nexgen-emblem-trans.png"
          alt={BUSINESS_CONTACT.brandName}
          width={height}
          height={height}
          className="object-contain"
          priority
        />
      </div>

      {/* Official Brand Typography */}
      <div className="flex flex-col leading-none">
        <div className="flex items-center">
          <span className="font-display text-2xl sm:text-[1.75rem] font-extrabold uppercase tracking-tight text-[#FF5A0A]">
            NEX
          </span>
          <span className="font-display text-2xl sm:text-[1.75rem] font-extrabold uppercase tracking-tight text-[#F3F5F2]">
            GEN
          </span>
        </div>
        <span className="font-sans text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.24em] text-[#B7F52A]">
          BOX CRICKET
        </span>
      </div>
    </div>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B7F52A]"
      aria-label={BUSINESS_CONTACT.brandName}
    >
      {content}
    </Link>
  );
}
