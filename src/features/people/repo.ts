import "server-only";
import { cache } from "react";
import type { DbClient } from "@/shared/supabase/server";

export type Person = {
  id: string;
  code: string;
  fullName: string;
  title: string;
  email: string;
  department: string | null;
  managerId: string | null;
  hireDate: string;
  endDate: string | null;
};

/** Once per page render (see listCycles). */
export const listPeople = cache(async (db: DbClient): Promise<Map<string, Person>> => {
  const { data, error } = await db
    .from("employees")
    .select("id, code, full_name, title, email, manager_id, hire_date, end_date, departments(name)")
    .order("full_name");
  if (error) throw new Error(error.message);
  return new Map(
    (data ?? []).map((e) => [
      e.id,
      {
        id: e.id,
        code: e.code,
        fullName: e.full_name,
        title: e.title,
        email: e.email,
        department: (e.departments as unknown as { name: string } | null)?.name ?? null,
        managerId: e.manager_id,
        hireDate: e.hire_date,
        endDate: e.end_date,
      },
    ]),
  );
});

export function isActive(p: Pick<Person, "endDate">, today = new Date()) {
  return !p.endDate || new Date(p.endDate) > today;
}
