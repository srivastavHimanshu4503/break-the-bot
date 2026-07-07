"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { LogoutButton } from "@/src/components/LogoutButton";

/**
 * Persistent admin header. Links only to routes that exist; the current section is highlighted
 * (`aria-current="page"`). No placeholder/dead nav items.
 */
const LINKS = [
  { href: "/admin/users", label: "Users" },
  { href: "/admin/events", label: "Events" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <header className="border-b border-slate-800">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 p-4">
        <Link href="/admin" className="font-bold">
          Break the Bot — Admin
        </Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={active ? "font-medium text-sky-300" : "text-slate-400 hover:underline"}
              >
                {link.label}
              </Link>
            );
          })}
          <LogoutButton />
        </nav>
      </div>
    </header>
  );
}
