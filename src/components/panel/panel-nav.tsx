"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

function Items({ items, active }: { items: NavItem[]; active: string | null }) {
  const root = items[0]?.href;
  return (
    <>
      {items.map((item) => {
        const current = active === item.href || (item.href !== root && active?.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? "page" : undefined}
            className={`shrink-0 border-b-2 px-1 py-4 text-sm font-bold transition-colors ${
              current ? "border-brand text-paper" : "border-transparent text-muted hover:text-paper"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

function Active({ items }: { items: NavItem[] }) {
  return <Items items={items} active={usePathname()} />;
}

/** Pestañas de un panel (estudiante o maestro). */
export function PanelNav({ items, fallback }: { items: NavItem[]; fallback?: boolean }) {
  return fallback ? <Items items={items} active={null} /> : <Active items={items} />;
}
