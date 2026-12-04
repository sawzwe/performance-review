import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/shared/supabase/server";
import type { AppRole } from "@/types/database";

export type CurrentUser = {
  userId: string;
  employeeId: string;
  role: AppRole;
  fullName: string;
  title: string;
  email: string;
  /** Has direct reports or is a reviewer in any cycle. HR can also be a manager. */
  managesPeople: boolean;
};

/**
 * Data Access Layer entry point: who is signed in, with their role.
 * Cached per request, so every component can call it.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, employee_id, employees!profiles_employee_id_fkey(full_name, title, email)")
    .eq("user_id", userId)
    .single();
  if (!profile) return null;

  const emp = profile.employees as unknown as { full_name: string; title: string; email: string };
  const [{ count: reports }, { count: reviews }] = await Promise.all([
    supabase.from("employees").select("id", { count: "exact", head: true }).eq("manager_id", profile.employee_id),
    supabase
      .from("participants")
      .select("id", { count: "exact", head: true })
      .or(`reviewer_id.eq.${profile.employee_id},secondary_reviewer_id.eq.${profile.employee_id}`),
  ]);

  return {
    userId,
    employeeId: profile.employee_id,
    role: profile.role,
    fullName: emp.full_name,
    title: emp.title,
    email: emp.email,
    managesPeople: (reports ?? 0) > 0 || (reviews ?? 0) > 0,
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // Signed in but no profile (e.g. the login was unlinked): /login would send them
    // straight back home and loop, so sign them out first and say why.
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    redirect(data?.claims?.sub ? "/auth/signout?reason=no_profile" : "/login");
  }
  return user;
}

/** Page-level guard. "manager" means anyone who manages or reviews people. */
export async function requireRole(...roles: ("hr" | "manager" | "employee")[]): Promise<CurrentUser> {
  const user = await requireUser();
  const ok =
    roles.includes(user.role) || (roles.includes("manager") && user.managesPeople) || roles.includes("employee");
  if (!ok) notFound();
  return user;
}

/** Where each role lands after login. */
export function homeFor(user: CurrentUser) {
  if (user.role === "hr") return "/hr";
  if (user.managesPeople) return "/team";
  return "/me";
}
