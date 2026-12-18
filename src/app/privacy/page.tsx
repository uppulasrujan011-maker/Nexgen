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
  title: "Privacy Policy",
  description:
    "How Nexgen Box Cricket collects, stores, and protects customer details submitted for turf availability checks, slot holds, and Razorpay advance payments.",
};

function PrivacyContent({ config }: { config: PublicWebsiteConfig }) {
  return (
    <PolicyPageShell
      config={config}
      eyebrow="DATA & PRIVACY"
      title="PRIVACY POLICY"
      subtitle={`How ${BUSINESS_CONTACT.brandName} handles player contact details and booking records on ${BUSINESS_CONTACT.websiteUrl}.`}
    >
      <section className="rounded-xl border border-white/12 bg-[#141414] p-6 space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          1. Information We Collect
        </h2>
        <p>
          When you reserve a turf slot on Nexgen Box Cricket, we collect only the
          details needed to hold and manage your booking:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Customer or team captain name and mobile / WhatsApp number.</li>
          <li>Optional player count and optional match notes.</li>
          <li>
            Selected turf (Big Turf or Small Turf), booking date, time window, and
            calculated 10% / 90% fee breakdown.
          </li>
          <li>
            Payment gateway order ID, payment reference, and verification status
            returned by Razorpay (once online checkout is active).
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-white/12 bg-[#141414] p-6 space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          2. How We Use Customer Information
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>To check live turf availability and hold slots for 10 minutes.</li>
          <li>
            To verify 10% advance payments via backend signature/webhook checks and
            auto-confirm eligible bookings.
          </li>
          <li>
            To generate a private booking reference and unguessable management link (
            <code className="text-[#D4FF3A]">/booking/manage/[token]</code>).
          </li>
          <li>
            To contact you regarding schedule updates, cancellations, or support
            inquiries.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-white/12 bg-[#141414] p-6 space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          3. Data Protection &amp; Payment Processing
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Booking records are stored in Supabase PostgreSQL protected by Row Level
            Security (RLS). Public visitors can view only anonymous occupied slot
            hours — customer names and phone numbers are never exposed publicly.
          </li>
          <li>
            Card, UPI, and net-banking credentials are handled directly by Razorpay
            once live merchant checkout is activated; Nexgen does not collect or
            store sensitive payment instrument numbers on its servers.
          </li>
          <li>
            We do not sell or rent customer phone numbers to third-party marketers.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-6 space-y-2.5">
        <span className="inline-block rounded bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/30">
          Pending Business Owner Approval
        </span>
        <h2 className="font-display text-2xl font-extrabold uppercase text-[#F5F5F5]">
          4. Items Awaiting Owner Confirmation
        </h2>
        <ul className="list-disc pl-5 space-y-1 text-[#F5F5F5]/85">
          <li>Formal booking-record retention duration after match completion.</li>
          <li>
            Named registered entity / grievance contact designation (currently routed
            to{" "}
            <strong className="text-[#F5F5F5]">{BUSINESS_CONTACT.email}</strong>).
          </li>
        </ul>
      </section>
    </PolicyPageShell>
  );
}

async function PrivacyLoader() {
  await connection();
  const config = await getPublicWebsiteConfig();
  return <PrivacyContent config={config} />;
}

export default function PrivacyPage() {
  return (
    <Suspense
      fallback={<PrivacyContent config={DEFAULT_PUBLIC_WEBSITE_CONFIG} />}
    >
      <PrivacyLoader />
    </Suspense>
  );
}
