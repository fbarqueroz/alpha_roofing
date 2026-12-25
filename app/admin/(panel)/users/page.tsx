import { ActionForm, Field, SubmitButton } from "@/components/admin/ActionForm";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { fmtDateTime } from "@/lib/admin/dates";
import { listUsers } from "@/lib/admin/queries";
import { ROLE_LABEL, ROLES } from "@/lib/admin/types";
import { createUserAction, resetPasswordAction, setActiveAction, setRoleAction } from "./actions";

export const metadata = { title: "Users" };

const roleOptions = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }));

export default async function UsersPage() {
  const me = await requireOwner();
  const users = await listUsers();
  return (
    <>
      <PageHeader title="Users" sub="Who can sign in. Owners can manage everything; staff can run jobs and customers but can't change prices, delete records or manage users." />
      <div className="grid grid--main">
        <div className="stack">
          {users.map((u) => {
            const id = u._id.toHexString();
            const self = u._id.equals(me.id);
            return (
              <Card key={id}>
                <div className="card__head" style={{ marginBottom: 6 }}>
                  <div>
                    <h2 className="card__title">
                      {u.name} {self && <span className="muted" style={{ fontFamily: "var(--body)", fontSize: 13 }}>(you)</span>}
                    </h2>
                    <p className="muted">{u.email}</p>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className={`badge ${u.role === "owner" ? "badge--owner" : ""}`}>{ROLE_LABEL[u.role]}</span>
                    {!u.active && <span className="badge badge--inactive">Deactivated</span>}
                  </div>
                </div>
                <p className="muted" style={{ fontSize: 13.5 }}>
                  Last sign-in: {u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "never"}
                </p>
                <details className="mt">
                  <summary className="abtn abtn--ghost abtn--sm" style={{ display: "inline-flex" }}>
                    Manage
                  </summary>
                  <div className="stack mt">
                    <ActionForm action={resetPasswordAction.bind(null, id)} className="stack">
                      <Field label="Set a new password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters. They'll be signed out everywhere." />
                      <div className="actions">
                        <SubmitButton className="abtn--dark" pendingText="Changing…">
                          Change password
                        </SubmitButton>
                      </div>
                    </ActionForm>
                    {!self && (
                      <>
                        <ActionForm action={setRoleAction.bind(null, id)} className="row2">
                          <Field label="Role" name="role" defaultValue={u.role} options={roleOptions} />
                          <div className="actions" style={{ alignSelf: "end" }}>
                            <SubmitButton className="abtn--ghost">Save role</SubmitButton>
                          </div>
                        </ActionForm>
                        <ActionForm action={setActiveAction.bind(null, id, !u.active)}>
                          <SubmitButton className={u.active ? "abtn--danger" : "abtn--ghost"} pendingText="Working…">
                            {u.active ? "Deactivate this user" : "Reactivate this user"}
                          </SubmitButton>
                        </ActionForm>
                      </>
                    )}
                  </div>
                </details>
              </Card>
            );
          })}
        </div>
        <Card title="Add a user">
          <ActionForm action={createUserAction} className="stack">
            <Field label="Full name" name="name" required maxLength={80} autoComplete="off" />
            <Field label="Email" name="email" type="email" required inputMode="email" autoComplete="off" />
            <Field label="Role" name="role" defaultValue="staff" options={roleOptions} />
            <Field label="Starting password" name="password" type="password" required autoComplete="new-password" hint="At least 10 characters. Share it privately, and ask them to change it from Account & password." />
            <div className="actions">
              <SubmitButton pendingText="Adding…">Add user</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
