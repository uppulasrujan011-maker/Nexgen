"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Filter,
  Images,
  IndianRupee,
  ListChecks,
  LogOut,
  MessageCircle,
  Phone,
  PlusSquare,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import {
  AdminGallerySection,
  AdminOffersSection,
  AdminTurfPricingSection,
  AdminWebsiteContentSection,
  AdminWebsiteSettingsSection,
} from "@/components/admin/AdminControlPanelSections";
import { AdminOfflineBookingPanel } from "@/components/admin/AdminOfflineBookingPanel";
import {
  adminApproveCancellationAction,
  adminApproveExtensionAction,
  adminCancelBookingAction,
  adminConfirmBookingAction,
  adminGetBookingAuditLogsAction,
  adminGetControlPanelConfigAction,
  adminListBookingsAction,
  adminRejectBookingAction,
  adminRejectCancellationAction,
  adminRejectExtensionAction,
  adminRescheduleBookingAction,
  adminSignOutAction,
} from "@/app/admin/actions";
import {
  calculateBookingQuote,
  formatTime12FromMinutes,
} from "@/lib/config/pricing";
import type { BookingRecord, BookingStatus } from "@/lib/supabase/client";
import {
  buildAdminStatusWhatsAppUrl,
  normalizeWhatsAppDigits,
} from "@/lib/whatsapp/links";
import type {
  BookingAuditLogRecord,
  BookingSourceType,
  PaymentStatusType,
  PublicWebsiteConfig,
  TurfId,
} from "@/types/domain";
import {
  buildAdminCancellationDecisionWhatsAppUrl,
  buildAdminExtensionDecisionWhatsAppUrl,
} from "@/lib/whatsapp/managementLinks";

interface AdminDashboardClientProps {
  initialBookings: BookingRecord[];
  initialSiteConfig: PublicWebsiteConfig;
  adminEmail: string;
}

type AdminTab =
  | "bookings"
  | "schedule"
  | "offline"
  | "offers"
  | "pricing"
  | "content"
  | "gallery"
  | "settings";
type StatusFilter =
  | "all"
  | BookingStatus
  | "extension_requested";

const MINUTE_SLOTS = Array.from({ length: 36 }, (_, i) => 360 + i * 30); // fallback 6:00 AM - 11:30 PM
const DURATION_OPTIONS = [
  { minutes: 60, label: "1 Hour" },
  { minutes: 120, label: "2 Hours" },
  { minutes: 180, label: "3 Hours" },
  { minutes: 240, label: "4 Hours" },
];

function getOccupiedMinuteIndices(
  booking: BookingRecord,
  closingHour24 = 24
): number[] {
  const startMin =
    typeof booking.start_minute === "number"
      ? booking.start_minute
      : booking.start_hour * 60;
  const effectiveHalfHours = Math.max(
    1,
    Math.ceil(
      (booking.effective_playing_minutes ||
        booking.selected_duration_minutes ||
        60) / 30
    )
  );
  const mins: number[] = [];
  for (let i = 0; i < effectiveHalfHours; i += 1) {
    const m = startMin + i * 30;
    if (m < closingHour24 * 60) {
      mins.push(m);
    }
  }
  return mins;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function SourceBadge({ source }: { source?: BookingSourceType }) {
  if (source === "admin_block") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5F5F5] ring-1 ring-white/25">
        <Ban className="h-3 w-3" />
        Blocked
      </span>
    );
  }
  if (source === "offline") {
    return (
      <span className="inline-flex items-center rounded-sm bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300 ring-1 ring-sky-400/35">
        Offline
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-sm bg-[#D4FF3A]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D4FF3A] ring-1 ring-[#D4FF3A]/30">
      Online
    </span>
  );
}

function PaymentBadge({ status }: { status?: PaymentStatusType }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center rounded-sm bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/35">
        10% Paid
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center rounded-sm bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/35">
        Pay Pending
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center rounded-sm bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-300 ring-1 ring-rose-400/35">
        Pay Failed
      </span>
    );
  }
  return null;
}

function StatusBadge({ status }: { status: BookingStatus }) {
  if (status === "reserved") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200 ring-1 ring-amber-400/45">
        <Clock className="h-3.5 w-3.5" />
        10m Hold
      </span>
    );
  }
  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] ring-1 ring-white/20">
        <X className="h-3.5 w-3.5" />
        Expired
      </span>
    );
  }
  if (status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#D4FF3A]/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D4FF3A] ring-1 ring-[#D4FF3A]/40">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Confirmed
      </span>
    );
  }
  if (status === "cancellation_requested") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200 ring-1 ring-amber-400/50">
        <AlertTriangle className="h-3.5 w-3.5" />
        Cancel Req
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/40">
        <Clock className="h-3.5 w-3.5" />
        Pending
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-sm bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-300 ring-1 ring-rose-500/40">
        <XCircle className="h-3.5 w-3.5" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC] ring-1 ring-white/20">
      <X className="h-3.5 w-3.5" />
      Cancelled
    </span>
  );
}

export function AdminDashboardClient({
  initialBookings,
  initialSiteConfig,
  adminEmail,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [bookings, setBookings] = useState<BookingRecord[]>(initialBookings);
  const [siteConfig, setSiteConfig] =
    useState<PublicWebsiteConfig>(initialSiteConfig);
  const [activeTab, setActiveTab] = useState<AdminTab>("bookings");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | BookingSourceType>(
    "all"
  );
  const [turfFilter, setTurfFilter] = useState<"all" | TurfId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [scheduleDate, setScheduleDate] = useState<string>(() => {
    const firstActive = initialBookings.find(
      (b) => b.status === "pending" || b.status === "confirmed"
    );
    return firstActive?.booking_date ?? initialBookings[0]?.booking_date ?? "";
  });

  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [selectedAuditLogs, setSelectedAuditLogs] = useState<
    BookingAuditLogRecord[]
  >([]);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);
  const [actionReason, setActionReason] = useState("");
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleTurfId, setRescheduleTurfId] = useState<TurfId>("turf-1");
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleStartMinute, setRescheduleStartMinute] = useState(18 * 60);
  const [rescheduleDuration, setRescheduleDuration] = useState(60);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "error";
    text: string;
    whatsappUrl?: string;
    whatsappLabel?: string;
  } | null>(null);

  const [isRefreshing, startRefreshTransition] = useTransition();
  const [isMutating, startMutationTransition] = useTransition();
  const [clockMs, setClockMs] = useState<number>(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setClockMs(Date.now()));
    const interval = setInterval(() => setClockMs(Date.now()), 15000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
    };
  }, []);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedBookingId) ?? null,
    [bookings, selectedBookingId]
  );

  // Count status totals
  const statusCounts = useMemo(() => {
    const counts = {
      all: bookings.length,
      reserved: 0,
      pending: 0,
      confirmed: 0,
      offlineConfirmed: 0,
      blockedCount: 0,
      cancellation_requested: 0,
      cancellationRequested: 0,
      extensionRequested: 0,
      rejected: 0,
      cancelled: 0,
      expired: 0,
      confirmedRevenue: 0,
    };
    for (const b of bookings) {
      counts[b.status] += 1;
      if (b.status === "confirmed" && b.booking_source === "offline") {
        counts.offlineConfirmed += 1;
      }
      if (b.status === "confirmed" && b.booking_source === "admin_block") {
        counts.blockedCount += 1;
      }
      if (b.status === "cancellation_requested") {
        counts.cancellationRequested += 1;
      }
      if (b.extension_status === "pending") {
        counts.extensionRequested += 1;
      }
      if (
        (b.status === "confirmed" || b.status === "cancellation_requested") &&
        typeof b.estimated_total === "number"
      ) {
        counts.confirmedRevenue += b.estimated_total;
      }
    }
    return counts;
  }, [bookings]);

  // Confirmed, Pending & Active 10-Min Reserved Hold overlap index
  const slotOccupancyMap = useMemo(() => {
    const confirmedMap = new Map<string, BookingRecord>();
    const pendingMap = new Map<string, BookingRecord[]>();

    for (const b of bookings) {
      const isExpiredHold =
        clockMs > 0 &&
        b.status === "reserved" &&
        b.reservation_expires_at &&
        Date.parse(b.reservation_expires_at) <= clockMs;
      if (isExpiredHold) continue;

      const slotMins = getOccupiedMinuteIndices(b);
      for (const m of slotMins) {
        const key = `${b.turf_id}::${b.booking_date}::${m}`;
        if (b.status === "confirmed" || b.status === "cancellation_requested") {
          confirmedMap.set(key, b);
        } else if (b.status === "pending" || b.status === "reserved") {
          const existing = pendingMap.get(key) ?? [];
          existing.push(b);
          pendingMap.set(key, existing);
        }
      }

      if (
        b.status === "confirmed" &&
        b.extension_status === "pending" &&
        b.extension_minutes &&
        typeof b.extension_start_minute === "number"
      ) {
        const extBlocks = Math.max(1, Math.ceil(b.extension_minutes / 30));
        for (let i = 0; i < extBlocks; i++) {
          const extMin = b.extension_start_minute + i * 30;
          const key = `${b.turf_id}::${b.booking_date}::${extMin}`;
          const existing = pendingMap.get(key) ?? [];
          existing.push(b);
          pendingMap.set(key, existing);
        }
      }
    }

    return { confirmedMap, pendingMap };
  }, [bookings, clockMs]);

  function getConflictInfo(booking: BookingRecord): {
    confirmedConflict: BookingRecord | null;
    competingPendingCount: number;
  } {
    const slotMins = getOccupiedMinuteIndices(booking);
    let confirmedConflict: BookingRecord | null = null;
    const competingIds = new Set<number>();

    for (const m of slotMins) {
      const key = `${booking.turf_id}::${booking.booking_date}::${m}`;
      const conf = slotOccupancyMap.confirmedMap.get(key);
      if (conf && conf.id !== booking.id) {
        confirmedConflict = conf;
      }
      const pendings = slotOccupancyMap.pendingMap.get(key) ?? [];
      for (const p of pendings) {
        if (p.id !== booking.id) competingIds.add(p.id);
      }
    }

    return {
      confirmedConflict,
      competingPendingCount: competingIds.size,
    };
  }

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter === "extension_requested") {
        if (b.extension_status !== "pending") return false;
      } else if (statusFilter !== "all" && b.status !== statusFilter) {
        return false;
      }
      if (
        sourceFilter !== "all" &&
        (b.booking_source ?? "online") !== sourceFilter
      ) {
        return false;
      }
      if (turfFilter !== "all" && b.turf_id !== turfFilter) return false;
      if (q) {
        const hay = [
          b.reference_id,
          b.customer_name,
          b.customer_phone,
          b.turf_name,
          b.booking_date,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, sourceFilter, turfFilter, searchQuery]);

  const availableScheduleDates = useMemo(() => {
    const set = new Set<string>();
    for (const b of bookings) {
      set.add(b.booking_date);
    }
    return Array.from(set).sort();
  }, [bookings]);

  const effectiveScheduleDate = useMemo(() => {
    if (scheduleDate) return scheduleDate;
    return availableScheduleDates[0] ?? "";
  }, [scheduleDate, availableScheduleDates]);

  const scheduleMinuteSlots = useMemo(() => {
    const openMin = siteConfig.settings.openingHour24 * 60;
    const closeMin = siteConfig.settings.closingHour24 * 60;
    if (closeMin <= openMin) return MINUTE_SLOTS;
    const count = Math.floor((closeMin - openMin) / 30);
    return Array.from({ length: count }, (_, i) => openMin + i * 30);
  }, [siteConfig.settings.openingHour24, siteConfig.settings.closingHour24]);

  const rescheduleQuote = useMemo(() => {
    if (!rescheduleDate) return null;
    const turfCfg = siteConfig.turfs.find((t) => t.id === rescheduleTurfId);
    return calculateBookingQuote({
      turfId: rescheduleTurfId,
      dateIso: rescheduleDate,
      startHour24: Math.floor(rescheduleStartMinute / 60),
      startMinute: rescheduleStartMinute,
      selectedDurationMinutes: rescheduleDuration,
      turfConfig: turfCfg,
      offers: siteConfig.offers,
      openingHour24: siteConfig.settings.openingHour24,
      closingHour24: siteConfig.settings.closingHour24,
    });
  }, [
    rescheduleTurfId,
    rescheduleDate,
    rescheduleStartMinute,
    rescheduleDuration,
    siteConfig,
  ]);

  function refreshAuditLogs(bookingId: number) {
    setAuditLogsLoading(true);
    adminGetBookingAuditLogsAction(bookingId).then((res) => {
      setAuditLogsLoading(false);
      if (res.ok && res.logs) {
        setSelectedAuditLogs(res.logs);
      }
    });
  }

  function openDetailModal(booking: BookingRecord) {
    setSelectedBookingId(booking.id);
    setSelectedAuditLogs([]);
    refreshAuditLogs(booking.id);
    setActionReason(booking.admin_notes ?? "");
    setIsRescheduleOpen(false);
    setRescheduleTurfId(booking.turf_id);
    setRescheduleDate(booking.booking_date);
    setRescheduleStartMinute(
      typeof booking.start_minute === "number"
        ? booking.start_minute
        : booking.start_hour * 60
    );
    setRescheduleDuration(booking.selected_duration_minutes || 60);
    setFeedbackBanner(null);
  }

  function closeDetailModal() {
    setSelectedBookingId(null);
    setSelectedAuditLogs([]);
    setIsRescheduleOpen(false);
    setActionReason("");
  }

  function handleApproveCancellation(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminApproveCancellationAction(
        booking.id,
        actionReason
      );
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Unable to approve cancellation request.",
        });
        return;
      }
      mergeUpdatedBooking(res.booking);
      if (selectedBookingId === booking.id) refreshAuditLogs(booking.id);
      setFeedbackBanner({
        type: "success",
        text: `Cancellation approved for #${res.booking.reference_id}. Reserved slots are now open for customers.`,
        whatsappUrl: buildAdminCancellationDecisionWhatsAppUrl({
          decision: "approved",
          referenceId: res.booking.reference_id,
          customerName: res.booking.customer_name,
          customerPhone: res.booking.customer_phone,
          turfName: res.booking.turf_name,
          bookingDate: res.booking.booking_date,
          startTime: res.booking.start_time,
          endTime: res.booking.end_time,
          adminNote: res.booking.admin_notes,
        }),
        whatsappLabel: "Notify Customer (Cancelled)",
      });
    });
  }

  function handleRejectCancellation(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminRejectCancellationAction(
        booking.id,
        actionReason
      );
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Unable to decline cancellation request.",
        });
        return;
      }
      mergeUpdatedBooking(res.booking);
      if (selectedBookingId === booking.id) refreshAuditLogs(booking.id);
      setFeedbackBanner({
        type: "success",
        text: `Cancellation request declined for #${res.booking.reference_id}. Booking restored to CONFIRMED with original slots locked.`,
        whatsappUrl: buildAdminCancellationDecisionWhatsAppUrl({
          decision: "rejected",
          referenceId: res.booking.reference_id,
          customerName: res.booking.customer_name,
          customerPhone: res.booking.customer_phone,
          turfName: res.booking.turf_name,
          bookingDate: res.booking.booking_date,
          startTime: res.booking.start_time,
          endTime: res.booking.end_time,
          adminNote: res.booking.admin_notes,
        }),
        whatsappLabel: "Notify Customer (Still Confirmed)",
      });
    });
  }

  function handleApproveExtension(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminApproveExtensionAction(booking.id);
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Unable to approve extension request.",
        });
        return;
      }
      mergeUpdatedBooking(res.booking);
      if (selectedBookingId === booking.id) refreshAuditLogs(booking.id);
      setFeedbackBanner({
        type: "success",
        text: `Extension approved for #${res.booking.reference_id}. Updated time: ${res.booking.start_time} – ${res.booking.end_time} (₹${res.booking.estimated_total ?? 0}).`,
        whatsappUrl: buildAdminExtensionDecisionWhatsAppUrl({
          decision: "approved",
          referenceId: res.booking.reference_id,
          customerName: res.booking.customer_name,
          customerPhone: res.booking.customer_phone,
          turfName: res.booking.turf_name,
          bookingDate: res.booking.booking_date,
          startTime: res.booking.start_time,
          endTime: res.booking.end_time,
          extensionDurationLabel: booking.extension_minutes
            ? `${booking.extension_minutes / 60} Hour${booking.extension_minutes > 60 ? "s" : ""}`
            : null,
          proposedEndTime: res.booking.end_time,
          additionalCharge: booking.extension_charge ?? null,
          totalAmount: res.booking.estimated_total ?? null,
          adminNote: res.booking.admin_notes,
        }),
        whatsappLabel: "Notify Customer (Extension Approved)",
      });
    });
  }

  function handleRejectExtension(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminRejectExtensionAction(booking.id, actionReason);
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Unable to reject extension request.",
        });
        return;
      }
      mergeUpdatedBooking(res.booking);
      if (selectedBookingId === booking.id) refreshAuditLogs(booking.id);
      setFeedbackBanner({
        type: "success",
        text: `Extension request rejected for #${res.booking.reference_id}. Temporary extension slots released; original booking kept unchanged.`,
        whatsappUrl: buildAdminExtensionDecisionWhatsAppUrl({
          decision: "rejected",
          referenceId: res.booking.reference_id,
          customerName: res.booking.customer_name,
          customerPhone: res.booking.customer_phone,
          turfName: res.booking.turf_name,
          bookingDate: res.booking.booking_date,
          startTime: res.booking.start_time,
          endTime: res.booking.end_time,
          extensionDurationLabel: booking.extension_minutes
            ? `${booking.extension_minutes / 60} Hour${booking.extension_minutes > 60 ? "s" : ""}`
            : null,
          adminNote: res.booking.admin_notes,
        }),
        whatsappLabel: "Notify Customer (Extension Declined)",
      });
    });
  }

  function mergeUpdatedBooking(updated: BookingRecord) {
    setBookings((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }

  function handleRefresh() {
    startRefreshTransition(async () => {
      const [res, cfgRes] = await Promise.all([
        adminListBookingsAction(),
        adminGetControlPanelConfigAction(),
      ]);
      if (cfgRes.ok && cfgRes.config) {
        setSiteConfig(cfgRes.config);
      }
      if (res.ok && res.bookings) {
        setBookings(res.bookings);
        setFeedbackBanner({
          type: "success",
          text: `Synced ${res.bookings.length} booking records and website settings from Supabase.`,
        });
      } else {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Failed to refresh bookings.",
        });
      }
    });
  }

  function handleConfirmBooking(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminConfirmBookingAction(booking.id);
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text:
            res.error ||
            "Could not confirm booking. Another confirmed booking may already occupy this slot.",
        });
        return;
      }

      mergeUpdatedBooking(res.booking);
      const listRes = await adminListBookingsAction();
      if (listRes.ok && listRes.bookings) {
        setBookings(listRes.bookings);
      }

      const waUrl = buildAdminStatusWhatsAppUrl({
        customerPhone: res.booking.customer_phone,
        customerName: res.booking.customer_name,
        referenceId: res.booking.reference_id,
        turfName: res.booking.turf_name,
        bookingDate: res.booking.booking_date,
        startTime: res.booking.start_time,
        endTime: res.booking.end_time,
        playingDuration: res.booking.playing_duration_label,
        estimatedTotal: res.booking.estimated_total,
        action: "confirmed",
      });

      setFeedbackBanner({
        type: "success",
        text: `Booking #${res.booking.reference_id} is now CONFIRMED. Slots are locked on /booking.`,
        whatsappUrl: waUrl,
        whatsappLabel: "Send Confirmation via WhatsApp",
      });
    });
  }

  function handleRejectBooking(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminRejectBookingAction(booking.id, actionReason);
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Failed to reject booking.",
        });
        return;
      }

      mergeUpdatedBooking(res.booking);
      const listRes = await adminListBookingsAction();
      if (listRes.ok && listRes.bookings) {
        setBookings(listRes.bookings);
      }

      const waUrl = buildAdminStatusWhatsAppUrl({
        customerPhone: res.booking.customer_phone,
        customerName: res.booking.customer_name,
        referenceId: res.booking.reference_id,
        turfName: res.booking.turf_name,
        bookingDate: res.booking.booking_date,
        startTime: res.booking.start_time,
        endTime: res.booking.end_time,
        playingDuration: res.booking.playing_duration_label,
        estimatedTotal: res.booking.estimated_total,
        action: "rejected",
        note: res.booking.admin_notes,
      });

      setFeedbackBanner({
        type: "success",
        text: `Booking #${res.booking.reference_id} marked REJECTED.`,
        whatsappUrl: waUrl,
        whatsappLabel: "Notify Customer via WhatsApp",
      });
    });
  }

  function handleCancelBooking(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminCancelBookingAction(booking.id, actionReason);
      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text: res.error || "Failed to cancel booking.",
        });
        return;
      }

      mergeUpdatedBooking(res.booking);
      const listRes = await adminListBookingsAction();
      if (listRes.ok && listRes.bookings) {
        setBookings(listRes.bookings);
      }

      const waUrl = buildAdminStatusWhatsAppUrl({
        customerPhone: res.booking.customer_phone,
        customerName: res.booking.customer_name,
        referenceId: res.booking.reference_id,
        turfName: res.booking.turf_name,
        bookingDate: res.booking.booking_date,
        startTime: res.booking.start_time,
        endTime: res.booking.end_time,
        playingDuration: res.booking.playing_duration_label,
        estimatedTotal: res.booking.estimated_total,
        action: "cancelled",
        note: res.booking.admin_notes,
      });

      setFeedbackBanner({
        type: "success",
        text: `Booking #${res.booking.reference_id} marked CANCELLED and any slot locks released.`,
        whatsappUrl: waUrl,
        whatsappLabel: "Notify Customer via WhatsApp",
      });
    });
  }

  function handleRescheduleSubmit(booking: BookingRecord) {
    setFeedbackBanner(null);
    startMutationTransition(async () => {
      const res = await adminRescheduleBookingAction({
        bookingId: booking.id,
        turfId: rescheduleTurfId,
        bookingDate: rescheduleDate,
        startHour: Math.floor(rescheduleStartMinute / 60),
        startMinute: rescheduleStartMinute,
        durationMinutes: rescheduleDuration,
      });

      if (!res.ok || !res.booking) {
        setFeedbackBanner({
          type: "error",
          text:
            res.error ||
            "Could not reschedule booking. Check for confirmed slot conflicts or closing hours.",
        });
        return;
      }

      mergeUpdatedBooking(res.booking);
      const listRes = await adminListBookingsAction();
      if (listRes.ok && listRes.bookings) {
        setBookings(listRes.bookings);
      }
      setIsRescheduleOpen(false);

      const waUrl = buildAdminStatusWhatsAppUrl({
        customerPhone: res.booking.customer_phone,
        customerName: res.booking.customer_name,
        referenceId: res.booking.reference_id,
        turfName: res.booking.turf_name,
        bookingDate: res.booking.booking_date,
        startTime: res.booking.start_time,
        endTime: res.booking.end_time,
        playingDuration: res.booking.playing_duration_label,
        estimatedTotal: res.booking.estimated_total,
        action: "rescheduled",
      });

      setFeedbackBanner({
        type: "success",
        text: `Booking #${res.booking.reference_id} rescheduled to ${res.booking.booking_date} (${res.booking.start_time} – ${res.booking.end_time}).`,
        whatsappUrl: waUrl,
        whatsappLabel: "Send Updated Slot via WhatsApp",
      });
    });
  }

  function handleSignOut() {
    startMutationTransition(async () => {
      await adminSignOutAction();
      router.replace("/admin/login");
      router.refresh();
    });
  }

  const selectedConflicts = selectedBooking
    ? getConflictInfo(selectedBooking)
    : null;

  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#F5F5F5] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D0D0D]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <NexgenLogo size="sm" href="/" />
            <div className="hidden h-6 w-px bg-white/15 sm:block" />
            <div className="hidden sm:flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#D4FF3A]" />
              <span className="font-display text-sm font-bold uppercase tracking-wider text-[#F5F5F5]">
                Booking Operations Console
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-sm border border-white/10 bg-[#262626] px-2.5 py-1.5 text-xs text-[#A7B1BC]">
              <span className="h-2 w-2 rounded-full bg-[#D4FF3A]" />
              {adminEmail}
            </span>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-sm border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#F5F5F5] transition hover:border-[#D4FF3A]/50 hover:text-[#D4FF3A] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>

            <Link
              href="/booking"
              className="inline-flex items-center gap-1.5 rounded-sm border border-white/15 bg-[#262626] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#F5F5F5] transition hover:border-white/30"
            >
              Booking Page
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isMutating}
              className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Sub Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto border-t border-white/10 px-4 py-2 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab("bookings")}
            className={`inline-flex items-center gap-2 rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "bookings"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <ListChecks className="h-4 w-4" />
            Requests & Bookings
            {statusCounts.pending > 0 && (
              <span
                className={`rounded-sm px-1.5 py-0.5 text-[10px] font-extrabold ${activeTab === "bookings"
                  ? "bg-[#111111] text-[#D4FF3A]"
                  : "bg-amber-400/20 text-amber-300"
                  }`}
              >
                {statusCounts.pending}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("schedule")}
            className={`inline-flex items-center gap-2 rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "schedule"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <Calendar className="h-4 w-4" />
            Daily Schedule View
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("offline")}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "offline"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <PlusSquare className="h-4 w-4" />
            Offline / Block Slot
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("offers")}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "offers"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <Sparkles className="h-4 w-4" />
            Offers
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pricing")}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "pricing"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <IndianRupee className="h-4 w-4" />
            Turf Pricing
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("content")}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "content"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <FileText className="h-4 w-4" />
            Website Content
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("gallery")}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "gallery"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <Images className="h-4 w-4" />
            Gallery
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition ${activeTab === "settings"
              ? "bg-[#D4FF3A] text-[#111111]"
              : "text-[#A7B1BC] hover:bg-white/5 hover:text-[#F5F5F5]"
              }`}
          >
            <Settings className="h-4 w-4" />
            Website Settings
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {siteConfig.missingTables.length > 0 && (
          <div className="flex items-start gap-3 rounded-sm border border-amber-400/40 bg-amber-400/10 p-4 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
            <div>
              <p className="font-bold uppercase tracking-wider text-amber-300">
                Database Migration Required for Website Control Panel
              </p>
              <p className="mt-1">
                Missing tables in Supabase:{" "}
                <span className="font-mono text-[#F5F5F5]">
                  {siteConfig.missingTables.join(", ")}
                </span>
                . Run the updated <span className="font-mono">supabase/schema.sql</span> in
                Supabase Dashboard → SQL Editor to persist offers, pricing, content,
                gallery, and website settings.
              </p>
            </div>
          </div>
        )}
        {/* Global Feedback Banner */}
        {feedbackBanner && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-sm border p-4 text-sm ${feedbackBanner.type === "success"
              ? "border-[#D4FF3A]/40 bg-[#D4FF3A]/10 text-[#F5F5F5]"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
              }`}
          >
            <div className="flex items-center gap-2.5">
              {feedbackBanner.type === "success" ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#D4FF3A]" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
              )}
              <span>{feedbackBanner.text}</span>
            </div>

            <div className="flex items-center gap-2">
              {feedbackBanner.whatsappUrl && (
                <a
                  href={feedbackBanner.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[#D4FF3A] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {feedbackBanner.whatsappLabel || "Notify via WhatsApp"}
                </a>
              )}
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                aria-label="Dismiss banner"
                className="rounded-sm p-1 text-[#A7B1BC] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* KPI Strip */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-sm border border-white/10 bg-[#262626] p-4">
            <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#A7B1BC]">
              <span>10m Holds / Action Req</span>
              <Clock className="h-4 w-4 text-amber-300" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-amber-300">
              {statusCounts.reserved +
                statusCounts.pending +
                statusCounts.cancellationRequested +
                statusCounts.extensionRequested}
            </p>
            <p className="mt-1 text-xs text-[#A7B1BC]">
              {statusCounts.reserved} hold • {statusCounts.cancellationRequested}{" "}
              cancel • {statusCounts.extensionRequested} ext
            </p>
          </div>

          <div className="rounded-sm border border-white/10 bg-[#262626] p-4">
            <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#A7B1BC]">
              <span>Confirmed / Blocked</span>
              <CheckCircle2 className="h-4 w-4 text-[#D4FF3A]" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-[#D4FF3A]">
              {statusCounts.confirmed}
            </p>
            <p className="mt-1 text-xs text-[#A7B1BC]">
              {statusCounts.offlineConfirmed} offline • {statusCounts.blockedCount} blocked
            </p>
          </div>

          <div className="rounded-sm border border-white/10 bg-[#262626] p-4">
            <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#A7B1BC]">
              <span>Confirmed Est. Revenue</span>
              <IndianRupee className="h-4 w-4 text-[#D4FF3A]" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-[#F5F5F5]">
              ₹{statusCounts.confirmedRevenue.toLocaleString("en-IN")}
            </p>
            <p className="mt-1 text-xs text-[#A7B1BC]">
              Sum of confirmed booking totals
            </p>
          </div>

          <div className="rounded-sm border border-white/10 bg-[#262626] p-4">
            <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#A7B1BC]">
              <span>Rejected / Cancelled</span>
              <XCircle className="h-4 w-4 text-[#A7B1BC]" />
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-[#F5F5F5]">
              {statusCounts.rejected + statusCounts.cancelled}
            </p>
            <p className="mt-1 text-xs text-[#A7B1BC]">
              {statusCounts.rejected} rejected • {statusCounts.cancelled} cancelled
            </p>
          </div>
        </section>

        {/* TAB 1: BOOKINGS LIST */}
        {activeTab === "bookings" && (
          <section className="space-y-4">
            {/* Filters & Search */}
            <div className="flex flex-col gap-3 rounded-sm border border-white/10 bg-[#262626] p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `All (${statusCounts.all})` },
                    {
                      id: "confirmed",
                      label: `Confirmed (${statusCounts.confirmed})`,
                    },
                    {
                      id: "reserved",
                      label: `10m Hold (${statusCounts.reserved})`,
                    },
                    { id: "pending", label: `Pending (${statusCounts.pending})` },
                    {
                      id: "cancellation_requested",
                      label: `Cancel Req (${statusCounts.cancellationRequested})`,
                    },
                    {
                      id: "extension_requested",
                      label: `Ext Req (${statusCounts.extensionRequested})`,
                    },
                    {
                      id: "cancelled",
                      label: `Cancelled (${statusCounts.cancelled})`,
                    },
                    {
                      id: "expired",
                      label: `Expired (${statusCounts.expired})`,
                    },
                    {
                      id: "rejected",
                      label: `Rejected (${statusCounts.rejected})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-sm px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${statusFilter === tab.id
                      ? "bg-[#D4FF3A] text-[#111111]"
                      : "border border-white/10 bg-[#0D0D0D] text-[#A7B1BC] hover:text-[#F5F5F5]"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative">
                  <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A7B1BC]" />
                  <select
                    aria-label="Filter by source"
                    value={sourceFilter}
                    onChange={(e) =>
                      setSourceFilter(
                        e.target.value as "all" | BookingSourceType
                      )
                    }
                    className="rounded-sm border border-white/15 bg-[#0D0D0D] py-2 pl-8 pr-6 text-xs font-medium text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                  >
                    <option value="all">All Sources</option>
                    <option value="online">Online Only</option>
                    <option value="offline">Offline Only</option>
                    <option value="admin_block">Blocked Slots Only</option>
                  </select>
                </div>

                <div className="relative">
                  <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A7B1BC]" />
                  <select
                    aria-label="Filter by turf"
                    value={turfFilter}
                    onChange={(e) =>
                      setTurfFilter(e.target.value as "all" | TurfId)
                    }
                    className="rounded-sm border border-white/15 bg-[#0D0D0D] py-2 pl-8 pr-8 text-xs font-medium text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                  >
                    <option value="all">All Turfs</option>
                    <option value="turf-1">Turf 1 — Big Turf</option>
                    <option value="turf-2">Turf 2 — Small Turf</option>
                  </select>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A7B1BC]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ref, name, phone..."
                    className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] py-2 pl-8 pr-3 text-xs text-[#F5F5F5] placeholder:text-[#A7B1BC]/60 focus:border-[#D4FF3A] focus:outline-none sm:w-64"
                  />
                </div>
              </div>
            </div>

            {/* Bookings Table (Desktop) / Cards (Mobile) */}
            {filteredBookings.length === 0 ? (
              <div className="rounded-sm border border-white/10 bg-[#262626] px-6 py-12 text-center">
                <p className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                  No Matching Booking Requests
                </p>
                <p className="mt-1 text-sm text-[#A7B1BC]">
                  Adjust your status filter, turf filter, or search query, or click Refresh.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-hidden rounded-sm border border-white/10 bg-[#262626] lg:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/10 bg-[#0D0D0D] text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC]">
                          <th className="px-4 py-3">Ref & Status</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Turf & Slot</th>
                          <th className="px-4 py-3">Pricing & Offer</th>
                          <th className="px-4 py-3">Conflicts / Notes</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {filteredBookings.map((booking) => {
                          const { confirmedConflict, competingPendingCount } =
                            getConflictInfo(booking);
                          const waDigits = normalizeWhatsAppDigits(
                            booking.customer_phone
                          );
                          const quickWaUrl = buildAdminStatusWhatsAppUrl({
                            customerPhone: booking.customer_phone,
                            customerName: booking.customer_name,
                            referenceId: booking.reference_id,
                            turfName: booking.turf_name,
                            bookingDate: booking.booking_date,
                            startTime: booking.start_time,
                            endTime: booking.end_time,
                            playingDuration: booking.playing_duration_label,
                            estimatedTotal: booking.estimated_total,
                            action:
                              booking.status === "pending" ||
                              booking.status === "cancellation_requested" ||
                              booking.status === "reserved" ||
                              booking.status === "expired"
                                ? "contact"
                                : booking.status,
                            note: booking.admin_notes,
                          });

                          return (
                            <tr
                              key={booking.id}
                              className="transition hover:bg-white/[0.03]"
                            >
                              <td className="px-4 py-3.5 align-top">
                                <div className="font-mono text-xs font-bold text-[#F5F5F5]">
                                  #{booking.reference_id}
                                </div>
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  <StatusBadge status={booking.status} />
                                  <SourceBadge source={booking.booking_source} />
                                  <PaymentBadge status={booking.payment_status} />
                                  {booking.extension_status === "pending" && (
                                    <span className="inline-flex items-center rounded-sm bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300 ring-1 ring-sky-400/40">
                                      Ext Req
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1.5 text-[11px] text-[#A7B1BC]">
                                  {formatTimestamp(booking.created_at)}
                                </div>
                              </td>

                              <td className="px-4 py-3.5 align-top">
                                <div className="font-semibold text-[#F5F5F5]">
                                  {booking.customer_name}
                                </div>
                                <a
                                  href={`tel:${waDigits}`}
                                  className="mt-1 inline-flex items-center gap-1 text-xs text-[#A7B1BC] hover:text-[#D4FF3A]"
                                >
                                  <Phone className="h-3 w-3" />
                                  {booking.customer_phone}
                                </a>
                                {booking.player_count && (
                                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#A7B1BC] ml-3">
                                    <Users className="h-3 w-3" />
                                    {booking.player_count}
                                  </div>
                                )}
                              </td>

                              <td className="px-4 py-3.5 align-top">
                                <div className="font-semibold text-[#F5F5F5]">
                                  {booking.turf_name}
                                </div>
                                <div className="mt-1 text-xs font-medium text-[#F5F5F5]">
                                  {booking.booking_date}
                                </div>
                                <div className="mt-0.5 text-xs text-[#A7B1BC]">
                                  {booking.start_time} – {booking.end_time} (
                                  {booking.playing_duration_label})
                                </div>
                                {booking.extension_status === "pending" &&
                                  booking.extension_minutes && (
                                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-sm bg-sky-400/15 px-2 py-0.5 text-[11px] font-bold text-sky-300 ring-1 ring-sky-400/35">
                                      Ext: +{booking.extension_minutes / 60}h →{" "}
                                      {booking.extension_end_time} (+₹
                                      {booking.extension_charge ?? 0})
                                    </div>
                                  )}
                              </td>

                              <td className="px-4 py-3.5 align-top">
                                <div className="font-display text-lg font-extrabold text-[#D4FF3A]">
                                  {booking.booking_source === "admin_block"
                                    ? "Blocked"
                                    : booking.estimated_total !== null
                                    ? `₹${booking.estimated_total}`
                                    : "TBD"}
                                </div>
                                <div className="text-[11px] uppercase tracking-wider text-[#A7B1BC]">
                                  {booking.booking_source === "admin_block"
                                    ? "Admin Slot Hold"
                                    : `${booking.pricing_tier}${
                                        booking.hourly_rate
                                          ? ` • ₹${booking.hourly_rate}/hr`
                                          : ""
                                      }`}
                                </div>
                                {booking.booking_source === "online" &&
                                  typeof booking.advance_amount === "number" &&
                                  booking.advance_amount > 0 && (
                                    <div className="mt-0.5 text-[10px] text-[#A7B1BC] tabular-nums">
                                      10% Adv: ₹{booking.advance_amount} • Bal: ₹
                                      {booking.remaining_amount ?? 0}
                                    </div>
                                  )}
                                {booking.applied_offer && (
                                  <span className="mt-1 inline-flex items-center gap-1 rounded-sm bg-[#D4FF3A]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#D4FF3A]">
                                    <Sparkles className="h-3 w-3" />
                                    Morning Special
                                  </span>
                                )}
                              </td>

                              <td className="px-4 py-3.5 align-top text-xs">
                                {booking.status === "pending" &&
                                  confirmedConflict && (
                                    <div className="mb-1 inline-flex items-center gap-1 rounded-sm bg-rose-500/15 px-2 py-1 text-[11px] font-semibold text-rose-300 ring-1 ring-rose-500/40">
                                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                      Slot locked by #{confirmedConflict.reference_id}
                                    </div>
                                  )}
                                {booking.status === "pending" &&
                                  !confirmedConflict &&
                                  competingPendingCount > 0 && (
                                    <div className="mb-1 inline-flex items-center gap-1 rounded-sm bg-amber-400/15 px-2 py-1 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-400/30">
                                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                      {competingPendingCount} competing pending{" "}
                                      {competingPendingCount === 1
                                        ? "request"
                                        : "requests"}
                                    </div>
                                  )}
                                  {booking.special_requests && (
                                    <p className="line-clamp-2 max-w-xs text-[#A7B1BC]">
                                      &ldquo;{booking.special_requests}&rdquo;
                                    </p>
                                  )}
                                  {booking.cancellation_reason && (
                                    <p className="mt-1 line-clamp-2 max-w-xs text-xs text-amber-300">
                                      Cancel Reason: {booking.cancellation_reason}
                                    </p>
                                  )}
                                  {booking.admin_notes && (
                                    <p className="mt-1 line-clamp-2 max-w-xs text-xs text-amber-200/90">
                                      Admin: {booking.admin_notes}
                                    </p>
                                  )}
                              </td>

                              <td className="px-4 py-3.5 align-top text-right">
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  {booking.status === "pending" && (
                                    <button
                                      type="button"
                                      disabled={
                                        isMutating || Boolean(confirmedConflict)
                                      }
                                      onClick={() => handleConfirmBooking(booking)}
                                      className="inline-flex items-center gap-1 rounded-sm bg-[#D4FF3A] px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Confirm
                                    </button>
                                  )}

                                  {booking.status === "cancellation_requested" && (
                                    <button
                                      type="button"
                                      disabled={isMutating}
                                      onClick={() =>
                                        handleApproveCancellation(booking)
                                      }
                                      className="inline-flex items-center gap-1 rounded-sm bg-amber-400 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-40"
                                    >
                                      Approve Cancel
                                    </button>
                                  )}

                                  {booking.extension_status === "pending" && (
                                    <button
                                      type="button"
                                      disabled={isMutating}
                                      onClick={() =>
                                        handleApproveExtension(booking)
                                      }
                                      className="inline-flex items-center gap-1 rounded-sm bg-sky-400 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-40"
                                    >
                                      Approve Ext
                                    </button>
                                  )}

                                  <a
                                    href={quickWaUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Contact / Notify Customer on WhatsApp"
                                    className="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 py-1.5 text-xs font-semibold text-[#F5F5F5] transition hover:border-[#D4FF3A]/50 hover:text-[#D4FF3A]"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    WhatsApp
                                  </a>

                                  <button
                                    type="button"
                                    onClick={() => openDetailModal(booking)}
                                    className="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#0D0D0D] px-2.5 py-1.5 text-xs font-semibold text-[#F5F5F5] transition hover:border-white/40"
                                  >
                                    Manage
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Cards */}
                <div className="space-y-3 lg:hidden">
                  {filteredBookings.map((booking) => {
                    const { confirmedConflict, competingPendingCount } =
                      getConflictInfo(booking);
                    return (
                      <div
                        key={booking.id}
                        className="rounded-sm border border-white/10 bg-[#262626] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-xs font-bold text-[#A7B1BC]">
                              #{booking.reference_id}
                            </div>
                            <h3 className="mt-0.5 font-semibold text-[#F5F5F5]">
                              {booking.customer_name}
                            </h3>
                            <p className="text-xs text-[#A7B1BC]">
                              {booking.customer_phone}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <StatusBadge status={booking.status} />
                            <SourceBadge source={booking.booking_source} />
                            {booking.extension_status === "pending" && (
                              <span className="inline-flex items-center rounded-sm bg-sky-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300 ring-1 ring-sky-400/40">
                                Ext Req
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-sm bg-[#0D0D0D] p-3 text-xs">
                          <div>
                            <span className="text-[#A7B1BC]">Turf</span>
                            <p className="font-semibold text-[#F5F5F5]">
                              {booking.turf_name}
                            </p>
                          </div>
                          <div>
                            <span className="text-[#A7B1BC]">Total</span>
                            <p className="font-bold text-[#D4FF3A]">
                              ₹{booking.estimated_total ?? 0}
                            </p>
                          </div>
                          <div className="col-span-2">
                            <span className="text-[#A7B1BC]">Slot</span>
                            <p className="font-semibold text-[#F5F5F5]">
                              {booking.booking_date} • {booking.start_time} –{" "}
                              {booking.end_time} ({booking.playing_duration_label})
                            </p>
                          </div>
                        </div>

                        {booking.status === "pending" && confirmedConflict && (
                          <div className="flex items-center gap-1.5 rounded-sm bg-rose-500/15 px-2.5 py-1.5 text-xs text-rose-300">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Overlaps confirmed #{confirmedConflict.reference_id}
                          </div>
                        )}
                        {booking.status === "pending" &&
                          !confirmedConflict &&
                          competingPendingCount > 0 && (
                            <div className="flex items-center gap-1.5 rounded-sm bg-amber-400/15 px-2.5 py-1.5 text-xs text-amber-300">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {competingPendingCount} competing pending requests
                            </div>
                          )}

                        <div className="flex flex-wrap items-center gap-2">
                          {booking.status === "pending" && (
                            <button
                              type="button"
                              disabled={isMutating || Boolean(confirmedConflict)}
                              onClick={() => handleConfirmBooking(booking)}
                              className="flex-1 rounded-sm bg-[#D4FF3A] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] disabled:opacity-40"
                            >
                              Confirm Booking
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openDetailModal(booking)}
                            className="flex-1 rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
                          >
                            Manage / Details
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 2: SCHEDULE VIEW */}
        {activeTab === "schedule" && (
          <section className="space-y-4">
            <div className="flex flex-col gap-3 rounded-sm border border-white/10 bg-[#262626] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#F5F5F5]">
                  Daily Pitch Schedule
                </h2>
                <p className="text-xs text-[#A7B1BC]">
                  Confirmed bookings lock public slot availability. Pending requests are shown for review.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Schedule date"
                  value={effectiveScheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-xs font-semibold text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                />
                {availableScheduleDates.slice(0, 5).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setScheduleDate(d)}
                    className={`rounded-sm px-2.5 py-1.5 text-xs font-semibold transition ${effectiveScheduleDate === d
                      ? "bg-[#D4FF3A] text-[#111111]"
                      : "border border-white/10 bg-[#0D0D0D] text-[#A7B1BC] hover:text-white"
                      }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {!effectiveScheduleDate ? (
              <div className="rounded-sm border border-white/10 bg-[#262626] p-8 text-center text-sm text-[#A7B1BC]">
                Select a date above to inspect hourly turf availability and pending requests.
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                {siteConfig.turfs.map((turf) => (
                  <div
                    key={turf.id}
                    className="rounded-sm border border-white/10 bg-[#262626] overflow-hidden"
                  >
                    <div className="border-b border-white/10 bg-[#0D0D0D] px-4 py-3 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4FF3A]">
                          {turf.code}
                        </span>
                        <h3 className="font-display text-lg font-bold uppercase text-[#F5F5F5]">
                          {turf.name}
                        </h3>
                      </div>
                      <span className="text-xs text-[#A7B1BC]">
                        {effectiveScheduleDate}
                      </span>
                    </div>

                    <div className="divide-y divide-white/10">
                      {scheduleMinuteSlots.map((slotMin) => {
                        const key = `${turf.id}::${effectiveScheduleDate}::${slotMin}`;
                        const confirmed = slotOccupancyMap.confirmedMap.get(key);
                        const pendings =
                          slotOccupancyMap.pendingMap.get(key) ?? [];

                        return (
                          <div
                            key={slotMin}
                            className="flex items-start justify-between gap-3 px-4 py-2 text-xs"
                          >
                            <div className="w-24 shrink-0 pt-0.5 font-mono font-semibold text-[#A7B1BC]">
                              {formatTime12FromMinutes(slotMin)}
                            </div>

                            <div className="flex-1 space-y-1.5">
                              {confirmed ? (
                                <button
                                  type="button"
                                  onClick={() => openDetailModal(confirmed)}
                                  className="flex w-full items-center justify-between rounded-sm border border-[#D4FF3A]/40 bg-[#D4FF3A]/10 px-3 py-1.5 text-left transition hover:bg-[#D4FF3A]/20"
                                >
                                  <div>
                                    <span
                                      className={`font-bold ${
                                        confirmed.booking_source === "admin_block"
                                          ? "text-[#F5F5F5]"
                                          : confirmed.booking_source === "offline"
                                          ? "text-sky-300"
                                          : "text-[#D4FF3A]"
                                      }`}
                                    >
                                      {confirmed.booking_source === "admin_block"
                                        ? `BLOCKED #${confirmed.reference_id}`
                                        : confirmed.booking_source === "offline"
                                        ? `OFFLINE #${confirmed.reference_id}`
                                        : `CONFIRMED #${confirmed.reference_id}`}
                                    </span>
                                    <span className="ml-2 text-[#F5F5F5]">
                                      {confirmed.customer_name}
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-[#A7B1BC]">
                                    {confirmed.playing_duration_label}
                                  </span>
                                </button>
                              ) : pendings.length === 0 ? (
                                <span className="inline-block py-1 text-[#A7B1BC]/60">
                                  Available
                                </span>
                              ) : null}

                              {pendings.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => openDetailModal(p)}
                                  className="flex w-full items-center justify-between rounded-sm border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-left transition hover:bg-amber-400/20"
                                >
                                  <div>
                                    <span className="font-bold text-amber-300">
                                      {p.status === "reserved"
                                        ? `10m HOLD #${p.reference_id}`
                                        : `PENDING #${p.reference_id}`}
                                    </span>
                                    <span className="ml-2 text-[#F5F5F5]">
                                      {p.customer_name}
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-amber-200/80">
                                    {p.status === "reserved" ? "Hold" : "Review"}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2B: OFFLINE BOOKING & SLOT BLOCKING */}
        {activeTab === "offline" && (
          <AdminOfflineBookingPanel
            bookings={bookings}
            siteConfig={siteConfig}
            onBookingCreated={(created, msg) => {
              setBookings((prev) => [created, ...prev]);
              setFeedbackBanner({ type: "success", text: msg });
            }}
            onSelectBooking={(b) => openDetailModal(b)}
            onError={(err) => setFeedbackBanner({ type: "error", text: err })}
          />
        )}

        {/* TAB 3: OFFERS MANAGEMENT */}
        {activeTab === "offers" && (
          <AdminOffersSection
            siteConfig={siteConfig}
            onConfigUpdated={(nextCfg, msg) => {
              setSiteConfig(nextCfg);
              setFeedbackBanner({ type: "success", text: msg });
            }}
            onError={(err) => setFeedbackBanner({ type: "error", text: err })}
          />
        )}

        {/* TAB 4: TURF PRICING MANAGEMENT */}
        {activeTab === "pricing" && (
          <AdminTurfPricingSection
            siteConfig={siteConfig}
            onConfigUpdated={(nextCfg, msg) => {
              setSiteConfig(nextCfg);
              setFeedbackBanner({ type: "success", text: msg });
            }}
            onError={(err) => setFeedbackBanner({ type: "error", text: err })}
          />
        )}

        {/* TAB 5: WEBSITE CONTENT MANAGEMENT */}
        {activeTab === "content" && (
          <AdminWebsiteContentSection
            siteConfig={siteConfig}
            onConfigUpdated={(nextCfg, msg) => {
              setSiteConfig(nextCfg);
              setFeedbackBanner({ type: "success", text: msg });
            }}
            onError={(err) => setFeedbackBanner({ type: "error", text: err })}
          />
        )}

        {/* TAB 6: GALLERY MANAGEMENT */}
        {activeTab === "gallery" && (
          <AdminGallerySection
            siteConfig={siteConfig}
            onConfigUpdated={(nextCfg, msg) => {
              setSiteConfig(nextCfg);
              setFeedbackBanner({ type: "success", text: msg });
            }}
            onError={(err) => setFeedbackBanner({ type: "error", text: err })}
          />
        )}

        {/* TAB 7: WEBSITE SETTINGS */}
        {activeTab === "settings" && (
          <AdminWebsiteSettingsSection
            siteConfig={siteConfig}
            onConfigUpdated={(nextCfg, msg) => {
              setSiteConfig(nextCfg);
              setFeedbackBanner({ type: "success", text: msg });
            }}
            onError={(err) => setFeedbackBanner({ type: "error", text: err })}
          />
        )}
      </main>

      {/* DETAIL / ACTION MODAL */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-booking-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm border border-white/15 bg-[#161616] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-[#D4FF3A]">
                    #{selectedBooking.reference_id}
                  </span>
                  <StatusBadge status={selectedBooking.status} />
                  <SourceBadge source={selectedBooking.booking_source} />
                  <PaymentBadge status={selectedBooking.payment_status} />
                </div>
                <h2
                  id="admin-booking-modal-title"
                  className="mt-1.5 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]"
                >
                  {selectedBooking.customer_name}
                </h2>
                <p className="text-xs text-[#A7B1BC]">
                  Submitted: {formatTimestamp(selectedBooking.created_at)}
                  {selectedBooking.confirmed_at
                    ? ` • Confirmed: ${formatTimestamp(selectedBooking.confirmed_at)}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close booking details"
                className="rounded-sm border border-white/10 p-1.5 text-[#A7B1BC] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Conflict Alert inside Modal */}
            {selectedBooking.status === "pending" &&
              selectedConflicts?.confirmedConflict && (
                <div className="rounded-sm border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  <div>
                    <p className="font-bold uppercase tracking-wider text-rose-300">
                      Confirmed Slot Conflict
                    </p>
                    <p className="mt-1">
                      This request overlaps confirmed booking #
                      {selectedConflicts.confirmedConflict.reference_id} (
                      {selectedConflicts.confirmedConflict.customer_name}). Reject or reschedule this request before confirming.
                    </p>
                  </div>
                </div>
              )}

            {selectedBooking.status === "pending" &&
              !selectedConflicts?.confirmedConflict &&
              (selectedConflicts?.competingPendingCount ?? 0) > 0 && (
                <div className="rounded-sm border border-amber-400/35 bg-amber-400/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                  <div>
                    <p className="font-bold uppercase tracking-wider text-amber-300">
                      Competing Pending Requests
                    </p>
                    <p className="mt-1">
                      There {selectedConflicts?.competingPendingCount === 1 ? "is" : "are"}{" "}
                      {selectedConflicts?.competingPendingCount} other pending request(s) for overlapping hours. Confirming this booking will lock the slot.
                    </p>
                  </div>
                </div>
              )}

            {/* Structured Fields Grid */}
            <div className="grid gap-3 rounded-sm border border-white/10 bg-[#0D0D0D] p-4 sm:grid-cols-2 text-xs">
              <div>
                <span className="text-[#A7B1BC]">Customer Phone</span>
                <p className="mt-0.5 font-semibold text-[#F5F5F5]">
                  {selectedBooking.customer_phone}
                </p>
              </div>
              <div>
                <span className="text-[#A7B1BC]">Players</span>
                <p className="mt-0.5 font-semibold text-[#F5F5F5]">
                  {selectedBooking.player_count || "Not specified"}
                </p>
              </div>
              <div>
                <span className="text-[#A7B1BC]">Turf</span>
                <p className="mt-0.5 font-semibold text-[#F5F5F5]">
                  {selectedBooking.turf_name}
                </p>
              </div>
              <div>
                <span className="text-[#A7B1BC]">Date & Time</span>
                <p className="mt-0.5 font-semibold text-[#F5F5F5]">
                  {selectedBooking.booking_date} • {selectedBooking.start_time} –{" "}
                  {selectedBooking.end_time}
                </p>
              </div>
              <div>
                <span className="text-[#A7B1BC]">Playing Duration</span>
                <p className="mt-0.5 font-semibold text-[#F5F5F5]">
                  {selectedBooking.playing_duration_label}
                </p>
              </div>
              <div>
                <span className="text-[#A7B1BC]">Rate &amp; Payment Split</span>
                <p className="mt-0.5 font-bold text-[#D4FF3A]">
                  {selectedBooking.booking_source === "admin_block"
                    ? "₹0 (Blocked by Admin)"
                    : selectedBooking.estimated_total !== null
                    ? `₹${selectedBooking.estimated_total}`
                    : "TBD"}{" "}
                  <span className="font-normal text-[#A7B1BC]">
                    ({selectedBooking.pricing_tier}
                    {selectedBooking.hourly_rate
                      ? ` • ₹${selectedBooking.hourly_rate}/hr`
                      : ""}
                    )
                  </span>
                </p>
                {selectedBooking.booking_source !== "admin_block" && (
                  <p className="mt-0.5 text-[11px] text-[#A7B1BC] tabular-nums">
                    Payment: {selectedBooking.payment_status ?? "unpaid"} • 10%
                    Advance: ₹{selectedBooking.advance_amount ?? 0} • Venue Bal:
                    ₹{selectedBooking.remaining_amount ?? 0}
                    {selectedBooking.payment_reference
                      ? ` • Ref: ${selectedBooking.payment_reference}`
                      : ""}
                  </p>
                )}
              </div>
              {selectedBooking.applied_offer && (
                <div className="sm:col-span-2">
                  <span className="text-[#A7B1BC]">Applied Offer</span>
                  <p className="mt-0.5 font-semibold text-[#D4FF3A]">
                    {selectedBooking.applied_offer}
                  </p>
                </div>
              )}
              {selectedBooking.special_requests && (
                <div className="sm:col-span-2">
                  <span className="text-[#A7B1BC]">Customer Special Requests</span>
                  <p className="mt-0.5 text-[#F5F5F5]">
                    {selectedBooking.special_requests}
                  </p>
                </div>
              )}
            </div>

            {/* Admin Note Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="admin-action-note"
                className="block text-xs font-semibold uppercase tracking-wider text-[#A7B1BC]"
              >
                Admin Note / Reason (included on Reject / Cancel)
              </label>
              <input
                id="admin-action-note"
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Optional note for customer or internal audit..."
                className="w-full rounded-sm border border-white/15 bg-[#0D0D0D] px-3 py-2 text-xs text-[#F5F5F5] placeholder:text-[#A7B1BC]/50 focus:border-[#D4FF3A] focus:outline-none"
              />
            </div>

            {/* Reschedule Drawer */}
            {isRescheduleOpen && (
              <div className="space-y-3 rounded-sm border border-[#D4FF3A]/30 bg-[#0D0D0D] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#D4FF3A]">
                    Reschedule Slot & Recalculate Quote
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsRescheduleOpen(false)}
                    className="text-xs text-[#A7B1BC] hover:text-white"
                  >
                    Cancel Edit
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] uppercase text-[#A7B1BC] mb-1">
                      Turf
                    </label>
                    <select
                      value={rescheduleTurfId}
                      onChange={(e) =>
                        setRescheduleTurfId(e.target.value as TurfId)
                      }
                      className="w-full rounded-sm border border-white/15 bg-[#262626] px-2.5 py-2 text-xs text-[#F5F5F5]"
                    >
                      {siteConfig.turfs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase text-[#A7B1BC] mb-1">
                      Booking Date
                    </label>
                    <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="w-full rounded-sm border border-white/15 bg-[#262626] px-2.5 py-2 text-xs text-[#F5F5F5]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase text-[#A7B1BC] mb-1">
                      Start Time (30-Min Slots)
                    </label>
                    <select
                      value={rescheduleStartMinute}
                      onChange={(e) =>
                        setRescheduleStartMinute(Number(e.target.value))
                      }
                      className="w-full rounded-sm border border-white/15 bg-[#262626] px-2.5 py-2 text-xs text-[#F5F5F5]"
                    >
                      {scheduleMinuteSlots.map((slotMin) => (
                        <option key={slotMin} value={slotMin}>
                          {formatTime12FromMinutes(slotMin)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase text-[#A7B1BC] mb-1">
                      Selected Duration
                    </label>
                    <select
                      value={rescheduleDuration}
                      onChange={(e) =>
                        setRescheduleDuration(Number(e.target.value))
                      }
                      className="w-full rounded-sm border border-white/15 bg-[#262626] px-2.5 py-2 text-xs text-[#F5F5F5]"
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {rescheduleQuote && (
                  <div className="rounded-sm bg-[#262626] p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[#A7B1BC]">New Slot: </span>
                      <span className="font-semibold text-[#F5F5F5]">
                        {formatTime12FromMinutes(rescheduleStartMinute)} –{" "}
                        {rescheduleQuote.endTimeFormatted} (
                        {rescheduleQuote.effectivePlayingLabel})
                      </span>
                      {!rescheduleQuote.isValidSlotWindow && (
                        <span className="ml-2 font-semibold text-rose-400">
                          Exceeds 12:00 AM closing time
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-[#D4FF3A]">
                      Est. Total: ₹{rescheduleQuote.estimatedTotal}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    isMutating ||
                    !rescheduleQuote?.isValidSlotWindow ||
                    !rescheduleDate
                  }
                  onClick={() => handleRescheduleSubmit(selectedBooking)}
                  className="w-full rounded-sm bg-[#D4FF3A] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:opacity-40"
                >
                  {isMutating ? "Saving..." : "Save Rescheduled Slot"}
                </button>
              </div>
            )}

            {selectedBooking.status === "cancellation_requested" && (
              <div className="mb-5 rounded-sm border border-amber-400/40 bg-amber-400/10 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold uppercase tracking-wider text-amber-300">
                    Cancellation Request Awaiting Decision
                  </span>
                  {selectedBooking.cancellation_requested_at && (
                    <span className="text-[11px] text-amber-200/80">
                      Requested: {formatTimestamp(selectedBooking.cancellation_requested_at)}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[#F5F5F5]">
                  Slots remain locked until you approve cancellation. Approving
                  releases all reserved slots immediately; rejecting restores
                  Confirmed status.
                </p>
                {selectedBooking.cancellation_reason && (
                  <p className="mt-1.5 text-amber-200">
                    Customer Reason: &ldquo;{selectedBooking.cancellation_reason}&rdquo;
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleApproveCancellation(selectedBooking)}
                    className="rounded-sm bg-amber-400 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:brightness-95 disabled:opacity-40"
                  >
                    Approve Cancellation &amp; Release Slots
                  </button>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleRejectCancellation(selectedBooking)}
                    className="rounded-sm border border-white/20 bg-[#262626] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5] hover:border-[#D4FF3A] disabled:opacity-40"
                  >
                    Reject Cancellation (Keep Confirmed)
                  </button>
                </div>
              </div>
            )}

            {selectedBooking.extension_status === "pending" &&
              selectedBooking.extension_minutes && (
                <div className="mb-5 rounded-sm border border-sky-400/40 bg-sky-500/10 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-sky-300">
                      Extension Request Awaiting Decision
                    </span>
                    {selectedBooking.extension_requested_at && (
                      <span className="text-[11px] text-sky-200/80">
                        Requested: {formatTimestamp(selectedBooking.extension_requested_at)}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-sm bg-[#0D0D0D] p-3 border border-white/10">
                    <div>
                      <span className="text-[10px] uppercase text-[#A7B1BC] block">
                        Original Booking
                      </span>
                      <span className="font-semibold text-[#F5F5F5]">
                        {selectedBooking.start_time} – {selectedBooking.end_time} (
                        {selectedBooking.playing_duration_label})
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[#A7B1BC] block">
                        Requested Extension
                      </span>
                      <span className="font-bold text-sky-300">
                        +{selectedBooking.extension_minutes / 60} Hr(s) → Ends{" "}
                        {selectedBooking.extension_end_time}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[#A7B1BC] block">
                        Additional / Updated Total
                      </span>
                      <span className="font-bold text-[#D4FF3A]">
                        +₹{selectedBooking.extension_charge ?? 0} → ₹
                        {Number(selectedBooking.estimated_total ?? 0) +
                          Number(selectedBooking.extension_charge ?? 0)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleApproveExtension(selectedBooking)}
                      className="rounded-sm bg-[#D4FF3A] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:brightness-95 disabled:opacity-40"
                    >
                      Approve Extension
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleRejectExtension(selectedBooking)}
                      className="rounded-sm border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-rose-200 hover:bg-rose-500/25 disabled:opacity-40"
                    >
                      Reject Extension
                    </button>
                  </div>
                </div>
              )}

            {/* Audit History */}
            <div className="mb-5 rounded-sm border border-white/10 bg-[#0D0D0D] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#A7B1BC]">
                  Audit History
                </span>
                {auditLogsLoading && (
                  <span className="text-[11px] text-[#D4FF3A]">
                    Loading...
                  </span>
                )}
              </div>
              {selectedAuditLogs.length === 0 ? (
                <p className="text-xs text-[#A7B1BC]">
                  {auditLogsLoading
                    ? "Fetching change log..."
                    : "No audit records loaded for this booking."}
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {selectedAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-sm border border-white/10 bg-[#141414] px-2.5 py-1.5 text-[11px] flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold uppercase text-[#D4FF3A] mr-1.5">
                          [{log.actor_type}]
                        </span>
                        <span className="text-[#F5F5F5]">{log.summary}</span>
                      </div>
                      <span className="text-[10px] text-[#A7B1BC] shrink-0">
                        {formatTimestamp(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons Row */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
              {selectedBooking.status === "pending" && (
                <button
                  type="button"
                  disabled={
                    isMutating || Boolean(selectedConflicts?.confirmedConflict)
                  }
                  onClick={() => handleConfirmBooking(selectedBooking)}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[#D4FF3A] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Booking
                </button>
              )}

              {selectedBooking.status === "pending" && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => handleRejectBooking(selectedBooking)}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-40"
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </button>
              )}

              {(selectedBooking.status === "reserved" ||
                selectedBooking.status === "pending" ||
                selectedBooking.status === "confirmed") && (
                  <>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleCancelBooking(selectedBooking)}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 bg-[#262626] px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F5F5F5] transition hover:bg-white/10 disabled:opacity-40"
                    >
                      {selectedBooking.booking_source === "admin_block"
                        ? "Unblock Slot"
                        : selectedBooking.booking_source === "offline"
                        ? "Cancel Offline Booking"
                        : selectedBooking.status === "reserved"
                        ? "Release Hold"
                        : "Cancel Booking"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsRescheduleOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 bg-[#262626] px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F5F5F5] transition hover:border-[#D4FF3A]/50 hover:text-[#D4FF3A]"
                    >
                      <CalendarClock className="h-4 w-4" />
                      Reschedule
                    </button>
                  </>
                )}

              <a
                href={buildAdminStatusWhatsAppUrl({
                  customerPhone: selectedBooking.customer_phone,
                  customerName: selectedBooking.customer_name,
                  referenceId: selectedBooking.reference_id,
                  turfName: selectedBooking.turf_name,
                  bookingDate: selectedBooking.booking_date,
                  startTime: selectedBooking.start_time,
                  endTime: selectedBooking.end_time,
                  playingDuration: selectedBooking.playing_duration_label,
                  estimatedTotal: selectedBooking.estimated_total,
                  action:
                    selectedBooking.status === "pending" ||
                    selectedBooking.status === "cancellation_requested" ||
                    selectedBooking.status === "reserved" ||
                    selectedBooking.status === "expired"
                      ? "contact"
                      : selectedBooking.status,
                  note: actionReason || selectedBooking.admin_notes,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto inline-flex items-center gap-1.5 rounded-sm border border-[#D4FF3A]/40 bg-[#D4FF3A]/10 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#D4FF3A] transition hover:bg-[#D4FF3A]/20"
              >
                <MessageCircle className="h-4 w-4" />
                Notify via WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
