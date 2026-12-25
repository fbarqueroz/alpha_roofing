import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { JobFields } from "@/components/admin/JobFields";
import { PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { dateInputValue } from "@/lib/admin/dates";
import { centsToInput } from "@/lib/admin/money";
import { customerOptions, getJob, listServices } from "@/lib/admin/queries";
import { jobCode } from "@/lib/admin/types";
import { updateJobAction } from "../../actions";

export const metadata = { title: "Edit job" };

export default async function EditJobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const job = await getJob(id);
  if (!job) notFound();
  const locked = (job.status === "completed" || job.status === "cancelled") && user.role !== "owner";
  const [customers, services] = await Promise.all([customerOptions(), listServices({ activeOnly: true })]);

  return (
    <>
      <PageHeader title={`Edit ${jobCode(job.number)}`} sub={job.customerName} back={{ href: `/admin/jobs/${id}`, label: "Back to the job" }} />
      {locked ? (
        <p className="alert alert--err">This job is {job.status}. Only an owner can edit it — change its status first if it needs to reopen.</p>
      ) : (
        <ActionForm action={updateJobAction.bind(null, id)}>
          <JobFields
            mode="edit"
            customers={customers}
            services={services.map((s) => ({ id: s._id.toHexString(), name: s.name, category: s.category, unit: s.unit, priceCents: s.priceCents }))}
            cancelHref={`/admin/jobs/${id}`}
            initial={{
              customerId: job.customerId.toHexString(),
              title: job.title,
              scheduledFor: dateInputValue(job.scheduledFor),
              street: job.street,
              city: job.city,
              zip: job.zip,
              notes: job.notes,
              discount: job.discountCents ? centsToInput(job.discountCents) : "",
              items: job.items.map((i) => ({ serviceId: i.serviceId?.toHexString() ?? null, description: i.description, category: i.category, qty: String(i.qty), unit: i.unit, unitPrice: centsToInput(i.unitPriceCents) })),
            }}
          />
        </ActionForm>
      )}
    </>
  );
}
