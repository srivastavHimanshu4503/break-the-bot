"use client";

import { RequireAdmin } from "@/src/auth/RequireAdmin";
import { AdminNav } from "@/src/components/admin/AdminNav";

/**
 * Admin area layout. Lives in its own route segment (a separate bundle, so participants never
 * load admin code) and gates all admin pages behind RequireAdmin.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAdmin>
      <div className="min-h-screen">
        <AdminNav />
        <div className="mx-auto max-w-4xl p-6">{children}</div>
      </div>
    </RequireAdmin>
  );
}
