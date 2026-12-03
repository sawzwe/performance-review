"use server";

import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/shared/supabase/server";
import { requireRole } from "@/shared/auth/session";
import { fd, runAction } from "@/shared/action";
import type { ActionResult } from "@/shared/ui/forms";
import { SENIORITIES } from "@/types/database";
import { addEmployee } from "./service";

/** HR adds a person to the company. They get an employee record; a login is set up separately. */
export async function addPersonAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireRole("hr");
  const t = await getTranslations("people.add");
  return runAction(async () => {
    const v = z
      .object({
        fullName: z.string().trim().min(2, t("err.name")).max(80),
        email: z.email(t("err.email")).trim().toLowerCase(),
        title: z.string().trim().min(2, t("err.title")).max(80),
        departmentId: z.uuid(t("err.department")),
        managerId: z.union([z.uuid(), z.literal("")]).optional(),
        seniority: z.union([z.enum(SENIORITIES as [string, ...string[]]), z.literal("auto")]).optional(),
        hireDate: z.iso.date(t("err.hireDate")),
      })
      .parse(fd(form));
    const name = await addEmployee(await createClient(), user.employeeId, {
      fullName: v.fullName,
      email: v.email,
      title: v.title,
      departmentId: v.departmentId,
      managerId: v.managerId || null,
      seniority: v.seniority && v.seniority !== "auto" ? (v.seniority as (typeof SENIORITIES)[number]) : null,
      hireDate: v.hireDate,
    }).catch((e: Error) => {
      throw new Error(e.message === "DUPLICATE_EMAIL" ? t("err.duplicate") : e.message);
    });
    return t("done", { name });
  });
}
