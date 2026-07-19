"use client";

import { RequireAdmin } from "@/src/auth/RequireAdmin";
import { AdminNav } from "@/src/components/admin/AdminNav";
import { PageContainer } from "@/src/components/layout";

/**
 * Admin area layout. Lives in its own route segment (a separate bundle, so participants never
 * load admin code) and gates all admin pages behind RequireAdmin. The admin sub-nav and page
 * content share the same content grid (PageContainer) so they align vertically.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAdmin>
      <AdminNav />
      <PageContainer size="lg">{children}</PageContainer>
    </RequireAdmin>
  );
}
