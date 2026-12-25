import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { Card, Empty, PageHeader, Pager, StatusBadge } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { fmtDate } from "@/lib/admin/dates";
import { money } from "@/lib/admin/money";
import { jobCounts, listJobs } from "@/lib/admin/queries";
import { JOB_STATUSES, STATUS_META, isStatus, jobCode } from "@/lib/admin/types";
import { first, qs, type SP } from "@/lib/admin/util";

export const metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const status = isStatus(first(sp.status)) ? first(sp.status)! : "";
  const q = (first(sp.q) ?? "").slice(0, 80);
  const [list, counts] = await Promise.all([listJobs({ status, q, page: first(sp.page) }), jobCounts()]);
  const tab = (key: string, label: string, n: number) => (
    <Link key={key} href={`/admin/jobs${qs({ status: key, q })}`} aria-current={status === key ? "page" : undefined}>
      {label} <small>{n}</small>
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Jobs"
        sub="Every estimate and project, from the first call to the final payment."
        actions={
          <>
            <a href={`/admin/export${qs({ type: "jobs", status })}`} className="abtn abtn--ghost">
              <Download size={16} aria-hidden="true" /> Export CSV
            </a>
            <Link href="/admin/jobs/new" className="abtn abtn--gold">
              <Plus size={16} aria-hidden="true" /> New job
            </Link>
          </>
        }
      />
      <div className="tabs" role="navigation" aria-label="Filter by status">
        {tab("", "All", counts.all.count)}
        {JOB_STATUSES.map((s) => tab(s, STATUS_META[s].label, counts[s].count))}
      </div>
      <form className="toolbar" role="search" action="/admin/jobs">
        {status && <input type="hidden" name="status" value={status} />}
        <input className="inp" type="search" name="q" defaultValue={q} placeholder="Search by customer, job name or number (AR-0012)" aria-label="Search jobs" />
        <button className="abtn abtn--dark" type="submit">
          <Search size={16} aria-hidden="true" /> Search
        </button>
        {q && (
          <Link className="abtn abtn--ghost" href={`/admin/jobs${qs({ status })}`}>
            Clear
          </Link>
        )}
      </form>
      <Card>
        {list.rows.length === 0 ? (
          <Empty title={q || status ? "No jobs match that" : "No jobs yet"}>{q || status ? "Try a different search or status." : "Create your first job to start tracking work and payments."}</Empty>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Scheduled</th>
                  <th className="num">Total</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map((j) => (
                  <tr key={j._id.toHexString()}>
                    <td>
                      <Link className="rowlink" href={`/admin/jobs/${j._id.toHexString()}`}>
                        {jobCode(j.number)}
                      </Link>
                      <small>{j.title || "—"}</small>
                    </td>
                    <td>{j.customerName}</td>
                    <td>
                      <StatusBadge status={j.status} />
                    </td>
                    <td>{fmtDate(j.scheduledFor)}</td>
                    <td className="num">{money(j.totalCents)}</td>
                    <td className="num" style={j.balanceCents > 0 && j.status === "completed" ? { color: "var(--bad)", fontWeight: 600 } : undefined}>
                      {j.status === "cancelled" ? "—" : money(j.balanceCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={list.page} pages={list.pages} hrefFor={(p) => `/admin/jobs${qs({ status, q, page: p })}`} />
      </Card>
    </>
  );
}
