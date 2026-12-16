import { BUSINESS_CONTACT } from "@/lib/config/site-data";

function sanitizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return BUSINESS_CONTACT.whatsappNumber;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildCustomerCancellationRequestWhatsAppUrl(params: {
  referenceId: string;
  customerName: string;
  customerPhone: string;
  turfName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  reason?: string | null;
  targetWhatsappNumber?: string;
}): string {
  const lines = [
    "NEXGEN BOX CRICKET — CANCELLATION REQUEST",
    "",
    `Booking Reference: #${params.referenceId}`,
    `Customer: ${params.customerName}`,
    `Mobile: ${params.customerPhone}`,
    `Turf: ${params.turfName}`,
    `Date: ${params.bookingDate}`,
    `Scheduled Slot: ${params.startTime} - ${params.endTime}`,
    params.reason ? `Reason: ${params.reason}` : null,
    "",
    "I have submitted a cancellation request for this confirmed booking.",
    "Please review and update the booking status in the Admin Dashboard.",
  ].filter((line): line is string => line !== null);

  const phone = sanitizeWhatsAppDigits(
    params.targetWhatsappNumber || BUSINESS_CONTACT.whatsappNumber
  );
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildCustomerExtensionRequestWhatsAppUrl(params: {
  referenceId: string;
  customerName: string;
  customerPhone: string;
  turfName: string;
  bookingDate: string;
  originalStartTime: string;
  originalEndTime: string;
  extensionDurationLabel: string;
  proposedEndTime: string;
  additionalCharge: number;
  newTotal: number;
  targetWhatsappNumber?: string;
}): string {
  const lines = [
    "NEXGEN BOX CRICKET — BOOKING EXTENSION REQUEST",
    "",
    `Booking Reference: #${params.referenceId}`,
    `Customer: ${params.customerName}`,
    `Mobile: ${params.customerPhone}`,
    `Turf: ${params.turfName}`,
    `Date: ${params.bookingDate}`,
    `Original Slot: ${params.originalStartTime} - ${params.originalEndTime}`,
    `Requested Extension: +${params.extensionDurationLabel}`,
    `Proposed New Time: ${params.originalStartTime} - ${params.proposedEndTime}`,
    `Additional Charge: Rs.${params.additionalCharge}`,
    `Updated Total If Approved: Rs.${params.newTotal}`,
    "",
    "Please check availability and approve or reject this extension request.",
  ];

  const phone = sanitizeWhatsAppDigits(
    params.targetWhatsappNumber || BUSINESS_CONTACT.whatsappNumber
  );
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildAdminCancellationDecisionWhatsAppUrl(params: {
  decision: "approved" | "rejected";
  referenceId: string;
  customerName: string;
  customerPhone: string;
  turfName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  adminNote?: string | null;
}): string {
  const heading =
    params.decision === "approved"
      ? "NEXGEN BOX CRICKET — CANCELLATION APPROVED"
      : "NEXGEN BOX CRICKET — CANCELLATION REQUEST DECLINED";

  const statusLine =
    params.decision === "approved"
      ? "Your cancellation request has been APPROVED and your booking slots have been released."
      : "Your cancellation request could not be approved. Your booking remains CONFIRMED as originally scheduled.";

  const lines = [
    heading,
    "",
    `Hi ${params.customerName},`,
    statusLine,
    "",
    `Booking Reference: #${params.referenceId}`,
    `Turf: ${params.turfName}`,
    `Date: ${params.bookingDate}`,
    `Time: ${params.startTime} - ${params.endTime}`,
    params.adminNote ? `Note: ${params.adminNote}` : null,
  ].filter((line): line is string => line !== null);

  const phone = sanitizeWhatsAppDigits(params.customerPhone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildAdminExtensionDecisionWhatsAppUrl(params: {
  decision: "approved" | "rejected";
  referenceId: string;
  customerName: string;
  customerPhone: string;
  turfName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  extensionDurationLabel?: string | null;
  proposedEndTime?: string | null;
  additionalCharge?: number | null;
  totalAmount?: number | null;
  adminNote?: string | null;
}): string {
  const heading =
    params.decision === "approved"
      ? "NEXGEN BOX CRICKET — EXTENSION APPROVED"
      : "NEXGEN BOX CRICKET — EXTENSION REQUEST DECLINED";

  const lines = [
    heading,
    "",
    `Hi ${params.customerName},`,
    params.decision === "approved"
      ? "Your booking extension request has been APPROVED."
      : "Your booking extension request was NOT approved. Your original booking time remains confirmed.",
    "",
    `Booking Reference: #${params.referenceId}`,
    `Turf: ${params.turfName}`,
    `Date: ${params.bookingDate}`,
    params.decision === "approved"
      ? `Updated Slot: ${params.startTime} - ${params.proposedEndTime || params.endTime}`
      : `Confirmed Slot: ${params.startTime} - ${params.endTime}`,
    params.extensionDurationLabel
      ? `Extension: +${params.extensionDurationLabel}`
      : null,
    params.decision === "approved" && params.additionalCharge != null
      ? `Additional Charge: Rs.${params.additionalCharge}`
      : null,
    params.decision === "approved" && params.totalAmount != null
      ? `Updated Total: Rs.${params.totalAmount}`
      : null,
    params.adminNote ? `Note: ${params.adminNote}` : null,
  ].filter((line): line is string => line !== null);

  const phone = sanitizeWhatsAppDigits(params.customerPhone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
