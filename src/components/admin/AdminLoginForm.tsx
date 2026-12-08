"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock, LogOut, ShieldCheck } from "lucide-react";
import { NexgenLogo } from "@/components/brand/NexgenLogo";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

interface AdminLoginFormProps {
  reason?: "unauthenticated" | "not_admin" | "not_configured" | null;
  currentEmail?: string | null;
}

export function AdminLoginForm({
  reason = "unauthenticated",
  currentEmail = null,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    reason === "not_admin"
      ? `The account (${currentEmail ?? "signed-in user"}) does not have admin privileges in public.admin_users.`
      : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setErrorMsg("Supabase environment variables are missing.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setLoading(false);
      setErrorMsg(error.message);
      return;
    }

    router.refresh();
    setLoading(false);
  };

  const handleSignOutDifferentUser = async () => {
    const supabase = createBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setErrorMsg(null);
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#F5F5F5] flex flex-col justify-center items-center px-5 py-12 font-sans antialiased">
      <div className="w-full max-w-md rounded-xl border border-white/12 bg-[#262626] p-7 sm:p-9 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/12 pb-5">
          <NexgenLogo size="sm" href="/" />
          <span className="inline-flex items-center gap-1.5 rounded bg-[#0D0D0D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#D4FF3A] border border-white/12">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Only
          </span>
        </div>

        <h1 className="mt-6 font-display text-3xl font-extrabold uppercase tracking-tight text-[#F5F5F5]">
          ADMIN PORTAL SIGN IN
        </h1>
        <p className="mt-1.5 text-xs text-[#A3A3A3] leading-relaxed">
          Sign in with your authorized Nexgen admin credentials created in the
          Supabase Dashboard. Public sign-ups are disabled.
        </p>

        {errorMsg && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-400/40 bg-red-500/10 p-3.5 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-300" />
            <div className="space-y-2">
              <p>{errorMsg}</p>
              {reason === "not_admin" && (
                <button
                  type="button"
                  onClick={handleSignOutDifferentUser}
                  className="inline-flex items-center gap-1.5 rounded bg-[#0D0D0D] px-2.5 py-1 text-[11px] font-semibold text-[#F5F5F5] hover:text-[#D4FF3A]"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Sign out and switch account</span>
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
            >
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@nexgenboxcricket.in"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0D0D0D] px-3.5 py-2.5 text-sm text-[#F5F5F5] placeholder:text-white/30 focus:border-[#D4FF3A] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#A3A3A3]" />
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-lg border border-white/15 bg-[#0D0D0D] py-2.5 pl-10 pr-4 text-sm text-[#F5F5F5] placeholder:text-white/30 focus:border-[#D4FF3A] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4FF3A] py-3.5 text-xs font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#C0EB28] disabled:opacity-50"
          >
            {loading ? "SIGNING IN..." : "SIGN IN TO DASHBOARD"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/12 flex items-center justify-between text-xs text-[#A3A3A3]">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 hover:text-[#D4FF3A] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Website</span>
          </Link>
          <Link
            href="/booking"
            className="hover:text-[#D4FF3A] transition-colors"
          >
            Booking Page →
          </Link>
        </div>
      </div>
    </div>
  );
}
