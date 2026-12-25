import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { JobFields } from "@/components/admin/JobFields";
import { Card, Empty, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { toId } from "@/lib/db";
import { customerOptions, getCustomer, listServices } from "@/lib/admin/queries";
import { first, type SP } from "@/lib/admin/util";
import { createJobAction } from "../actions";

export const metadata = { title: "New job" };

export default async function NewJobPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const [customers, services] = await Promise.all([customerOptions(), listServices({ activeOnly: true })]);
  const preId = first(sp.customer) && toId(first(sp.customer)) ? first(sp.customer)! : "";
  const pre = preId ? await getCustomer(preId) : null;

  return (
    <>
      <PageHeader title="New job" sub="Write the estimate and set the job up. You can change anything later." back={{ href: "/admin/jobs", label: "All jobs" }} />
      {customers.length === 0 ? (
        <Card>
          <Empty title="Add a customer first">
            Every job belongs to a customer. <Link href="/admin/customers/new?then=job" style={{ textDecoration: "underline" }}>Add your first customer</Link>, then come back.
          </Empty>
        </Card>
      ) : (
        <ActionForm action={createJobAction}>
          <JobFields
            mode="new"
            customers={customers}
            services={services.map((s) => ({ id: s._id.toHexString(), name: s.name, category: s.category, unit: s.unit, priceCents: s.priceCents }))}
            initial={{ customerId: pre ? preId : "", title: "", scheduledFor: "", street: "", city: "", zip: "", notes: "", discount: "", items: [] }}
            cancelHref="/admin/jobs"
          />
        </ActionForm>
      )}
    </>
  );
}
