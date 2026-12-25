"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/admin/auth";
import { guarded } from "@/lib/admin/guarded";
import { addPayment, changeStatus, createJob, deleteJob, removePayment, updateJob } from "@/lib/admin/jobs";
import { failure, formToObject, jobSchema, parseItemsJson, paymentSchema, statusSchema, type FormState } from "@/lib/admin/validation";

const refresh = () => revalidatePath("/admin", "layout");

function parseJob(fd: FormData) {
  const raw = formToObject(fd);
  raw.items = parseItemsJson(raw.items);
  return jobSchema.safeParse(raw);
}

export async function createJobAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = parseJob(fd);
  if (!parsed.success) return failure(parsed.error);
  let id = "";
  const err = await guarded(async () => {
    id = await createJob(user, parsed.data);
  });
  if (err) return err;
  refresh();
  redirect(`/admin/jobs/${id}`);
}

export async function updateJobAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = parseJob(fd);
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => updateJob(user, id, parsed.data));
  if (err) return err;
  refresh();
  redirect(`/admin/jobs/${id}`);
}

export async function changeStatusAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = statusSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => changeStatus(user, id, parsed.data));
  if (err) return err;
  refresh();
  return { ok: "Status updated." };
}

export async function addPaymentAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = paymentSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => addPayment(user, id, { amount: parsed.data.amount, paidOn: parsed.data.paidOn, method: parsed.data.method, note: parsed.data.note }));
  if (err) return err;
  refresh();
  return { ok: "Payment recorded." };
}

export async function removePaymentAction(id: string, paymentId: string) {
  const user = await requireUser();
  await guarded(() => removePayment(user, id, paymentId));
  refresh();
}

export async function deleteJobAction(id: string) {
  const user = await requireUser();
  const err = await guarded(() => deleteJob(user, id));
  if (err) return;
  refresh();
  redirect("/admin/jobs");
}
