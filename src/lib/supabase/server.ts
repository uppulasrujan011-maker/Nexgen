import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function getSupabasePublicEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) return null;
  return { url, key };
}

export async function createServerSupabaseClient() {
  const env = getSupabasePublicEnv();
  if (!env) {
    throw new Error(
      "Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) are missing."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignored in Server Components when middleware/proxy handles refresh
        }
      },
    },
  });
}

export interface VerifiedAdminContext {
  userId: string;
  email: string;
}

/**
 * Server-side authorization check:
 * 1. Verifies the user via Supabase Auth (`getUser()`).
 * 2. Confirms admin role via `app_metadata.role === 'admin'` OR active row in
 *    `public.admin_users` (enforced via RLS).
 */
export async function getVerifiedAdmin(): Promise<{
  configured: boolean;
  admin: VerifiedAdminContext | null;
  notAuthorizedReason: "unauthenticated" | "not_admin" | "not_configured" | null;
}> {
  const env = getSupabasePublicEnv();
  if (!env) {
    return {
      configured: false,
      admin: null,
      notAuthorizedReason: "not_configured",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return {
      configured: true,
      admin: null,
      notAuthorizedReason: "unauthenticated",
    };
  }

  const hasMetadataAdmin = user.app_metadata?.role === "admin";
  if (hasMetadataAdmin) {
    return {
      configured: true,
      admin: { userId: user.id, email: user.email },
      notAuthorizedReason: null,
    };
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from("admin_users")
    .select("id, is_active")
    .eq("is_active", true)
    .ilike("email", user.email)
    .maybeSingle();

  if (adminErr || !adminRow) {
    return {
      configured: true,
      admin: null,
      notAuthorizedReason: "not_admin",
    };
  }

  return {
    configured: true,
    admin: { userId: user.id, email: user.email },
    notAuthorizedReason: null,
  };
}
