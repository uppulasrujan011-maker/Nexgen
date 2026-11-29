"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { GALLERY_ITEMS } from "@/lib/config/site-data";
import { GalleryItem } from "@/types/domain";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";

type Category = "All" | GalleryItem["category"];

const GALLERY_CATEGORIES: Category[] = [
  "All",
  "Turf 1",
  "Turf 2",
  "Cricket Matches",
  "Events",
  "Customer Moments",
];

export function GallerySection() {
  const [activeCategory, setActiveCategory] = useState<Category>("All");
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
                Upload authentic venue and match photography from the admin
                gallery manager.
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
