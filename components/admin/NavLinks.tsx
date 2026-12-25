"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, ClipboardList, LayoutDashboard, UserCog, Users, Wrench } from "lucide-react";

const ITEMS = [
  { href: "/admin", label: "Dashboard", Icon: LayoutDashboard, exact: true },
  { href: "/admin/jobs", label: "Jobs", Icon: ClipboardList },
  { href: "/admin/customers", label: "Customers", Icon: Users },
  { href: "/admin/services", label: "Services & prices", Icon: Wrench },
  { href: "/admin/reports", label: "Reports", Icon: ChartColumn },
  { href: "/admin/users", label: "Users", Icon: UserCog, ownerOnly: true },
];

export function NavLinks({ isOwner }: { isOwner: boolean }) {
  const path = usePathname();
  return (
    <nav className="adm-nav" aria-label="Main">
      {ITEMS.filter((i) => !i.ownerOnly || isOwner).map(({ href, label, Icon, exact }) => {
        const active = exact ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}>
            <Icon size={18} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
