import { MongoClient, ObjectId, type Db } from "mongodb";
import type { CustomerDoc, JobDoc, LoginAttemptDoc, ServiceDoc, SessionDoc, UserDoc } from "./admin/types";

/* Conexión única reutilizada entre invocaciones (importante en Netlify/serverless:
   sin esto cada petición abriría una conexión nueva y Atlas se saturaría). */
type Cache = { promise?: Promise<MongoClient>; indexed?: Promise<void> };
const g = globalThis as unknown as { __arMongo?: Cache };
const cache: Cache = (g.__arMongo ??= {});

export const dbName = () => process.env.MONGODB_DB || "alpha_roofing";

function client(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local (and to Netlify's environment variables).");
  cache.promise ??= new MongoClient(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 8000,
    appName: "alpha-roofing",
  })
    .connect()
    .catch((e) => {
      cache.promise = undefined;
      throw e;
    });
  return cache.promise;
}

async function ensureIndexes(db: Db) {
  const results = await Promise.allSettled([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("sessions").createIndex({ userId: 1 }),
    db.collection("login_attempts").createIndex({ at: 1 }, { expireAfterSeconds: 3600 }),
    db.collection("login_attempts").createIndex({ key: 1, at: -1 }),
    db.collection("customers").createIndex({ name: 1 }),
    db.collection("customers").createIndex({ createdAt: -1 }),
    db.collection("jobs").createIndex({ number: 1 }, { unique: true }),
    db.collection("jobs").createIndex({ status: 1, updatedAt: -1 }),
    db.collection("jobs").createIndex({ customerId: 1 }),
    db.collection("services").createIndex({ category: 1, name: 1 }),
  ]);
  // Un índice que falle no debe impedir crear los demás; solo se avisa en el log.
  for (const r of results) if (r.status === "rejected") console.error("[db] índice no creado:", (r.reason as Error)?.message);
}

export async function getDb(): Promise<Db> {
  const db = (await client()).db(dbName());
  cache.indexed ??= ensureIndexes(db).catch((e) => {
    cache.indexed = undefined; // reintenta en la próxima petición
    console.error("[db] No se pudieron crear los índices:", e);
  });
  await cache.indexed;
  return db;
}

export async function cols() {
  const db = await getDb();
  return {
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    attempts: db.collection<LoginAttemptDoc>("login_attempts"),
    customers: db.collection<CustomerDoc>("customers"),
    services: db.collection<ServiceDoc>("services"),
    jobs: db.collection<JobDoc>("jobs"),
    counters: db.collection<{ _id: string; seq: number }>("counters"),
  };
}

/* Solo acepta ids de 24 caracteres hexadecimales. */
export function toId(v: unknown): ObjectId | null {
  return typeof v === "string" && /^[a-f0-9]{24}$/i.test(v) ? new ObjectId(v) : null;
}
