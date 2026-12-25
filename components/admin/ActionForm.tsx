"use client";

import { createContext, startTransition, useActionState, useContext, useId, type ReactNode } from "react";
import type { FormState } from "@/lib/admin/validation";

/* Formulario con estado: muestra el error general, los errores por campo y bloquea el botón mientras guarda.
   Usa onSubmit (en vez de action=) para que React NO borre lo escrito cuando hay un error. */
type Ctx = { pending: boolean; errors: Record<string, string> };
const FormCtx = createContext<Ctx>({ pending: false, errors: {} });
export const useFormCtx = () => useContext(FormCtx);

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <FormCtx.Provider value={{ pending, errors: state?.fieldErrors ?? {} }}>
      <form
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => run(fd));
        }}
      >
        {state?.error && (
          <p role="alert" className="alert alert--err">
            {state.error}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="alert alert--ok">
            {state.ok}
          </p>
        )}
        {children}
      </form>
    </FormCtx.Provider>
  );
}

type Option = { value: string; label: string };
export function Field(p: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
  maxLength?: number;
  rows?: number;
  options?: Option[];
  className?: string;
  step?: string;
  min?: string;
  autoFocus?: boolean;
}) {
  const { errors } = useFormCtx();
  const id = useId();
  const err = errors[p.name];
  const common = {
    id,
    name: p.name,
    required: p.required,
    "aria-invalid": err ? true : undefined,
    "aria-describedby": err ? `${id}-e` : p.hint ? `${id}-h` : undefined,
    className: "inp",
  };
  return (
    <div className={`fld ${p.className ?? ""}`}>
      <label htmlFor={id}>
        {p.label}
        {p.required ? <span className="fld__req" aria-hidden="true"> *</span> : null}
      </label>
      {p.options ? (
        <select {...common} defaultValue={p.defaultValue ?? ""}>
          {p.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : p.rows ? (
        <textarea {...common} rows={p.rows} defaultValue={p.defaultValue} maxLength={p.maxLength} placeholder={p.placeholder} />
      ) : (
        <input
          {...common}
          type={p.type ?? "text"}
          defaultValue={p.defaultValue}
          maxLength={p.maxLength}
          placeholder={p.placeholder}
          autoComplete={p.autoComplete}
          inputMode={p.inputMode}
          step={p.step}
          min={p.min}
          autoFocus={p.autoFocus}
        />
      )}
      {err ? (
        <p id={`${id}-e`} className="fld__err">
          {err}
        </p>
      ) : p.hint ? (
        <p id={`${id}-h`} className="fld__hint">
          {p.hint}
        </p>
      ) : null}
    </div>
  );
}

export function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="chk">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} /> {label}
    </label>
  );
}

export function SubmitButton({ children, pendingText = "Saving…", className = "abtn--gold" }: { children: ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormCtx();
  return (
    <button type="submit" className={`abtn ${className}`} disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
