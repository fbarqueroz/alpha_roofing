// Carga datos de PRUEBA (clientes, trabajos y pagos de los últimos 12 meses) para ver el panel con gráficos.
//   npm run admin:demo            → crea los datos de prueba
//   npm run admin:demo:remove     → los borra (solo los marcados como demo)
import { MongoClient, ObjectId } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) { console.error("Falta MONGODB_URI (.env.local)."); process.exit(1); }
const client = await new MongoClient(uri, { serverSelectionTimeoutMS: 10000 }).connect();
const db = client.db(process.env.MONGODB_DB || "alpha_roofing");
const customers = db.collection("customers"), jobs = db.collection("jobs"), counters = db.collection("counters");

if (process.argv.includes("--remove")) {
  const a = await jobs.deleteMany({ demo: true });
  const b = await customers.deleteMany({ demo: true });
  console.log(`✔ Borrados ${a.deletedCount} trabajos y ${b.deletedCount} clientes de prueba.`);
  await client.close();
  process.exit(0);
}

let seed = 20261220;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const DAY = 86400000, now = Date.now();

const FIRST = ["James","Mary","Robert","Patricia","John","Jennifer","Michael","Linda","David","Elizabeth","William","Susan","Carlos","Maria","Brian","Karen","Kevin","Laura","Steven","Angela"];
const LAST = ["Miller","Davis","Garcia","Wilson","Moore","Taylor","Anderson","Thomas","Jackson","White","Harris","Martin","Lopez","Clark","Lewis","Walker","Young","Allen","King","Wright"];
const CITIES = ["Decatur","Springfield","Champaign","Bloomington","Peoria","Effingham"];
const STREETS = ["Elm St","Oak Ave","Maple Dr","Cedar Ln","Pine St","Lincoln Blvd","Walnut St"];
const SOURCES = ["Website","Google","Facebook","Referral","Referral","Yard sign","Repeat customer","Insurance / storm"];
const WORK = [
  ["Roofing", "Roof replacement — asphalt shingles", "square", [18, 40], [42000, 55000]],
  ["Roofing", "Roof repair", "flat", [1, 1], [35000, 120000]],
  ["Roofing", "Flashing and vent repair", "flat", [1, 1], [20000, 60000]],
  ["Gutters", "Seamless gutter installation", "linft", [90, 220], [1100, 1600]],
  ["Gutters", "Gutter guards", "linft", [90, 220], [600, 900]],
  ["Siding", "Vinyl siding installation", "square", [10, 30], [38000, 52000]],
  ["Siding", "Soffit and fascia", "linft", [80, 200], [1400, 2100]],
  ["Other", "Debris haul-away", "flat", [1, 1], [20000, 40000]],
];

const customersDocs = [], jobDocs = [];
let seq = (await counters.findOne({ _id: "jobs" }))?.seq ?? 0;
const total = 70;
for (let i = 0; i < total; i++) {
  const createdMs = now - Math.floor(Math.pow(rnd(), 0.85) * 360) * DAY - between(0, 20) * 3600000;
  const created = new Date(createdMs);
  const name = `${pick(FIRST)} ${pick(LAST)}`;
  const cust = {
    _id: new ObjectId(), name, phone: `217${between(2000000, 9999999)}`, email: `${name.toLowerCase().replace(/\W+/g, ".")}@example.com`,
    street: `${between(100, 2900)} ${pick(STREETS)}`, city: pick(CITIES), state: "IL", zip: String(between(62000, 62999)),
    source: pick(SOURCES), notes: "", createdAt: new Date(createdMs - between(0, 2) * DAY), updatedAt: created, createdBy: null, demo: true,
  };
  customersDocs.push(cust);

  const items = Array.from({ length: between(1, 3) }, () => {
    const [category, description, unit, [q0, q1], [p0, p1]] = pick(WORK);
    const qty = between(q0, q1);
    const unitPriceCents = Math.round(between(p0, p1) / 100) * 100;
    return { serviceId: null, description, category, qty, unit, unitPriceCents, totalCents: qty * unitPriceCents };
  });
  const subtotalCents = items.reduce((s, x) => s + x.totalCents, 0);
  const discountCents = rnd() < 0.15 ? Math.round(subtotalCents * 0.05 / 100) * 100 : 0;
  const totalCents = subtotalCents - discountCents;
  const ageDays = (now - createdMs) / DAY;

  let status;
  const r = rnd();
  if (ageDays > 45) status = r < 0.82 ? "completed" : r < 0.9 ? "cancelled" : r < 0.95 ? "on_hold" : "in_progress";
  else status = r < 0.3 ? "pending" : r < 0.55 ? "in_progress" : r < 0.65 ? "on_hold" : "completed";
  let statusChangedAt = created, completedAt = null, holdReason = "", cancelReason = "";
  const payments = [];
  const pay = (amountCents, at, method, note) => { if (amountCents > 0 && at.getTime() <= now) payments.push({ _id: new ObjectId(), amountCents, paidAt: at, method, note, byName: "Demo data" }); };

  if (status === "completed") {
    completedAt = new Date(Math.min(createdMs + between(7, 40) * DAY, now - DAY));
    statusChangedAt = completedAt;
    const deposit = Math.round(totalCents * 0.3 / 100) * 100;
    pay(deposit, new Date(createdMs + 3 * DAY), "Check", "Deposit");
    const outcome = rnd();
    if (outcome < 0.82) pay(totalCents - deposit, new Date(completedAt.getTime() + between(0, 20) * DAY), pick(["Check", "Card", "Cash"]), "Final payment");
    else if (outcome < 0.92) pay(Math.round((totalCents - deposit) / 2 / 100) * 100, new Date(completedAt.getTime() + 5 * DAY), "Check", "Partial");
  } else if (status === "in_progress") {
    statusChangedAt = new Date(createdMs + between(2, 10) * DAY);
    pay(Math.round(totalCents * 0.5 / 100) * 100, statusChangedAt, "Check", "Deposit");
  } else if (status === "on_hold") {
    statusChangedAt = new Date(Math.min(createdMs + between(3, 12) * DAY, now - between(1, 20) * DAY));
    holdReason = pick(["Weather", "Waiting on materials", "Waiting on customer", "Waiting on insurance"]);
    pay(Math.round(totalCents * 0.3 / 100) * 100, new Date(createdMs + 2 * DAY), "Check", "Deposit");
  } else if (status === "cancelled") {
    statusChangedAt = new Date(createdMs + between(2, 14) * DAY);
    cancelReason = "Customer went with another quote";
  }
  if (statusChangedAt.getTime() > now) statusChangedAt = new Date(now - DAY);
  const paidCents = payments.reduce((s, p) => s + p.amountCents, 0);
  const scheduled = status === "pending" || status === "in_progress" ? new Date(now + between(-2, 18) * DAY) : null;
  if (scheduled) scheduled.setUTCHours(17, 0, 0, 0);
  seq++;
  jobDocs.push({
    _id: new ObjectId(), number: seq, customerId: cust._id, customerName: name, title: items[0].description, status, statusChangedAt,
    items, subtotalCents, discountCents, totalCents, payments, paidCents, balanceCents: totalCents - paidCents,
    street: cust.street, city: cust.city, zip: cust.zip, scheduledFor: scheduled, completedAt, holdReason, cancelReason, notes: "",
    history: [{ at: created, byName: "Demo data", type: "created", text: "Demo job" }],
    createdAt: created, updatedAt: new Date(Math.max(statusChangedAt.getTime(), ...payments.map((p) => p.paidAt.getTime()), createdMs)), createdBy: null, demo: true,
  });
}
await customers.insertMany(customersDocs);
await jobs.insertMany(jobDocs);
await counters.updateOne({ _id: "jobs" }, { $set: { seq } }, { upsert: true });
console.log(`✔ Creados ${customersDocs.length} clientes y ${jobDocs.length} trabajos de prueba. Para quitarlos: npm run admin:demo:remove`);
await client.close();
