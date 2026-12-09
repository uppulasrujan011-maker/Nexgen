"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  Globe,
  ImagePlus,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import {
  adminDeleteGalleryItemAction,
  adminDeleteOfferAction,
  adminReorderGalleryAction,
  adminSaveOfferAction,
  adminSavePricingAndHoursAction,
  adminSaveSiteSettingsAction,
  adminSaveWebsiteContentBundleAction,
  adminToggleOfferAction,
  adminUpdateGalleryItemAction,
  adminUploadGalleryImageAction,
} from "@/app/admin/actions";
import {
  BOOKING_DURATION_OPTIONS,
  calculateBookingQuote,
  formatDurationLabel,
  formatHour12,
} from "@/lib/config/pricing";
import type {
  GalleryCategory,
  ManagedGalleryItem,
  ManagedOffer,
  OfferRuleType,
  PublicWebsiteConfig,
  TurfConfigRecord,
  TurfId,
} from "@/types/domain";

interface SectionSharedProps {
  siteConfig: PublicWebsiteConfig;
  onConfigUpdated: (
    nextConfig: PublicWebsiteConfig,
    message: string
  ) => void;
  onError: (message: string) => void;
}

const HOUR_CHOICES = Array.from({ length: 24 }, (_, h) => h);
const CLOSING_HOUR_CHOICES = Array.from({ length: 24 }, (_, i) => i + 1);
const GALLERY_CATEGORIES: GalleryCategory[] = [
  "Turf 1",
  "Turf 2",
  "Cricket Matches",
  "Events",
  "Facilities",
];

function formatHourRangeLabel(startHr: number, endHr: number): string {
  const endStr = endHr === 24 ? "12:00 AM" : formatHour12(endHr);
  return `${formatHour12(startHr)} – ${endStr}`;
}

/* ============================================================================
 * 1. OFFERS MANAGEMENT SECTION
 * ============================================================================ */

const EMPTY_OFFER_DRAFT: Omit<ManagedOffer, "updatedAt"> = {
  id: "",
  title: "",
  badge: "SPECIAL OFFER",
  description: "",
  applicableTurf: "both",
  applicableDays: "everyday",
  startHour24: 9,
  endHour24: 15,
  startDate: null,
  expiryDate: null,
  eligibleDurations: [60],
  ruleType: "flat_off",
  bonusPlayingMinutes: 120,
  discountPercent: 15,
  discountFlat: 150,
  isActive: true,
  sortOrder: 10,
};

export function AdminOffersSection({
  siteConfig,
  onConfigUpdated,
  onError,
}: SectionSharedProps) {
  const [editingDraft, setEditingDraft] = useState<Omit<ManagedOffer, "updatedAt"> | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const previewQuote = useMemo(() => {
    if (!editingDraft) return null;
    const previewTurfId: TurfId =
      editingDraft.applicableTurf === "turf-2" ? "turf-2" : "turf-1";
    const turfCfg = siteConfig.turfs.find((t) => t.id === previewTurfId);
    const previewDur = editingDraft.eligibleDurations[0] ?? 60;
    const previewDate =
      editingDraft.applicableDays === "weekend" ? "2026-12-12" : "2026-12-09";

    return calculateBookingQuote({
      turfId: previewTurfId,
      dateIso: previewDate,
      startHour24: editingDraft.startHour24,
      selectedDurationMinutes: previewDur,
      turfConfig: turfCfg,
      offers: [{ ...editingDraft, isActive: true, updatedAt: null }],
      openingHour24: siteConfig.settings.openingHour24,
      closingHour24: siteConfig.settings.closingHour24,
    });
  }, [editingDraft, siteConfig]);

  function handleSaveOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDraft) return;
    startTransition(async () => {
      const res = await adminSaveOfferAction(editingDraft);
      if (!res.ok || !res.config) {
        onError(res.error || "Failed to save offer.");
        return;
      }
      setEditingDraft(null);
      onConfigUpdated(
        res.config,
        `Offer "${editingDraft.title}" saved and synced with the booking page.`
      );
    });
  }

  function handleToggle(offer: ManagedOffer) {
    startTransition(async () => {
      const res = await adminToggleOfferAction(offer.id, !offer.isActive);
      if (!res.ok || !res.config) {
        onError(res.error || "Failed to update offer status.");
        return;
      }
      onConfigUpdated(
        res.config,
        `Offer "${offer.title}" is now ${!offer.isActive ? "ACTIVE" : "INACTIVE"}.`
      );
    });
  }

  function handleDeleteConfirmed(offerId: string) {
    startTransition(async () => {
      const res = await adminDeleteOfferAction(offerId);
      if (!res.ok || !res.config) {
        onError(res.error || "Failed to delete offer.");
        return;
      }
      setConfirmDeleteId(null);
      if (editingDraft?.id === offerId) setEditingDraft(null);
      onConfigUpdated(res.config, "Offer deleted cleanly.");
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 rounded-sm border border-white/10 bg-[#262626] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4FF3A]">
            AUTOMATIC PROMOTIONS
          </span>
          <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
            Offers Management
          </h2>
          <p className="text-xs text-[#A7B1BC]">
            Active offers automatically apply when customer bookings match turf,
            day, time, date, and duration rules — no coupon codes required.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingDraft({ ...EMPTY_OFFER_DRAFT })}
          className="inline-flex items-center gap-2 rounded-sm bg-[#D4FF3A] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95"
        >
          <Plus className="h-4 w-4" />
          Create New Offer
        </button>
      </div>

      {/* Create / Edit Form + Live Preview */}
      {editingDraft && (
        <form
          onSubmit={handleSaveOffer}
          className="rounded-sm border border-[#D4FF3A]/45 bg-[#262626] p-5 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-xl font-bold uppercase text-[#D4FF3A]">
              {editingDraft.id ? `Edit Offer: ${editingDraft.title || editingDraft.id}` : "Create Promotional Offer"}
            </h3>
            <button
              type="button"
              onClick={() => setEditingDraft(null)}
              className="rounded-sm p-1 text-[#A7B1BC] hover:bg-white/10 hover:text-white"
              aria-label="Close offer editor"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Offer Title *
              </label>
              <input
                type="text"
                required
                value={editingDraft.title}
                onChange={(e) =>
                  setEditingDraft({ ...editingDraft, title: e.target.value })
                }
                placeholder="e.g. Morning Special — Book 1 Hour, Play 2 Hours"
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Badge Label *
              </label>
              <input
                type="text"
                required
                value={editingDraft.badge}
                onChange={(e) =>
                  setEditingDraft({ ...editingDraft, badge: e.target.value })
                }
                placeholder="MORNING SPECIAL"
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Customer Description
              </label>
              <textarea
                rows={2}
                value={editingDraft.description}
                onChange={(e) =>
                  setEditingDraft({ ...editingDraft, description: e.target.value })
                }
                placeholder="Explain clearly how this offer benefits customers..."
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Applicable Turf
              </label>
              <select
                value={editingDraft.applicableTurf}
                onChange={(e) =>
                  setEditingDraft({
                    ...editingDraft,
                    applicableTurf: e.target.value as "both" | TurfId,
                  })
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              >
                <option value="both">Both Turfs (Big & Small)</option>
                <option value="turf-1">Turf 1 — Big Turf only</option>
                <option value="turf-2">Turf 2 — Small Turf only</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Applicable Days
              </label>
              <select
                value={editingDraft.applicableDays}
                onChange={(e) =>
                  setEditingDraft({
                    ...editingDraft,
                    applicableDays: e.target.value as "everyday" | "weekday" | "weekend",
                  })
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              >
                <option value="everyday">Every Day (Mon–Sun)</option>
                <option value="weekday">Weekdays only (Mon–Fri)</option>
                <option value="weekend">Weekends only (Sat–Sun)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Start Hour
                </label>
                <select
                  value={editingDraft.startHour24}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      startHour24: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 py-2 text-[#F5F5F5]"
                >
                  {HOUR_CHOICES.map((h) => (
                    <option key={h} value={h}>
                      {formatHour12(h)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  End Hour (Excl.)
                </label>
                <select
                  value={editingDraft.endHour24}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      endHour24: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 py-2 text-[#F5F5F5]"
                >
                  {CLOSING_HOUR_CHOICES.map((h) => (
                    <option key={h} value={h}>
                      {h === 24 ? "12:00 AM" : formatHour12(h)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Start Date (Optional)
              </label>
              <input
                type="date"
                value={editingDraft.startDate ?? ""}
                onChange={(e) =>
                  setEditingDraft({
                    ...editingDraft,
                    startDate: e.target.value || null,
                  })
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Expiry Date (Optional)
              </label>
              <input
                type="date"
                value={editingDraft.expiryDate ?? ""}
                onChange={(e) =>
                  setEditingDraft({
                    ...editingDraft,
                    expiryDate: e.target.value || null,
                  })
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Discount / Offer Rule
              </label>
              <select
                value={editingDraft.ruleType}
                onChange={(e) =>
                  setEditingDraft({
                    ...editingDraft,
                    ruleType: e.target.value as OfferRuleType,
                  })
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              >
                <option value="bonus_play_duration">
                  Bonus Play Time (Pay 1 Hr, Play Extended)
                </option>
                <option value="flat_off">Flat ₹ Off Total</option>
                <option value="percent_off">Percentage (%) Off</option>
              </select>
            </div>

            {editingDraft.ruleType === "bonus_play_duration" && (
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Total Play Duration Included
                </label>
                <select
                  value={editingDraft.bonusPlayingMinutes ?? 120}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      bonusPlayingMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
                >
                  <option value={120}>2 Hours Total Play</option>
                  <option value={180}>3 Hours Total Play</option>
                  <option value={240}>4 Hours Total Play</option>
                </select>
              </div>
            )}

            {editingDraft.ruleType === "flat_off" && (
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Flat Discount Amount (₹)
                </label>
                <input
                  type="number"
                  min={10}
                  max={10000}
                  value={editingDraft.discountFlat ?? 100}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      discountFlat: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
                />
              </div>
            )}

            {editingDraft.ruleType === "percent_off" && (
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Discount Percentage (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={editingDraft.discountPercent ?? 10}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      discountPercent: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <span className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1.5">
                Eligible Selected Durations *
              </span>
              <div className="flex flex-wrap gap-2">
                {BOOKING_DURATION_OPTIONS.map((opt) => {
                  const checked = editingDraft.eligibleDurations.includes(
                    opt.minutes
                  );
                  return (
                    <button
                      key={opt.minutes}
                      type="button"
                      onClick={() => {
                        const next = checked
                          ? editingDraft.eligibleDurations.filter(
                              (d) => d !== opt.minutes
                            )
                          : [...editingDraft.eligibleDurations, opt.minutes];
                        setEditingDraft({
                          ...editingDraft,
                          eligibleDurations: next,
                        });
                      }}
                      className={`rounded-sm px-3 py-1.5 text-xs font-bold uppercase ${
                        checked
                          ? "bg-[#D4FF3A] text-[#111111]"
                          : "border border-white/15 bg-[#0D0D0D] text-[#A7B1BC]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-end">
              <label className="inline-flex items-center gap-2 rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingDraft.isActive}
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, isActive: e.target.checked })
                  }
                  className="accent-[#D4FF3A]"
                />
                <span className="font-semibold text-[#F5F5F5]">
                  Publish as Active
                </span>
              </label>
            </div>
          </div>

          {/* Preview Before Publishing */}
          {previewQuote && (
            <div className="rounded-sm border border-white/15 bg-[#0D0D0D] p-4 text-xs">
              <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[#D4FF3A] mb-2">
                <Eye className="h-4 w-4" />
                <span>Customer Booking Preview (Sample Match)</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-4 text-[#A7B1BC]">
                <div>
                  <span className="block text-[10px] uppercase">Turf & Day</span>
                  <span className="font-semibold text-[#F5F5F5]">
                    {previewQuote.turfName} • {previewQuote.dayRateLabel}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase">Time Window</span>
                  <span className="font-semibold text-[#F5F5F5]">
                    {formatHour12(editingDraft.startHour24)} —{" "}
                    {previewQuote.endTimeFormatted} (
                    {previewQuote.effectivePlayingLabel})
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase">Standard Price</span>
                  <span className="font-semibold text-[#F5F5F5]">
                    ₹{previewQuote.normalPrice}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase">With This Offer</span>
                  <span className="font-bold text-[#D4FF3A] text-sm">
                    ₹{previewQuote.estimatedTotal}{" "}
                    {previewQuote.savingsAmount > 0
                      ? `(Saves ₹${previewQuote.savingsAmount})`
                      : ""}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingDraft(null)}
              className="rounded-sm border border-white/15 bg-[#0D0D0D] px-4 py-2 text-xs font-semibold text-[#A7B1BC] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#D4FF3A] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {isPending ? "Saving..." : "Save & Publish Offer"}
            </button>
          </div>
        </form>
      )}

      {/* Existing Offers List */}
      <div className="grid gap-4 lg:grid-cols-2">
        {siteConfig.offers.map((offer) => (
          <div
            key={offer.id}
            className={`rounded-sm border p-5 flex flex-col justify-between space-y-4 ${
              offer.isActive
                ? "border-[#D4FF3A]/40 bg-[#262626]"
                : "border-white/10 bg-[#1B1B1B] opacity-80"
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-sm bg-[#D4FF3A] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#111111]">
                    <Sparkles className="h-3 w-3" />
                    {offer.badge}
                  </span>
                  <span
                    className={`rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase ${
                      offer.isActive
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-white/10 text-[#A7B1BC]"
                    }`}
                  >
                    {offer.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#A7B1BC]">
                  #{offer.id}
                </span>
              </div>

              <h3 className="mt-3 font-display text-xl font-bold uppercase text-[#F5F5F5]">
                {offer.title}
              </h3>
              <p className="mt-1 text-xs text-[#A7B1BC] leading-relaxed">
                {offer.description}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-sm bg-[#0D0D0D] p-3 text-xs">
                <div>
                  <span className="text-[#A7B1BC] block text-[10px] uppercase">
                    Turf & Days
                  </span>
                  <span className="font-semibold text-[#F5F5F5]">
                    {offer.applicableTurf === "both"
                      ? "Both Turfs"
                      : offer.applicableTurf === "turf-1"
                      ? "Turf 1 (Big)"
                      : "Turf 2 (Small)"}{" "}
                    • {offer.applicableDays}
                  </span>
                </div>
                <div>
                  <span className="text-[#A7B1BC] block text-[10px] uppercase">
                    Time Window
                  </span>
                  <span className="font-semibold text-[#F5F5F5]">
                    {formatHourRangeLabel(offer.startHour24, offer.endHour24)}
                  </span>
                </div>
                <div>
                  <span className="text-[#A7B1BC] block text-[10px] uppercase">
                    Discount Rule
                  </span>
                  <span className="font-bold text-[#D4FF3A]">
                    {offer.ruleType === "bonus_play_duration"
                      ? `Play ${formatDurationLabel(offer.bonusPlayingMinutes ?? 120)} at 1-Hr Rate`
                      : offer.ruleType === "percent_off"
                      ? `${offer.discountPercent}% Off`
                      : `₹${offer.discountFlat} Off`}
                  </span>
                </div>
                <div>
                  <span className="text-[#A7B1BC] block text-[10px] uppercase">
                    Valid Dates / Durations
                  </span>
                  <span className="font-semibold text-[#F5F5F5]">
                    {offer.startDate || offer.expiryDate
                      ? `${offer.startDate ?? "Any"} → ${offer.expiryDate ?? "Ongoing"}`
                      : "Ongoing"}{" "}
                    • {offer.eligibleDurations.map((d) => `${d / 60}h`).join(", ")}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggle(offer)}
                  className="rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
                >
                  {offer.isActive ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { updatedAt: _ignore, ...rest } = offer;
                    void _ignore;
                    setEditingDraft(rest);
                  }}
                  className="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-1.5 text-xs font-semibold text-[#F5F5F5] hover:border-white/40"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
              </div>

              {confirmDeleteId === offer.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDeleteConfirmed(offer.id)}
                    className="rounded-sm bg-rose-500 px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded-sm border border-white/15 px-2.5 py-1.5 text-xs text-[#A7B1BC]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(offer.id)}
                  className="inline-flex items-center gap-1 rounded-sm border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================================================================
 * 2. TURF PRICING MANAGEMENT SECTION
 * ============================================================================ */

export function AdminTurfPricingSection({
  siteConfig,
  onConfigUpdated,
  onError,
}: SectionSharedProps) {
  const [openingHour24, setOpeningHour24] = useState(
    siteConfig.settings.openingHour24
  );
  const [closingHour24, setClosingHour24] = useState(
    siteConfig.settings.closingHour24
  );
  const [turfDrafts, setTurfDrafts] = useState(() =>
    siteConfig.turfs.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code,
      weekdayRate: t.weekdayRate,
      weekendRate: t.weekendRate,
      allowedDurationsMinutes: [...t.allowedDurationsMinutes],
    }))
  );
  const [isPending, startTransition] = useTransition();

  function updateTurfDraft(
    id: TurfId,
    patch: Partial<(typeof turfDrafts)[number]>
  ) {
    setTurfDrafts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  }

  function handleSavePricing(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await adminSavePricingAndHoursAction({
        openingHour24,
        closingHour24,
        turfs: turfDrafts.map((t) => ({
          id: t.id,
          weekdayRate: Number(t.weekdayRate),
          weekendRate: Number(t.weekendRate),
          allowedDurationsMinutes: t.allowedDurationsMinutes,
        })),
      });

      if (!res.ok || !res.config) {
        onError(res.error || "Failed to update pricing configuration.");
        return;
      }

      onConfigUpdated(
        res.config,
        "Turf pricing, operating hours, and booking durations updated live."
      );
    });
  }

  return (
    <form onSubmit={handleSavePricing} className="space-y-6">
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4FF3A]">
            CONFIRMED RATE TABLE &amp; HOURS
          </span>
          <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
            Turf Pricing &amp; Operating Hours
          </h2>
          <p className="text-xs text-[#A7B1BC]">
            Weekday and weekend hourly prices apply consistently across all open
            hours (no peak or night markups). Morning offer calculations adapt
            automatically.
          </p>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-sm bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {isPending ? "Publishing..." : "Publish Pricing Changes"}
        </button>
      </div>

      {/* Operating Hours */}
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4">
        <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
          Arena Operating Hours
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 max-w-xl text-xs">
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Opening Time
            </label>
            <select
              value={openingHour24}
              onChange={(e) => setOpeningHour24(Number(e.target.value))}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            >
              {HOUR_CHOICES.filter((h) => h <= 22).map((h) => (
                <option key={h} value={h}>
                  {formatHour12(h)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Closing Time
            </label>
            <select
              value={closingHour24}
              onChange={(e) => setClosingHour24(Number(e.target.value))}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            >
              {CLOSING_HOUR_CHOICES.map((h) => (
                <option key={h} value={h}>
                  {h === 24 ? "12:00 AM (Midnight)" : formatHour12(h)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Per-Turf Editable Pricing & Durations */}
      <div className="grid gap-6 lg:grid-cols-2">
        {turfDrafts.map((turf) => (
          <div
            key={turf.id}
            className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4FF3A]">
                  {turf.code}
                </span>
                <h3 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                  {turf.name}
                </h3>
              </div>
              <Tag className="h-5 w-5 text-[#D4FF3A]" />
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Mon – Fri Rate (₹/hr) *
                </label>
                <input
                  type="number"
                  min={100}
                  max={50000}
                  required
                  value={turf.weekdayRate}
                  onChange={(e) =>
                    updateTurfDraft(turf.id, {
                      weekdayRate: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2.5 font-display text-xl font-bold text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Sat – Sun Rate (₹/hr) *
                </label>
                <input
                  type="number"
                  min={100}
                  max={50000}
                  required
                  value={turf.weekendRate}
                  onChange={(e) =>
                    updateTurfDraft(turf.id, {
                      weekendRate: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2.5 font-display text-xl font-bold text-[#D4FF3A]"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#A7B1BC] mb-2">
                Permitted Durations on Booking Page
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BOOKING_DURATION_OPTIONS.map((opt) => {
                  const enabled = turf.allowedDurationsMinutes.includes(
                    opt.minutes
                  );
                  return (
                    <button
                      key={opt.minutes}
                      type="button"
                      onClick={() => {
                        const next = enabled
                          ? turf.allowedDurationsMinutes.filter(
                              (m) => m !== opt.minutes
                            )
                          : [...turf.allowedDurationsMinutes, opt.minutes];
                        updateTurfDraft(turf.id, {
                          allowedDurationsMinutes: next,
                        });
                      }}
                      className={`rounded-sm py-2 px-2 text-xs font-bold uppercase ${
                        enabled
                          ? "bg-[#D4FF3A] text-[#111111]"
                          : "border border-white/15 bg-[#0D0D0D] text-[#A7B1BC]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Booking Price Preview before Publishing */}
            <div className="rounded-sm border border-white/10 bg-[#0D0D0D] p-3.5 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#D4FF3A]">
                <Eye className="h-3.5 w-3.5" />
                <span>Live Price Preview Before Publishing</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[#A7B1BC]">
                <div>
                  1 Hr Weekday:{" "}
                  <strong className="text-[#F5F5F5]">
                    ₹{Number(turf.weekdayRate || 0)}
                  </strong>
                </div>
                <div>
                  1 Hr Weekend:{" "}
                  <strong className="text-[#D4FF3A]">
                    ₹{Number(turf.weekendRate || 0)}
                  </strong>
                </div>
                <div>
                  2 Hrs Weekday:{" "}
                  <strong className="text-[#F5F5F5]">
                    ₹{Number(turf.weekdayRate || 0) * 2}
                  </strong>
                </div>
                <div>
                  2 Hrs Weekend:{" "}
                  <strong className="text-[#D4FF3A]">
                    ₹{Number(turf.weekendRate || 0) * 2}
                  </strong>
                </div>
                <div className="col-span-2 border-t border-white/10 pt-1.5 text-[11px]">
                  Morning Special (9 AM–3 PM, 2 Hrs Play):{" "}
                  <strong className="text-[#F5F5F5]">
                    ₹{Number(turf.weekdayRate || 0)} Mon–Fri
                  </strong>{" "}
                  /{" "}
                  <strong className="text-[#D4FF3A]">
                    ₹{Number(turf.weekendRate || 0)} Sat–Sun
                  </strong>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}

/* ============================================================================
 * 3. WEBSITE CONTENT MANAGEMENT SECTION (Hero, About, Turfs, Contact)
 * ============================================================================ */

export function AdminWebsiteContentSection({
  siteConfig,
  onConfigUpdated,
  onError,
}: SectionSharedProps) {
  const [heroHeading, setHeroHeading] = useState(siteConfig.content.heroHeading);
  const [heroDescription, setHeroDescription] = useState(
    siteConfig.content.heroDescription
  );
  const [heroPrimaryCta, setHeroPrimaryCta] = useState(
    siteConfig.content.heroPrimaryCta
  );
  const [heroSecondaryCta, setHeroSecondaryCta] = useState(
    siteConfig.content.heroSecondaryCta
  );
  const [announcementText, setAnnouncementText] = useState(
    siteConfig.settings.announcementText
  );

  const [aboutHeading, setAboutHeading] = useState(
    siteConfig.content.aboutHeading
  );
  const [aboutDescription, setAboutDescription] = useState(
    siteConfig.content.aboutDescription
  );
  const [aboutSupportingContent, setAboutSupportingContent] = useState(
    siteConfig.content.aboutSupportingContent
  );

  const [turfsInfo, setTurfsInfo] = useState<
    Array<
      Pick<
        TurfConfigRecord,
        | "id"
        | "code"
        | "name"
        | "description"
        | "capacityLabel"
        | "surfaceType"
        | "isMaintenance"
        | "maintenanceNote"
      >
    >
  >(() =>
    siteConfig.turfs.map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      description: t.description,
      capacityLabel: t.capacityLabel,
      surfaceType: t.surfaceType,
      isMaintenance: t.isMaintenance,
      maintenanceNote: t.maintenanceNote,
    }))
  );

  const [contactPhoneDisplay, setContactPhoneDisplay] = useState(
    siteConfig.settings.contactPhoneDisplay
  );
  const [contactPhoneRaw, setContactPhoneRaw] = useState(
    siteConfig.settings.contactPhoneRaw
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    siteConfig.settings.whatsappNumber
  );
  const [contactEmail, setContactEmail] = useState(
    siteConfig.settings.contactEmail
  );
  const [googleMapsUrl, setGoogleMapsUrl] = useState(
    siteConfig.settings.googleMapsUrl
  );
  const [openingHoursDisplay, setOpeningHoursDisplay] = useState(
    siteConfig.settings.openingHoursDisplay
  );

  const [isPending, startTransition] = useTransition();

  function updateTurfField(
    id: TurfId,
    patch: Partial<(typeof turfsInfo)[number]>
  ) {
    setTurfsInfo((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
  }

  function handleSaveContent(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await adminSaveWebsiteContentBundleAction({
        content: {
          heroHeading,
          heroDescription,
          heroPrimaryCta,
          heroSecondaryCta,
          aboutHeading,
          aboutDescription,
          aboutSupportingContent,
        },
        announcementText,
        contact: {
          contactPhoneDisplay,
          contactPhoneRaw,
          whatsappNumber,
          contactEmail,
          googleMapsUrl,
          openingHoursDisplay,
        },
        turfs: turfsInfo.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          capacityLabel: t.capacityLabel,
          surfaceType: t.surfaceType,
          isMaintenance: t.isMaintenance,
          maintenanceNote: t.maintenanceNote,
        })),
      });

      if (!res.ok || !res.config) {
        onError(res.error || "Failed to update website content.");
        return;
      }

      onConfigUpdated(
        res.config,
        "Website content, turf details, and contact details updated on the public site."
      );
    });
  }

  return (
    <form onSubmit={handleSaveContent} className="space-y-6">
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4FF3A]">
            LIVE CMS EDITOR
          </span>
          <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
            Website Content Management
          </h2>
          <p className="text-xs text-[#A7B1BC]">
            Edit Homepage Hero, About Section, Turf 1 &amp; Turf 2 info, and
            venue contact details published on the public website.
          </p>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-sm bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {isPending ? "Saving..." : "Publish Website Content"}
        </button>
      </div>

      {/* Homepage & About */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4 text-xs">
          <h3 className="font-display text-xl font-bold uppercase text-[#D4FF3A]">
            Homepage Hero &amp; Announcement
          </h3>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Hero Heading *
            </label>
            <textarea
              rows={3}
              required
              value={heroHeading}
              onChange={(e) => setHeroHeading(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Supporting Description *
            </label>
            <textarea
              rows={2}
              required
              value={heroDescription}
              onChange={(e) => setHeroDescription(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Main Button Text
              </label>
              <input
                type="text"
                required
                value={heroPrimaryCta}
                onChange={(e) => setHeroPrimaryCta(e.target.value)}
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Secondary Button Text
              </label>
              <input
                type="text"
                required
                value={heroSecondaryCta}
                onChange={(e) => setHeroSecondaryCta(e.target.value)}
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Homepage Announcement Banner (Optional)
            </label>
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g. Weekend tournament slots filling fast — request early!"
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
        </div>

        <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4 text-xs">
          <h3 className="font-display text-xl font-bold uppercase text-[#D4FF3A]">
            About Section
          </h3>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              About Heading *
            </label>
            <input
              type="text"
              required
              value={aboutHeading}
              onChange={(e) => setAboutHeading(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              About Description *
            </label>
            <textarea
              rows={3}
              required
              value={aboutDescription}
              onChange={(e) => setAboutDescription(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Supporting Content
            </label>
            <textarea
              rows={3}
              value={aboutSupportingContent}
              onChange={(e) => setAboutSupportingContent(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
        </div>
      </div>

      {/* Turf Information */}
      <div className="grid gap-6 lg:grid-cols-2">
        {turfsInfo.map((t) => (
          <div
            key={t.id}
            className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-display text-xl font-bold uppercase text-[#F5F5F5]">
                {t.code} Information
              </h3>
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 py-1">
                <input
                  type="checkbox"
                  checked={t.isMaintenance}
                  onChange={(e) =>
                    updateTurfField(t.id, { isMaintenance: e.target.checked })
                  }
                  className="accent-amber-400"
                />
                <span
                  className={
                    t.isMaintenance
                      ? "font-bold text-amber-300"
                      : "text-[#A7B1BC]"
                  }
                >
                  Maintenance / Unavailable
                </span>
              </label>
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Turf Name *
              </label>
              <input
                type="text"
                required
                value={t.name}
                onChange={(e) => updateTurfField(t.id, { name: e.target.value })}
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Turf Description *
              </label>
              <textarea
                rows={2}
                required
                value={t.description}
                onChange={(e) =>
                  updateTurfField(t.id, { description: e.target.value })
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Display Format / Squad Size
                </label>
                <input
                  type="text"
                  value={t.capacityLabel}
                  onChange={(e) =>
                    updateTurfField(t.id, { capacityLabel: e.target.value })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
                />
              </div>
              <div>
                <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                  Surface Info
                </label>
                <input
                  type="text"
                  value={t.surfaceType}
                  onChange={(e) =>
                    updateTurfField(t.id, { surfaceType: e.target.value })
                  }
                  className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
                />
              </div>
            </div>

            {t.isMaintenance && (
              <div>
                <label className="block font-semibold uppercase tracking-wider text-amber-300 mb-1">
                  Maintenance Notice Shown to Customers
                </label>
                <input
                  type="text"
                  value={t.maintenanceNote}
                  onChange={(e) =>
                    updateTurfField(t.id, { maintenanceNote: e.target.value })
                  }
                  placeholder="e.g. Turf resurfacing today until 5 PM"
                  className="w-full rounded-sm border border-amber-400/40 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Contact Info */}
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4 text-xs">
        <h3 className="font-display text-xl font-bold uppercase text-[#D4FF3A]">
          Contact Information
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Display Phone *
            </label>
            <input
              type="text"
              required
              value={contactPhoneDisplay}
              onChange={(e) => setContactPhoneDisplay(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Tel Dial Digits *
            </label>
            <input
              type="text"
              required
              value={contactPhoneRaw}
              onChange={(e) => setContactPhoneRaw(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              WhatsApp Number (With Country Code) *
            </label>
            <input
              type="text"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Google Maps URL *
            </label>
            <input
              type="url"
              required
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Opening Hours Display *
            </label>
            <input
              type="text"
              required
              value={openingHoursDisplay}
              onChange={(e) => setOpeningHoursDisplay(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
        </div>
      </div>
    </form>
  );
}

/* ============================================================================
 * 4. GALLERY MANAGEMENT SECTION (Supabase Storage)
 * ============================================================================ */

export function AdminGallerySection({
  siteConfig,
  onConfigUpdated,
  onError,
}: SectionSharedProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<GalleryCategory>("Cricket Matches");
  const [newAltText, setNewAltText] = useState("");

  const [editingItem, setEditingItem] = useState<ManagedGalleryItem | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  }

  function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      onError("Please choose an image file before uploading.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("title", newTitle);
    formData.append("category", newCategory);
    formData.append("altText", newAltText || newTitle);

    startTransition(async () => {
      const res = await adminUploadGalleryImageAction(formData);
      if (!res.ok || !res.config) {
        onError(res.error || "Image upload failed.");
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      setNewTitle("");
      setNewAltText("");
      onConfigUpdated(
        res.config,
        "Image uploaded to Supabase Storage and added to the public gallery."
      );
    });
  }

  function handleSaveCaptionEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    startTransition(async () => {
      const res = await adminUpdateGalleryItemAction({
        id: editingItem.id,
        title: editingItem.title,
        category: editingItem.category,
        altText: editingItem.altText,
        isActive: editingItem.isActive,
      });
      if (!res.ok || !res.config) {
        onError(res.error || "Failed to update gallery item.");
        return;
      }
      setEditingItem(null);
      onConfigUpdated(res.config, "Gallery item updated.");
    });
  }

  function handleMove(index: number, direction: -1 | 1) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= siteConfig.gallery.length) return;
    const reordered = [...siteConfig.gallery];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    startTransition(async () => {
      const res = await adminReorderGalleryAction(reordered.map((g) => g.id));
      if (!res.ok || !res.config) {
        onError(res.error || "Failed to reorder gallery.");
        return;
      }
      onConfigUpdated(res.config, "Gallery order updated.");
    });
  }

  function handleDelete(item: ManagedGalleryItem) {
    startTransition(async () => {
      const res = await adminDeleteGalleryItemAction({
        id: item.id,
        storagePath: item.storagePath,
      });
      if (!res.ok || !res.config) {
        onError(res.error || "Failed to delete gallery image.");
        return;
      }
      setConfirmDeleteId(null);
      onConfigUpdated(res.config, `Removed "${item.title}" from gallery.`);
    });
  }

  return (
    <section className="space-y-6">
      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4 text-xs"
      >
        <div className="border-b border-white/10 pb-3">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4FF3A]">
            SUPABASE STORAGE BUCKET
          </span>
          <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
            Upload &amp; Manage Gallery Photos
          </h2>
          <p className="text-[#A7B1BC]">
            Images upload to the `gallery` Supabase Storage bucket and appear on
            the homepage automatically. Max 5 MB (JPG, PNG, WebP, AVIF).
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 space-y-2">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed border-[#D4FF3A]/45 bg-[#0D0D0D] p-5 text-center hover:border-[#D4FF3A]">
              <ImagePlus className="h-7 w-7 text-[#D4FF3A] mb-2" />
              <span className="font-semibold text-[#F5F5F5]">
                {selectedFile ? selectedFile.name : "Choose Gallery Image"}
              </span>
              <span className="text-[11px] text-[#A7B1BC] mt-1">
                JPG, PNG, WebP, AVIF (max 5 MB)
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {previewUrl && (
              <div className="overflow-hidden rounded-sm border border-white/15 bg-[#0D0D0D]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  className="h-40 w-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-8 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Image Caption / Title *
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Night Tournament Action"
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Gallery Category *
              </label>
              <select
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as GalleryCategory)
                }
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              >
                {GALLERY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Accessible Alt Text (Optional)
              </label>
              <input
                type="text"
                value={newAltText}
                onChange={(e) => setNewAltText(e.target.value)}
                placeholder="Describe what appears in this image"
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end pt-1">
              <button
                type="submit"
                disabled={isPending || !selectedFile}
                className="inline-flex items-center gap-2 rounded-sm bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-40"
              >
                <Upload className="h-4 w-4" />
                {isPending ? "Uploading..." : "Upload Image"}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Edit Caption Modal / Inline Form */}
      {editingItem && (
        <form
          onSubmit={handleSaveCaptionEdit}
          className="rounded-sm border border-[#D4FF3A]/45 bg-[#262626] p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase text-[#D4FF3A]">
              Edit Image #{editingItem.id}
            </span>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="text-[#A7B1BC] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={editingItem.title}
              onChange={(e) =>
                setEditingItem({ ...editingItem, title: e.target.value })
              }
              className="rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
            <select
              value={editingItem.category}
              onChange={(e) =>
                setEditingItem({
                  ...editingItem,
                  category: e.target.value as GalleryCategory,
                })
              }
              className="rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            >
              {GALLERY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={editingItem.altText}
              onChange={(e) =>
                setEditingItem({ ...editingItem, altText: e.target.value })
              }
              placeholder="Alt description"
              className="rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-sm bg-[#D4FF3A] px-4 py-1.5 font-bold uppercase text-[#111111]"
            >
              Save Changes
            </button>
          </div>
        </form>
      )}

      {/* Existing Gallery Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {siteConfig.gallery.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-sm border border-white/10 bg-[#262626] overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-[16/10] bg-[#0D0D0D]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.altText}
                  className="h-full w-full object-cover"
                />
                <span className="absolute top-2 left-2 rounded-sm bg-[#0D0D0D]/90 px-2 py-0.5 text-[10px] font-bold uppercase text-[#D4FF3A]">
                  #{idx + 1} • {item.category}
                </span>
              </div>
              <div className="p-3.5 text-xs">
                <p className="font-bold text-[#F5F5F5]">{item.title}</p>
                <p className="text-[11px] text-[#A7B1BC] truncate mt-0.5">
                  {item.storagePath ? "Supabase Storage" : "Built-in WebP Asset"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isPending || idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  title="Move Up"
                  className="rounded-sm border border-white/15 bg-[#0D0D0D] p-1.5 text-[#A7B1BC] hover:text-white disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isPending || idx === siteConfig.gallery.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  title="Move Down"
                  className="rounded-sm border border-white/15 bg-[#0D0D0D] p-1.5 text-[#A7B1BC] hover:text-white disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingItem(item)}
                  className="rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 py-1 text-[11px] font-semibold text-[#F5F5F5] hover:border-[#D4FF3A]"
                >
                  Edit
                </button>
              </div>

              {confirmDeleteId === item.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(item)}
                    className="rounded-sm bg-rose-500 px-2 py-1 text-[11px] font-bold text-white"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded-sm border border-white/15 px-2 py-1 text-[11px] text-[#A7B1BC]"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(item.id)}
                  className="inline-flex items-center gap-1 rounded-sm border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================================================================
 * 5. WEBSITE SETTINGS SECTION
 * ============================================================================ */

export function AdminWebsiteSettingsSection({
  siteConfig,
  onConfigUpdated,
  onError,
}: SectionSharedProps) {
  const [siteStatus, setSiteStatus] = useState<"open" | "closed">(
    siteConfig.settings.siteStatus
  );
  const [bookingEnabled, setBookingEnabled] = useState(
    siteConfig.settings.bookingEnabled
  );
  const [openingHour24, setOpeningHour24] = useState(
    siteConfig.settings.openingHour24
  );
  const [closingHour24, setClosingHour24] = useState(
    siteConfig.settings.closingHour24
  );
  const [announcementText, setAnnouncementText] = useState(
    siteConfig.settings.announcementText
  );
  const [contactPhoneDisplay, setContactPhoneDisplay] = useState(
    siteConfig.settings.contactPhoneDisplay
  );
  const [contactPhoneRaw, setContactPhoneRaw] = useState(
    siteConfig.settings.contactPhoneRaw
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    siteConfig.settings.whatsappNumber
  );
  const [contactEmail, setContactEmail] = useState(
    siteConfig.settings.contactEmail
  );
  const [googleMapsUrl, setGoogleMapsUrl] = useState(
    siteConfig.settings.googleMapsUrl
  );
  const [openingHoursDisplay, setOpeningHoursDisplay] = useState(
    siteConfig.settings.openingHoursDisplay
  );

  const [turfMaintenance, setTurfMaintenance] = useState(() =>
    siteConfig.turfs.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      capacityLabel: t.capacityLabel,
      surfaceType: t.surfaceType,
      isMaintenance: t.isMaintenance,
      maintenanceNote: t.maintenanceNote,
    }))
  );

  const [isPending, startTransition] = useTransition();

  function handleSaveAllSettings(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const settingsRes = await adminSaveSiteSettingsAction({
        siteStatus,
        bookingEnabled,
        openingHour24,
        closingHour24,
        announcementText,
        contactPhoneDisplay,
        contactPhoneRaw,
        whatsappNumber,
        contactEmail,
        googleMapsUrl,
        openingHoursDisplay,
      });

      if (!settingsRes.ok || !settingsRes.config) {
        onError(settingsRes.error || "Failed to save website settings.");
        return;
      }

      // Sync turf maintenance toggles alongside settings
      const bundleRes = await adminSaveWebsiteContentBundleAction({
        content: {
          heroHeading: settingsRes.config.content.heroHeading,
          heroDescription: settingsRes.config.content.heroDescription,
          heroPrimaryCta: settingsRes.config.content.heroPrimaryCta,
          heroSecondaryCta: settingsRes.config.content.heroSecondaryCta,
          aboutHeading: settingsRes.config.content.aboutHeading,
          aboutDescription: settingsRes.config.content.aboutDescription,
          aboutSupportingContent:
            settingsRes.config.content.aboutSupportingContent,
        },
        announcementText,
        contact: {
          contactPhoneDisplay,
          contactPhoneRaw,
          whatsappNumber,
          contactEmail,
          googleMapsUrl,
          openingHoursDisplay,
        },
        turfs: turfMaintenance.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          capacityLabel: t.capacityLabel,
          surfaceType: t.surfaceType,
          isMaintenance: t.isMaintenance,
          maintenanceNote: t.maintenanceNote,
        })),
      });

      if (!bundleRes.ok || !bundleRes.config) {
        onError(bundleRes.error || "Saved settings, but failed updating turf availability.");
        return;
      }

      onConfigUpdated(
        bundleRes.config,
        "Website settings, booking availability, and contact controls saved."
      );
    });
  }

  return (
    <form onSubmit={handleSaveAllSettings} className="space-y-6 text-xs">
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4FF3A]">
            OPERATIONS &amp; ACCESS CONTROL
          </span>
          <h2 className="mt-1 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
            Website Settings
          </h2>
          <p className="text-[#A7B1BC]">
            Control site-wide open/closed status, online booking submissions,
            turf maintenance blocks, announcements, and contact details.
          </p>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-sm bg-[#D4FF3A] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {isPending ? "Saving..." : "Save Website Settings"}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Global Status Switches */}
        <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#D4FF3A]" />
            <h3 className="font-display text-xl font-bold uppercase text-[#F5F5F5]">
              Website &amp; Booking Status
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSiteStatus("open")}
              className={`rounded-sm p-3.5 text-left border transition ${
                siteStatus === "open"
                  ? "border-[#D4FF3A] bg-[#D4FF3A]/10 text-[#F5F5F5]"
                  : "border-white/10 bg-[#0D0D0D] text-[#A7B1BC]"
              }`}
            >
              <span className="font-bold uppercase block">Website Open</span>
              <span className="text-[11px] block mt-0.5">
                Normal operations across public pages
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSiteStatus("closed")}
              className={`rounded-sm p-3.5 text-left border transition ${
                siteStatus === "closed"
                  ? "border-rose-500 bg-rose-500/15 text-rose-200"
                  : "border-white/10 bg-[#0D0D0D] text-[#A7B1BC]"
              }`}
            >
              <span className="font-bold uppercase block">
                Temporarily Closed
              </span>
              <span className="text-[11px] block mt-0.5">
                Shows closed banner &amp; blocks bookings
              </span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 pt-2">
            <button
              type="button"
              onClick={() => setBookingEnabled(true)}
              className={`rounded-sm p-3.5 text-left border transition ${
                bookingEnabled
                  ? "border-[#D4FF3A] bg-[#D4FF3A]/10 text-[#F5F5F5]"
                  : "border-white/10 bg-[#0D0D0D] text-[#A7B1BC]"
              }`}
            >
              <span className="font-bold uppercase block">Booking Enabled</span>
              <span className="text-[11px] block mt-0.5">
                Customers can submit slot requests
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBookingEnabled(false)}
              className={`rounded-sm p-3.5 text-left border transition ${
                !bookingEnabled
                  ? "border-amber-400 bg-amber-400/15 text-amber-200"
                  : "border-white/10 bg-[#0D0D0D] text-[#A7B1BC]"
              }`}
            >
              <span className="font-bold uppercase block">
                Booking Disabled
              </span>
              <span className="text-[11px] block mt-0.5">
                Shows unavailable message &amp; blocks submit
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Opening Hour
              </label>
              <select
                value={openingHour24}
                onChange={(e) => setOpeningHour24(Number(e.target.value))}
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              >
                {HOUR_CHOICES.filter((h) => h <= 22).map((h) => (
                  <option key={h} value={h}>
                    {formatHour12(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
                Closing Hour
              </label>
              <select
                value={closingHour24}
                onChange={(e) => setClosingHour24(Number(e.target.value))}
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
              >
                {CLOSING_HOUR_CHOICES.map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? "12:00 AM" : formatHour12(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Turf Maintenance & Announcement */}
        <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[#D4FF3A]" />
            <h3 className="font-display text-xl font-bold uppercase text-[#F5F5F5]">
              Turf Availability &amp; Announcement
            </h3>
          </div>

          <div className="space-y-2.5">
            {turfMaintenance.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-white/10 bg-[#0D0D0D] p-3"
              >
                <div>
                  <span className="font-bold text-[#F5F5F5]">
                    {t.name} ({t.id === "turf-1" ? "Turf 1" : "Turf 2"})
                  </span>
                  <span className="block text-[11px] text-[#A7B1BC]">
                    {t.isMaintenance
                      ? "Marked Under Maintenance (blocked)"
                      : "Open for Customer Requests"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTurfMaintenance((prev) =>
                      prev.map((item) =>
                        item.id === t.id
                          ? { ...item, isMaintenance: !item.isMaintenance }
                          : item
                      )
                    )
                  }
                  className={`rounded-sm px-3 py-1.5 text-[11px] font-bold uppercase ${
                    t.isMaintenance
                      ? "bg-amber-400/20 text-amber-300 border border-amber-400/40"
                      : "bg-[#D4FF3A]/15 text-[#D4FF3A] border border-[#D4FF3A]/40"
                  }`}
                >
                  {t.isMaintenance ? "Set Open" : "Set Maintenance"}
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Website Announcement Bar (Leave blank to hide)
            </label>
            <textarea
              rows={2}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g. Heavy rain notice / Morning Special 9 AM–3 PM active!"
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
        </div>
      </div>

      {/* Contact Details */}
      <div className="rounded-sm border border-white/10 bg-[#262626] p-5 space-y-4">
        <h3 className="font-display text-xl font-bold uppercase text-[#F5F5F5]">
          Venue Contact Details
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Display Phone
            </label>
            <input
              type="text"
              required
              value={contactPhoneDisplay}
              onChange={(e) => setContactPhoneDisplay(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Tel Dial Digits
            </label>
            <input
              type="text"
              required
              value={contactPhoneRaw}
              onChange={(e) => setContactPhoneRaw(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              WhatsApp Number
            </label>
            <input
              type="text"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Contact Email
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Google Maps Link
            </label>
            <input
              type="url"
              required
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#A7B1BC] mb-1">
              Opening Hours Label
            </label>
            <input
              type="text"
              required
              value={openingHoursDisplay}
              onChange={(e) => setOpeningHoursDisplay(e.target.value)}
              className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-[#F5F5F5]"
            />
          </div>
        </div>
      </div>

    </form>
  );
}
