import { BUSINESS_CONTACT } from "@/lib/config/site-data";

export interface PrefilledWhatsAppBooking {
  turfName?: string;
  date?: string;
  timeSlot?: string;
  duration?: string;
  customerName?: string;
  players?: string;
  notes?: string;
}

/**
 * Generates a direct wa.me link with prefilled booking or inquiry details.
 * Phase 1 uses standard WhatsApp text links; Phase 4 adds Meta Cloud API automation.
 */
export function buildWhatsAppBookingUrl(
  details?: PrefilledWhatsAppBooking
): string {
  const number = BUSINESS_CONTACT.whatsappNumber.replace(/\D/g, "");

  if (!details || (!details.turfName && !details.date && !details.timeSlot)) {
    const generalMsg = [
      "Hi Nexgen Box Cricket & Cafe!",
      "I would like to check turf availability and book a slot.",
      "Turf Preference: Turf 01 / Turf 02",
      "Preferred Date & Time:",
    ].join("\n");
    return `https://wa.me/${number}?text=${encodeURIComponent(generalMsg)}`;
  }

  const lines = [
    "Hi Nexgen Box Cricket & Cafe!",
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
    "Hi Nexgen Box Cricket & Cafe!",
    `I would like to book a turf slot using the offer: ${offerTitle}`,
    couponCode ? `Code: ${couponCode}` : null,
    "Preferred Turf (Turf 01 / Turf 02):",
    "Preferred Date & Time:",
  ]
    .filter(Boolean)
    .join("\n");

  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
