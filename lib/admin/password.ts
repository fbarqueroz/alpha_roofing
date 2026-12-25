import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/* scrypt (incluido en Node, sin dependencias nativas). Formato guardado:
   scrypt$N$r$p$salt$hash  → los parámetros viajan con el hash, así se pueden subir después. */
const N = 2 ** 16;
const R = 8;
const P = 1;
const KEYLEN = 64;

function derive(password: string, salt: Buffer, n: number, r: number, p: number, keylen: number): Promise<Buffer> {
  const opts: ScryptOptions = { N: n, r, p, maxmem: 256 * n * r };
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P, KEYLEN);
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const key = await derive(password, Buffer.from(salt, "base64"), Number(n), Number(r), Number(p), expected.length);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/* Hash de relleno: se verifica cuando el correo no existe, para que el tiempo de respuesta no delate cuentas. */
let dummy: Promise<string> | undefined;
export const dummyHash = () => (dummy ??= hashPassword(randomBytes(12).toString("hex")));

const COMMON = ["password", "123456789", "1234567890", "qwertyuiop", "letmein123", "iloveyou12", "welcome123", "admin12345", "alpharoofing"];
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < 10) return "Use at least 10 characters.";
  if (password.length > 128) return "Use 128 characters or fewer.";
  const low = password.toLowerCase();
  if (COMMON.some((c) => low.includes(c))) return "That password is too easy to guess. Try a longer phrase.";
  if (email && low.includes(email.split("@")[0].toLowerCase()) && email.split("@")[0].length >= 4) return "Don't include your email name in the password.";
  if (/^(.)\1+$/.test(password)) return "Use a mix of different characters.";
  return null;
}
