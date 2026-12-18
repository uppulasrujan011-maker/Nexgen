import { NextResponse } from "next/server";
import {
  getRazorpayConfigStatus,
  processVerifiedRazorpayPayment,
  verifyRazorpayCheckoutSignature,
} from "@/lib/payments/razorpay";

/**
 * Prepared server-side Razorpay checkout verification endpoint.
 * Remains cleanly disabled (HTTP 501) until Razorpay merchant keys
 * (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) and SUPABASE_SERVICE_ROLE_KEY are provided.
 * Never confirms a booking from unverified frontend payloads.
 */
export async function POST(request: Request) {
  const cfg = getRazorpayConfigStatus();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";

  if (!cfg.checkoutConfigured || !cfg.serviceRoleConfigured || !secret) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error:
          "Razorpay integration is not active yet. Merchant credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) and SUPABASE_SERVICE_ROLE_KEY are required.",
      },
      { status: 501 }
    );
  }

  try {
    const body = (await request.json()) as {
      bookingId?: number;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      eventType?: "payment.verified" | "payment.failed" | "payment.cancelled";
      amount?: number;
    };

    const bookingId = Number(body.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid bookingId." },
        { status: 400 }
      );
    }

    if (body.eventType === "payment.failed" || body.eventType === "payment.cancelled") {
      const outcome = await processVerifiedRazorpayPayment({
        bookingId,
        eventType: body.eventType,
        paymentOrderId: body.razorpay_order_id || null,
        paymentId: body.razorpay_payment_id || null,
        amount: 0,
        signatureVerified: false,
        rawPayload: body as Record<string, unknown>,
      });
      return NextResponse.json(outcome, { status: outcome.statusCode });
    }

    const orderId = body.razorpay_order_id?.trim() || "";
    const paymentId = body.razorpay_payment_id?.trim() || "";
    const signature = body.razorpay_signature?.trim() || "";

    const signatureVerified = verifyRazorpayCheckoutSignature({
      orderId,
      paymentId,
      signature,
      secret,
    });

    if (!signatureVerified) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Payment signature verification failed. Booking cannot be confirmed.",
        },
        { status: 403 }
      );
    }

    const outcome = await processVerifiedRazorpayPayment({
      bookingId,
      eventType: "payment.verified",
      paymentOrderId: orderId,
      paymentId,
      amount: Number(body.amount ?? 0),
      signatureVerified: true,
      rawPayload: body as Record<string, unknown>,
    });

    return NextResponse.json(outcome, { status: outcome.statusCode });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid verification request." },
      { status: 400 }
    );
  }
}
