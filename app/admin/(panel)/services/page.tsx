import Link from "next/link";
import { ActionForm, Check, Field, SubmitButton } from "@/components/admin/ActionForm";
import { Card, Empty, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { money } from "@/lib/admin/money";
import { listServices } from "@/lib/admin/queries";
import { SERVICE_CATEGORIES, UNITS } from "@/lib/admin/types";
import { createServiceAction } from "./actions";

export const metadata = { title: "Services & prices" };

const categoryOptions = SERVICE_CATEGORIES.map((c) => ({ value: c, label: c }));
const unitOptions = Object.entries(UNITS).map(([value, label]) => ({ value, label }));

export default async function ServicesPage() {
  const user = await requireUser();
  const isOwner = user.role === "owner";
  const services = await listServices();

  return (
    <>
      <PageHeader title="Services & prices" sub="Your price list. When you write an estimate you pick from here, and you can still change a price on any single job." />
      <div className="grid grid--main">
        <Card>
          {services.length === 0 ? (
            <Empty title="No services yet">{isOwner ? "Add what you offer and what you charge using the form." : "An owner needs to add the services and prices."}</Empty>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Category</th>
                    <th>Priced</th>
                    <th className="num">Price</th>
                    <th>Status</th>
                    {isOwner && <th />}
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s._id.toHexString()} style={s.active ? undefined : { opacity: 0.6 }}>
                      <td>
                        <strong>{s.name}</strong>
                        {s.description && <small>{s.description}</small>}
                      </td>
                      <td>{s.category}</td>
                      <td>{UNITS[s.unit]}</td>
                      <td className="num">{s.priceCents ? money(s.priceCents) : <span className="down">Set price</span>}</td>
                      <td>{s.active ? "Active" : "Hidden"}</td>
                      {isOwner && (
                        <td>
                          <Link href={`/admin/services/${s._id.toHexString()}`} className="abtn abtn--ghost abtn--sm">
                            Edit
                          </Link>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        {isOwner ? (
          <Card title="Add a service">
            <ActionForm action={createServiceAction} className="stack">
              <Field label="Name" name="name" required maxLength={120} placeholder="e.g. Asphalt shingle replacement" />
              <div className="row2">
                <Field label="Category" name="category" options={categoryOptions} defaultValue="Roofing" />
                <Field label="Priced" name="unit" options={unitOptions} defaultValue="square" />
              </div>
              <Field label="Price ($)" name="price" required inputMode="decimal" placeholder="0.00" hint="Your usual price. A “square” is 100 sq ft of roof." />
              <Field label="Description" name="description" maxLength={500} hint="Optional" />
              <Check name="active" label="Show in the estimate list" defaultChecked />
              <div className="actions">
                <SubmitButton>Add service</SubmitButton>
              </div>
            </ActionForm>
          </Card>
        ) : (
          <Card>
            <p className="muted">Only owners can change prices.</p>
          </Card>
        )}
      </div>
    </>
  );
}
