import { NextResponse } from "next/server";
import {
  getRazorpayConfigStatus,
  processVerifiedRazorpayPayment,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/razorpay";

/**
 * Prepared Razorpay webhook endpoint supporting payment.captured & payment.failed events.
 * Requires RAZORPAY_WEBHOOK_SECRET and SUPABASE_SERVICE_ROLE_KEY before activation.
 */
export async function POST(request: Request) {
  const cfg = getRazorpayConfigStatus();
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";

  if (!cfg.webhookConfigured || !cfg.serviceRoleConfigured || !webhookSecret) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error:
          "Razorpay webhook processing is not enabled yet. Configure RAZORPAY_WEBHOOK_SECRET and SUPABASE_SERVICE_ROLE_KEY.",
      },
      { status: 501 }
    );
  }

  const signature = request.headers.get("x-razorpay-signature")?.trim() || "";
  const rawBody = await request.text();

  const signatureVerified = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret,
  });

  if (!signatureVerified) {
    return NextResponse.json(
      { ok: false, error: "Invalid webhook signature." },
      { status: 403 }
    );
  }

  try {
    const parsed = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            notes?: { booking_id?: string | number };
          };
        };
      };
    };

    const entity = parsed.payload?.payment?.entity;
    const bookingId = Number(entity?.notes?.booking_id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Missing valid booking_id in webhook notes." },
        { status: 400 }
      );
    }

    const event = parsed.event || "";
    const amountRupees = entity?.amount ? Number(entity.amount) / 100 : 0;

    if (event === "payment.captured") {
      const outcome = await processVerifiedRazorpayPayment({
        bookingId,
        eventType: "payment.captured",
        paymentOrderId: entity?.order_id || null,
        paymentId: entity?.id || null,
        amount: amountRupees,
        signatureVerified: true,
        rawPayload: parsed as Record<string, unknown>,
      });
      return NextResponse.json(outcome, { status: outcome.statusCode });
    }

    if (event === "payment.failed") {
      const outcome = await processVerifiedRazorpayPayment({
        bookingId,
        eventType: "payment.failed",
        paymentOrderId: entity?.order_id || null,
        paymentId: entity?.id || null,
        amount: amountRupees,
        signatureVerified: true,
        rawPayload: parsed as Record<string, unknown>,
      });
      return NextResponse.json(outcome, { status: outcome.statusCode });
    }

    return NextResponse.json({ ok: true, ignored: true, event });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Malformed webhook JSON." },
      { status: 400 }
    );
  }
}
