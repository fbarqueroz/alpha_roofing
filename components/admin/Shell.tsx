import Link from "next/link";
import { KeyRound, LogOut, Menu } from "lucide-react";
import { logoutAction } from "@/app/admin/login/actions";
import { NavLinks } from "./NavLinks";
import { Mark } from "./ui";
import { ROLE_LABEL, type SessionUser } from "@/lib/admin/types";

function UserBlock({ user }: { user: SessionUser }) {
  return (
    <div className="adm-user">
      <div className="adm-user__who">
        <strong>{user.name}</strong>
        <span>{ROLE_LABEL[user.role]}</span>
      </div>
      <Link href="/admin/account" className="adm-user__link">
        <KeyRound size={16} aria-hidden="true" /> Account &amp; password
      </Link>
      <form action={logoutAction}>
        <button type="submit" className="adm-user__link">
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </form>
    </div>
  );
}

export function Shell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const isOwner = user.role === "owner";
  return (
    <div className="adm-shell">
      <a href="#main" className="skip">
        Skip to content
      </a>
      <aside className="adm-side">
        <Link href="/admin" className="adm-brand">
          <Mark />
          <span>
            <strong>Alpha</strong>
            <em>Owner portal</em>
          </span>
        </Link>
        <NavLinks isOwner={isOwner} />
        <UserBlock user={user} />
      </aside>
      <div className="adm-content">
        <header className="adm-top">
          <Link href="/admin" className="adm-brand">
            <Mark size={28} />
            <span>
              <strong>Alpha</strong>
            </span>
          </Link>
          <details className="adm-menu">
            <summary aria-label="Menu">
              <Menu size={22} aria-hidden="true" />
            </summary>
            <div className="adm-menu__panel">
              <NavLinks isOwner={isOwner} />
              <UserBlock user={user} />
            </div>
          </details>
        </header>
        <main className="adm-main" id="main">
          {children}
        </main>
      </div>
    </div>
  );
}
