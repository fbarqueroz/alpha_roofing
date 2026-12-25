import type { ObjectId } from "mongodb";

/* ---------- Roles ---------- */
export const ROLES = ["owner", "staff"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", staff: "Staff" };

/* ---------- Estados de un trabajo ---------- */
export const JOB_STATUSES = ["pending", "in_progress", "on_hold", "completed", "cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const STATUS_META: Record<JobStatus, { label: string; hint: string; color: string }> = {
  pending: { label: "Pending", hint: "Quoted or booked — work hasn't started", color: "#c98a1b" },
  in_progress: { label: "In progress", hint: "The crew is working on it", color: "#2f6fa3" },
  on_hold: { label: "On hold", hint: "Paused: weather, materials, permit or customer", color: "#b4532a" },
  completed: { label: "Completed", hint: "Work is finished", color: "#3d8a5a" },
  cancelled: { label: "Cancelled", hint: "Won't go ahead", color: "#7b8794" },
};
export const isStatus = (v: unknown): v is JobStatus => JOB_STATUSES.includes(v as JobStatus);

export const HOLD_REASONS = [
  "Weather",
  "Waiting on materials",
  "Waiting on customer",
  "Waiting on insurance",
  "Waiting on permit",
  "Other",
] as const;

/* ---------- Catálogo ---------- */
export const SERVICE_CATEGORIES = ["Roofing", "Gutters", "Siding", "Other"] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const UNITS = {
  flat: "flat rate",
  square: "per square (100 sq ft)",
  sqft: "per sq ft",
  linft: "per linear ft",
  hour: "per hour",
  each: "each",
} as const;
export type UnitKey = keyof typeof UNITS;
export const UNIT_KEYS = Object.keys(UNITS) as [UnitKey, ...UnitKey[]];

export const LEAD_SOURCES = [
  "Website",
  "Google",
  "Facebook",
  "Referral",
  "Yard sign",
  "Repeat customer",
  "Insurance / storm",
  "Other",
] as const;

export const PAYMENT_METHODS = ["Cash", "Check", "Card", "Bank transfer", "Other"] as const;

/* ---------- Documentos de MongoDB ---------- */
export type UserDoc = {
  _id: ObjectId;
  name: string;
  email: string; // en minúsculas, único
  role: Role;
  passwordHash: string;
  active: boolean;
  createdAt: Date;
  passwordChangedAt: Date;
  lastLoginAt: Date | null;
};

export type SessionDoc = {
  _id: string; // sha256 del token (el token en sí solo vive en la cookie)
  userId: ObjectId;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  ip: string | null;
  ua: string | null;
};

export type LoginAttemptDoc = { _id?: ObjectId; key: string; at: Date };

export type CustomerDoc = {
  _id: ObjectId;
  name: string;
  phone: string; // 10 dígitos o ""
  email: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  source: string;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId | null;
  demo?: boolean;
};

export type ServiceDoc = {
  _id: ObjectId;
  name: string;
  category: ServiceCategory;
  unit: UnitKey;
  priceCents: number;
  description: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type JobItem = {
  serviceId: ObjectId | null;
  description: string;
  category: ServiceCategory;
  qty: number;
  unit: UnitKey;
  unitPriceCents: number;
  totalCents: number;
};

export type Payment = {
  _id: ObjectId;
  amountCents: number;
  paidAt: Date;
  method: string;
  note: string;
  byName: string;
};

export type HistoryEntry = {
  at: Date;
  byName: string;
  type: "created" | "status" | "edited" | "payment" | "payment_removed";
  text: string;
};

export type JobDoc = {
  _id: ObjectId;
  number: number;
  customerId: ObjectId;
  customerName: string;
  title: string;
  status: JobStatus;
  statusChangedAt: Date;
  items: JobItem[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  payments: Payment[];
  paidCents: number;
  balanceCents: number;
  street: string;
  city: string;
  zip: string;
  scheduledFor: Date | null;
  completedAt: Date | null;
  holdReason: string;
  cancelReason: string;
  notes: string;
  history: HistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId | null;
  demo?: boolean;
};

export type SessionUser = { id: ObjectId; name: string; email: string; role: Role };

export const jobCode = (n: number) => `AR-${String(n).padStart(4, "0")}`;
