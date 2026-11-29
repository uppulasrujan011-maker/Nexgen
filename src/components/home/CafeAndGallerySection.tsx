"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { CAFE_ITEMS, GALLERY_ITEMS } from "@/lib/config/site-data";
import { GalleryItem } from "@/types/domain";
import { EditorialReveal, ImageReveal } from "@/components/motion/MotionPrimitives";

const GALLERY_CATEGORIES: Array<"All" | GalleryItem["category"]> = [
  "All",
  "Turf 1",
  "Turf 2",
  "Cricket Matches",
  "Cafe",
  "Events",
  "Customer Moments",
];

export function CafeAndGallerySection() {
  const featuredCafe = CAFE_ITEMS.filter((item) => item.isAvailable);
  const [activeCategory, setActiveCategory] = useState<
    "All" | GalleryItem["category"]
  >("All");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visibleGallery =
    activeCategory === "All"
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((g) => g.category === activeCategory);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % visibleGallery.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + visibleGallery.length) % visibleGallery.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, visibleGallery.length]);

  const activeLightboxItem =
    lightboxIndex !== null ? visibleGallery[lightboxIndex] ?? null : null;

  return (
    <>
      {/* COURTSIDE CAFE PREVIEW — Warm Cream Editorial Menu */}
      <section
        id="cafe"
        className="bg-[#F5F3ED] py-20 text-[#080808] sm:py-28 lg:py-32"
      >
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Left Cafe Photography */}
            <div className="lg:col-span-6">
              <EditorialReveal>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
                  COURTSIDE CAFE
                </p>
                <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] sm:text-5xl lg:text-6xl">
                  REFUEL AFTER THE FINAL OVER.
                </h2>
              </EditorialReveal>

              <ImageReveal className="relative mt-8 aspect-[4/3] w-full bg-[#111111]">
                <Image
                  src="/images/cafe-beverages.jpg"
                  alt="Chilled mint lime cooler, cold brew coffee, loaded nachos, and sliders at Nexgen Cafe"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </ImageReveal>
            </div>

            {/* Right Clean Menu Ledger */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <EditorialReveal delay={0.08}>
                <div className="flex items-center justify-between border-b border-[#080808]/15 pb-4">
                  <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#080808]/60">
                    Featured Beverages, Snacks &amp; Combos
                  </span>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#080808]/50">
                    Placeholder Menu (Editable)
                  </span>
                </div>

                <ul className="divide-y divide-[#080808]/12">
                  {featuredCafe.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-6 py-5"
                    >
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF5A0A]">
                            {item.category}
                          </span>
                        </div>
                        <h3 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-[#080808]">
                          {item.name}
                        </h3>
                        <p className="mt-1 text-sm text-[#080808]/70">
                          {item.description}
                        </p>
                      </div>
                      <span className="shrink-0 font-display text-2xl font-bold text-[#080808] tabular-nums">
                        ₹{item.price}
                      </span>
                    </li>
                  ))}
                </ul>
              </EditorialReveal>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#080808]/15 pt-6">
                <p className="text-xs text-[#080808]/60">
                  Full digital menu categories (Food, Snacks, Beverages, Combos
                  &amp; Specials) managed in /admin.
                </p>
                <Link
                  href="#contact"
                  className="inline-flex items-center gap-2 bg-[#080808] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-[#FF5A0A]"
                >
                  <span>Visit Cafe &amp; Lounge</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EDITORIAL GALLERY WITH LIGHTBOX — Deep Black */}
      <section id="gallery" className="bg-[#080808] py-20 text-white sm:py-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <EditorialReveal className="flex flex-col gap-6 border-b border-white/15 pb-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#FF5A0A]">
                VISUAL ARCHIVE
              </p>
              <h2 className="mt-3 font-display text-4xl leading-[0.95] font-bold uppercase tracking-[-0.015em] sm:text-5xl lg:text-6xl">
                INSIDE NEXGEN.
              </h2>
            </div>

            {/* Category Filters */}
            <div className="flex flex-wrap gap-2">
              {GALLERY_CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat);
                      setLightboxIndex(null);
                    }}
                    className={`px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                      active
                        ? "bg-[#FF5A0A] text-white"
                        : "border border-white/15 text-white/70 hover:border-white hover:text-white"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </EditorialReveal>

          {visibleGallery.length === 0 ? (
            <div className="mt-12 border border-white/10 bg-[#111111] p-10 text-center">
              <p className="text-sm text-white/70">
                No photographs have been uploaded to{" "}
                <strong className="text-white">{activeCategory}</strong> yet.
                Upload authentic venue and match photography anytime from the
                admin gallery manager.
              </p>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
              {visibleGallery.map((item, idx) => {
                const spanClass =
                  item.aspect === "wide"
                    ? "lg:col-span-6 aspect-[16/10]"
                    : item.aspect === "portrait"
                      ? "lg:col-span-3 aspect-[4/5]"
                      : "lg:col-span-3 aspect-[4/3]";

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className={`group relative w-full overflow-hidden border border-white/10 bg-[#111111] text-left focus-visible:outline-2 focus-visible:outline-[#FF5A0A] ${spanClass}`}
                  >
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/85 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF5A0A]">
                        {item.category}
                      </span>
                      <span className="mt-1 block font-display text-lg font-bold uppercase text-white">
                        {item.title}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Lightbox Modal */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
            className="absolute right-5 top-5 z-20 inline-flex h-11 w-11 items-center justify-center border border-white/25 bg-[#080808] text-white hover:border-[#FF5A0A] hover:text-[#FF5A0A]"
          >
            <X className="h-5 w-5" />
          </button>

          {visibleGallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + visibleGallery.length) %
                      visibleGallery.length
                  )
                }
                aria-label="Previous image"
                className="absolute left-4 top-1/2 z-20 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center border border-white/25 bg-[#080808]/90 text-white hover:border-[#FF5A0A]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex + 1) % visibleGallery.length)
                }
                aria-label="Next image"
                className="absolute right-4 top-1/2 z-20 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center border border-white/25 bg-[#080808]/90 text-white hover:border-[#FF5A0A]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <div className="relative w-full max-w-5xl">
            <div className="relative aspect-[16/10] w-full bg-[#111111]">
              <Image
                src={activeLightboxItem.image}
                alt={activeLightboxItem.alt}
                fill
                sizes="90vw"
                className="object-contain"
              />
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-white/80">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF5A0A]">
                  {activeLightboxItem.category}
                </span>
                <p className="font-display text-2xl font-bold uppercase text-white">
                  {activeLightboxItem.title}
                </p>
              </div>
              <span className="text-xs tabular-nums text-white/55">
                {lightboxIndex + 1} / {visibleGallery.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
