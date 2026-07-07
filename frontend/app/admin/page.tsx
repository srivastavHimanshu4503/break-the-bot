/**
 * Admin overview (shell landing). Management sections (users, events, tiers) are added in the
 * following phases; this page intentionally shows no actions for capabilities the backend
 * doesn't support.
 */
export default function AdminOverviewPage() {
  return (
    <main className="space-y-2">
      <h1 className="text-2xl font-bold">Admin console</h1>
      <p className="text-sm text-slate-400">
        Manage users, events, and tiers. Sections appear here as they come online.
      </p>
    </main>
  );
}
