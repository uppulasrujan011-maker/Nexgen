"use client";

import { useState } from "react";
import Image from "next/image";
import { X, ZoomIn } from "lucide-react";
import { GALLERY_ITEMS } from "@/lib/config/site-data";
import { EditorialReveal } from "@/components/motion/MotionPrimitives";
import type { ManagedGalleryItem } from "@/types/domain";

export function GallerySection({
  gallery,
}: {
  gallery?: ManagedGalleryItem[];
}) {
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const items =
    gallery && gallery.length > 0
      ? gallery.map((g) => ({
          id: String(g.id),
          title: g.title,
          category: g.category,
          image: g.imageUrl,
          alt: g.altText,
        }))
      : GALLERY_ITEMS;

  return (
    <section id="gallery" className="bg-[#0D0D0D] py-20 sm:py-28 border-t border-white/12">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between border-b border-white/12 pb-6 gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
              GALLERY
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
              REAL MOMENTS. BIGGER MEMORIES.
            </h2>
            <p className="mt-1 text-sm text-[#A3A3A3]">
              Take a look at our cricket turfs, facilities, and match atmosphere.
            </p>
          </div>
        </div>

        {/* Dynamic Editorial Grid */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item, index) => (
            <EditorialReveal
              key={item.id}
              className={`group relative overflow-hidden rounded-xl border border-white/15 bg-[#262626] cursor-pointer ${
                index === 0 ? "sm:col-span-2 aspect-[16/9]" : "aspect-[4/3]"
              }`}
            >
              <div
                onClick={() => setActiveImage(item.image)}
                className="relative h-full w-full"
              >
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-[#0D0D0D]/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4">
                  <div className="text-center">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#D4FF3A] text-[#111111]">
                      <ZoomIn className="h-5 w-5" />
                    </span>
                    <p className="mt-2 font-display text-lg font-bold uppercase text-[#F5F5F5]">
                      {item.title}
                    </p>
                  </div>
                </div>
              </div>
            </EditorialReveal>
          ))}
        </div>
      </div>

      {/* Lightbox Modal */}
      {activeImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setActiveImage(null)}
        >
          <button
            type="button"
            onClick={() => setActiveImage(null)}
            className="absolute top-6 right-6 flex h-12 w-12 items-center justify-center rounded-full bg-[#262626] text-[#F5F5F5] hover:text-[#D4FF3A] border border-white/20"
            aria-label="Close lightbox"
          >
            <X className="h-6 w-6" />
          </button>
          <div
            className="relative max-h-[85vh] max-w-[90vw] aspect-[16/10] overflow-hidden rounded-xl border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={activeImage}
              alt="Expanded cricket venue photo"
              fill
              className="object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
