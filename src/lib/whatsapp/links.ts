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
}

/**
 * Builds the official WhatsApp match booking request message string.
 */
export function buildWhatsAppBookingRequestMessage(
  data: BookingRequestData
): string {
  const turfDisplay = `${data.turfName} (${data.turfCode})`;

  const lines = [
    "NEXGEN BOX CRICKET — BOOKING REQUEST",
    `Ref: #${data.referenceId}`,
    "",
    `Customer: ${data.customerName}`,
    `Mobile: ${data.customerPhone}`,
    data.playerCount ? `Players: ${data.playerCount}` : null,
    `Turf: ${turfDisplay}`,
    `Date: ${data.dateLabel}`,
    `Starting Time: ${data.startTime} (Ends ${data.endTime})`,
    `Playing Duration: ${data.playingDurationLabel}`,
    `Pricing Tier: ${data.dayRateLabel} • ${data.timeBandLabel}`,
    data.appliedOfferTitle ? `Offer: ${data.appliedOfferTitle}` : null,
    `Applicable Rate: ₹${data.hourlyRate}/hour${data.isPlaceholderRate ? " (Placeholder — confirm final)" : ""}`,
    `Estimated Total: ₹${data.estimatedTotal}${data.isPlaceholderRate ? " (Estimated)" : ""}`,
    data.specialRequests ? `Special Requests: ${data.specialRequests}` : null,
    "",
    "Please confirm availability for this booking.",
  ].filter((line): line is string => line !== null);

  return lines.join("\n");
}

/**
 * Builds the official wa.me click-to-chat URL.
 * Never auto-sends; opens WhatsApp so the customer can review and send manually.
 */
export function buildWhatsAppBookingRequestUrl(data: BookingRequestData): string {
  const number = BUSINESS_CONTACT.whatsappNumber.replace(/\D/g, "");
  const message = buildWhatsAppBookingRequestMessage(data);
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export interface PrefilledWhatsAppBooking {
  turfName?: string;
  date?: string;
  timeSlot?: string;
  duration?: string;
  customerName?: string;
  players?: string;
  notes?: string;
}

export function buildWhatsAppBookingUrl(
  details?: PrefilledWhatsAppBooking
): string {
  const number = BUSINESS_CONTACT.whatsappNumber.replace(/\D/g, "");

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
