import { Suspense } from "react";
import { connection } from "next/server";
import {
  createServerSupabaseClient,
  getVerifiedAdmin,
} from "@/lib/supabase/server";
import { loadWebsiteConfigWithClient } from "@/lib/supabase/site-config";
import type { BookingRecord } from "@/lib/supabase/client";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

async function AdminServerGate() {
  await connection();
  const { configured, admin, notAuthorizedReason } = await getVerifiedAdmin();

  if (!configured) {
    return <AdminLoginForm reason="not_configured" />;
  }

  if (!admin) {
    let currentEmail: string | null = null;
    if (notAuthorizedReason === "not_admin") {
      const supabase = await createServerSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      currentEmail = user?.email ?? null;
    }
    return (
      <AdminLoginForm
        reason={notAuthorizedReason}
        currentEmail={currentEmail}
      />
    );
  }

  const supabase = await createServerSupabaseClient();
  // Clean up any expired 10-minute payment holds before listing bookings
  await supabase.rpc("release_expired_reservations");

  const [{ data }, initialSiteConfig] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .order("booking_date", { ascending: true })
      .order("start_hour", { ascending: true })
      .order("created_at", { ascending: false }),
    loadWebsiteConfigWithClient(supabase, { includeInactiveOffers: true }),
  ]);

  return (
    <AdminDashboardClient
      initialBookings={(data as BookingRecord[]) ?? []}
      initialSiteConfig={initialSiteConfig}
      adminEmail={admin.email}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0D0D0D] text-[#F5F5F5] flex items-center justify-center text-sm text-[#A3A3A3]">
          Loading Nexgen Admin Portal...
        </div>
      }
    >
      <AdminServerGate />
    </Suspense>
  );
}
