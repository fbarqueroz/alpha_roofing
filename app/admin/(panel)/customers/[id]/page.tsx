import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MapPin, Phone, Plus } from "lucide-react";
import { ActionForm } from "@/components/admin/ActionForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { CustomerFields } from "@/components/admin/CustomerFields";
import { Card, Empty, PageHeader, StatusBadge } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { fmtDate } from "@/lib/admin/dates";
import { formatPhone, money } from "@/lib/admin/money";
import { getCustomer, jobsOfCustomer } from "@/lib/admin/queries";
import { jobCode } from "@/lib/admin/types";
import { first, type SP } from "@/lib/admin/util";
import { deleteCustomerAction, updateCustomerAction } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const c = await getCustomer((await params).id);
  return { title: c?.name ?? "Customer" };
}

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireUser();
  const { id } = await params;
  const c = await getCustomer(id);
  if (!c) notFound();
  const error = first((await searchParams).error);
  const jobs = await jobsOfCustomer(c._id);
  const done = jobs.filter((j) => j.status === "completed");
  const finished = done.reduce((s, j) => s + j.totalCents, 0);
  const owed = done.reduce((s, j) => s + Math.max(j.balanceCents, 0), 0);
  const address = [c.street, [c.city, c.state, c.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  return (
    <>
      <PageHeader
        back={{ href: "/admin/customers", label: "All customers" }}
        title={c.name}
        sub={`Customer since ${fmtDate(c.createdAt)}${c.source ? ` · found us via ${c.source}` : ""}`}
        actions={
          <Link href={`/admin/jobs/new?customer=${id}`} className="abtn abtn--gold">
            <Plus size={16} aria-hidden="true" /> New job
          </Link>
        }
      />
      {error && <p className="alert alert--err">{error}</p>}
      <div className="money3">
        <div>
          <span>Jobs</span>
          <strong>{jobs.length}</strong>
        </div>
        <div className="paid">
          <span>Finished work</span>
          <strong>{money(finished)}</strong>
        </div>
        <div className={owed > 0 ? "due" : ""}>
          <span>Still owes</span>
          <strong>{money(owed)}</strong>
        </div>
      </div>

      <div className="grid grid--main">
        <Card title="Jobs">
          {jobs.length === 0 ? (
            <Empty title="No jobs yet">Create a job to start an estimate for {c.name.split(" ")[0]}.</Empty>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Status</th>
                    <th className="num">Total</th>
                    <th className="num">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((j) => (
                    <tr key={j._id.toHexString()}>
                      <td>
                        <Link className="rowlink" href={`/admin/jobs/${j._id.toHexString()}`}>
                          {jobCode(j.number)}
                        </Link>
                        <small>{j.title || "—"}</small>
                      </td>
                      <td>
                        <StatusBadge status={j.status} />
                      </td>
                      <td className="num">{money(j.totalCents)}</td>
                      <td className="num">{j.status === "cancelled" ? "—" : money(j.balanceCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="stack">
          <Card title="Contact">
            <ul className="stack stack--sm" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              <li style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <Phone size={16} aria-hidden="true" />
                {c.phone ? <a href={`tel:${c.phone}`}>{formatPhone(c.phone)}</a> : <span className="muted">No phone</span>}
              </li>
              <li style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <Mail size={16} aria-hidden="true" />
                {c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : <span className="muted">No email</span>}
              </li>
              <li style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <MapPin size={16} aria-hidden="true" style={{ marginTop: 4 }} />
                <span>{address || <span className="muted">No address</span>}</span>
              </li>
            </ul>
            {c.notes && <p className="note mt">{c.notes}</p>}
          </Card>
          <Card title="Edit customer">
            <details>
              <summary className="abtn abtn--ghost abtn--sm" style={{ display: "inline-flex" }}>
                Change details
              </summary>
              <div className="mt">
                <ActionForm action={updateCustomerAction.bind(null, id)}>
                  <CustomerFields customer={c} submitLabel="Save changes" />
                </ActionForm>
              </div>
            </details>
          </Card>
          {user.role === "owner" && (
            <form action={deleteCustomerAction.bind(null, id)}>
              <ConfirmButton message={`Delete ${c.name}? This can't be undone.`}>Delete customer</ConfirmButton>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
