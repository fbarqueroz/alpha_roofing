import Link from "next/link";
import { Plus } from "lucide-react";
import { Bars, HBars, Pipeline } from "@/components/admin/Charts";
import { Card, Empty, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { fmtDate, tzParts, monthLong } from "@/lib/admin/dates";
import { moneyShort, moneyWhole as money } from "@/lib/admin/money";
import { loadDashboard } from "@/lib/admin/queries";
import { first, type SP } from "@/lib/admin/util";
import { jobCode } from "@/lib/admin/types";

export const metadata = { title: "Dashboard" };

const TAG = { hold: ["tag--hold", "On hold"], unpaid: ["tag--unpaid", "Unpaid"], stale: ["tag--stale", "Waiting"] } as const;

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const denied = first((await searchParams).denied);
  const now = new Date();
  const d = await loadDashboard(now);
  const k = d.kpis;
  const h = tzParts(now).h;
  const greeting = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const isEmpty = d.months.every((m) => m.collectedCents + m.completedCents + m.newCustomers + m.newJobs === 0) && Object.values(d.pipeline).every((p) => p.count === 0);


  return (
    <>
      <PageHeader
        title={`${greeting}, ${user.name.split(" ")[0]}`}
        sub={`Here's where the business stands today, ${fmtDate(now)}.`}
        actions={
          <div className="quick">
            <Link href="/admin/jobs/new" className="abtn abtn--gold">
              <Plus size={16} aria-hidden="true" /> New job
            </Link>
            <Link href="/admin/customers/new" className="abtn abtn--ghost">
              New customer
            </Link>
          </div>
        }
      />
      {denied && <p className="alert alert--err">That page is only for owners.</p>}

      {isEmpty && (
        <Card title="Let's get you set up" className="mt">
          <ol className="stack stack--sm" style={{ paddingLeft: 20, margin: 0 }}>
            <li>
              <Link href="/admin/services" className="rowlink"><strong>Add your services and prices</strong></Link> — roof replacement, repairs, gutters, siding. You'll pick from this list when you write an estimate.
            </li>
            <li>
              <Link href="/admin/customers/new"><strong>Add your first customer</strong></Link> — or add them while you create the job.
            </li>
            <li>
              <Link href="/admin/jobs/new"><strong>Create a job</strong></Link> — then move it through Pending, In progress, On hold and Completed as work happens.
            </li>
          </ol>
        </Card>
      )}

      <div className="kpis mt">
        <Link href="/admin/jobs?status=pending" className="kpi">
          <div className="kpi__label">Open jobs</div>
          <div className="kpi__n">{k.openCount}</div>
          <div className="kpi__sub">{money(k.openValueCents)} in quotes and active work</div>
        </Link>
        <Link href="/admin/jobs?status=on_hold" className="kpi">
          <div className="kpi__label">On hold</div>
          <div className="kpi__n">{k.holdCount}</div>
          <div className="kpi__sub">{k.holdCount ? `${money(k.holdValueCents)} waiting to restart` : "Nothing is stuck"}</div>
        </Link>
        <div className="kpi">
          <div className="kpi__label">Collected in {monthLong(d.currentKey).split(" ")[0]}</div>
          <div className="kpi__n">{money(k.collectedCents)}</div>
          <div className="kpi__sub">{money(k.collectedPrevCents)} in {monthLong(d.previousKey).split(" ")[0]}</div>
        </div>
        <Link href="/admin/jobs?status=completed" className={`kpi ${k.unpaidCents > 0 ? "kpi--alert" : ""}`}>
          <div className="kpi__label">Unpaid on finished jobs</div>
          <div className="kpi__n">{money(k.unpaidCents)}</div>
          <div className="kpi__sub">{k.unpaidCount ? `${k.unpaidCount} job${k.unpaidCount === 1 ? "" : "s"} still owe a balance` : "Everyone has paid"}</div>
        </Link>
      </div>

      <Card title="Where every job stands" aside={<span className="muted">Completed and cancelled show this month only</span>}>
        <Pipeline
          money={money}
          parts={(["pending", "in_progress", "on_hold", "completed"] as const).map((s) => ({ status: s, count: d.pipeline[s].count, valueCents: d.pipeline[s].valueCents }))}
        />
      </Card>

      <div className="grid grid--2 mt">
        <Card title="Money collected" aside={<span className="muted">Payments received, last 12 months</span>}>
          <Bars rows={d.months.map((m) => ({ label: m.label, title: m.title, value: m.collectedCents }))} format={money} short={moneyShort} unit="Money collected" />
        </Card>
        <Card title="New customers" aside={<span className="muted">Last 12 months</span>}>
          <Bars tone="blue" rows={d.months.map((m) => ({ label: m.label, title: m.title, value: m.newCustomers }))} format={(n) => String(n)} short={(n) => String(n)} unit="New customers" />
        </Card>
      </div>

      <div className="grid grid--2 mt">
        <Card title="What we earn by service" aside={<span className="muted">Finished jobs, last 12 months</span>}>
          <HBars rows={d.byCategory.map((c) => ({ label: c.label, value: c.valueCents }))} format={money} empty="Finish a job to see which services bring in the most." />
        </Card>
        <Card title="How customers find us" aside={<span className="muted">New customers, last 12 months</span>}>
          <HBars rows={d.bySource.map((c) => ({ label: c.label, value: c.count }))} format={(n) => String(n)} empty="Pick a source when you add a customer to see what's working." />
        </Card>
      </div>

      <div className="grid grid--2 mt">
        <Card title="Needs your attention" aside={d.attentionTotal > d.attention.length ? <span className="muted">Showing {d.attention.length} of {d.attentionTotal}</span> : undefined}>
          {d.attention.length === 0 ? (
            <Empty title="All clear">No stuck jobs, old quotes or unpaid balances.</Empty>
          ) : (
            <ul className="todo">
              {d.attention.map((a) => (
                <li key={a.jobId + a.kind}>
                  <Link href={`/admin/jobs/${a.jobId}`}>
                    <span className={`tag ${TAG[a.kind][0]}`}>{TAG[a.kind][1]}</span>
                    <span>
                      <strong>{a.customerName}</strong>
                      <small>
                        {jobCode(a.number)} · {a.detail} · {a.days} day{a.days === 1 ? "" : "s"}
                      </small>
                    </span>
                    <strong>{money(a.amountCents)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Coming up" aside={<span className="muted">Next 2 weeks</span>}>
          {d.upcoming.length === 0 ? (
            <Empty title="Nothing scheduled">Add a start date to a job and it will show up here.</Empty>
          ) : (
            <ul className="todo">
              {d.upcoming.map((j) => (
                <li key={j.id}>
                  <Link href={`/admin/jobs/${j.id}`}>
                    <span className="tag tag--ok">{fmtDate(j.scheduledFor).replace(/, \d{4}$/, "")}</span>
                    <span>
                      <strong>{j.customerName}</strong>
                      <small>
                        {jobCode(j.number)} · {j.title || "Job"}
                      </small>
                    </span>
                    <strong>{money(j.totalCents)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
