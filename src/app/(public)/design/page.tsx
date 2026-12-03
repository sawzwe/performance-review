import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ClayArt,
  EmptyState,
  Field,
  Input,
  ListRow,
  Notice,
  PageHeader,
  Progress,
  ScorePicker,
  Select,
  Stat,
  Switch,
  Textarea,
} from "@/shared/ui";

export const metadata: Metadata = { title: "Design system · Performance Review" };

/*
 * Component gallery for reviewing the design system: every component in every state.
 * Developer documentation, not product UI, so its copy is not translated.
 */

const colours: { group: string; items: [string, string, boolean?][] }[] = [
  { group: "Surfaces", items: [["canvas", "#f4f5f8"], ["surface", "#ffffff"], ["sunken", "#fafafb"], ["line", "#ebecf0"], ["line-strong", "#dcdee4"]] },
  { group: "Text", items: [["ink", "#1c1d24", true], ["ink-2", "#4a4d5a", true], ["ink-3", "#6b6e7c", true]] },
  { group: "Brand", items: [["brand", "#ff7a2f"], ["brand-lip", "#d9561a", true], ["brand-soft", "#fff1e7"], ["brand-ink", "#b4460f", true]] },
  { group: "Status", items: [["info", "#2f63d8", true], ["success", "#17763f", true], ["warning", "#8f5500", true], ["danger", "#bf2f1d", true]] },
  { group: "Clay (decoration only)", items: [["clay-orange", "#ff8a3d"], ["clay-blue", "#6ea8ff"], ["clay-yellow", "#ffd166"], ["clay-mint", "#7fd8be"]] },
];

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="t-h2">{title}</h2>
        {note && <p className="t-body mt-1 max-w-[70ch] text-ink-2">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[140px_1fr]">
      <p className="t-small text-ink-3">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export default function DesignPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-8">
      <PageHeader
        art={<ClayArt variant="small" />}
        title="Design system"
        description="Tactile and warm: flat, readable screens for daily work, with depth where you touch things (buttons sink into their lip) and clay shapes in a few chosen moments."
      />

      <Section title="Colour" note="Text colours and status colours all pass WCAG AA (4.5:1) on white. Clay colours are only for decoration, never for meaning.">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {colours.map((g) => (
            <Card key={g.group} className="p-5">
              <p className="t-h3">{g.group}</p>
              <ul className="mt-3 space-y-2">
                {g.items.map(([name, hex, dark]) => (
                  <li key={name} className="flex items-center gap-3">
                    <span className="h-9 w-9 shrink-0 rounded-[10px] shadow-[inset_0_0_0_2px_rgb(28_29_36/0.08)]" style={{ background: hex }} />
                    <span className="t-small flex-1">{name}</span>
                    <span className={dark ? "t-small text-ink" : "t-small text-ink-3"}>{hex}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Type" note="Nunito for Latin text, Noto Sans Thai for Thai. Body text is semibold so it stays sturdy next to chunky headings.">
        <Card className="space-y-4 p-6">
          <p className="t-display">Display 40 / 900</p>
          <p className="t-h1">Heading 1, 30 / 900</p>
          <p className="t-h2">Heading 2, 22 / 800</p>
          <p className="t-h3">Heading 3, 17 / 800</p>
          <p className="t-body max-w-[60ch]">Body 15 / 600. Goals are agreed at the start of the cycle, so the review at the end is about evidence, not memory.</p>
          <p className="t-small text-ink-2">Small 13 / 700. Used for labels and supporting details.</p>
          <p className="t-body">ภาษาไทย: การประเมินผลงานประจำปีที่เป็นธรรมสำหรับทุกคน</p>
        </Card>
      </Section>

      <Section title="Buttons" note="Press one: it sinks into its lip. Primary is for the single main action on a screen.">
        <Card className="space-y-5 p-6">
          <Row label="Primary">
            <Button size="sm">Save draft</Button>
            <Button>Submit review</Button>
            <Button size="lg">Start cycle</Button>
          </Row>
          <Row label="Secondary">
            <Button variant="secondary" size="sm">Cancel</Button>
            <Button variant="secondary">View goals</Button>
            <Button variant="secondary" size="lg">Export</Button>
          </Row>
          <Row label="Ghost">
            <Button variant="ghost" size="sm">Edit</Button>
            <Button variant="ghost">See reasons</Button>
          </Row>
          <Row label="Danger">
            <Button variant="danger">Remove from cycle</Button>
          </Row>
          <Row label="Loading">
            <Button loading>Saving</Button>
            <Button variant="secondary" loading>Loading</Button>
          </Row>
          <Row label="Disabled">
            <Button disabled>Publish results</Button>
            <Button variant="secondary" disabled>Reopen</Button>
          </Row>
        </Card>
      </Section>

      <Section title="Form fields">
        <Card className="grid gap-6 p-6 md:grid-cols-2">
          <Field label="Goal title">{(p) => <Input {...p} placeholder="Ship the onboarding redesign" />}</Field>
          <Field label="Due date" hint="Two days late is fine. Five days late needs a conversation.">
            {(p) => <Input {...p} type="date" defaultValue="2026-06-30" />}
          </Field>
          <Field label="Work email" error="Enter a valid email address.">
            {(p) => <Input {...p} type="email" defaultValue="krit@lotusridge" />}
          </Field>
          <Field label="Reviewer">{(p) => <Input {...p} disabled defaultValue="Assigned by HR" />}</Field>
          <Field label="Status">
            {(p) => (
              <Select {...p} defaultValue="on_track">
                <option value="on_track">On track</option>
                <option value="at_risk">At risk</option>
                <option value="done">Done</option>
              </Select>
            )}
          </Field>
          <Field label="Why was it late?" hint="A valid reason keeps the goal from counting against you.">
            {(p) => <Textarea {...p} placeholder="The vendor API changed two weeks before launch." />}
          </Field>
          <div className="space-y-3">
            <p className="t-small text-ink">Switch</p>
            <div className="flex flex-col gap-3">
              <Switch label="Stretch goal" defaultChecked />
              <Switch label="Visible to my manager" />
              <Switch label="Locked by HR" disabled />
            </div>
          </div>
          <div className="space-y-3">
            <p className="t-small text-ink">Score picker</p>
            <ScorePicker name="score-demo" legend="Overall rating" value={4} labels={["Below", "Partly meets", "Meets", "Exceeds", "Outstanding"]} />
            <ScorePicker name="score-demo-disabled" legend="Locked rating" value={3} disabled />
          </div>
        </Card>
      </Section>

      <Section title="Status" note="Every badge carries words. Colour backs up the meaning, it never carries it alone.">
        <Card className="space-y-5 p-6">
          <Row label="Badges">
            <Badge>Draft</Badge>
            <Badge tone="brand">HR</Badge>
            <Badge tone="info" dot>In review</Badge>
            <Badge tone="success" dot>Done</Badge>
            <Badge tone="warning" dot>Late, with reason</Badge>
            <Badge tone="danger" dot>Overdue</Badge>
          </Row>
          <div className="space-y-3">
            <Notice tone="info" title="Calibration is open">Managers can compare ratings across teams until Friday.</Notice>
            <Notice tone="success">Review submitted. Your manager has been told.</Notice>
            <Notice tone="warning" title="Krit rates lower than other managers" action={<Button variant="secondary" size="sm">See reasons</Button>}>
              His team&apos;s average is 0.9 below the company. Check before results are published.
            </Notice>
            <Notice tone="danger" title="Couldn't publish results">Three reviews are still in draft. Finish them first.</Notice>
          </div>
        </Card>
      </Section>

      <Section title="Numbers and progress">
        <Card className="space-y-6 p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Reviews submitted" value="38 / 46" detail="83% of the company" />
            <Stat label="Average rating" value="3.4" detail="Guide is 3.0" />
            <Stat label="Overdue reviews" value="5" detail="Customer Success" tone="warning" />
            <Stat label="Without a reviewer" value="4" detail="Manager left" tone="danger" />
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="t-small flex justify-between"><span>Engineering</span><span className="num text-ink-2">90%</span></div>
              <Progress value={0.9} label="Engineering reviews submitted" tone="success" />
            </div>
            <div className="space-y-1.5">
              <div className="t-small flex justify-between"><span>Sales</span><span className="num text-ink-2">62%</span></div>
              <Progress value={0.62} label="Sales reviews submitted" />
            </div>
            <div className="space-y-1.5">
              <div className="t-small flex justify-between"><span>Customer Success</span><span className="num text-ink-2">30%</span></div>
              <Progress value={0.3} label="Customer Success reviews submitted" tone="warning" />
            </div>
          </div>
        </Card>
      </Section>

      <Section title="People">
        <Card className="space-y-3 p-6">
          <div className="flex flex-wrap items-end gap-3">
            <Avatar name="Nattaya Srisuk" size={56} />
            <Avatar name="Krit Wongsa" size={44} />
            <Avatar name="Anan Chaiyo" size={36} />
            <Avatar name="Pimchanok Rattana" size={28} />
          </div>
          <ListRow leading={<Avatar name="Krit Wongsa" />} title="Krit Wongsa" subtitle="Engineering Manager, 8 reports" trailing={<Badge tone="warning" dot>Harsh rater</Badge>} />
          <ListRow leading={<Avatar name="Pimchanok Rattana" />} title="Pimchanok Rattana" subtitle="Moved from Sales to Marketing in May" trailing={<Badge tone="info">Weighted 7/12</Badge>} />
          <ListRow leading={<Avatar name="Nuttapong Sae-Tang" />} title="Nuttapong Sae-Tang" subtitle="Joined in October" trailing={<Badge>Not ranked</Badge>} />
        </Card>
      </Section>

      <Section title="Empty state" note="An empty place says what it is for and offers the next step.">
        <EmptyState title="No goals yet" action={<Button>Add a goal</Button>}>
          Goals agreed now are what your review is measured against at the end of the year.
        </EmptyState>
      </Section>

      <Section title="Clay art" note="CSS-only spheres. Used on the sign-in page, page headers and empty states. Never inside data.">
        <Card className="flex flex-wrap items-center gap-10 p-6">
          <ClayArt variant="hero" />
          <ClayArt variant="empty" />
          <ClayArt variant="small" />
        </Card>
      </Section>
    </main>
  );
}
