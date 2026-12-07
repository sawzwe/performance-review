"use client";

import { navStart } from "@/shared/ui/NavProgress";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ActionDialog, Avatar, Badge, Field, InfoTip, Input, RadioCards, Select, Table, Td, Th, Textarea, cx, type Tone } from "@/shared/ui";
import { assignReviewerAction, closeWithoutReviewAction, extendDeadlineAction, reopenParticipantAction, setScopeAction } from "@/features/cycles/actions";
import { ActionForm, SubmitButton } from "@/shared/ui/forms";
import type { BoardRow, BoardStatus } from "../service";
import { RemindButton } from "./RemindButton";

const statusTone: Record<BoardStatus, Tone> = { upcoming: "neutral", waiting: "warning", ready: "success", closed: "neutral", excluded: "neutral", completed: "info" };

/** Overlapping avatars; names are in the tooltip and for screen readers. */
function Faces({ people, label }: { people: { id: string; name: string; role: string }[]; label: string }) {
  if (!people.length) return <span className="text-ink-3">–</span>;
  return (
    <span className="flex items-center" aria-label={`${label}: ${people.map((p) => p.name).join(", ")}`}>
      {people.map((p, i) => (
        <span key={p.id + p.role} title={p.name} className={cx("rounded-full ring-2 ring-surface", i > 0 && "-ml-2")}>
          <Avatar name={p.name} size={30} />
        </span>
      ))}
    </span>
  );
}

/**
 * HR's review board: status chips with counts (they filter), search and department,
 * who has responded and who is pending, and the fixes HR can make on each row.
 */
export function ReviewsBoard({ cycleId, cycleName, rows, managers, today, open, editable }: { cycleId: string; cycleName: string; rows: BoardRow[]; managers: { id: string; name: string; title: string }[]; today: string; /** Reviews are open: HR can still close people without a review. */ open: boolean; /** Before calibration: HR can still change who is ranked or left out. */ editable: boolean }) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState<BoardStatus | "all">("all");
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  // Before reviews open everyone is "not started"; afterwards that chip isn't needed.
  const STATUSES: BoardStatus[] = rows.some((r) => r.status === "upcoming") ? ["upcoming", "excluded"] : ["waiting", "ready", "closed", "excluded", "completed"];
  const departments = useMemo(() => [...new Set(rows.map((r) => r.person.department).filter(Boolean) as string[])].sort(), [rows]);

  const scoped = rows.filter((r) => (!dept || r.person.department === dept) && (!q.trim() || [r.person.name, r.reviewer?.name ?? ""].some((v) => v.toLowerCase().includes(q.trim().toLowerCase()))));
  const shown = scoped.filter((r) => status === "all" || r.status === status);
  const count = (s: BoardStatus | "all") => scoped.filter((r) => s === "all" || r.status === s).length;
  // Only the manager's review gives a rating, so "waiting" means no manager review yet
  // (late, or no reviewer). A missing self review doesn't hold anyone up.
  const noRating = (r: BoardRow) => r.status === "waiting";
  const waiting = rows.filter(noRating);
  // The dialog to stop waiting: one person (from a row) or everyone still waiting (banner).
  const closeDialog = (ids: string[], trigger: string, variant: "ghost" | "primary", title: string, demo?: string) => (
    <ActionDialog demo={demo} trigger={trigger} triggerVariant={variant} title={title} description={t("close.hint")} action={closeWithoutReviewAction} submitLabel={t("close.submit", { n: ids.length })} cancelLabel={t("cancel")}>
      {ids.map((id) => <input key={id} type="hidden" name="participantId" value={id} />)}
      <Field label={t("close.reason")}>{(p) => <Textarea {...p} name="note" rows={2} required className="min-h-[72px]" defaultValue={t("close.defaultReason")} />}</Field>
    </ActionDialog>
  );
  // Who counts, and how: ranked (normal), reviewed but not ranked, or left out of the cycle.
  const scopeDialog = (r: BoardRow) => {
    const current = r.status === "excluded" ? "exclude" : r.rankable ? "rank" : "norank";
    return (
      <ActionDialog trigger={t("scope.open")} triggerVariant="ghost" title={t("scope.title", { name: r.person.name })} description={t("scope.hint")} action={setScopeAction} submitLabel={t("scope.submit")} cancelLabel={t("cancel")}>
        <input type="hidden" name="participantId" value={r.participantId} />
        <RadioCards
          name="scope"
          legend={t("scope.legend")}
          defaultValue={current}
          oneColumn
          options={(["rank", "norank", "exclude"] as const).map((k) => ({ value: k, label: t(`scope.${k}`), description: t(`scope.${k}Hint`) }))}
        />
        <Field label={t("scope.reason")}>{(p) => <Textarea {...p} name="note" rows={2} className="min-h-[72px]" defaultValue={current === "rank" ? "" : (r.note ?? "")} placeholder={t("scope.reasonHint")} />}</Field>
      </ActionDialog>
    );
  };
  const fmt = (d: string) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

  return (
    <div className="space-y-4">
      {/* Status chips: count + filter, like the review tools HR already knows */}
      <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6" role="group" aria-label={t("statusFilter")}>
        {(["all", ...STATUSES] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={cx(
              "flex items-center justify-between rounded-lg px-4 py-3 text-left transition-shadow",
              status === s ? "bg-surface shadow-[inset_0_0_0_3px_var(--color-ink)]" : "bg-surface shadow-[inset_0_0_0_2px_var(--color-line)] hover:shadow-[inset_0_0_0_2px_var(--color-line-strong)]",
            )}
          >
            <span className="text-[14px] font-extrabold">{t(`status.${s}`)}</span>
            <span className="num text-[20px] font-black">{count(s)}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="h-11 min-h-0 w-[min(100%,280px)]! py-0" />
        <Select value={dept} onChange={(e) => setDept(e.target.value)} aria-label={t("department")} className="h-11 min-h-0 w-auto! py-0">
          <option value="">{t("allDepartments")}</option>
          {departments.map((d) => <option key={d} value={d}>{d}</option>)}
        </Select>
        <p className="t-small ml-auto text-ink-3">{t("cycle", { name: cycleName })}</p>
        {/* HR doesn't have to wait forever: close everyone still waiting in one go. */}
        {open && waiting.length > 0 && closeDialog(waiting.map((r) => r.participantId), t("close.all", { n: waiting.length }), "primary", t("close.titleAll", { n: waiting.length }))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-xl bg-surface p-10 text-center shadow-card">
          <p className="t-h3">{t("empty")}</p>
        </div>
      ) : (
        <Table caption={t("caption", { name: cycleName })}>
          <thead>
            <tr>
              <Th>{t("col.reviewee")}</Th>
              <Th>{t("col.reviewer")}</Th>
              <Th>{t("col.submitted")}</Th>
              <Th>
                <span className="inline-flex items-center gap-1.5">{t("col.pending")}<InfoTip label={t("col.pending")}>{t("help.pending")}</InfoTip></span>
              </Th>
              <Th>
                <span className="inline-flex items-center gap-1.5">{t("col.status")}<InfoTip label={t("col.status")}>
                  {STATUSES.map((k) => (
                    <span key={k} className="mt-1.5 block first:mt-0"><b>{t(`status.${k}`)}</b>: {t(`help.${k}`)}</span>
                  ))}
                </InfoTip></span>
              </Th>
              <Th>{t("col.due")}</Th>
              <Th className="text-right">
                <span className="inline-flex items-center gap-1.5">{t("col.actions")}<InfoTip label={t("col.actions")}>{t("help.actions")}</InfoTip></span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.participantId} tabIndex={0} onClick={(e) => { if ((e.target as HTMLElement).closest("button, a, input, select, textarea, label, dialog")) return; navStart(); router.push(`/hr/people/${r.person.id}`); }} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) { navStart(); router.push(`/hr/people/${r.person.id}`); } }} className="cursor-pointer transition-colors hover:bg-sunken focus-visible:bg-sunken">
                <Td>
                  <span className="flex items-center gap-3">
                    <Avatar name={r.person.name} size={34} />
                    <span className="min-w-0">
                      <span className="block font-extrabold whitespace-nowrap">{r.person.name}</span>
                      <span className="t-small block whitespace-nowrap text-ink-3">{r.person.department}</span>
                    </span>
                  </span>
                </Td>
                <Td className="whitespace-nowrap">
                  {r.needsReviewer ? (
                    <Badge tone="danger" dot>{r.reviewer ? t("reviewerLeft", { name: r.reviewer.name }) : t("noReviewer")}</Badge>
                  ) : (
                    <span className="text-ink-2">{r.reviewer?.name}</span>
                  )}
                </Td>
                <Td><Faces people={r.submitted} label={t("col.submitted")} /></Td>
                <Td>
                  <span className="flex items-center gap-2">
                    <Faces people={r.pending} label={t("col.pending")} />
                    {r.drafts.length > 0 && r.status === "waiting" && <span className="t-small text-ink-3">{t("drafts", { n: r.drafts.length })}</span>}
                  </span>
                </Td>
                <Td className="whitespace-nowrap">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={statusTone[r.status]} dot>{t(`status.${r.status}`)}</Badge>
                    {!r.rankable && (r.status === "upcoming" || r.status === "waiting" || r.status === "ready" || r.status === "completed") && <Badge>{t("notRanked")}</Badge>}
                  </span>
                  {!r.rankable && r.status !== "excluded" && r.status !== "closed" && r.note && <span className="t-small mt-1 block max-w-[220px] truncate text-ink-3" title={r.note}>{r.note}</span>}
                  {(r.status === "closed" || r.status === "excluded") && r.note && <span className="t-small mt-1 block max-w-[220px] truncate text-ink-3" title={r.note}>{r.note}</span>}
                </Td>
                <Td className="whitespace-nowrap">
                  {r.status === "waiting" ? (
                    r.overdueDays > 0 ? <Badge tone="danger">{t("overdue", { days: r.overdueDays })}</Badge> : <span className="text-ink-2">{fmt(r.deadline)}{r.extended && <span className="t-small block text-info">{t("extended")}</span>}</span>
                  ) : (
                    <span className="text-ink-3">–</span>
                  )}
                </Td>
                {/* The whole actions cell belongs to its buttons: a click near one never opens the profile. */}
                <Td className="cursor-default" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1.5">
                    {r.needsReviewer && (
                      <ActionDialog demo="assign-reviewer" trigger={t("assign.open")} title={t("assign.title", { name: r.person.name })} description={t("assign.hint")} action={assignReviewerAction} submitLabel={t("assign.submit")} cancelLabel={t("cancel")}>
                        <input type="hidden" name="participantId" value={r.participantId} />
                        <Field label={t("assign.reviewer")}>
                          {(p) => (
                            <Select {...p} name="reviewerId" required defaultValue="">
                              <option value="" disabled>{t("assign.choose")}</option>
                              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.title}</option>)}
                            </Select>
                          )}
                        </Field>
                      </ActionDialog>
                    )}
                    {r.status === "waiting" && !r.needsReviewer && r.overdueDays > 0 && r.reviewer && (
                      <RemindButton
                        cycleId={cycleId}
                        reviewerId={r.reviewer.id}
                        message={t("remindMessage", { name: r.person.name, cycle: cycleName })}
                        label={t("remind")}
                        doneLabel={t("reminded")}
                        alreadyLabel={r.remindedAt && r.remindedAt.slice(0, 10) === today ? t("remindedToday") : undefined}
                      />
                    )}
                    {open && noRating(r) && closeDialog([r.participantId], t("close.one"), "ghost", t("close.titleOne", { name: r.person.name }), "close-review")}
                    {open && r.status === "closed" && (
                      <ActionForm action={reopenParticipantAction}>
                        <input type="hidden" name="participantId" value={r.participantId} />
                        <SubmitButton variant="soft" size="sm">{t("close.undo")}</SubmitButton>
                      </ActionForm>
                    )}
                    {editable && r.status !== "closed" && scopeDialog(r)}
                    {r.status === "waiting" && (
                      <ActionDialog trigger={t("extend.open")} triggerVariant="ghost" title={t("extend.title", { name: r.person.name })} description={t("extend.hint")} action={extendDeadlineAction} submitLabel={t("extend.submit")} cancelLabel={t("cancel")}>
                        <input type="hidden" name="participantIds" value={r.participantId} />
                        <Field label={t("extend.date")}>{(p) => <Input {...p} name="date" type="date" required min={today} />}</Field>
                        <Field label={t("extend.note")}>{(p) => <Textarea {...p} name="note" rows={2} className="min-h-[72px]" placeholder={t("extend.noteHint")} />}</Field>
                      </ActionDialog>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
