import Link from "next/link";

import { LogoutButton } from "@/src/components/LogoutButton";

/**
 * Persistent admin header. Section links are added as their pages land in later phases
 * (tiers are managed within an event) — no links to routes that don't exist yet.
 */
export function AdminNav() {
  return (
    <header className="border-b border-slate-800">
      <div className="mx-auto flex max-w-4xl items-center justify-between p-4">
        <Link href="/admin" className="font-bold">
          Break the Bot — Admin
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/admin/users" className="text-slate-400 hover:underline">
            Users
          </Link>
          <Link href="/admin/events" className="text-slate-400 hover:underline">
            Events
          </Link>
          <LogoutButton />
        </nav>
      </div>
    </header>
  );
}
