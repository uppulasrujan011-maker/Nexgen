import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  sendBookingConfirmationNotification,
  type NotificationDispatchResult,
} from "@/lib/notifications/whatsappBusiness";
import { getSupabasePublicEnv } from "@/lib/supabase/server";

export interface RazorpayConfigStatus {
  checkoutConfigured: boolean;
  webhookConfigured: boolean;
  serviceRoleConfigured: boolean;
  keyId: string | null;
}

export function getRazorpayConfigStatus(): RazorpayConfigStatus {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || null;
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || null;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || null;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;

  return {
    checkoutConfigured: Boolean(keyId && keySecret),
    webhookConfigured: Boolean(webhookSecret),
    serviceRoleConfigured: Boolean(serviceRoleKey),
    keyId,
  };
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  const { orderId, paymentId, signature, secret } = params;
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  const { rawBody, signature, webhookSecret } = params;
  if (!rawBody || !signature || !webhookSecret) return false;
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function getTrustedBackendSupabaseClient() {
  const env = getSupabasePublicEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!env || !serviceRoleKey) return null;

  return createClient(env.url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function processVerifiedRazorpayPayment(params: {
  bookingId: number;
  eventType: "payment.verified" | "payment.captured" | "payment.failed" | "payment.cancelled";
  paymentOrderId: string | null;
  paymentId: string | null;
  amount: number;
  signatureVerified: boolean;
  rawPayload: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  statusCode: number;
  duplicate?: boolean;
  lateConflict?: boolean;
  requiresRefund?: boolean;
  bookingStatus?: string;
  paymentStatus?: string;
  referenceId?: string;
  notification?: NotificationDispatchResult;
  error?: string;
}> {
  const supabase = getTrustedBackendSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      statusCode: 501,
      error:
        "Server-side payment processing requires SUPABASE_SERVICE_ROLE_KEY in environment variables.",
    };
  }

  const { data, error } = await supabase.rpc("process_booking_payment_event", {
    p_booking_id: params.bookingId,
    p_gateway: "razorpay",
    p_event_type: params.eventType,
    p_payment_order_id: params.paymentOrderId,
    p_payment_id: params.paymentId,
    p_amount: params.amount,
    p_signature_verified: params.signatureVerified,
    p_payload: params.rawPayload,
  });

  if (error) {
    return {
      ok: false,
      statusCode: error.code === "42501" ? 403 : error.code === "P0002" ? 404 : 400,
      error: error.message,
    };
  }

  const rpcRes = (data ?? {}) as {
    ok?: boolean;
    duplicate?: boolean;
    lateConflict?: boolean;
    requiresRefund?: boolean;
    status?: string;
    payment_status?: string;
    reference_id?: string;
  };

  if (rpcRes.lateConflict) {
    return {
      ok: false,
      statusCode: 409,
      lateConflict: true,
      requiresRefund: Boolean(rpcRes.requiresRefund),
      bookingStatus: rpcRes.status,
      paymentStatus: rpcRes.payment_status,
      referenceId: rpcRes.reference_id,
      error:
        "Late payment verified after 10-minute reservation expired and slot was booked by another customer.",
    };
  }

  let notification: NotificationDispatchResult | undefined;

  if (
    rpcRes.ok &&
    !rpcRes.duplicate &&
    rpcRes.status === "confirmed" &&
    rpcRes.payment_status === "paid"
  ) {
    const { data: bookingRow } = await supabase
      .from("bookings")
      .select(
        "reference_id, customer_name, customer_phone, turf_name, booking_date, start_time, end_time, playing_duration_label, estimated_total, advance_amount, remaining_amount"
      )
      .eq("id", params.bookingId)
      .single();

    if (bookingRow) {
      notification = await sendBookingConfirmationNotification({
        referenceId: bookingRow.reference_id,
        customerName: bookingRow.customer_name,
        customerPhone: bookingRow.customer_phone,
        turfName: bookingRow.turf_name,
        bookingDate: bookingRow.booking_date,
        startTime: bookingRow.start_time,
        endTime: bookingRow.end_time,
        durationLabel: bookingRow.playing_duration_label,
        totalAmount: Number(bookingRow.estimated_total ?? 0),
        advancePaid: Number(bookingRow.advance_amount ?? 0),
        remainingBalance: Number(bookingRow.remaining_amount ?? 0),
      });
    }
  }

  return {
    ok: Boolean(rpcRes.ok),
    statusCode: 200,
    duplicate: Boolean(rpcRes.duplicate),
    bookingStatus: rpcRes.status,
    paymentStatus: rpcRes.payment_status,
    referenceId: rpcRes.reference_id,
    notification,
  };
}
