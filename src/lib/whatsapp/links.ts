import { BUSINESS_CONTACT } from "@/lib/config/site-data";

export interface BookingRequestData {
  referenceId: string;
  turfName: string;
  turfCode: string;
  dateLabel: string;
  dayRateLabel: string;
  timeBandLabel: string;
  startTime: string;
  endTime: string;
  playingDurationLabel: string;
  customerName: string;
  customerPhone: string;
  playerCount?: string;
  specialRequests?: string;
  hourlyRate: number;
  isPlaceholderRate: boolean;
  appliedOfferTitle?: string | null;
  estimatedTotal: number;
  targetWhatsappNumber?: string;
}

/**
 * Builds the official WhatsApp match booking request message string.
 */
export function buildWhatsAppBookingRequestMessage(
  data: BookingRequestData
): string {
  const turfDisplay = `${data.turfName} (${data.turfCode})`;

  const lines = [
    "NEXGEN BOX CRICKET — SLOT HOLD INQUIRY",
    `Booking Reference: #${data.referenceId}`,
    "Status: TEMPORARY 10-MIN HOLD (ONLINE PAYMENT BEING CONFIGURED)",
    "",
    `Customer: ${data.customerName}`,
    `Mobile: ${data.customerPhone}`,
    data.playerCount ? `Players: ${data.playerCount}` : null,
    `Turf: ${turfDisplay}`,
    `Date: ${data.dateLabel}`,
    `Time Slot: ${data.startTime} — ${data.endTime}`,
    `Playing Duration: ${data.playingDurationLabel}`,
    data.timeBandLabel && data.timeBandLabel !== data.dayRateLabel
      ? `Pricing Tier: ${data.dayRateLabel} • ${data.timeBandLabel}`
      : `Pricing Tier: ${data.dayRateLabel}`,
    data.appliedOfferTitle ? `Offer: ${data.appliedOfferTitle}` : null,
    `Applicable Rate: ₹${data.hourlyRate}/hour${data.isPlaceholderRate ? " (Confirm final)" : ""}`,
    `Total Booking Amount: ₹${data.estimatedTotal}`,
    data.specialRequests ? `Special Requests: ${data.specialRequests}` : null,
    "",
    "Reaching out regarding this held turf slot while online Razorpay payment integration is being finalized.",
  ].filter((line): line is string => line !== null);

  return lines.join("\n");
}

/**
 * Opens WhatsApp to Nexgen's number (+91 6303-423885) with the booking request.
 * Never auto-sends; customer manually presses Send.
 */
export function buildWhatsAppBookingRequestUrl(data: BookingRequestData): string {
  const number = (
    data.targetWhatsappNumber || BUSINESS_CONTACT.whatsappNumber
  ).replace(/\D/g, "");
  const message = buildWhatsAppBookingRequestMessage(data);
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/**
 * Normalizes a customer phone number into digits for wa.me links.
 * Defaults 10-digit Indian numbers to prefix `91`.
 */
export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildAdminStatusWhatsAppUrl(params: {
  customerPhone: string;
  customerName: string;
  referenceId: string;
  turfName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  playingDuration: string;
  estimatedTotal: number | null;
  action: "confirmed" | "rejected" | "cancelled" | "rescheduled" | "contact";
  note?: string | null;
}): string {
  const digits = normalizeWhatsAppDigits(params.customerPhone);
  const priceLine =
    params.estimatedTotal !== null ? `Estimated Total: ₹${params.estimatedTotal}` : null;

  let header = `Hi ${params.customerName},`;
  let body = "";

  if (params.action === "confirmed") {
    header = `Hi ${params.customerName}, your booking at NEXGEN BOX CRICKET is CONFIRMED!`;
    body = [
      `Booking Reference: #${params.referenceId}`,
      `Turf: ${params.turfName}`,
      `Date: ${params.bookingDate}`,
      `Time: ${params.startTime} – ${params.endTime} (${params.playingDuration})`,
      priceLine,
      "",
      "Please arrive 10 minutes before kickoff. See you on the pitch!",
    ]
      .filter(Boolean)
      .join("\n");
  } else if (params.action === "rejected") {
    header = `Hi ${params.customerName}, regarding your NEXGEN BOX CRICKET booking request (#${params.referenceId}):`;
    body = [
      `Unfortunately, ${params.turfName} on ${params.bookingDate} (${params.startTime} – ${params.endTime}) is not available.`,
      params.note ? `Note: ${params.note}` : null,
      "",
      "Let us know if you would like to pick another slot!",
    ]
      .filter(Boolean)
      .join("\n");
  } else if (params.action === "cancelled") {
    header = `Hi ${params.customerName}, your NEXGEN BOX CRICKET booking (#${params.referenceId}) has been cancelled.`;
    body = [
      `Turf: ${params.turfName} | ${params.bookingDate} (${params.startTime} – ${params.endTime})`,
      params.note ? `Note: ${params.note}` : null,
      "",
      "Reply here if you want to reschedule for another time.",
    ]
      .filter(Boolean)
      .join("\n");
  } else if (params.action === "rescheduled") {
    header = `Hi ${params.customerName}, your NEXGEN BOX CRICKET booking (#${params.referenceId}) has been rescheduled:`;
    body = [
      `Updated Turf: ${params.turfName}`,
      `Updated Date: ${params.bookingDate}`,
      `Updated Time: ${params.startTime} – ${params.endTime} (${params.playingDuration})`,
      priceLine,
      "",
      "Please confirm if this updated slot works for your squad.",
    ]
      .filter(Boolean)
      .join("\n");
  } else {
    body = [
      `Following up on your booking #${params.referenceId} (${params.turfName}, ${params.bookingDate} at ${params.startTime}).`,
    ].join("\n");
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(`${header}\n\n${body}`)}`;
}

export interface PrefilledWhatsAppBooking {
  turfName?: string;
  date?: string;
  timeSlot?: string;
  duration?: string;
  customerName?: string;
  players?: string;
  notes?: string;
  targetWhatsappNumber?: string;
}

export function buildWhatsAppBookingUrl(
  details?: PrefilledWhatsAppBooking
): string {
  const number = (
    details?.targetWhatsappNumber || BUSINESS_CONTACT.whatsappNumber
  ).replace(/\D/g, "");

  if (!details || (!details.turfName && !details.date && !details.timeSlot)) {
    const generalMsg = [
      "Hi Nexgen Box Cricket!",
      "I would like to check turf availability and book a slot.",
      "Turf Preference: Big Turf (Turf 1) / Small Turf (Turf 2)",
      "Preferred Date & Time:",
    ].join("\n");
    return `https://wa.me/${number}?text=${encodeURIComponent(generalMsg)}`;
  }

  const lines = [
    "Hi Nexgen Box Cricket!",
    "I would like to request a turf booking:",
    details.turfName ? `• Turf: ${details.turfName}` : null,
    details.date ? `• Date: ${details.date}` : null,
    details.timeSlot ? `• Time Slot: ${details.timeSlot}` : null,
    details.duration ? `• Duration: ${details.duration}` : null,
    details.customerName ? `• Name: ${details.customerName}` : null,
    details.players ? `• Players: ${details.players}` : null,
    details.notes ? `• Notes: ${details.notes}` : null,
    "",
    "Please confirm availability.",
  ].filter((line): line is string => line !== null);

  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildWhatsAppOfferUrl(offerTitle: string, couponCode?: string) {
  const number = BUSINESS_CONTACT.whatsappNumber.replace(/\D/g, "");
  const message = [
    "Hi Nexgen Box Cricket!",
    `I would like to book a turf slot using the offer: ${offerTitle}`,
    couponCode ? `Code: ${couponCode}` : null,
    "Preferred Turf: Big Turf (Turf 1) / Small Turf (Turf 2)",
    "Preferred Date & Time:",
  ]
    .filter(Boolean)
    .join("\n");

  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
