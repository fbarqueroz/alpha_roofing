"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/admin/auth";
import { guarded } from "@/lib/admin/guarded";
import { createUser, resetPassword, setActive, setRole } from "@/lib/admin/users";
import { failure, formToObject, passwordOnlySchema, userCreateSchema, type FormState } from "@/lib/admin/validation";

const refresh = () => revalidatePath("/admin/users");

export async function createUserAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireOwner();
  const parsed = userCreateSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => createUser(actor, parsed.data));
  if (err) return err;
  refresh();
  return { ok: `${parsed.data.name} can now sign in with the password you set.` };
}

export async function resetPasswordAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireOwner();
  const parsed = passwordOnlySchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(() => resetPassword(actor, id, parsed.data.password));
  if (err) return err;
  refresh();
  return { ok: "Password changed. They've been signed out everywhere." };
}

export async function setActiveAction(id: string, active: boolean, _prev: FormState, _fd: FormData): Promise<FormState> {
  const actor = await requireOwner();
  const err = await guarded(() => setActive(actor, id, active));
  if (err) return err;
  refresh();
  return { ok: active ? "User reactivated." : "User deactivated and signed out." };
}

export async function setRoleAction(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireOwner();
  const err = await guarded(() => setRole(actor, id, String(fd.get("role") ?? "")));
  if (err) return err;
  refresh();
  return { ok: "Role updated." };
}
