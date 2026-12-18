"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Hourglass,
  MapPin,
  MessageCircle,
  Phone,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import type { ManagedBookingPayload } from "@/lib/bookings/manage";
import { formatDurationLabel } from "@/lib/config/pricing";
import {
  buildCustomerCancellationRequestWhatsAppUrl,
  buildCustomerExtensionRequestWhatsAppUrl,
} from "@/lib/whatsapp/managementLinks";
import type { BookingWorkflowStatus, ExtensionRequestStatus } from "@/types/domain";

interface ManageBookingClientProps {
  token: string;
  initialPayload: ManagedBookingPayload;
}

function getStatusBadge(status: BookingWorkflowStatus) {
  switch (status) {
    case "reserved":
      return {
        label: "10-Min Hold (Awaiting 10% Payment)",
        className:
          "bg-amber-400/20 text-amber-300 border border-amber-400/40",
      };
    case "expired":
      return {
        label: "Reservation Expired",
        className: "bg-white/10 text-[#A3A3A3] border border-white/20",
      };
    case "confirmed":
      return {
        label: "Confirmed",
        className:
          "bg-[#D4FF3A] text-[#111111] border border-[#D4FF3A]",
      };
    case "cancellation_requested":
      return {
        label: "Cancellation Requested",
        className:
          "bg-amber-400/20 text-amber-300 border border-amber-400/40",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        className: "bg-white/10 text-[#A3A3A3] border border-white/20",
      };
    case "rejected":
      return {
        label: "Rejected",
        className: "bg-red-500/20 text-red-300 border border-red-400/40",
      };
    case "pending":
    default:
      return {
        label: "Pending Review",
        className:
          "bg-amber-400/15 text-amber-300 border border-amber-400/35",
      };
  }
}

function getExtensionBadge(extStatus: ExtensionRequestStatus) {
  switch (extStatus) {
    case "pending":
      return {
        label: "Extension Pending Approval",
        className:
          "bg-sky-400/15 text-sky-300 border border-sky-400/35",
      };
    case "approved":
      return {
        label: "Extension Approved",
        className:
          "bg-[#D4FF3A]/15 text-[#D4FF3A] border border-[#D4FF3A]/40",
      };
    case "rejected":
      return {
        label: "Extension Declined",
        className: "bg-red-500/15 text-red-300 border border-red-400/30",
      };
    default:
      return null;
  }
}

function formatReadableDate(dateIso: string): string {
  const parts = dateIso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateIso;
  const dateObj = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dateObj);
}

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ManageBookingClient({
  token,
  initialPayload,
}: ManageBookingClientProps) {
  const [payload, setPayload] = useState<ManagedBookingPayload>(initialPayload);
  const [selectedExtMinutes, setSelectedExtMinutes] = useState<60 | 120>(60);
  const [cancelReason, setCancelReason] = useState<string>("");
  const [confirmCancelOpen, setConfirmCancelOpen] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
    whatsappUrl?: string;
    whatsappLabel?: string;
  } | null>(null);

  const { booking, auditLogs, extensionOptions } = payload;
  const statusMeta = getStatusBadge(booking.status);
  const extMeta = getExtensionBadge(booking.extension_status);

  const chosenExtOption =
    extensionOptions.find((o) => o.additionalMinutes === selectedExtMinutes) ??
    extensionOptions[0];

  const handleRefresh = async () => {
    setBusyAction("refresh");
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/manage/${token}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        payload?: ManagedBookingPayload;
        error?: string;
      };
      if (res.ok && json.ok && json.payload) {
        setPayload(json.payload);
      } else {
        setFeedback({
          type: "error",
          text: json.error || "Unable to refresh booking status.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while refreshing booking details.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelPending = async () => {
    setBusyAction("cancel_pending");
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/manage/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel_pending",
          reason: cancelReason.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        payload?: ManagedBookingPayload;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.payload) {
        setFeedback({
          type: "error",
          text: json.error || "Unable to cancel pending booking.",
        });
        return;
      }
      setPayload(json.payload);
      setConfirmCancelOpen(false);
      setCancelReason("");
      setFeedback({
        type: "success",
        text: "Your pending booking request has been cancelled and its slots have been released immediately.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while cancelling your booking.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestCancellation = async () => {
    setBusyAction("request_cancellation");
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/manage/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_cancellation",
          reason: cancelReason.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        payload?: ManagedBookingPayload;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.payload) {
        setFeedback({
          type: "error",
          text: json.error || "Unable to submit cancellation request.",
        });
        return;
      }

      const updatedBooking = json.payload.booking;
      const waUrl = buildCustomerCancellationRequestWhatsAppUrl({
        referenceId: updatedBooking.reference_id,
        customerName: updatedBooking.customer_name,
        customerPhone: updatedBooking.customer_phone,
        turfName: updatedBooking.turf_name,
        bookingDate: formatReadableDate(updatedBooking.booking_date),
        startTime: updatedBooking.start_time,
        endTime: updatedBooking.end_time,
        reason: updatedBooking.cancellation_reason,
        targetWhatsappNumber: json.payload.whatsappNumber,
      });

      setPayload(json.payload);
      setConfirmCancelOpen(false);
      setCancelReason("");
      setFeedback({
        type: "success",
        text: "Cancellation request submitted. Your confirmed slots remain held until Nexgen Admin approves the cancellation. Tap below to send the details manually via WhatsApp.",
        whatsappUrl: waUrl,
        whatsappLabel: "Notify Admin on WhatsApp",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while submitting cancellation request.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRequestExtension = async () => {
    if (!chosenExtOption || !chosenExtOption.available) return;
    setBusyAction("request_extension");
    setFeedback(null);

    try {
      const res = await fetch(`/api/bookings/manage/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_extension",
          extensionMinutes: chosenExtOption.additionalMinutes,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        payload?: ManagedBookingPayload;
        conflict?: boolean;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.payload) {
        setFeedback({
          type: "error",
          text: json.error || "Unable to submit extension request.",
        });
        if (json.conflict) {
          await handleRefresh();
        }
        return;
      }

      const updated = json.payload.booking;
      const extMinutesLabel = formatDurationLabel(
        updated.extension_minutes ?? chosenExtOption.additionalMinutes
      );
      const extCharge = Number(
        updated.extension_charge ?? chosenExtOption.additionalCharge
      );
      const updatedTotal = Number(updated.estimated_total ?? 0) + extCharge;

      const waUrl = buildCustomerExtensionRequestWhatsAppUrl({
        referenceId: updated.reference_id,
        customerName: updated.customer_name,
        customerPhone: updated.customer_phone,
        turfName: updated.turf_name,
        bookingDate: formatReadableDate(updated.booking_date),
        originalStartTime: updated.start_time,
        originalEndTime: updated.end_time,
        extensionDurationLabel: extMinutesLabel,
        proposedEndTime:
          updated.extension_end_time ?? chosenExtOption.proposedEndTime,
        additionalCharge: extCharge,
        newTotal: updatedTotal,
        targetWhatsappNumber: json.payload.whatsappNumber,
      });

      setPayload(json.payload);
      setFeedback({
        type: "success",
        text: "Extension request submitted and extension slots temporarily held pending admin approval. Original booking remains unchanged until approved. Tap below to send the extension details manually on WhatsApp.",
        whatsappUrl: waUrl,
        whatsappLabel: "Send Extension Request on WhatsApp",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while requesting booking extension.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const pendingExtensionWaUrl =
    booking.extension_status === "pending" && booking.extension_minutes
      ? buildCustomerExtensionRequestWhatsAppUrl({
          referenceId: booking.reference_id,
          customerName: booking.customer_name,
          customerPhone: booking.customer_phone,
          turfName: booking.turf_name,
          bookingDate: formatReadableDate(booking.booking_date),
          originalStartTime: booking.start_time,
          originalEndTime: booking.end_time,
          extensionDurationLabel: formatDurationLabel(booking.extension_minutes),
          proposedEndTime: booking.extension_end_time || booking.end_time,
          additionalCharge: Number(booking.extension_charge ?? 0),
          newTotal:
            Number(booking.estimated_total ?? 0) +
            Number(booking.extension_charge ?? 0),
          targetWhatsappNumber: payload.whatsappNumber,
        })
      : null;

  const cancellationWaUrl =
    booking.status === "cancellation_requested"
      ? buildCustomerCancellationRequestWhatsAppUrl({
          referenceId: booking.reference_id,
          customerName: booking.customer_name,
          customerPhone: booking.customer_phone,
          turfName: booking.turf_name,
          bookingDate: formatReadableDate(booking.booking_date),
          startTime: booking.start_time,
          endTime: booking.end_time,
          reason: booking.cancellation_reason,
          targetWhatsappNumber: payload.whatsappNumber,
        })
      : null;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased pb-16 selection:bg-[#D4FF3A] selection:text-[#111111]">
      <header className="sticky top-0 z-40 border-b border-white/12 bg-[#0D0D0D]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4 min-w-0">
            <NexgenLogo size="md" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#141414] px-3 py-2 text-xs font-semibold text-[#A3A3A3] hover:border-[#D4FF3A] hover:text-[#D4FF3A] transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  busyAction === "refresh" ? "animate-spin text-[#D4FF3A]" : ""
                }`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              href="/booking"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#262626] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Book Another</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 space-y-8">
        {/* Top Heading + Reference */}
        <section className="rounded-xl border border-white/12 bg-[#141414] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#D4FF3A]">
                Private Booking Management
              </p>
              <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
                Booking #{booking.reference_id}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${statusMeta.className}`}
              >
                {booking.status === "confirmed" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : booking.status === "cancelled" ||
                  booking.status === "rejected" ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <Hourglass className="h-3.5 w-3.5" />
                )}
                <span>{statusMeta.label}</span>
              </span>

              {extMeta && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wider ${extMeta.className}`}
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>{extMeta.label}</span>
                </span>
              )}
            </div>
          </div>

          {feedback && (
            <div
              className={`mt-5 rounded-xl border p-4 text-xs sm:text-sm ${
                feedback.type === "success"
                  ? "border-[#D4FF3A]/45 bg-[#0D0D0D] text-[#F5F5F5]"
                  : "border-red-400/40 bg-red-500/10 text-red-200"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.type === "success" ? (
                  <ShieldCheck className="h-4 w-4 text-[#D4FF3A] shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-3 flex-1">
                  <p className="leading-relaxed">{feedback.text}</p>
                  {feedback.whatsappUrl && (
                    <a
                      href={feedback.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#D4FF3A] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>
                        {feedback.whatsappLabel || "Open WhatsApp Chat"}
                      </span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Core Booking Grid */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                Turf
              </span>
              <span className="mt-1 font-display text-xl font-bold text-[#F5F5F5] block">
                {booking.turf_name}
              </span>
              <span className="text-[11px] text-[#A3A3A3]">
                {booking.pricing_tier === "weekend"
                  ? "Weekend Rate"
                  : "Weekday Rate"}{" "}
                • ₹{booking.hourly_rate ?? 0}/hr
              </span>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                Match Date
              </span>
              <span className="mt-1 flex items-center gap-1.5 font-semibold text-sm text-[#F5F5F5]">
                <Calendar className="h-4 w-4 text-[#D4FF3A] shrink-0" />
                <span>{formatReadableDate(booking.booking_date)}</span>
              </span>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                Scheduled Slot
              </span>
              <span className="mt-1 flex items-center gap-1.5 font-semibold text-sm text-[#F5F5F5] tabular-nums">
                <Clock className="h-4 w-4 text-[#D4FF3A] shrink-0" />
                <span>
                  {booking.start_time} — {booking.end_time}
                </span>
              </span>
              <span className="text-[11px] text-[#A3A3A3] block mt-0.5">
                {booking.playing_duration_label}
              </span>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0D0D0D] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3A3A3] block">
                Total &amp; 10% Advance Split
              </span>
              <span className="mt-1 font-display text-2xl font-extrabold text-[#D4FF3A] tabular-nums block">
                ₹{booking.estimated_total ?? 0}
              </span>
              <span className="text-[11px] text-[#A3A3A3] block">
                10% Advance: ₹{booking.advance_amount ?? 0} • Venue: ₹
                {booking.remaining_amount ?? 0}
              </span>
              <span className="mt-1 inline-block rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5F5F5]">
                Payment: {booking.payment_status}
              </span>
              {booking.applied_offer && (
                <span className="mt-1 text-[11px] text-[#D4FF3A] block">
                  {booking.applied_offer}
                </span>
              )}
            </div>
          </div>

          {booking.status === "reserved" && (
            <div className="mt-5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs sm:text-sm space-y-1.5">
              <span className="font-bold uppercase tracking-wider text-amber-300 block">
                Temporary 10-Minute Slot Hold — Awaiting Payment Setup
              </span>
              <p className="text-[#F5F5F5]">
                Selected slots are held until{" "}
                <strong>
                  {booking.reservation_expires_at
                    ? formatTimestamp(booking.reservation_expires_at)
                    : "10 minutes from creation"}
                </strong>
                . Razorpay merchant credentials are not connected yet, so this
                booking is NOT confirmed until verified payment is integrated.
              </p>
              <p className="text-xs text-[#A3A3A3]">
                Required 10% Online Advance: ₹{booking.advance_amount} •
                Remaining 90% at Venue: ₹{booking.remaining_amount}
              </p>
            </div>
          )}

          {booking.status === "confirmed" &&
            payload.confirmationMessagePreview && (
              <div className="mt-5 rounded-xl border border-[#D4FF3A]/40 bg-[#0D0D0D] p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="font-bold uppercase tracking-wider text-[#D4FF3A]">
                    Confirmation Notification Summary
                  </span>
                  <span className="text-[11px] text-[#A3A3A3]">
                    {payload.whatsappBusinessConfigured
                      ? "WhatsApp Business integration enabled"
                      : "WhatsApp Business integration pending setup (displayed on web)"}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#F5F5F5] leading-relaxed rounded-lg bg-[#141414] border border-white/10 p-3">
                  {payload.confirmationMessagePreview}
                </pre>
              </div>
            )}

          {/* Pending Extension Status Banner */}
          {booking.extension_status === "pending" && booking.extension_minutes && (
            <div className="mt-5 rounded-xl border border-sky-400/35 bg-sky-500/10 p-4 text-xs sm:text-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="font-bold uppercase tracking-wider text-sky-300 block">
                    Pending Extension Request Awaiting Admin Approval
                  </span>
                  <p className="mt-1 text-[#F5F5F5]">
                    Requested{" "}
                    <strong>+{formatDurationLabel(booking.extension_minutes)}</strong>{" "}
                    ({booking.end_time} — {booking.extension_end_time}) for{" "}
                    <strong className="text-[#D4FF3A]">
                      +₹{booking.extension_charge ?? 0}
                    </strong>{" "}
                    (Total if approved: ₹
                    {Number(booking.estimated_total ?? 0) +
                      Number(booking.extension_charge ?? 0)}
                    ).
                  </p>
                  <p className="mt-1 text-xs text-[#A3A3A3]">
                    Your original confirmed booking ({booking.start_time} —{" "}
                    {booking.end_time}) stays intact until approved.
                  </p>
                </div>
                {pendingExtensionWaUrl && (
                  <a
                    href={pendingExtensionWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-[#D4FF3A] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp Desk</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Cancellation Requested Banner */}
          {booking.status === "cancellation_requested" && (
            <div className="mt-5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs sm:text-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="font-bold uppercase tracking-wider text-amber-300 block">
                    Cancellation Request Under Review
                  </span>
                  <p className="mt-1 text-[#F5F5F5]">
                    Your cancellation request is awaiting admin decision. Reserved
                    time slots remain held until Nexgen Admin approves.
                  </p>
                  {booking.cancellation_reason && (
                    <p className="mt-1 text-xs text-[#A3A3A3]">
                      Reason: {booking.cancellation_reason}
                    </p>
                  )}
                </div>
                {cancellationWaUrl && (
                  <a
                    href={cancellationWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-[#D4FF3A] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Notify via WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Actions: Extend Booking & Cancel Booking */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Extend Booking Section */}
          <section className="rounded-xl border border-white/12 bg-[#141414] p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                Extend Booking
              </h2>
              <PlusCircle className="h-5 w-5 text-[#D4FF3A]" />
            </div>
            <p className="mt-1 text-xs text-[#A3A3A3]">
              Request extra playing time immediately after your confirmed end
              time on the same turf and date using current weekday/weekend
              pricing.
            </p>

            {booking.status !== "confirmed" ? (
              <div className="mt-5 rounded-lg border border-white/10 bg-[#0D0D0D] p-4 text-xs text-[#A3A3A3]">
                {booking.status === "reserved" || booking.status === "pending"
                  ? "Extensions become available once 10% payment is verified and this booking is confirmed."
                  : `Extension requests are disabled when booking status is ${booking.status.replace("_", " ").toUpperCase()}.`}
              </div>
            ) : booking.extension_status === "pending" ? (
              <div className="mt-5 rounded-lg border border-sky-400/30 bg-[#0D0D0D] p-4 text-xs text-sky-200">
                An extension request is currently pending admin approval. You can
                check back or refresh once reviewed.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {extensionOptions.map((opt) => {
                    const selected =
                      selectedExtMinutes === opt.additionalMinutes;
                    return (
                      <button
                        key={opt.additionalMinutes}
                        type="button"
                        disabled={!opt.available}
                        onClick={() =>
                          setSelectedExtMinutes(opt.additionalMinutes)
                        }
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          !opt.available
                            ? "border-white/10 bg-[#0D0D0D] opacity-50 cursor-not-allowed"
                            : selected
                            ? "border-[#D4FF3A] bg-[#D4FF3A] text-[#111111]"
                            : "border-white/15 bg-[#262626] text-[#F5F5F5] hover:border-[#D4FF3A]"
                        }`}
                      >
                        <span className="block font-display text-xl font-extrabold uppercase">
                          +{opt.label}
                        </span>
                        <span
                          className={`mt-1 block text-xs font-bold tabular-nums ${
                            selected && opt.available
                              ? "text-[#111111]"
                              : "text-[#D4FF3A]"
                          }`}
                        >
                          +₹{opt.additionalCharge}
                        </span>
                        <span
                          className={`mt-0.5 block text-[11px] ${
                            selected && opt.available
                              ? "text-[#111111]/80"
                              : "text-[#A3A3A3]"
                          }`}
                        >
                          {opt.available
                            ? `${opt.extStartTime} — ${opt.proposedEndTime}`
                            : "Unavailable"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {chosenExtOption && (
                  <div className="rounded-lg border border-white/12 bg-[#0D0D0D] p-4 text-xs space-y-2">
                    <div className="flex justify-between gap-2 text-[#A3A3A3]">
                      <span>Original Booking</span>
                      <span className="font-semibold text-[#F5F5F5] tabular-nums">
                        {booking.start_time} — {booking.end_time} (₹
                        {booking.estimated_total ?? 0})
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-[#A3A3A3]">
                      <span>Proposed New End Time</span>
                      <span className="font-bold text-[#D4FF3A] tabular-nums">
                        {chosenExtOption.proposedEndTime}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-[#A3A3A3]">
                      <span>
                        Additional Charge ({chosenExtOption.dayRateLabel})
                      </span>
                      <span className="font-bold text-[#F5F5F5] tabular-nums">
                        +₹{chosenExtOption.additionalCharge} (₹
                        {chosenExtOption.hourlyRate}/hr)
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 border-t border-white/10 pt-2">
                      <span className="font-bold text-[#F5F5F5]">
                        Updated Total If Approved
                      </span>
                      <span className="font-display text-xl font-extrabold text-[#D4FF3A] tabular-nums">
                        ₹{chosenExtOption.newTotal}
                      </span>
                    </div>

                    {!chosenExtOption.available &&
                      chosenExtOption.unavailableReason && (
                        <p className="mt-2 rounded bg-red-500/10 border border-red-400/30 p-2.5 text-red-300">
                          {chosenExtOption.unavailableReason}
                        </p>
                      )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    !chosenExtOption?.available || busyAction !== null
                  }
                  onClick={handleRequestExtension}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg py-3.5 px-4 text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    chosenExtOption?.available && busyAction === null
                      ? "bg-[#D4FF3A] text-[#111111] hover:bg-[#C0EB28]"
                      : "bg-[#262626] text-white/35 border border-white/10 cursor-not-allowed"
                  }`}
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>
                    {busyAction === "request_extension"
                      ? "SUBMITTING EXTENSION..."
                      : `REQUEST +${chosenExtOption?.label.toUpperCase() ?? "EXTENSION"}`}
                  </span>
                </button>
              </div>
            )}
          </section>

          {/* Cancel Booking Section */}
          <section className="rounded-xl border border-white/12 bg-[#141414] p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
                Cancel Booking
              </h2>
              <XCircle className="h-5 w-5 text-[#A3A3A3]" />
            </div>

            {booking.status === "reserved" || booking.status === "pending" ? (
              <div className="mt-3 space-y-4">
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  {booking.status === "reserved"
                    ? "Your slots are currently under a temporary 10-minute payment hold. Cancelling releases all reserved slots immediately."
                    : "Since this booking is still PENDING, cancelling now immediately marks it CANCELLED and releases its held slots."}
                </p>

                {!confirmCancelOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelOpen(true)}
                    className="w-full rounded-lg border border-red-400/40 bg-red-500/10 py-3 px-4 text-xs font-bold uppercase tracking-wider text-red-200 hover:bg-red-500/20 transition-colors"
                  >
                    {booking.status === "reserved"
                      ? "Release Hold & Cancel"
                      : "Cancel Pending Request"}
                  </button>
                ) : (
                  <div className="rounded-lg border border-red-400/35 bg-[#0D0D0D] p-4 space-y-3">
                    <label className="block text-xs font-semibold text-[#F5F5F5]">
                      Reason (Optional)
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="e.g., Schedule changed"
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#141414] px-3 py-2 text-xs text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleCancelPending}
                        className="flex-1 rounded-lg bg-red-500 py-2.5 px-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-600"
                      >
                        {busyAction === "cancel_pending"
                          ? "CANCELLING..."
                          : "Confirm Cancellation"}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => setConfirmCancelOpen(false)}
                        className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold text-[#A3A3A3] hover:text-[#F5F5F5]"
                      >
                        Keep Request
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : booking.status === "confirmed" ? (
              <div className="mt-3 space-y-4">
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Confirmed bookings require admin approval for cancellation.
                  Submitting a request sets status to{" "}
                  <strong>CANCELLATION REQUESTED</strong> while keeping your
                  slots held until Nexgen Admin approves or declines.
                </p>

                {!confirmCancelOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelOpen(true)}
                    className="w-full rounded-lg border border-amber-400/40 bg-amber-500/10 py-3 px-4 text-xs font-bold uppercase tracking-wider text-amber-200 hover:bg-amber-500/20 transition-colors"
                  >
                    Request Booking Cancellation
                  </button>
                ) : (
                  <div className="rounded-lg border border-amber-400/35 bg-[#0D0D0D] p-4 space-y-3">
                    <label className="block text-xs font-semibold text-[#F5F5F5]">
                      Cancellation Reason (Optional)
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Reason for requesting cancellation"
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#141414] px-3 py-2 text-xs text-[#F5F5F5] focus:border-[#D4FF3A] focus:outline-none"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleRequestCancellation}
                        className="flex-1 rounded-lg bg-amber-400 py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-amber-300"
                      >
                        {busyAction === "request_cancellation"
                          ? "SUBMITTING..."
                          : "Submit Request"}
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => setConfirmCancelOpen(false)}
                        className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold text-[#A3A3A3] hover:text-[#F5F5F5]"
                      >
                        Keep Booking
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : booking.status === "cancellation_requested" ? (
              <div className="mt-4 rounded-lg border border-amber-400/30 bg-[#0D0D0D] p-4 text-xs text-amber-200">
                Cancellation request already submitted on{" "}
                {booking.cancellation_requested_at
                  ? formatTimestamp(booking.cancellation_requested_at)
                  : "record"}
                .
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-white/10 bg-[#0D0D0D] p-4 text-xs text-[#A3A3A3]">
                This booking is {booking.status.toUpperCase()}. No cancellation
                action is available.
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-white/12 flex flex-wrap items-center justify-between gap-2 text-xs">
              <a
                href={`tel:${payload.contactPhoneRaw}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#D4FF3A] hover:underline"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{payload.contactPhoneDisplay}</span>
              </a>
              <a
                href={payload.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#A3A3A3] hover:text-[#F5F5F5]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#D4FF3A]" />
                <span>Directions</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </section>
        </div>

        {/* Booking Audit Activity */}
        <section className="rounded-xl border border-white/12 bg-[#141414] p-6">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-5 w-5 text-[#D4FF3A]" />
            <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
              Booking Activity Timeline
            </h2>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#A3A3A3]">
              No activity logs recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {auditLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-white/10 bg-[#0D0D0D] px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <span className="inline-block rounded bg-[#262626] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D4FF3A] mr-2">
                      {entry.actor_type}
                    </span>
                    <span className="text-[#F5F5F5]">{entry.summary}</span>
                  </div>
                  <span className="text-[11px] text-[#A3A3A3] shrink-0 tabular-nums">
                    {formatTimestamp(entry.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
