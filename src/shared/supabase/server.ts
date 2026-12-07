import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/shared/config/env";
import type { Database } from "@/types/database";

/**
 * A Supabase client that acts as the signed-in user, so row-level security always applies.
 * One per request: while a page renders, every caller gets the same client (React cache
 * is scoped to the request), which lets the per-request caches below share their results.
 * Server actions get a fresh one each call.
 */
export const createClient = cache(async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there. proxy.ts refreshes the session.
        }
      },
    },
  });
});

export type DbClient = Awaited<ReturnType<typeof createClient>>;
