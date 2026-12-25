import { ActionForm } from "@/components/admin/ActionForm";
import { CustomerFields } from "@/components/admin/CustomerFields";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { first, type SP } from "@/lib/admin/util";
import { createCustomerAction } from "../actions";

export const metadata = { title: "New customer" };

export default async function NewCustomerPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const then = first((await searchParams).then) === "job" ? "job" : undefined;
  return (
    <>
      <PageHeader title="New customer" sub={then ? "Save the customer and we'll take you straight to writing their estimate." : undefined} back={{ href: "/admin/customers", label: "All customers" }} />
      <Card className="form-card">
        <ActionForm action={createCustomerAction}>
          <CustomerFields submitLabel={then ? "Save and create a job" : "Save customer"} then={then} cancelHref="/admin/customers" />
        </ActionForm>
      </Card>
    </>
  );
}
