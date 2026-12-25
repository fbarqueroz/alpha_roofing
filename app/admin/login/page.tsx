import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Field, SubmitButton } from "@/components/admin/ActionForm";
import { Mark } from "@/components/admin/ui";
import { getCurrentUser, safeNext } from "@/lib/admin/auth";
import { first, type SP } from "@/lib/admin/util";
import { loginAction } from "./actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  if (await getCurrentUser()) redirect("/admin");
  const next = safeNext(first((await searchParams).next));
  return (
    <div className="login">
      <div className="login__card">
        <div className="login__brand">
          <Mark size={40} />
          <div>
            <strong>Alpha</strong>
            <span>Roofing &amp; Gutters</span>
          </div>
        </div>
        <h1>Owner portal</h1>
        <p className="muted">Sign in to manage jobs, customers and prices.</p>
        <ActionForm action={loginAction} className="stack">
          <input type="hidden" name="next" value={next} />
          <Field label="Email" name="email" type="email" autoComplete="username" inputMode="email" required autoFocus />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
        </ActionForm>
        <Link href="/" className="login__back">
          ← Back to the website
        </Link>
      </div>
    </div>
  );
}
