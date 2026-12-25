import { ActionForm, Field, SubmitButton } from "@/components/admin/ActionForm";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/admin/auth";
import { ROLE_LABEL } from "@/lib/admin/types";
import { changePasswordAction } from "./actions";

export const metadata = { title: "Account & password" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Account & password" sub={`${user.name} · ${user.email} · ${ROLE_LABEL[user.role]}`} />
      <Card title="Change your password" className="form-card">
        <ActionForm action={changePasswordAction} className="stack">
          <Field label="Current password" name="current" type="password" required autoComplete="current-password" />
          <Field label="New password" name="password" type="password" required autoComplete="new-password" hint="At least 10 characters. A few random words works well." />
          <Field label="Repeat the new password" name="confirm" type="password" required autoComplete="new-password" />
          <div className="actions">
            <SubmitButton pendingText="Changing…">Change password</SubmitButton>
          </div>
        </ActionForm>
      </Card>
    </>
  );
}
