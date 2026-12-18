import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { PolicyPageShell } from "@/components/layout/PolicyPageShell";
import { BUSINESS_CONTACT } from "@/lib/config/site-data";
import {
  DEFAULT_PUBLIC_WEBSITE_CONFIG,
  getPublicWebsiteConfig,
} from "@/lib/supabase/site-config";
import type { PublicWebsiteConfig } from "@/types/domain";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and conditions for booking Turf 1 (Big Turf) and Turf 2 (Small Turf) at Nexgen Box Cricket, including 10% online advance and 10-minute reservation holds.",
};

function TermsContent({ config }: { config: PublicWebsiteConfig }) {
  const bigTurf = config.turfs.find((t) => t.id === "turf-1");
  const smallTurf = config.turfs.find((t) => t.id === "turf-2");

  return (
    <PolicyPageShell
      config={config}
      eyebrow="TERMS OF SERVICE"
      title="TERMS & CONDITIONS"
      subtitle={`Governing turf reservations and venue usage at ${BUSINESS_CONTACT.brandName} (${BUSINESS_CONTACT.websiteUrl}).`}
    >
      <section className="rounded-xl border border-white/12 bg-[#141414] p-6 space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          1. Services &amp; Turf Pricing
        </h2>
        <p>
          Nexgen Box Cricket provides hourly indoor box cricket turf bookings across
          two independent turfs, open daily from 06:00 AM to 12:00 AM:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[#F5F5F5]">
          <li>
            <strong>Turf 1 – {bigTurf?.name ?? "Big Turf"}:</strong> Mon–Fri ₹
            {bigTurf?.weekdayRate ?? 800}/hour • Sat–Sun ₹
            {bigTurf?.weekendRate ?? 1000}/hour
          </li>
          <li>
            <strong>Turf 2 – {smallTurf?.name ?? "Small Turf"}:</strong> Mon–Fri ₹
            {smallTurf?.weekdayRate ?? 600}/hour • Sat–Sun ₹
            {smallTurf?.weekendRate ?? 700}/hour
          </li>
          <li>
            <strong>Morning Special (Active Offer):</strong> Book 1 Hour, Play 2
            Hours — valid every day for bookings starting between 9:00 AM and 3:00
            PM on either turf at the applicable 1-hour weekday or weekend rate.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-white/12 bg-[#141414] p-6 space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          2. Online Booking, 10% Advance &amp; Slot Confirmation
        </h2>
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>
            Select Turf 1 (Big Turf) or Turf 2 (Small Turf), booking date, playing
            duration (1 to 4 hours), and an available 30-minute starting time.
          </li>
          <li>
            Proceeding to payment places a{" "}
            <strong className="text-[#F5F5F5]">
              temporary 10-minute slot reservation
            </strong>{" "}
            so another player cannot reserve overlapping slots during checkout.
          </li>
          <li>
            <strong className="text-[#F5F5F5]">
              10% of the total booking amount
            </strong>{" "}
            is payable online as advance through Razorpay (e.g., ₹60 on ₹600, ₹80
            on ₹800, ₹100 on ₹1,000, ₹160 on ₹1,600, ₹200 on ₹2,000). The remaining{" "}
            <strong className="text-[#F5F5F5]">90% balance</strong> is payable at
            the venue.
          </li>
          <li>
            Once Razorpay checkout is live and backend server verification confirms
            payment, the booking is{" "}
            <strong className="text-[#F5F5F5]">
              automatically confirmed without manual admin approval
            </strong>
            . Failed or expired holds automatically release the reserved slots.
          </li>
          <li>
            <em>Current Gateway Notice:</em> Online Razorpay payment is currently
            being configured. Until merchant checkout is activated, no real online
            payment is charged on the site and temporary holds do not convert into
            confirmed bookings without verified payment.
          </li>
        </ol>
      </section>

      <section className="rounded-xl border border-white/12 bg-[#141414] p-6 space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          3. Venue Usage &amp; Schedule Integrity
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Each booking applies only to the selected turf, date, and confirmed start
            to end time window.
          </li>
          <li>
            Offline bookings and admin maintenance blocks recorded by Nexgen staff
            are locked on the same schedule to prevent double-booking.
          </li>
          <li>
            Players must use clean athletic footwear suitable for artificial cricket
            turf and follow on-site staff safety instructions.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-6 space-y-2.5">
        <span className="inline-block rounded bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/30">
          Pending Business Owner Approval
        </span>
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          4. Additional Legal Details Awaiting Owner Confirmation
        </h2>
        <p className="text-[#F5F5F5]/90">
          To keep website commitments completely accurate for payment-gateway
          review, the following items are marked for final owner confirmation before
          live payment launch:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-[#F5F5F5]/85">
          <li>Registered legal business entity name &amp; full street address.</li>
          <li>Late-arrival grace window and no-show handling policy.</li>
          <li>Governing law and local dispute jurisdiction city.</li>
        </ul>
      </section>
    </PolicyPageShell>
  );
}

async function TermsLoader() {
  await connection();
  const config = await getPublicWebsiteConfig();
  return <TermsContent config={config} />;
}

export default function TermsPage() {
  return (
    <Suspense
      fallback={<TermsContent config={DEFAULT_PUBLIC_WEBSITE_CONFIG} />}
    >
      <TermsLoader />
    </Suspense>
  );
}
