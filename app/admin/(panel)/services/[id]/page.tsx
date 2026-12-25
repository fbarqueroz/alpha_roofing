import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Check, Field, SubmitButton } from "@/components/admin/ActionForm";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { centsToInput } from "@/lib/admin/money";
import { getService } from "@/lib/admin/queries";
import { SERVICE_CATEGORIES, UNITS } from "@/lib/admin/types";
import { updateServiceAction } from "../actions";

export const metadata = { title: "Edit service" };

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const s = await getService(id);
  if (!s) notFound();
  return (
    <>
      <PageHeader title={s.name} sub="Changing a price here doesn't change jobs that were already written." back={{ href: "/admin/services", label: "All services" }} />
      <Card className="form-card">
        <ActionForm action={updateServiceAction.bind(null, id)} className="stack">
          <Field label="Name" name="name" required defaultValue={s.name} maxLength={120} />
          <div className="row2">
            <Field label="Category" name="category" defaultValue={s.category} options={SERVICE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
            <Field label="Priced" name="unit" defaultValue={s.unit} options={Object.entries(UNITS).map(([value, label]) => ({ value, label }))} />
          </div>
          <Field label="Price ($)" name="price" required inputMode="decimal" defaultValue={centsToInput(s.priceCents)} />
          <Field label="Description" name="description" defaultValue={s.description} maxLength={500} />
          <Check name="active" label="Show in the estimate list" defaultChecked={s.active} />
          <div className="actions">
            <SubmitButton>Save changes</SubmitButton>
            <Link href="/admin/services" className="abtn abtn--ghost">
              Cancel
            </Link>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
