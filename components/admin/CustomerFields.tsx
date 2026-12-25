import Link from "next/link";
import { Field, SubmitButton } from "./ActionForm";
import { LEAD_SOURCES, type CustomerDoc } from "@/lib/admin/types";
import { formatPhone } from "@/lib/admin/money";

/* Campos del cliente, compartidos por "Nuevo cliente" y "Editar cliente". Va dentro de un <ActionForm>. */
export function CustomerFields({ customer, submitLabel, then, cancelHref }: { customer?: Partial<CustomerDoc>; submitLabel: string; then?: string; cancelHref?: string }) {
  return (
    <div className="stack">
      {then && <input type="hidden" name="then" value={then} />}
      <div className="row2">
        <Field label="Full name" name="name" required defaultValue={customer?.name} maxLength={120} autoComplete="off" autoFocus={!customer} />
        <Field label="Phone" name="phone" type="tel" inputMode="tel" defaultValue={customer?.phone ? formatPhone(customer.phone) : ""} placeholder="(217) 555-0123" />
      </div>
      <div className="row2">
        <Field label="Email" name="email" type="email" inputMode="email" defaultValue={customer?.email} maxLength={160} />
        <Field
          label="How did they find us?"
          name="source"
          defaultValue={customer?.source ?? ""}
          options={[{ value: "", label: "Not recorded" }, ...LEAD_SOURCES.map((s) => ({ value: s, label: s }))]}
          hint="Helps you see which marketing is working."
        />
      </div>
      <div className="row-zip">
        <Field label="Street address" name="street" defaultValue={customer?.street} maxLength={160} />
        <Field label="State" name="state" defaultValue={customer?.state ?? "IL"} maxLength={2} />
        <Field label="ZIP" name="zip" defaultValue={customer?.zip} inputMode="numeric" maxLength={10} />
      </div>
      <Field label="City" name="city" defaultValue={customer?.city} maxLength={80} />
      <Field label="Notes" name="notes" rows={3} defaultValue={customer?.notes} maxLength={3000} hint="Best time to call, pets, gate code…" />
      <div className="actions">
        <SubmitButton>{submitLabel}</SubmitButton>
        {cancelHref && (
          <Link href={cancelHref} className="abtn abtn--ghost">
            Cancel
          </Link>
        )}
      </div>
    </div>
  );
}
