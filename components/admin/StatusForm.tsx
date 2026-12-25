"use client";

import { useState } from "react";
import { ActionForm, Field, SubmitButton } from "./ActionForm";
import { HOLD_REASONS, JOB_STATUSES, STATUS_META, type JobStatus } from "@/lib/admin/types";
import type { FormState } from "@/lib/admin/validation";

export function StatusForm({ current, today, action }: { current: JobStatus; today: string; action: (prev: FormState, fd: FormData) => Promise<FormState> }) {
  const options = JOB_STATUSES.filter((s) => s !== current);
  const [status, setStatus] = useState<JobStatus>(options[0]);
  return (
    <ActionForm action={action} className="stack">
      <div className="fld">
        <label htmlFor="st-status">Move this job to</label>
        <select id="st-status" name="status" className="inp" value={status} onChange={(e) => setStatus(e.target.value as JobStatus)}>
          {options.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>
        <p className="fld__hint">{STATUS_META[status].hint}</p>
      </div>
      {status === "on_hold" && (
        <Field label="Why is it on hold?" name="holdReason" required options={[{ value: "", label: "Choose a reason…" }, ...HOLD_REASONS.map((r) => ({ value: r, label: r }))]} />
      )}
      {status === "completed" && <Field label="Completed on" name="completedOn" type="date" defaultValue={today} />}
      <Field
        label={status === "cancelled" ? "Why was it cancelled?" : "Note (optional)"}
        name="note"
        required={status === "cancelled"}
        maxLength={300}
        placeholder={status === "on_hold" ? "e.g. rain until Thursday, new date to be set" : undefined}
      />
      <SubmitButton pendingText="Updating…">Update status</SubmitButton>
    </ActionForm>
  );
}
