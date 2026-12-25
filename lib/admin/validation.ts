import { z } from "zod";
import { HOLD_REASONS, LEAD_SOURCES, PAYMENT_METHODS, ROLES, SERVICE_CATEGORIES, UNIT_KEYS } from "./types";
import { normalizePhone, parseMoney } from "./money";
import { parseDateInput } from "./dates";

export type FormState = { error?: string; ok?: string; fieldErrors?: Record<string, string> } | null;

export function formToObject(fd: FormData): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) o[k] = v;
  return o;
}
export function toFieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const key = String(i.path[0] ?? "form");
    if (!out[key]) out[key] = i.message;
  }
  return out;
}
export const failure = (err: z.ZodError): FormState => ({
  error: "Please fix the highlighted fields.",
  fieldErrors: toFieldErrors(err),
});

const OID = /^[a-f0-9]{24}$/i;
const oneOf = (list: readonly string[], msg: string) => (v: string) => v === "" || list.includes(v) ? true : msg;
const optText = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`).optional().default("");
const money = (label: string) =>
  z.string().trim().refine((v) => parseMoney(v) !== null, `Enter a valid ${label}, like 1250 or 1,250.50`);
const dateField = (msg = "Pick a valid date") =>
  z.string().trim().optional().default("").refine((v) => v === "" || parseDateInput(v) !== null, msg);

/* ---------- Login ---------- */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(160),
  password: z.string().min(1).max(200),
});

/* ---------- Clientes ---------- */
export const customerSchema = z.object({
  name: z.string().trim().min(2, "Enter the customer's name").max(120),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .default("")
    .refine((v) => v === "" || normalizePhone(v) !== null, "Enter a 10-digit US phone number")
    .transform((v) => (v ? normalizePhone(v)! : "")),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .optional()
    .default("")
    .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address"),
  street: optText(160),
  city: optText(80),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .default("IL")
    .refine((v) => v === "" || /^[A-Z]{2}$/.test(v), "Use a 2-letter state, like IL"),
  zip: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => v === "" || /^\d{5}(-\d{4})?$/.test(v), "Enter a 5-digit ZIP code"),
  source: z.string().trim().optional().default("").refine((v) => oneOf(LEAD_SOURCES, "")(v) === true, "Pick a source from the list"),
  notes: optText(3000),
});

/* ---------- Catálogo de servicios ---------- */
export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Enter a service name").max(120),
  category: z.string().refine((v) => (SERVICE_CATEGORIES as readonly string[]).includes(v), "Pick a category"),
  unit: z.string().refine((v) => (UNIT_KEYS as readonly string[]).includes(v), "Pick how it's priced"),
  price: money("price"),
  description: optText(500),
  active: z.string().optional(),
});

/* ---------- Trabajos ---------- */
const itemSchema = z.object({
  serviceId: z.string().regex(OID).nullish().transform((v) => v || null),
  description: z.string().trim().min(1, "Describe the work").max(300),
  category: z.string().refine((v) => (SERVICE_CATEGORIES as readonly string[]).includes(v), "Pick a category"),
  qty: z.coerce.number().positive("Quantity must be above 0").max(1_000_000),
  unit: z.string().refine((v) => (UNIT_KEYS as readonly string[]).includes(v), "Pick a unit"),
  unitPrice: money("price"),
});

export const jobSchema = z.object({
  customerId: z.string().regex(OID, "Choose a customer"),
  title: optText(120),
  status: z.string().optional().default("pending"),
  scheduledFor: dateField(),
  street: optText(160),
  city: optText(80),
  zip: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => v === "" || /^\d{5}(-\d{4})?$/.test(v), "Enter a 5-digit ZIP code"),
  discount: z.string().trim().optional().default("").refine((v) => v === "" || parseMoney(v) !== null, "Enter a valid amount"),
  notes: optText(3000),
  items: z.array(itemSchema).min(1, "Add at least one line item").max(100, "Too many line items"),
});
export type JobInput = z.infer<typeof jobSchema>;

export function parseItemsJson(raw: unknown): unknown {
  if (typeof raw !== "string" || raw.length > 200_000) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export const statusSchema = z.object({
  status: z.string(),
  holdReason: z.string().trim().optional().default("").refine((v) => v === "" || (HOLD_REASONS as readonly string[]).includes(v), "Pick a reason"),
  note: optText(300),
  completedOn: dateField("Pick a valid completion date"),
});

export const paymentSchema = z.object({
  amount: money("amount").refine((v) => (parseMoney(v) ?? 0) > 0, "Amount must be above $0"),
  paidOn: z.string().trim().min(1, "Pick the payment date").refine((v) => parseDateInput(v) !== null, "Pick a valid date"),
  method: z.string().refine((v) => (PAYMENT_METHODS as readonly string[]).includes(v), "Pick a payment method"),
  note: optText(200),
});

/* ---------- Usuarios ---------- */
export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Enter the person's name").max(80),
  email: z.string().trim().toLowerCase().max(160).pipe(z.string().email("Enter a valid email address")),
  role: z.string().refine((v) => (ROLES as readonly string[]).includes(v), "Pick a role"),
  password: z.string().max(200),
});
export const passwordOnlySchema = z.object({ password: z.string().max(200) });
export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password").max(200), password: z.string().max(200), confirm: z.string().max(200) })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords don't match" });
