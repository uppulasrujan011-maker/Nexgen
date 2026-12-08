import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  createServerSupabaseClient,
  getVerifiedAdmin,
} from "@/lib/supabase/server";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

async function AdminLoginGate() {
  await connection();
  const { configured, admin, notAuthorizedReason } = await getVerifiedAdmin();

  if (!configured) {
    return <AdminLoginForm reason="not_configured" />;
  }

  if (admin) {
    redirect("/admin");
  }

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

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0D0D0D] text-[#F5F5F5] flex items-center justify-center text-sm text-[#A3A3A3]">
          Loading Admin Sign In...
        </div>
      }
    >
      <AdminLoginGate />
    </Suspense>
  );
}
