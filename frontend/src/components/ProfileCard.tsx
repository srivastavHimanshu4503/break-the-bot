import { Badge } from "@/src/components/Badge";
import type { UserProfile } from "@/src/types/api";

/** Read-only profile summary (presentational). Display-name editing is a separate form. */
export function ProfileCard({ profile }: { profile: UserProfile }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Username</dt>
          <dd className="mt-1 text-sm">{profile.username}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Display name</dt>
          <dd className="mt-1 text-sm">{profile.display_name}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt>
          <dd className="mt-1 text-sm">
            <Badge variant="neutral">{profile.role}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Status</dt>
          <dd className="mt-1 text-sm">
            <Badge variant={profile.status === "active" ? "success" : "muted"}>
              {profile.status}
            </Badge>
          </dd>
        </div>
      </dl>
    </div>
  );
}
