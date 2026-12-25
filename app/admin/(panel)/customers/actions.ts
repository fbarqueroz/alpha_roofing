"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/admin/auth";
import { guarded } from "@/lib/admin/guarded";
import { createCustomer, deleteCustomer, updateCustomer } from "@/lib/admin/records";
import { customerSchema, failure, formToObject, type FormState } from "@/lib/admin/validation";

const refresh = () => revalidatePath("/admin", "layout");

export async function createCustomerAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = customerSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  let id = "";
  const err = await guarded(async () => {
    id = await createCustomer(user, parsed.data);
  });
  if (err) return err;
  refresh();
  redirect(fd.get("then") === "job" ? `/admin/jobs/new?customer=${id}` : `/admin/customers/${id}`);
}

export async function updateCustomerAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const parsed = customerSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => updateCustomer(id, parsed.data));
  if (err) return err;
  refresh();
  return { ok: "Customer saved." };
}

export async function deleteCustomerAction(id: string) {
  const user = await requireUser();
  const err = await guarded(() => deleteCustomer(user, id));
  if (err) redirect(`/admin/customers/${id}?error=${encodeURIComponent(err.error ?? "Could not delete")}`);
  refresh();
  redirect("/admin/customers");
}
