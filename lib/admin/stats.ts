import { JOB_STATUSES, SERVICE_CATEGORIES, type JobStatus } from "./types";
import { daysBetween, lastMonthKeys, monthKey, monthLong, monthShort, tzParts, yearKeys, zonedToUtc } from "./dates";

/* Funciones puras: reciben datos ya cargados y devuelven los números del panel.
   Así se pueden probar sin base de datos. */
export type JobLite = {
  id: string;
  number: number;
  title: string;
  customerId: string;
  customerName: string;
  status: JobStatus;
  subtotalCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  items: { category: string; totalCents: number }[];
  payments: { amountCents: number; paidAt: Date }[];
  scheduledFor: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  statusChangedAt: Date;
  holdReason: string;
};
export type CustomerLite = { id: string; createdAt: Date; source: string };

export type MonthRow = {
  key: string;
  label: string;
  title: string;
  collectedCents: number;
  completedCents: number;
  completedCount: number;
  newCustomers: number;
  newJobs: number;
};

export function monthlyRows(keys: string[], jobs: JobLite[], customers: CustomerLite[]): MonthRow[] {
  const rows = new Map<string, MonthRow>(
    keys.map((k) => [k, { key: k, label: monthShort(k), title: monthLong(k), collectedCents: 0, completedCents: 0, completedCount: 0, newCustomers: 0, newJobs: 0 }])
  );
  for (const j of jobs) {
    const created = rows.get(monthKey(j.createdAt));
    if (created) created.newJobs++;
    if (j.status === "completed" && j.completedAt) {
      const r = rows.get(monthKey(j.completedAt));
      if (r) {
        r.completedCents += j.totalCents;
        r.completedCount++;
      }
    }
    for (const p of j.payments) {
      const r = rows.get(monthKey(p.paidAt));
      if (r) r.collectedCents += p.amountCents;
    }
  }
  for (const c of customers) {
    const r = rows.get(monthKey(c.createdAt));
    if (r) r.newCustomers++;
  }
  return keys.map((k) => rows.get(k)!);
}

/* Ingresos de trabajos terminados por categoría (el descuento se reparte proporcionalmente). */
export function categoryTotals(jobs: JobLite[], keys: string[]) {
  const set = new Set(keys);
  const out = new Map<string, number>(SERVICE_CATEGORIES.map((c) => [c, 0]));
  for (const j of jobs) {
    if (j.status !== "completed" || !j.completedAt || !set.has(monthKey(j.completedAt))) continue;
    const sub = j.subtotalCents || j.items.reduce((s, i) => s + i.totalCents, 0);
    if (sub <= 0) continue;
    for (const it of j.items) {
      const v = Math.round((it.totalCents / sub) * j.totalCents);
      out.set(it.category, (out.get(it.category) ?? 0) + v);
    }
  }
  return [...out].map(([label, valueCents]) => ({ label, valueCents })).filter((r) => r.valueCents > 0).sort((a, b) => b.valueCents - a.valueCents);
}

export function sourceCounts(customers: CustomerLite[], keys: string[]) {
  const set = new Set(keys);
  const out = new Map<string, number>();
  for (const c of customers) {
    if (!set.has(monthKey(c.createdAt))) continue;
    const label = c.source || "Not recorded";
    out.set(label, (out.get(label) ?? 0) + 1);
  }
  return [...out].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

export type Attention = {
  kind: "hold" | "unpaid" | "stale";
  jobId: string;
  number: number;
  customerName: string;
  days: number;
  amountCents: number;
  detail: string;
};

export function buildDashboard(jobs: JobLite[], customers: CustomerLite[], now: Date) {
  const keys = lastMonthKeys(now, 12);
  const cur = keys[11];
  const prev = keys[10];
  const months = monthlyRows(keys, jobs, customers);

  const pipeline = Object.fromEntries(JOB_STATUSES.map((s) => [s, { count: 0, valueCents: 0 }])) as Record<JobStatus, { count: number; valueCents: number }>;
  let unpaidCents = 0;
  let unpaidCount = 0;
  for (const j of jobs) {
    const add = () => {
      pipeline[j.status].count++;
      pipeline[j.status].valueCents += j.totalCents;
    };
    if (j.status === "pending" || j.status === "in_progress" || j.status === "on_hold") add();
    else if (j.status === "completed" && j.completedAt && monthKey(j.completedAt) === cur) add();
    else if (j.status === "cancelled" && monthKey(j.statusChangedAt) === cur) add();
    if (j.status === "completed" && j.balanceCents > 0) {
      unpaidCents += j.balanceCents;
      unpaidCount++;
    }
  }

  const thisM = months[11];
  const lastM = months[10];
  const kpis = {
    openCount: pipeline.pending.count + pipeline.in_progress.count,
    openValueCents: pipeline.pending.valueCents + pipeline.in_progress.valueCents,
    holdCount: pipeline.on_hold.count,
    holdValueCents: pipeline.on_hold.valueCents,
    collectedCents: thisM.collectedCents,
    collectedPrevCents: lastM.collectedCents,
    unpaidCents,
    unpaidCount,
    completedCount: thisM.completedCount,
    completedCents: thisM.completedCents,
    newCustomers: thisM.newCustomers,
    newCustomersPrev: lastM.newCustomers,
  };

  const attention: Attention[] = [];
  for (const j of jobs) {
    const base = { jobId: j.id, number: j.number, customerName: j.customerName };
    if (j.status === "on_hold") {
      const days = daysBetween(j.statusChangedAt, now);
      if (days >= 7) attention.push({ ...base, kind: "hold", days, amountCents: j.totalCents, detail: j.holdReason || "On hold" });
    } else if (j.status === "completed" && j.balanceCents > 0 && j.completedAt) {
      attention.push({ ...base, kind: "unpaid", days: daysBetween(j.completedAt, now), amountCents: j.balanceCents, detail: "Balance still due" });
    } else if (j.status === "pending") {
      const days = daysBetween(j.statusChangedAt, now);
      if (days >= 5) attention.push({ ...base, kind: "stale", days, amountCents: j.totalCents, detail: "Waiting to start" });
    }
  }
  const rank = { hold: 0, unpaid: 1, stale: 2 } as const;
  attention.sort((a, b) => rank[a.kind] - rank[b.kind] || b.days - a.days);

  const { y, m, d } = tzParts(now);
  const todayStart = zonedToUtc(y, m, d, 0, 0);
  const horizon = new Date(todayStart.getTime() + 15 * 86_400_000);
  const upcoming = jobs
    .filter((j) => (j.status === "pending" || j.status === "in_progress") && j.scheduledFor && j.scheduledFor >= todayStart && j.scheduledFor < horizon)
    .sort((a, b) => a.scheduledFor!.getTime() - b.scheduledFor!.getTime())
    .slice(0, 8);

  return {
    months,
    pipeline,
    kpis,
    byCategory: categoryTotals(jobs, keys),
    bySource: sourceCounts(customers, keys),
    attention: attention.slice(0, 8),
    attentionTotal: attention.length,
    upcoming,
    currentKey: cur,
    previousKey: prev,
  };
}

export function buildReport(jobs: JobLite[], customers: CustomerLite[], year: number) {
  const keys = yearKeys(year);
  const months = monthlyRows(keys, jobs, customers);
  const totals = months.reduce(
    (t, r) => ({
      collectedCents: t.collectedCents + r.collectedCents,
      completedCents: t.completedCents + r.completedCents,
      completedCount: t.completedCount + r.completedCount,
      newCustomers: t.newCustomers + r.newCustomers,
      newJobs: t.newJobs + r.newJobs,
    }),
    { collectedCents: 0, completedCents: 0, completedCount: 0, newCustomers: 0, newJobs: 0 }
  );
  return {
    months,
    totals,
    averageJobCents: totals.completedCount ? Math.round(totals.completedCents / totals.completedCount) : 0,
    byCategory: categoryTotals(jobs, keys),
    bySource: sourceCounts(customers, keys),
  };
}
