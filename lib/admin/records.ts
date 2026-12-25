import { ObjectId } from "mongodb";
import { cols, toId } from "../db";
import { AppError } from "./errors";
import { parseMoney } from "./money";
import type { CustomerDoc, ServiceCategory, ServiceDoc, SessionUser, UnitKey } from "./types";
import type { z } from "zod";
import type { customerSchema, serviceSchema } from "./validation";

type CustomerInput = z.infer<typeof customerSchema>;
type ServiceInput = z.infer<typeof serviceSchema>;

/* ---------- Clientes ---------- */
export async function createCustomer(user: SessionUser, input: CustomerInput): Promise<string> {
  const { customers } = await cols();
  const now = new Date();
  const doc: CustomerDoc = { _id: new ObjectId(), ...input, createdAt: now, updatedAt: now, createdBy: user.id };
  await customers.insertOne(doc);
  return doc._id.toHexString();
}

export async function updateCustomer(id: string, input: CustomerInput) {
  const oid = toId(id);
  if (!oid) throw new AppError("That customer doesn't exist.");
  const { customers, jobs } = await cols();
  const res = await customers.updateOne({ _id: oid }, { $set: { ...input, updatedAt: new Date() } });
  if (!res.matchedCount) throw new AppError("That customer doesn't exist.");
  await jobs.updateMany({ customerId: oid }, { $set: { customerName: input.name } }); // el nombre se copia en cada trabajo
}

export async function deleteCustomer(user: SessionUser, id: string) {
  if (user.role !== "owner") throw new AppError("Only an owner can delete a customer.");
  const oid = toId(id);
  if (!oid) throw new AppError("That customer doesn't exist.");
  const { customers, jobs } = await cols();
  if (await jobs.countDocuments({ customerId: oid })) throw new AppError("This customer has jobs. Delete or reassign those jobs first.");
  await customers.deleteOne({ _id: oid });
}

/* ---------- Catálogo ---------- */
export async function createService(input: ServiceInput) {
  const { services } = await cols();
  const now = new Date();
  const doc: ServiceDoc = {
    _id: new ObjectId(),
    name: input.name,
    category: input.category as ServiceCategory,
    unit: input.unit as UnitKey,
    priceCents: parseMoney(input.price) ?? 0,
    description: input.description,
    active: input.active === "on",
    createdAt: now,
    updatedAt: now,
  };
  await services.insertOne(doc);
  return doc._id.toHexString();
}

export async function updateService(id: string, input: ServiceInput) {
  const oid = toId(id);
  if (!oid) throw new AppError("That service doesn't exist.");
  const { services } = await cols();
  const res = await services.updateOne(
    { _id: oid },
    {
      $set: {
        name: input.name,
        category: input.category as ServiceCategory,
        unit: input.unit as UnitKey,
        priceCents: parseMoney(input.price) ?? 0,
        description: input.description,
        active: input.active === "on",
        updatedAt: new Date(),
      },
    }
  );
  if (!res.matchedCount) throw new AppError("That service doesn't exist.");
}
