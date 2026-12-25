import Link from "next/link";
import { Field, SubmitButton } from "./ActionForm";
import { LineItems, type CatalogService, type ItemValue } from "./LineItems";
import { Card } from "./ui";

export type JobInitial = {
  customerId: string;
  title: string;
  scheduledFor: string;
  street: string;
  city: string;
  zip: string;
  notes: string;
  discount: string;
  items: ItemValue[];
};

/* Campos del trabajo, compartidos por "Nuevo trabajo" y "Editar trabajo". Va dentro de un <ActionForm>. */
export function JobFields({
  mode,
  customers,
  services,
  initial,
  cancelHref,
}: {
  mode: "new" | "edit";
  customers: { id: string; name: string; phone: string }[];
  services: CatalogService[];
  initial: JobInitial;
  cancelHref: string;
}) {
  return (
    <div className="stack">
      <Card title="Who and where">
        <div className="stack">
          <div className="row2">
            <Field
              label="Customer"
              name="customerId"
              required
              defaultValue={initial.customerId}
              options={[{ value: "", label: "Choose a customer…" }, ...customers.map((c) => ({ value: c.id, label: c.name }))]}
              hint={undefined}
            />
            <Field label="Job name" name="title" defaultValue={initial.title} maxLength={120} placeholder="e.g. Full roof replacement" hint="Optional — we'll use the first line item if you leave it blank." />
          </div>
          <p className="fld__hint">
            Not in the list? <Link href="/admin/customers/new?then=job" style={{ textDecoration: "underline" }}>Add the customer first</Link>.
          </p>
          <div className="row-zip">
            <Field label="Job site address" name="street" defaultValue={initial.street} maxLength={160} hint={mode === "new" ? "Leave empty to use the customer's address." : undefined} />
            <Field label="City" name="city" defaultValue={initial.city} maxLength={80} />
            <Field label="ZIP" name="zip" defaultValue={initial.zip} inputMode="numeric" maxLength={10} />
          </div>
          <div className="row2">
            {mode === "new" && (
              <Field
                label="Starting status"
                name="status"
                defaultValue="pending"
                options={[
                  { value: "pending", label: "Pending — quoted or booked" },
                  { value: "in_progress", label: "In progress — already started" },
                ]}
              />
            )}
            <Field label="Scheduled start" name="scheduledFor" type="date" defaultValue={initial.scheduledFor} hint="Shows up under “Coming up” on the dashboard." />
          </div>
        </div>
      </Card>

      <Card title="The work and the price">
        <LineItems services={services} initial={initial.items} initialDiscount={initial.discount} />
      </Card>

      <Card title="Notes">
        <Field label="Internal notes" name="notes" rows={4} defaultValue={initial.notes} maxLength={3000} hint="Only your team sees this: gate codes, materials, insurance claim number…" />
      </Card>

      <div className="actions">
        <SubmitButton>{mode === "new" ? "Create job" : "Save changes"}</SubmitButton>
        <Link href={cancelHref} className="abtn abtn--ghost">
          Cancel
        </Link>
      </div>
    </div>
  );
}
