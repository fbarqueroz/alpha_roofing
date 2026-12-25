import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { STATUS_META, type JobStatus } from "@/lib/admin/types";

export function Mark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M8 50 32 14l24 36" stroke="#e8a33d" strokeWidth="5" strokeLinecap="square" />
      <path d="M21 50 32 33l11 17" stroke="#ffd89a" strokeWidth="5" strokeLinecap="square" />
    </svg>
  );
}

export function StatusBadge({ status }: { status: JobStatus }) {
  return <span className={`badge badge--${status}`}>{STATUS_META[status].label}</span>;
}

export function PageHeader({ title, sub, actions, back }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="ph">
      {back && (
        <Link href={back.href} className="ph__back">
          <ArrowLeft size={15} aria-hidden="true" /> {back.label}
        </Link>
      )}
      <div className="ph__row">
        <div>
          <h1 className="ph__title">{title}</h1>
          {sub && <p className="ph__sub">{sub}</p>}
        </div>
        {actions && <div className="ph__actions">{actions}</div>}
      </div>
    </header>
  );
}

export function Card({ title, aside, children, className = "" }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || aside) && (
        <div className="card__head">
          {title && <h2 className="card__title">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Pager({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link href={hrefFor(page - 1)}>Previous</Link> : <span aria-disabled="true">Previous</span>}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? <Link href={hrefFor(page + 1)}>Next</Link> : <span aria-disabled="true">Next</span>}
    </nav>
  );
}
