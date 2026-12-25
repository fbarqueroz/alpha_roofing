"use client";

import type { ReactNode } from "react";

/* Botón de envío que pide confirmación antes de una acción destructiva. */
export function ConfirmButton({ message, children, className = "abtn abtn--danger abtn--sm" }: { message: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
