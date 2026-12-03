"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button, Field, Input, Select } from "@/shared/ui";
import { PendingContext, SubmitButton, useFormAction } from "@/shared/ui/forms";
import { SENIORITIES } from "@/types/database";
import { addPersonAction } from "../actions";

/**
 * Add a person to the company. Seniority defaults to "from job title"
 * (the same rule the database uses), so HR only sets it when the title is misleading.
 */
export function AddPersonDialog({ departments, managers, today }: { departments: { id: string; name: string }[]; managers: { id: string; name: string; title: string }[]; today: string }) {
  const t = useTranslations("people.add");
  const tl = useTranslations("people.level");
  const ref = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { state, onSubmit, pending } = useFormAction(addPersonAction);

  // After a successful add: clear the form and close.
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      ref.current?.close();
    }
  }, [state]);

  return (
    <>
      <Button onClick={() => ref.current?.showModal()}>{t("open")}</Button>
      {state?.ok && (
        <p role="status" className="t-small rounded-full bg-success-soft px-3 py-2 text-success">{state.message}</p>
      )}
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-auto w-[min(94vw,560px)] rounded-xl bg-surface p-0 text-ink shadow-pop backdrop:bg-ink/40 backdrop:backdrop-blur-[2px]"
      >
        <PendingContext.Provider value={pending}>
        <form ref={formRef} onSubmit={onSubmit} className="space-y-4 p-6">
          <div>
            <h2 className="t-h2">{t("title")}</h2>
            <p className="t-small mt-1 text-ink-3">{t("hint")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("name")} className="sm:col-span-2">{(p) => <Input {...p} name="fullName" required autoComplete="off" />}</Field>
            <Field label={t("email")}>{(p) => <Input {...p} name="email" type="email" required autoComplete="off" />}</Field>
            <Field label={t("jobTitle")}>{(p) => <Input {...p} name="title" required placeholder={t("jobTitleHint")} />}</Field>
            <Field label={t("department")}>
              {(p) => (
                <Select {...p} name="departmentId" required defaultValue="">
                  <option value="" disabled>{t("choose")}</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              )}
            </Field>
            <Field label={t("manager")}>
              {(p) => (
                <Select {...p} name="managerId" defaultValue="">
                  <option value="">{t("noManager")}</option>
                  {managers.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.title}</option>)}
                </Select>
              )}
            </Field>
            <Field label={t("level")} hint={t("levelHint")}>
              {(p) => (
                <Select {...p} name="seniority" defaultValue="auto">
                  <option value="auto">{t("levelAuto")}</option>
                  {SENIORITIES.map((s) => <option key={s} value={s}>{tl(s)}</option>)}
                </Select>
              )}
            </Field>
            <Field label={t("hireDate")}>{(p) => <Input {...p} name="hireDate" type="date" required defaultValue={today} />}</Field>
          </div>
          {state?.error && <p role="alert" className="t-small rounded-lg bg-danger-soft px-4 py-3 text-danger">{state.error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => ref.current?.close()}>{t("cancel")}</Button>
            <SubmitButton>{t("submit")}</SubmitButton>
          </div>
        </form>
        </PendingContext.Provider>
      </dialog>
    </>
  );
}
