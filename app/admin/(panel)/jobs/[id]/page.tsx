import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { ActionForm, Field, SubmitButton } from "@/components/admin/ActionForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { StatusForm } from "@/components/admin/StatusForm";
import { Card, PageHeader, StatusBadge } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { dateInputValue, fmtDate, fmtDateTime } from "@/lib/admin/dates";
import { centsToInput, money } from "@/lib/admin/money";
import { getJob } from "@/lib/admin/queries";
import { PAYMENT_METHODS, UNITS, jobCode } from "@/lib/admin/types";
import { addPaymentAction, changeStatusAction, deleteJobAction, removePaymentAction } from "../actions";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const job = await getJob((await params).id);
  return { title: job ? jobCode(job.number) : "Job" };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const job = await getJob(id);
  if (!job) notFound();
  const isOwner = user.role === "owner";
  const today = dateInputValue(new Date());
  const site = [job.street, [job.city, job.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const canPay = job.status !== "cancelled" && job.balanceCents > 0;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/jobs", label: "All jobs" }}
        title={
          <>
            {jobCode(job.number)} <span style={{ fontWeight: 400, color: "var(--dim)" }}>· {job.title || "Job"}</span>
          </>
        }
        sub={
          <>
            <Link href={`/admin/customers/${job.customerId.toHexString()}`} style={{ textDecoration: "underline" }}>
              {job.customerName}
            </Link>{" "}
            · <StatusBadge status={job.status} />
          </>
        }
        actions={
          <>
            <Link href={`/admin/jobs/${id}/edit`} className="abtn abtn--ghost">
              <Pencil size={16} aria-hidden="true" /> Edit job
            </Link>
            {isOwner && (
              <form action={deleteJobAction.bind(null, id)}>
                <ConfirmButton message={`Delete ${jobCode(job.number)} for ${job.customerName}? This can't be undone.`}>
                  <Trash2 size={15} aria-hidden="true" /> Delete
                </ConfirmButton>
              </form>
            )}
          </>
        }
      />

      <div className="money3">
        <div>
          <span>Total</span>
          <strong>{money(job.totalCents)}</strong>
        </div>
        <div className="paid">
          <span>Paid</span>
          <strong>{money(job.paidCents)}</strong>
        </div>
        <div className={job.balanceCents > 0 && job.status !== "cancelled" ? "due" : ""}>
          <span>Balance due</span>
          <strong>{job.status === "cancelled" ? "—" : money(job.balanceCents)}</strong>
        </div>
      </div>

      <div className="grid grid--main">
        <div className="stack">
          {job.status === "on_hold" && (
            <p className="hold-note">
              <strong>On hold since {fmtDate(job.statusChangedAt)}:</strong> {job.holdReason}
            </p>
          )}
          {job.status === "cancelled" && job.cancelReason && (
            <p className="hold-note">
              <strong>Cancelled:</strong> {job.cancelReason}
            </p>
          )}

          <Card title="The work">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Work</th>
                    <th className="num">Qty</th>
                    <th className="num">Price</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {job.items.map((i, n) => (
                    <tr key={n}>
                      <td>
                        {i.description}
                        <small>{i.category}</small>
                      </td>
                      <td className="num">{i.qty}</td>
                      <td className="num">
                        {money(i.unitPriceCents)}
                        <small>{UNITS[i.unit]}</small>
                      </td>
                      <td className="num">{money(i.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {job.discountCents > 0 && (
                    <tr>
                      <td colSpan={3} className="num" style={{ fontWeight: 500 }}>
                        Discount
                      </td>
                      <td className="num" style={{ fontWeight: 500 }}>
                        −{money(job.discountCents)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={3} className="num">
                      Total
                    </td>
                    <td className="num">{money(job.totalCents)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          <Card title="Details">
            <dl className="meta">
              <div>
                <dt>Job site</dt>
                <dd>{site || "—"}</dd>
              </div>
              <div>
                <dt>Scheduled start</dt>
                <dd>{fmtDate(job.scheduledFor)}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{fmtDate(job.createdAt)}</dd>
              </div>
              <div>
                <dt>Completed</dt>
                <dd>{fmtDate(job.completedAt)}</dd>
              </div>
            </dl>
            {job.notes && (
              <>
                <h3 className="card__title mt" style={{ fontSize: 15 }}>
                  Notes
                </h3>
                <p className="note mt" style={{ marginTop: 8 }}>
                  {job.notes}
                </p>
              </>
            )}
          </Card>

          <Card title="History">
            <ul className="timeline">
              {[...job.history].reverse().map((h, n) => (
                <li key={n}>
                  {h.text}
                  <small>
                    {h.byName} · {fmtDateTime(h.at)}
                  </small>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="stack">
          <Card title="Change status">
            <StatusForm current={job.status} today={today} action={changeStatusAction.bind(null, id)} />
          </Card>

          <Card title="Payments" aside={<span className="muted">{money(job.paidCents)} of {money(job.totalCents)}</span>}>
            {job.payments.length === 0 && <p className="muted">No payments yet.</p>}
            {job.payments.map((p) => (
              <div className="pay" key={p._id.toHexString()}>
                <div>
                  <strong>{money(p.amountCents)}</strong> · {p.method}
                  <small>
                    {fmtDate(p.paidAt)}
                    {p.note ? ` · ${p.note}` : ""}
                  </small>
                </div>
                {isOwner && (
                  <form action={removePaymentAction.bind(null, id, p._id.toHexString())}>
                    <ConfirmButton message={`Delete the ${money(p.amountCents)} payment?`}>Delete</ConfirmButton>
                  </form>
                )}
              </div>
            ))}
            {canPay ? (
              <div className="mt">
                <ActionForm action={addPaymentAction.bind(null, id)} className="stack">
                  <div className="row2">
                    <Field label="Amount ($)" name="amount" required inputMode="decimal" defaultValue={centsToInput(job.balanceCents)} />
                    <Field label="Date received" name="paidOn" type="date" required defaultValue={today} />
                  </div>
                  <div className="row2">
                    <Field label="Paid by" name="method" options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))} defaultValue="Check" />
                    <Field label="Note" name="note" maxLength={200} placeholder="Check #, deposit…" />
                  </div>
                  <SubmitButton pendingText="Recording…" className="abtn--dark">
                    Record payment
                  </SubmitButton>
                </ActionForm>
              </div>
            ) : (
              job.status !== "cancelled" && <p className="muted mt">Paid in full.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
