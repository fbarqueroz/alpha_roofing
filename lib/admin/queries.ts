import type { Filter, ObjectId } from "mongodb";
import { cols, toId } from "../db";
import { escapeRegex } from "./money";
import { lastMonthKeys, startOfMonth, tzParts } from "./dates";
import { buildDashboard, buildReport, type CustomerLite, type JobLite } from "./stats";
import { isStatus, type CustomerDoc, type JobDoc, type JobStatus } from "./types";

export const PAGE_SIZE = 25;
export type Paged<T> = { rows: T[]; total: number; page: number; pages: number };

const pageOf = (raw: unknown) => Math.max(1, Math.min(10_000, parseInt(String(raw ?? "1"), 10) || 1));

/* ---------- Trabajos ---------- */
export async function listJobs(opts: { status?: string; q?: string; customerId?: ObjectId; page?: unknown }): Promise<Paged<JobDoc>> {
  const { jobs } = await cols();
  const filter: Filter<JobDoc> = {};
  if (opts.status && isStatus(opts.status)) filter.status = opts.status;
  if (opts.customerId) filter.customerId = opts.customerId;
  const q = (opts.q ?? "").trim().slice(0, 80);
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    const num = /^(?:ar-?)?(\d{1,6})$/i.exec(q);
    filter.$or = [{ customerName: re }, { title: re }, { "items.description": re }, ...(num ? [{ number: Number(num[1]) }] : [])];
  }
  const page = pageOf(opts.page);
  const [rows, total] = await Promise.all([
    jobs
      .find(filter, { projection: { history: 0, items: 0, payments: 0, notes: 0 } })
      .sort({ number: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray(),
    jobs.countDocuments(filter),
  ]);
  return { rows: rows as JobDoc[], total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function jobCounts(): Promise<Record<JobStatus | "all", { count: number; valueCents: number }>> {
  const { jobs } = await cols();
  const out = {
    all: { count: 0, valueCents: 0 },
    pending: { count: 0, valueCents: 0 },
    in_progress: { count: 0, valueCents: 0 },
    on_hold: { count: 0, valueCents: 0 },
    completed: { count: 0, valueCents: 0 },
    cancelled: { count: 0, valueCents: 0 },
  };
  const rows = await jobs.aggregate<{ _id: JobStatus; n: number; v: number }>([{ $group: { _id: "$status", n: { $sum: 1 }, v: { $sum: "$totalCents" } } }]).toArray();
  for (const r of rows) {
    if (!out[r._id]) continue;
    out[r._id] = { count: r.n, valueCents: r.v };
    out.all.count += r.n;
    out.all.valueCents += r.v;
  }
  return out;
}

export async function getJob(id: string) {
  const oid = toId(id);
  if (!oid) return null;
  const { jobs } = await cols();
  return jobs.findOne({ _id: oid });
}

/* ---------- Clientes ---------- */
export async function listCustomers(opts: { q?: string; page?: unknown }): Promise<Paged<CustomerDoc>> {
  const { customers } = await cols();
  const filter: Filter<CustomerDoc> = {};
  const q = (opts.q ?? "").trim().slice(0, 80);
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    const digits = q.replace(/\D/g, "");
    filter.$or = [{ name: re }, { email: re }, { city: re }, { street: re }, ...(digits.length >= 3 ? [{ phone: new RegExp(escapeRegex(digits)) }] : [])];
  }
  const page = pageOf(opts.page);
  const [rows, total] = await Promise.all([
    customers.find(filter).sort({ name: 1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).toArray(),
    customers.countDocuments(filter),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getCustomer(id: string) {
  const oid = toId(id);
  if (!oid) return null;
  const { customers } = await cols();
  return customers.findOne({ _id: oid });
}

export async function customerOptions() {
  const { customers } = await cols();
  const rows = await customers.find({}, { projection: { name: 1, phone: 1, street: 1, city: 1, zip: 1 } }).sort({ name: 1 }).limit(5000).toArray();
  return rows.map((c) => ({ id: c._id.toHexString(), name: c.name, phone: c.phone, street: c.street, city: c.city, zip: c.zip }));
}

export async function customerJobStats(ids: ObjectId[]) {
  const out = new Map<string, { jobs: number; valueCents: number }>();
  if (!ids.length) return out;
  const { jobs } = await cols();
  const [all, done] = await Promise.all([
    jobs
      .aggregate<{ _id: ObjectId; n: number }>([{ $match: { customerId: { $in: ids } } }, { $group: { _id: "$customerId", n: { $sum: 1 } } }])
      .toArray(),
    jobs
      .aggregate<{ _id: ObjectId; v: number }>([
        { $match: { customerId: { $in: ids }, status: "completed" } },
        { $group: { _id: "$customerId", v: { $sum: "$totalCents" } } },
      ])
      .toArray(),
  ]);
  for (const r of all) out.set(r._id.toHexString(), { jobs: r.n, valueCents: 0 });
  for (const r of done) {
    const cur = out.get(r._id.toHexString());
    if (cur) cur.valueCents = r.v;
  }
  return out;
}

/* ---------- Catálogo y usuarios ---------- */
export async function listServices(opts: { activeOnly?: boolean } = {}) {
  const { services } = await cols();
  return services.find(opts.activeOnly ? { active: true } : {}).sort({ category: 1, name: 1 }).toArray();
}
export async function getService(id: string) {
  const oid = toId(id);
  if (!oid) return null;
  const { services } = await cols();
  return services.findOne({ _id: oid });
}
export async function listUsers() {
  const { users } = await cols();
  return users.find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: 1 }).toArray();
}

/* ---------- Panel y reportes ---------- */
const LITE = { history: 0, notes: 0, street: 0, city: 0, zip: 0, createdBy: 0 } as const;
const toJobLite = (j: JobDoc): JobLite => ({
  id: j._id.toHexString(),
  number: j.number,
  title: j.title,
  customerId: j.customerId.toHexString(),
  customerName: j.customerName,
  status: j.status,
  subtotalCents: j.subtotalCents,
  totalCents: j.totalCents,
  paidCents: j.paidCents,
  balanceCents: j.balanceCents,
  items: (j.items ?? []).map((i) => ({ category: i.category, totalCents: i.totalCents })),
  payments: (j.payments ?? []).map((p) => ({ amountCents: p.amountCents, paidAt: p.paidAt })),
  scheduledFor: j.scheduledFor,
  completedAt: j.completedAt,
  createdAt: j.createdAt,
  statusChangedAt: j.statusChangedAt,
  holdReason: j.holdReason,
});
const toCustomerLite = (c: Pick<CustomerDoc, "_id" | "createdAt" | "source">): CustomerLite => ({
  id: c._id.toHexString(),
  createdAt: c.createdAt,
  source: c.source ?? "",
});

export async function loadDashboard(now = new Date()) {
  const { jobs, customers } = await cols();
  const first = lastMonthKeys(now, 12)[0];
  const cutoff = startOfMonth(Number(first.slice(0, 4)), Number(first.slice(5, 7)));
  const [jobDocs, customerDocs] = await Promise.all([
    jobs
      .find({ $or: [{ status: { $in: ["pending", "in_progress", "on_hold"] } }, { balanceCents: { $gt: 0 } }, { updatedAt: { $gte: cutoff } }] }, { projection: LITE })
      .toArray(),
    customers.find({ createdAt: { $gte: cutoff } }, { projection: { createdAt: 1, source: 1 } }).toArray(),
  ]);
  return buildDashboard(jobDocs.map((j) => toJobLite(j as JobDoc)), customerDocs.map(toCustomerLite), now);
}

export async function loadReport(year: number) {
  const { jobs, customers } = await cols();
  const start = startOfMonth(year, 1);
  const end = startOfMonth(year + 1, 1);
  const [jobDocs, customerDocs] = await Promise.all([
    jobs.find({ updatedAt: { $gte: start } }, { projection: LITE }).toArray(),
    customers.find({ createdAt: { $gte: start, $lt: end } }, { projection: { createdAt: 1, source: 1 } }).toArray(),
  ]);
  return buildReport(jobDocs.map((j) => toJobLite(j as JobDoc)), customerDocs.map(toCustomerLite), year);
}

export async function reportYears(now = new Date()) {
  const { jobs } = await cols();
  const oldest = await jobs.find({}, { projection: { createdAt: 1 } }).sort({ createdAt: 1 }).limit(1).toArray();
  const thisYear = tzParts(now).y;
  const from = oldest[0] ? tzParts(oldest[0].createdAt).y : thisYear;
  const years: number[] = [];
  for (let y = thisYear; y >= Math.min(from, thisYear); y--) years.push(y);
  return years;
}

export async function exportJobs(status?: string) {
  const { jobs } = await cols();
  const filter: Filter<JobDoc> = status && isStatus(status) ? { status } : {};
  return jobs.find(filter, { projection: { history: 0 } }).sort({ number: 1 }).limit(20_000).toArray();
}

export async function jobsOfCustomer(id: ObjectId) {
  const { jobs } = await cols();
  return jobs.find({ customerId: id }, { projection: { history: 0, items: 0, payments: 0, notes: 0 } }).sort({ number: -1 }).limit(200).toArray();
}
