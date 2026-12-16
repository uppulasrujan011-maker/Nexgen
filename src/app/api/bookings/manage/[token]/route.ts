import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  hashManagementToken,
  isValidRawManagementToken,
  loadManagedBookingPayload,
} from "@/lib/bookings/manage";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_CUSTOMER_ACTIONS = new Set([
  "cancel_pending",
  "request_cancellation",
  "request_extension",
]);

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const payload = await loadManagedBookingPayload(token);

  if (!payload) {
    return NextResponse.json(
      { ok: false, error: "Invalid or expired booking management link." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, payload });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  if (!isValidRawManagementToken(token)) {
    return NextResponse.json(
      { ok: false, error: "Invalid or expired booking management token." },
      { status: 404 }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: string;
      reason?: string;
      extensionMinutes?: number;
    };

    const action = typeof body.action === "string" ? body.action.trim() : "";

    if (!ALLOWED_CUSTOMER_ACTIONS.has(action)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Unauthorized or unsupported booking action. Admin approval is required for approvals.",
        },
        { status: 403 }
      );
    }

    const tokenHash = hashManagementToken(token);
    const supabase = await createServerSupabaseClient();

    if (action === "cancel_pending") {
      const reason =
        typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
      const { error } = await supabase.rpc("customer_cancel_pending_by_token", {
        p_token_hash: tokenHash,
        p_reason: reason || null,
      });

      if (error) {
        const statusCode =
          error.code === "P0002" ? 404 : error.code === "P0001" ? 400 : 500;
        return NextResponse.json(
          { ok: false, error: error.message },
          { status: statusCode }
        );
      }
    } else if (action === "request_cancellation") {
      const reason =
        typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
      const { error } = await supabase.rpc(
        "customer_request_cancellation_by_token",
        {
          p_token_hash: tokenHash,
          p_reason: reason || null,
        }
      );

      if (error) {
        const statusCode =
          error.code === "P0002" ? 404 : error.code === "P0001" ? 400 : 500;
        return NextResponse.json(
          { ok: false, error: error.message },
          { status: statusCode }
        );
      }
    } else if (action === "request_extension") {
      const extMinutes = Number(body.extensionMinutes);
      if (extMinutes !== 60 && extMinutes !== 120) {
        return NextResponse.json(
          {
            ok: false,
            error: "Please choose a valid extension duration (+1 Hour or +2 Hours).",
          },
          { status: 400 }
        );
      }

      const { error } = await supabase.rpc(
        "customer_request_extension_by_token",
        {
          p_token_hash: tokenHash,
          p_extension_minutes: extMinutes,
        }
      );

      if (error) {
        const isConflict = error.code === "23505";
        const statusCode = isConflict
          ? 409
          : error.code === "P0002"
          ? 404
          : error.code === "P0001"
          ? 400
          : 500;
        return NextResponse.json(
          { ok: false, conflict: isConflict, error: error.message },
          { status: statusCode }
        );
      }
    }

    const updatedPayload = await loadManagedBookingPayload(token);
    if (!updatedPayload) {
      return NextResponse.json(
        { ok: false, error: "Booking updated, but reload failed." },
        { status: 500 }
      );
    }

    revalidatePath("/booking");
    revalidatePath("/admin");

    return NextResponse.json({ ok: true, payload: updatedPayload });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
