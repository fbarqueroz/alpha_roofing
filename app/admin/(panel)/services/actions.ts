"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/admin/auth";
import { guarded } from "@/lib/admin/guarded";
import { createService, updateService } from "@/lib/admin/records";
import { failure, formToObject, serviceSchema, type FormState } from "@/lib/admin/validation";

const refresh = () => revalidatePath("/admin", "layout");

export async function createServiceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = serviceSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(async () => {
    await createService(parsed.data);
  });
  if (err) return err;
  refresh();
  return { ok: "Service added to the catalog." };
}

export async function updateServiceAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = serviceSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => updateService(id, parsed.data));
  if (err) return err;
  refresh();
  redirect("/admin/services");
}
