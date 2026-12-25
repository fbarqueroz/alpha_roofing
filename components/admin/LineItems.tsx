"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useFormCtx } from "./ActionForm";
import { money, parseMoney } from "@/lib/admin/money";
import { SERVICE_CATEGORIES, UNITS } from "@/lib/admin/types";

export type CatalogService = { id: string; name: string; category: string; unit: string; priceCents: number };
export type ItemValue = { serviceId: string | null; description: string; category: string; qty: string; unit: string; unitPrice: string };
type Row = ItemValue & { key: number };

const lineCents = (r: ItemValue) => {
  const q = parseFloat(r.qty);
  const p = parseMoney(r.unitPrice);
  return Number.isFinite(q) && q > 0 && p !== null ? Math.round((Math.round(q * 1000) / 1000) * p) : 0;
};

/* Editor de líneas del estimado. Los totales que se ven aquí son solo una guía:
   el servidor los recalcula siempre antes de guardar. */
export function LineItems({ services, initial, initialDiscount }: { services: CatalogService[]; initial: ItemValue[]; initialDiscount: string }) {
  const { errors } = useFormCtx();
  const [rows, setRows] = useState<Row[]>(() => initial.map((r, i) => ({ ...r, key: i })));
  const [seq, setSeq] = useState(initial.length);
  const [discount, setDiscount] = useState(initialDiscount);

  const add = (r: ItemValue) => {
    setRows((x) => [...x, { ...r, key: seq }]);
    setSeq((n) => n + 1);
  };
  const update = (key: number, patch: Partial<ItemValue>) => setRows((x) => x.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key: number) => setRows((x) => x.filter((r) => r.key !== key));

  const subtotal = rows.reduce((s, r) => s + lineCents(r), 0);
  const discountCents = Math.min(parseMoney(discount || "0") ?? 0, subtotal);
  const payload = JSON.stringify(rows.map(({ key: _k, ...r }) => r));

  return (
    <div className="li">
      <input type="hidden" name="items" value={payload} />
      <div className="li__bar">
        <select
          className="inp"
          aria-label="Add a service from the catalog"
          value=""
          onChange={(e) => {
            const s = services.find((x) => x.id === e.target.value);
            if (s) add({ serviceId: s.id, description: s.name, category: s.category, qty: "1", unit: s.unit, unitPrice: (s.priceCents / 100).toFixed(2) });
          }}
        >
          <option value="">Add from your services…</option>
          {SERVICE_CATEGORIES.map((c) => {
            const list = services.filter((s) => s.category === c);
            return list.length ? (
              <optgroup key={c} label={c}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => add({ serviceId: null, description: "", category: "Roofing", qty: "1", unit: "flat", unitPrice: "" })}>
          <Plus size={14} aria-hidden="true" /> Custom line
        </button>
      </div>

      {rows.length === 0 && <p className="li__empty">No lines yet. Add a service from the list above, or a custom line.</p>}
      {rows.map((r) => (
        <div className="li__row" key={r.key}>
          <label className="li__desc">
            <span>Work</span>
            <input className="inp" value={r.description} maxLength={300} required onChange={(e) => update(r.key, { description: e.target.value })} placeholder="e.g. Tear-off and replace shingles" />
          </label>
          <label>
            <span>Qty</span>
            <input className="inp" inputMode="decimal" value={r.qty} required onChange={(e) => update(r.key, { qty: e.target.value })} />
          </label>
          <label>
            <span>Priced</span>
            <select className="inp" value={r.unit} onChange={(e) => update(r.key, { unit: e.target.value })}>
              {Object.entries(UNITS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Price ($)</span>
            <input className="inp" inputMode="decimal" value={r.unitPrice} required onChange={(e) => update(r.key, { unitPrice: e.target.value })} placeholder="0.00" />
          </label>
          <label>
            <span>Category</span>
            <select className="inp" value={r.category} disabled={!!r.serviceId} onChange={(e) => update(r.key, { category: e.target.value })}>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="li__total">
            <span>Line total</span>
            <strong>{money(lineCents(r))}</strong>
          </div>
          <button type="button" className="abtn abtn--ghost abtn--icon" onClick={() => remove(r.key)} aria-label={`Remove ${r.description || "line"}`}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      {errors.items && <p className="fld__err">{errors.items}</p>}

      <dl className="li__sum">
        <div>
          <dt>Subtotal</dt>
          <dd>{money(subtotal)}</dd>
        </div>
        <div>
          <dt>
            <label htmlFor="li-discount">Discount ($)</label>
          </dt>
          <dd>
            <input id="li-discount" name="discount" className="inp inp--sm" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0.00" aria-invalid={errors.discount ? true : undefined} />
          </dd>
        </div>
        <div className="li__grand">
          <dt>Total</dt>
          <dd>{money(subtotal - discountCents)}</dd>
        </div>
      </dl>
      {errors.discount && <p className="fld__err">{errors.discount}</p>}
    </div>
  );
}
