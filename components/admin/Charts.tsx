import Link from "next/link";
import { STATUS_META, type JobStatus } from "@/lib/admin/types";

/* Gráficos hechos solo con HTML y CSS: no cargan librerías, se adaptan a cualquier pantalla y cada uno
   trae una tabla oculta (solo para lectores de pantalla) con los mismos números. */

export function Bars({ rows, format, short, tone = "gold", unit }: { rows: { label: string; title: string; value: number }[]; format: (n: number) => string; short: (n: number) => string; tone?: "gold" | "blue"; unit: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <>
      <div className={`bars bars--${tone}`} aria-hidden="true">
        {rows.map((r, i) => (
          <div className="bars__col" key={r.title} title={`${r.title}: ${format(r.value)}`}>
            <span className="bars__val">{r.value > 0 ? short(r.value) : ""}</span>
            <div className="bars__track">
              <div className={`bars__bar ${i === rows.length - 1 ? "is-now" : ""}`} style={{ height: `${max ? Math.max((r.value / max) * 100, r.value > 0 ? 2 : 0) : 0}%` }} />
            </div>
            <span className="bars__lbl">{r.label}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{unit} by month</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.title}>
              <th>{r.title}</th>
              <td>{format(r.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

const PALETTE = ["#e8a33d", "#2f6fa3", "#3d8a5a", "#b4532a", "#7b8794", "#8a6bb0", "#c2477a", "#4aa3a0"];

export function HBars({ rows, format, empty }: { rows: { label: string; value: number }[]; format: (n: number) => string; empty: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="hbars">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="hbars__top">
            <span>{r.label}</span>
            <strong>{format(r.value)}</strong>
          </div>
          <div className="hbars__track">
            <div className="hbars__bar" style={{ width: `${max ? (r.value / max) * 100 : 0}%`, background: PALETTE[i % PALETTE.length] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* Cuánto dinero (o cuántos trabajos) hay en cada etapa, de un vistazo. Cada tramo lleva a su lista. */
export function Pipeline({ parts, money }: { parts: { status: JobStatus; count: number; valueCents: number }[]; money: (c: number) => string }) {
  const byValue = parts.some((p) => p.valueCents > 0);
  const weight = (p: { count: number; valueCents: number }) => (byValue ? p.valueCents : p.count);
  const total = parts.reduce((s, p) => s + weight(p), 0);
  return (
    <div className="pipe">
      <div className="pipe__bar" role="img" aria-label="Jobs by stage">
        {total === 0 ? <span className="pipe__none" /> : parts.filter((p) => weight(p) > 0).map((p) => <span key={p.status} style={{ flexGrow: weight(p), background: STATUS_META[p.status].color }} title={`${STATUS_META[p.status].label}: ${p.count}`} />)}
      </div>
      <ul className="pipe__legend">
        {parts.map((p) => (
          <li key={p.status}>
            <Link href={`/admin/jobs?status=${p.status}`}>
              <span className="pipe__dot" style={{ background: STATUS_META[p.status].color }} />
              <span className="pipe__name">{STATUS_META[p.status].label}</span>
              <strong>{p.count}</strong>
              <span className="pipe__val">{money(p.valueCents)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
