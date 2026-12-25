"use server";

import { redirect } from "next/navigation";
import { authenticate } from "@/lib/admin/session";
import { clientIp, endSession, safeNext, startSession } from "@/lib/admin/auth";
import { guarded } from "@/lib/admin/guarded";
import { formToObject, loginSchema, type FormState } from "@/lib/admin/validation";

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Enter your email and password." };
  const out: { denied?: FormState } = {};
  const err = await guarded(async () => {
    const res = await authenticate(parsed.data.email, parsed.data.password, await clientIp());
    if (!res.ok) {
      out.denied = {
        error:
          res.reason === "throttled"
            ? "Too many attempts. Wait 15 minutes and try again."
            : "That email and password don't match. Check them and try again.",
      };
      return;
    }
    await startSession(res.user._id);
  });
  if (err) return err;
  if (out.denied) return out.denied;
  redirect(safeNext(fd.get("next")));
}

export async function logoutAction() {
  await endSession();
  redirect("/admin/login");
}
