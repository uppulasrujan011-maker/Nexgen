import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, KeyRound } from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { ManageBookingClient } from "@/components/booking/ManageBookingClient";
import { loadManagedBookingPayload } from "@/lib/bookings/manage";

export const metadata: Metadata = {
  title: "Manage Your Booking | NEXGEN BOX CRICKET",
  description:
    "View booking status, request cancellation, or extend your indoor box cricket slot at Nexgen Box Cricket.",
  robots: { index: false, follow: false },
};

async function ManageBookingLoader({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  const payload = await loadManagedBookingPayload(token);

  if (!payload) {
    return (
      <div className="min-h-screen w-full bg-[#0D0D0D] text-[#F5F5F5] font-sans antialiased flex flex-col">
        <header className="border-b border-white/12 bg-[#0D0D0D]">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
            <NexgenLogo size="md" />
            <Link
              href="/booking"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#262626] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#F5F5F5] hover:border-[#D4FF3A] hover:text-[#D4FF3A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Booking Page</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-white/15 bg-[#141414] p-7 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
              Invalid or Expired Booking Link
            </h1>
            <p className="mt-2 text-xs text-[#A3A3A3] leading-relaxed">
              This private booking management link is invalid or could not be
              verified. For security, booking details are only accessible using
              the unique link created when your booking was submitted.
            </p>
            <Link
              href="/booking"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4FF3A] py-3 text-xs font-extrabold uppercase tracking-wider text-[#111111] hover:bg-[#C0EB28]"
            >
              Return to Booking Page
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return <ManageBookingClient token={token} initialPayload={payload} />;
}

export default function ManageBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0D0D0D] text-[#A3A3A3] flex items-center justify-center text-xs uppercase tracking-wider">
          Loading booking details...
        </div>
      }
    >
      <ManageBookingLoader params={params} />
    </Suspense>
  );
}
