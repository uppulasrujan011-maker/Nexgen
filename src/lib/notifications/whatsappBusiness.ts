export interface ConfirmationNotificationPayload {
  referenceId: string;
  customerName: string;
  customerPhone: string;
  turfName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  durationLabel: string;
  totalAmount: number;
  advancePaid: number;
  remainingBalance: number;
}

export interface NotificationDispatchResult {
  sent: boolean;
  configured: boolean;
  channel: "whatsapp_business";
  recipient: string;
  messageText: string;
  providerMessageId?: string;
  reason?: string;
}

function normalizeRecipientDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildAutomatedConfirmationMessageText(
  payload: ConfirmationNotificationPayload
): string {
  return [
    "NEXGEN BOX CRICKET — BOOKING CONFIRMED",
    "",
    `Booking Reference: #${payload.referenceId}`,
    `Customer: ${payload.customerName}`,
    `Turf: ${payload.turfName}`,
    `Date: ${payload.bookingDate}`,
    `Time: ${payload.startTime} - ${payload.endTime}`,
    `Duration: ${payload.durationLabel}`,
    `Total Booking Amount: Rs.${payload.totalAmount}`,
    `10% Advance Paid: Rs.${payload.advancePaid}`,
    `Remaining Balance (Pay at Venue): Rs.${payload.remainingBalance}`,
    "",
    "Your slot is automatically confirmed. Please arrive 10 minutes before kickoff.",
  ].join("\n");
}

export function isWhatsAppBusinessConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_BUSINESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

/**
 * Prepares and dispatches booking confirmation through the official WhatsApp
 * Business Cloud API once credentials are configured. Never claims a message
 * was sent when credentials are not present.
 */
export async function sendBookingConfirmationNotification(
  payload: ConfirmationNotificationPayload
): Promise<NotificationDispatchResult> {
  const messageText = buildAutomatedConfirmationMessageText(payload);
  const recipient = normalizeRecipientDigits(payload.customerPhone);
  const token = process.env.WHATSAPP_BUSINESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (!token || !phoneNumberId) {
    return {
      sent: false,
      configured: false,
      channel: "whatsapp_business",
      recipient,
      messageText,
      reason:
        "WhatsApp Business API credentials (WHATSAPP_BUSINESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured yet.",
    };
  }

  if (!recipient || recipient.length < 10) {
    return {
      sent: false,
      configured: true,
      channel: "whatsapp_business",
      recipient,
      messageText,
      reason: "Customer phone number is missing or invalid for WhatsApp delivery.",
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "text",
          text: {
            preview_url: false,
            body: messageText,
          },
        }),
      }
    );

    const data = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        sent: false,
        configured: true,
        channel: "whatsapp_business",
        recipient,
        messageText,
        reason: data.error?.message || `WhatsApp Business API error (HTTP ${res.status}).`,
      };
    }

    return {
      sent: true,
      configured: true,
      channel: "whatsapp_business",
      recipient,
      messageText,
      providerMessageId: data.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      channel: "whatsapp_business",
      recipient,
      messageText,
      reason:
        err instanceof Error
          ? err.message
          : "Network failure calling WhatsApp Business API.",
    };
  }
}
