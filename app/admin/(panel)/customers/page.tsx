import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Card, Empty, PageHeader, Pager } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { fmtDate } from "@/lib/admin/dates";
import { formatPhone, money } from "@/lib/admin/money";
import { customerJobStats, listCustomers } from "@/lib/admin/queries";
import { first, qs, type SP } from "@/lib/admin/util";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const q = (first(sp.q) ?? "").slice(0, 80);
  const list = await listCustomers({ q, page: first(sp.page) });
  const stats = await customerJobStats(list.rows.map((c) => c._id));

  return (
    <>
      <PageHeader
        title="Customers"
        sub={`${list.total} ${list.total === 1 ? "customer" : "customers"}${q ? ` matching “${q}”` : ""}`}
        actions={
          <>
            <a href="/admin/export?type=customers" className="abtn abtn--ghost">
              Export CSV
            </a>
            <Link href="/admin/customers/new" className="abtn abtn--gold">
              <Plus size={16} aria-hidden="true" /> New customer
            </Link>
          </>
        }
      />
      <form className="toolbar" role="search" action="/admin/customers">
        <input className="inp" type="search" name="q" defaultValue={q} placeholder="Search by name, phone, email or street" aria-label="Search customers" />
        <button className="abtn abtn--dark" type="submit">
          <Search size={16} aria-hidden="true" /> Search
        </button>
        {q && (
          <Link className="abtn abtn--ghost" href="/admin/customers">
            Clear
          </Link>
        )}
      </form>
      <Card>
        {list.rows.length === 0 ? (
          <Empty title={q ? "No customers match that" : "No customers yet"}>{q ? "Check the spelling or search by phone number." : "Add your first customer to start writing estimates."}</Empty>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th className="num">Jobs</th>
                  <th className="num">Finished work</th>
                  <th>Added</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map((c) => {
                  const s = stats.get(c._id.toHexString());
                  return (
                    <tr key={c._id.toHexString()}>
                      <td>
                        <Link className="rowlink" href={`/admin/customers/${c._id.toHexString()}`}>
                          {c.name}
                        </Link>
                        <small>{[c.street, c.city].filter(Boolean).join(", ") || "No address"}</small>
                      </td>
                      <td>{c.phone ? formatPhone(c.phone) : "—"}</td>
                      <td>{c.email || "—"}</td>
                      <td className="num">{s?.jobs ?? 0}</td>
                      <td className="num">{s?.valueCents ? money(s.valueCents) : "—"}</td>
                      <td>{fmtDate(c.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={list.page} pages={list.pages} hrefFor={(p) => `/admin/customers${qs({ q, page: p })}`} />
      </Card>
    </>
  );
}
