import { unstable_rethrow } from "next/navigation";
import { AppError } from "./errors";
import type { FormState } from "./validation";

/* Ejecuta una acción y convierte los errores esperables en un mensaje para el formulario.
   Devuelve null si todo salió bien. Los redirect() de Next se dejan pasar. */
export async function guarded(fn: () => Promise<void>): Promise<FormState> {
  try {
    await fn();
    return null;
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof AppError) return { error: e.message };
    console.error("[admin] error inesperado:", e);
    return { error: "Something went wrong on our side. Please try again." };
  }
}
