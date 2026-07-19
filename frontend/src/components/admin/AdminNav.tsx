"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { LogoutButton } from "@/src/components/LogoutButton";
import { cn } from "@/src/lib/cn";

/**
 * Persistent admin sub-navigation. Sits directly under the global header and aligns to the same
 * content grid/gutters as the admin pages below it. Links only to routes that exist; the current
 * section is highlighted as an active pill (`aria-current="page"`). No placeholder/dead items.
 */
const LINKS = [
  { href: "/admin/users", label: "Users" },
  { href: "/admin/events", label: "Events" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="border-b border-border bg-surface/40 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-6 sm:px-8 lg:px-10">
        <Link
          href="/admin"
          className="text-sm font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
        >
          Break the Bot <span className="text-subtle-foreground">/ Admin</span>
        </Link>

        <div className="flex items-center gap-1">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-surface-2 text-foreground"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            );
          })}
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <LogoutButton />
        </div>
      </div>
    </nav>
  );
}
