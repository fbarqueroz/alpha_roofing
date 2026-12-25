// Crea el primer usuario DUEÑO (y, si quieres, un catálogo inicial de servicios).
//   npm run admin:create
// Lee MONGODB_URI y MONGODB_DB de .env.local. También funciona sin preguntas con las variables
// ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD.
import { MongoClient, ObjectId } from "mongodb";
import { randomBytes, scrypt } from "node:crypto";
import readline from "node:readline";

// ⚠ Debe coincidir con lib/admin/password.ts (mismo formato y parámetros).
const N = 2 ** 16, R = 8, P = 1;
const hash = (pw) =>
  new Promise((resolve, reject) => {
    const salt = randomBytes(16);
    scrypt(pw.normalize("NFKC"), salt, 64, { N, r: R, p: P, maxmem: 256 * N * R }, (e, key) =>
      e ? reject(e) : resolve(["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$"))
    );
  });

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const ask = (q, hidden = false) =>
  new Promise((resolve) => {
    if (hidden) {
      rl._writeToOutput = (s) => (s.includes(q) ? process.stdout.write(s) : process.stdout.write(s.includes("\n") || s.includes("\r") ? s : "*"));
    }
    rl.question(q, (a) => {
      rl._writeToOutput = (s) => process.stdout.write(s);
      if (hidden) process.stdout.write("\n");
      resolve(a.trim());
    });
  });

const STARTER = [
  ["Roofing", "Roof replacement — asphalt shingles", "square"],
  ["Roofing", "Roof repair", "flat"],
  ["Roofing", "Roof inspection", "flat"],
  ["Roofing", "Flashing and vent repair", "flat"],
  ["Roofing", "Storm damage repair", "flat"],
  ["Gutters", "Seamless gutter installation", "linft"],
  ["Gutters", "Gutter guards", "linft"],
  ["Gutters", "Gutter repair", "flat"],
  ["Gutters", "Gutter cleaning", "flat"],
  ["Siding", "Vinyl siding installation", "square"],
  ["Siding", "Siding repair", "flat"],
  ["Siding", "Soffit and fascia", "linft"],
  ["Other", "Debris haul-away", "flat"],
  ["Other", "Permit fee", "flat"],
];

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Falta MONGODB_URI. Agrégala a .env.local (ver .env.example).");
  process.exit(1);
}
const interactive = !process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME || (await ask("Nombre completo del dueño: "));
const email = (process.env.ADMIN_EMAIL || (await ask("Correo: "))).toLowerCase();
let password = process.env.ADMIN_PASSWORD;
while (!password) {
  const p1 = await ask("Contraseña (mínimo 10 caracteres): ", true);
  if (p1.length < 10) { console.log("  Muy corta. Usa al menos 10 caracteres."); continue; }
  const p2 = await ask("Repite la contraseña: ", true);
  if (p1 !== p2) { console.log("  No coinciden. Intenta otra vez."); continue; }
  password = p1;
}
if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 10) {
  console.error("Datos inválidos.");
  process.exit(1);
}

const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 10000 }).connect();
const db = client.db(process.env.MONGODB_DB || "alpha_roofing");
await db.collection("users").createIndex({ email: 1 }, { unique: true });
if (await db.collection("users").findOne({ email })) {
  console.error(`Ya existe un usuario con ${email}. Para cambiarle la clave, entra al panel → Users.`);
  await client.close();
  process.exit(1);
}
const now = new Date();
await db.collection("users").insertOne({
  _id: new ObjectId(), name, email, role: "owner", passwordHash: await hash(password), active: true,
  createdAt: now, passwordChangedAt: now, lastLoginAt: null,
});
console.log(`\n✔ Dueño creado: ${name} <${email}>`);

if ((await db.collection("services").countDocuments()) === 0) {
  const yes = interactive ? (await ask("¿Cargar una lista inicial de servicios (sin precios)? [S/n]: ")).toLowerCase() !== "n" : false;
  if (yes) {
    await db.collection("services").insertMany(
      STARTER.map(([category, n, unit]) => ({ _id: new ObjectId(), name: n, category, unit, priceCents: 0, description: "", active: false, createdAt: now, updatedAt: now }))
    );
    console.log("✔ Servicios cargados (ocultos). En el panel → Services & prices, ponles precio y márcalos como visibles.");
  }
}
rl.close();
await client.close();
console.log("\nListo. Entra en /admin/login");
