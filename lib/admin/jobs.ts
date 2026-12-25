import { ObjectId } from "mongodb";
import { cols, toId } from "../db";
import { AppError } from "./errors";
import { money, parseMoney } from "./money";
import { parseDateInput } from "./dates";
import { STATUS_META, isStatus } from "./types";
import type { HistoryEntry, JobDoc, JobItem, JobStatus, Payment, ServiceCategory, SessionUser, UnitKey } from "./types";
import type { JobInput } from "./validation";

/* ---------- Cálculos (siempre en el servidor; nunca se confía en los totales del navegador) ---------- */
export function computeTotals(items: { totalCents: number }[], discountCents: number, payments: { amountCents: number }[]) {
  const subtotalCents = items.reduce((s, i) => s + i.totalCents, 0);
  const discount = Math.max(0, Math.min(discountCents, subtotalCents));
  const totalCents = subtotalCents - discount;
  const paidCents = payments.reduce((s, p) => s + p.amountCents, 0);
  return { subtotalCents, discountCents: discount, totalCents, paidCents, balanceCents: totalCents - paidCents };
}

async function buildItems(raw: JobInput["items"]): Promise<JobItem[]> {
  const { services } = await cols();
  const ids = raw.map((r) => toId(r.serviceId)).filter((x): x is ObjectId => !!x);
  const found = ids.length ? await services.find({ _id: { $in: ids } }).toArray() : [];
  const byId = new Map(found.map((s) => [s._id.toHexString(), s]));
  return raw.map((r) => {
    const svc = r.serviceId ? byId.get(r.serviceId) : undefined;
    if (r.serviceId && !svc) throw new AppError("A selected service no longer exists. Remove that line and add it again.");
    const qty = Math.round(r.qty * 1000) / 1000;
    const unitPriceCents = parseMoney(r.unitPrice) ?? 0;
    return {
      serviceId: svc?._id ?? null,
      description: r.description,
      category: (svc?.category ?? r.category) as ServiceCategory,
      qty,
      unit: r.unit as UnitKey,
      unitPriceCents,
      totalCents: Math.round(qty * unitPriceCents),
    };
  });
}

const entry = (user: SessionUser, type: HistoryEntry["type"], text: string): HistoryEntry => ({ at: new Date(), byName: user.name, type, text });

async function loadJob(id: string): Promise<JobDoc> {
  const oid = toId(id);
  if (!oid) throw new AppError("That job doesn't exist.");
  const { jobs } = await cols();
  const job = await jobs.findOne({ _id: oid });
  if (!job) throw new AppError("That job doesn't exist.");
  return job;
}

/* Guarda con "control de versión": si otra persona cambió el trabajo mientras tanto, avisa en vez de pisarlo. */
async function save(job: JobDoc, set: Partial<JobDoc>, history?: HistoryEntry) {
  const { jobs } = await cols();
  const res = await jobs.updateOne(
    { _id: job._id, updatedAt: job.updatedAt },
    { $set: { ...set, updatedAt: new Date() }, ...(history ? { $push: { history } } : {}) }
  );
  if (res.matchedCount === 0) throw new AppError("Someone else just changed this job. Reload the page and try again.");
}

/* ---------- Crear ---------- */
export async function createJob(user: SessionUser, input: JobInput): Promise<string> {
  const { customers, jobs, counters } = await cols();
  const cid = toId(input.customerId);
  const customer = cid ? await customers.findOne({ _id: cid }) : null;
  if (!customer) throw new AppError("Choose a customer from the list.");

  const items = await buildItems(input.items);
  const totals = computeTotals(items, parseMoney(input.discount || "0") ?? 0, []);
  const counter = await counters.findOneAndUpdate({ _id: "jobs" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  const number = counter?.seq ?? 1;
  const status: JobStatus = input.status === "in_progress" ? "in_progress" : "pending";
  const now = new Date();

  const doc: JobDoc = {
    _id: new ObjectId(),
    number,
    customerId: customer._id,
    customerName: customer.name,
    title: input.title || items[0]?.description.slice(0, 120) || "",
    status,
    statusChangedAt: now,
    items,
    ...totals,
    payments: [],
    street: input.street || customer.street,
    city: input.city || customer.city,
    zip: input.zip || customer.zip,
    scheduledFor: parseDateInput(input.scheduledFor),
    completedAt: null,
    holdReason: "",
    cancelReason: "",
    notes: input.notes,
    history: [{ at: now, byName: user.name, type: "created", text: `Job created as ${STATUS_META[status].label.toLowerCase()} — total ${money(totals.totalCents)}` }],
    createdAt: now,
    updatedAt: now,
    createdBy: user.id,
  };
  await jobs.insertOne(doc);
  return doc._id.toHexString();
}

/* ---------- Editar ---------- */
export async function updateJob(user: SessionUser, id: string, input: JobInput) {
  const job = await loadJob(id);
  if ((job.status === "completed" || job.status === "cancelled") && user.role !== "owner")
    throw new AppError("Only an owner can edit a completed or cancelled job. Change its status first.");
  const { customers } = await cols();
  const cid = toId(input.customerId);
  const customer = cid ? await customers.findOne({ _id: cid }) : null;
  if (!customer) throw new AppError("Choose a customer from the list.");

  const items = await buildItems(input.items);
  const totals = computeTotals(items, parseMoney(input.discount || "0") ?? 0, job.payments);
  const changes: string[] = [];
  if (totals.totalCents !== job.totalCents) changes.push(`total ${money(job.totalCents)} → ${money(totals.totalCents)}`);
  if (!customer._id.equals(job.customerId)) changes.push(`customer → ${customer.name}`);
  await save(
    job,
    {
      customerId: customer._id,
      customerName: customer.name,
      title: input.title || items[0]?.description.slice(0, 120) || "",
      items,
      ...totals,
      street: input.street,
      city: input.city,
      zip: input.zip,
      scheduledFor: parseDateInput(input.scheduledFor),
      notes: input.notes,
    },
    entry(user, "edited", changes.length ? `Job edited (${changes.join(", ")})` : "Job details edited")
  );
}

/* ---------- Cambiar estado ---------- */
export async function changeStatus(
  user: SessionUser,
  id: string,
  input: { status: string; holdReason: string; note: string; completedOn: string }
) {
  const job = await loadJob(id);
  if (!isStatus(input.status)) throw new AppError("Pick a status.");
  const to: JobStatus = input.status;
  if (job.status === to) throw new AppError(`This job is already ${STATUS_META[to].label.toLowerCase()}.`);
  if (to === "on_hold" && !input.holdReason) throw new AppError("Say why the job is on hold.");
  if (to === "cancelled" && !input.note) throw new AppError("Add a short note explaining why it was cancelled.");

  const now = new Date();
  const completedOn = parseDateInput(input.completedOn);
  if (completedOn && completedOn.getTime() > now.getTime() + 86_400_000) throw new AppError("The completion date can't be in the future.");

  const set: Partial<JobDoc> = {
    status: to,
    statusChangedAt: now,
    completedAt: to === "completed" ? (completedOn ?? now) : null,
    holdReason: to === "on_hold" ? [input.holdReason, input.note].filter(Boolean).join(" — ") : "",
    cancelReason: to === "cancelled" ? input.note : "",
  };
  const extra = to === "on_hold" ? ` (${set.holdReason})` : to === "cancelled" ? ` (${input.note})` : input.note ? ` (${input.note})` : "";
  await save(job, set, entry(user, "status", `Status: ${STATUS_META[job.status].label} → ${STATUS_META[to].label}${extra}`));
}

/* ---------- Pagos ---------- */
export async function addPayment(user: SessionUser, id: string, input: { amount: string; paidOn: string; method: string; note: string }) {
  const job = await loadJob(id);
  if (job.status === "cancelled") throw new AppError("This job is cancelled. Reopen it before recording a payment.");
  const amountCents = parseMoney(input.amount) ?? 0;
  if (amountCents <= 0) throw new AppError("Enter a payment amount.");
  if (amountCents > job.balanceCents) throw new AppError(`That's more than the balance due (${money(Math.max(job.balanceCents, 0))}).`);
  const paidAt = parseDateInput(input.paidOn);
  if (!paidAt) throw new AppError("Pick the payment date.");
  if (paidAt.getTime() > Date.now() + 86_400_000) throw new AppError("The payment date can't be in the future.");

  const payment: Payment = { _id: new ObjectId(), amountCents, paidAt, method: input.method, note: input.note, byName: user.name };
  const payments = [...job.payments, payment];
  await save(
    job,
    { payments, ...computeTotals(job.items, job.discountCents, payments) },
    entry(user, "payment", `Payment received: ${money(amountCents)} by ${input.method.toLowerCase()}`)
  );
}

export async function removePayment(user: SessionUser, id: string, paymentId: string) {
  if (user.role !== "owner") throw new AppError("Only an owner can delete a payment.");
  const job = await loadJob(id);
  const p = job.payments.find((x) => x._id.toHexString() === paymentId);
  if (!p) throw new AppError("That payment no longer exists.");
  const payments = job.payments.filter((x) => x !== p);
  await save(
    job,
    { payments, ...computeTotals(job.items, job.discountCents, payments) },
    entry(user, "payment_removed", `Payment deleted: ${money(p.amountCents)} (${p.method.toLowerCase()})`)
  );
}

export async function deleteJob(user: SessionUser, id: string) {
  if (user.role !== "owner") throw new AppError("Only an owner can delete a job.");
  const job = await loadJob(id);
  const { jobs } = await cols();
  await jobs.deleteOne({ _id: job._id });
}
