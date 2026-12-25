import { getCurrentUser } from "@/lib/admin/auth";
import { cols } from "@/lib/db";
import { toCsv } from "@/lib/admin/csv";
import { dateInputValue } from "@/lib/admin/dates";
import { exportJobs } from "@/lib/admin/queries";
import { STATUS_META, jobCode } from "@/lib/admin/types";

export const dynamic = "force-dynamic";

const dollars = (c: number) => (c / 100).toFixed(2);

/* Descarga en CSV (para Excel o el contador). Solo con sesión iniciada. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please sign in.", { status: 401, headers: { "Cache-Control": "no-store" } });
  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const stamp = dateInputValue(new Date());
  let body: string;
  let name: string;

  if (type === "customers") {
    const { customers } = await cols();
    const rows = await customers.find({}).sort({ name: 1 }).limit(20_000).toArray();
    body = toCsv([
      ["Name", "Phone", "Email", "Street", "City", "State", "ZIP", "Found us via", "Added", "Notes"],
      ...rows.map((c) => [c.name, c.phone, c.email, c.street, c.city, c.state, c.zip, c.source, dateInputValue(c.createdAt), c.notes]),
    ]);
    name = `customers-${stamp}.csv`;
  } else {
    const rows = await exportJobs(url.searchParams.get("status") ?? undefined);
    body = toCsv([
      ["Job", "Customer", "Job name", "Status", "Created", "Scheduled", "Completed", "Subtotal", "Discount", "Total", "Paid", "Balance", "Street", "City", "ZIP", "Notes"],
      ...rows.map((j) => [
        jobCode(j.number), j.customerName, j.title, STATUS_META[j.status].label, dateInputValue(j.createdAt), dateInputValue(j.scheduledFor), dateInputValue(j.completedAt),
        dollars(j.subtotalCents), dollars(j.discountCents), dollars(j.totalCents), dollars(j.paidCents), dollars(j.balanceCents), j.street, j.city, j.zip, j.notes,
      ]),
    ]);
    name = `jobs-${stamp}.csv`;
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
