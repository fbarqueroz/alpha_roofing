import Link from "next/link";
import { Download } from "lucide-react";
import { Bars, HBars } from "@/components/admin/Charts";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { tzParts } from "@/lib/admin/dates";
import { money, moneyShort, moneyWhole } from "@/lib/admin/money";
import { loadReport, reportYears } from "@/lib/admin/queries";
import { first, type SP } from "@/lib/admin/util";

export const metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const now = new Date();
  const years = await reportYears(now);
  const asked = parseInt(first((await searchParams).year) ?? "", 10);
  const year = years.includes(asked) ? asked : tzParts(now).y;
  const r = await loadReport(year);
  const t = r.totals;

  return (
    <>
      <PageHeader
        title="Reports"
        sub="Month-by-month numbers for your books and for planning."
        actions={
          <>
            <a href="/admin/export?type=jobs" className="abtn abtn--ghost">
              <Download size={16} aria-hidden="true" /> All jobs (CSV)
            </a>
            <a href="/admin/export?type=customers" className="abtn abtn--ghost">
              <Download size={16} aria-hidden="true" /> Customers (CSV)
            </a>
          </>
        }
      />
      <div className="tabs" role="navigation" aria-label="Year">
        {years.map((y) => (
          <Link key={y} href={`/admin/reports?year=${y}`} aria-current={y === year ? "page" : undefined}>
            {y}
          </Link>
        ))}
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="kpi__label">Money collected</div>
          <div className="kpi__n">{money(t.collectedCents)}</div>
          <div className="kpi__sub">Payments received in {year}</div>
        </div>
        <div className="kpi">
          <div className="kpi__label">Finished work</div>
          <div className="kpi__n">{money(t.completedCents)}</div>
          <div className="kpi__sub">
            {t.completedCount} job{t.completedCount === 1 ? "" : "s"} completed
          </div>
        </div>
        <div className="kpi">
          <div className="kpi__label">Average job</div>
          <div className="kpi__n">{money(r.averageJobCents)}</div>
          <div className="kpi__sub">Per completed job</div>
        </div>
        <div className="kpi">
          <div className="kpi__label">New customers</div>
          <div className="kpi__n">{t.newCustomers}</div>
          <div className="kpi__sub">{t.newJobs} jobs created</div>
        </div>
      </div>

      <Card title={`Month by month, ${year}`} className="mt">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Month</th>
                <th className="num">New customers</th>
                <th className="num">Jobs created</th>
                <th className="num">Jobs completed</th>
                <th className="num">Finished work</th>
                <th className="num">Collected</th>
              </tr>
            </thead>
            <tbody>
              {r.months.map((m) => (
                <tr key={m.key}>
                  <td>{m.title.split(" ")[0]}</td>
                  <td className="num">{m.newCustomers}</td>
                  <td className="num">{m.newJobs}</td>
                  <td className="num">{m.completedCount}</td>
                  <td className="num">{money(m.completedCents)}</td>
                  <td className="num">{money(m.collectedCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="num">{t.newCustomers}</td>
                <td className="num">{t.newJobs}</td>
                <td className="num">{t.completedCount}</td>
                <td className="num">{money(t.completedCents)}</td>
                <td className="num">{money(t.collectedCents)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="muted mt" style={{ fontSize: 13 }}>
          “Finished work” counts the full price of jobs by the month they were completed. “Collected” counts payments by the day they were received.
        </p>
      </Card>

      <div className="grid grid--2 mt">
        <Card title="Money collected by month">
          <Bars rows={r.months.map((m) => ({ label: m.label, title: m.title, value: m.collectedCents }))} format={money} short={moneyShort} unit="Money collected" />
        </Card>
        <Card title="Finished work by month">
          <Bars tone="blue" rows={r.months.map((m) => ({ label: m.label, title: m.title, value: m.completedCents }))} format={money} short={moneyShort} unit="Finished work" />
        </Card>
      </div>
      <div className="grid grid--2 mt">
        <Card title="Earnings by service">
          <HBars rows={r.byCategory.map((c) => ({ label: c.label, value: c.valueCents }))} format={moneyWhole} empty="No finished jobs in this year yet." />
        </Card>
        <Card title="Where new customers came from">
          <HBars rows={r.bySource.map((c) => ({ label: c.label, value: c.count }))} format={(n) => String(n)} empty="No new customers in this year yet." />
        </Card>
      </div>
    </>
  );
}
