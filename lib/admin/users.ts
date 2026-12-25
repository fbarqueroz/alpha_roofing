import { ObjectId } from "mongodb";
import { cols, toId } from "../db";
import { AppError } from "./errors";
import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { destroyUserSessions } from "./session";
import type { Role, SessionUser, UserDoc } from "./types";
import { ROLES } from "./types";

const ownerOnly = (actor: SessionUser) => {
  if (actor.role !== "owner") throw new AppError("Only owners can manage users.");
};

async function otherActiveOwners(exceptId: ObjectId) {
  const { users } = await cols();
  return users.countDocuments({ role: "owner", active: true, _id: { $ne: exceptId } });
}

export async function createUser(actor: SessionUser, input: { name: string; email: string; role: string; password: string }) {
  ownerOnly(actor);
  const problem = passwordProblem(input.password, input.email);
  if (problem) throw new AppError(problem);
  if (!(ROLES as readonly string[]).includes(input.role)) throw new AppError("Pick a role.");
  const { users } = await cols();
  const now = new Date();
  const doc: UserDoc = {
    _id: new ObjectId(),
    name: input.name,
    email: input.email,
    role: input.role as Role,
    passwordHash: await hashPassword(input.password),
    active: true,
    createdAt: now,
    passwordChangedAt: now,
    lastLoginAt: null,
  };
  try {
    await users.insertOne(doc);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new AppError("A user with that email already exists.");
    throw e;
  }
}

export async function resetPassword(actor: SessionUser, id: string, password: string) {
  ownerOnly(actor);
  const oid = toId(id);
  if (!oid) throw new AppError("That user doesn't exist.");
  const { users } = await cols();
  const user = await users.findOne({ _id: oid });
  if (!user) throw new AppError("That user doesn't exist.");
  const problem = passwordProblem(password, user.email);
  if (problem) throw new AppError(problem);
  await users.updateOne({ _id: oid }, { $set: { passwordHash: await hashPassword(password), passwordChangedAt: new Date() } });
  await destroyUserSessions(oid); // obliga a iniciar sesión de nuevo con la clave nueva
}

export async function setActive(actor: SessionUser, id: string, active: boolean) {
  ownerOnly(actor);
  const oid = toId(id);
  if (!oid) throw new AppError("That user doesn't exist.");
  if (!active && oid.equals(actor.id)) throw new AppError("You can't deactivate your own account.");
  const { users } = await cols();
  const user = await users.findOne({ _id: oid });
  if (!user) throw new AppError("That user doesn't exist.");
  if (!active && user.role === "owner" && (await otherActiveOwners(oid)) === 0) throw new AppError("There must always be at least one active owner.");
  await users.updateOne({ _id: oid }, { $set: { active } });
  if (!active) await destroyUserSessions(oid);
}

export async function setRole(actor: SessionUser, id: string, role: string) {
  ownerOnly(actor);
  const oid = toId(id);
  if (!oid || !(ROLES as readonly string[]).includes(role)) throw new AppError("That change isn't valid.");
  const { users } = await cols();
  const user = await users.findOne({ _id: oid });
  if (!user) throw new AppError("That user doesn't exist.");
  if (user.role === "owner" && role !== "owner" && (await otherActiveOwners(oid)) === 0) throw new AppError("There must always be at least one active owner.");
  await users.updateOne({ _id: oid }, { $set: { role: role as Role } });
}

export async function changeOwnPassword(user: SessionUser, current: string, next: string) {
  const { users } = await cols();
  const doc = await users.findOne({ _id: user.id });
  if (!doc || !(await verifyPassword(current, doc.passwordHash))) throw new AppError("Your current password isn't right.");
  const problem = passwordProblem(next, doc.email);
  if (problem) throw new AppError(problem);
  await users.updateOne({ _id: user.id }, { $set: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() } });
  await destroyUserSessions(user.id); // cierra las sesiones de todos los dispositivos
}
