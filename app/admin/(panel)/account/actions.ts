"use server";

import { requireUser, startSession } from "@/lib/admin/auth";
import { guarded } from "@/lib/admin/guarded";
import { changeOwnPassword } from "@/lib/admin/users";
import { changePasswordSchema, failure, formToObject, type FormState } from "@/lib/admin/validation";

export async function changePasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse(formToObject(fd));
  if (!parsed.success) return failure(parsed.error);
  const err = await guarded(async () => {
    await changeOwnPassword(user, parsed.data.current, parsed.data.password);
    await startSession(user.id); // las demás sesiones se cerraron; esta sigue abierta
  });
  if (err) return err;
  return { ok: "Password changed. Other devices were signed out." };
}
