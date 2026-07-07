import Link from "next/link";

import { LogoutButton } from "@/src/components/LogoutButton";

/**
 * Persistent admin header. Section links are added as their pages land in later phases (users,
 * events) — no links to routes that don't exist yet.
 */
export function AdminNav() {
  return (
    <header className="border-b border-slate-800">
      <div className="mx-auto flex max-w-4xl items-center justify-between p-4">
        <Link href="/admin" className="font-bold">
          Break the Bot — Admin
        </Link>
        <LogoutButton />
      </div>
    </header>
  );
}
