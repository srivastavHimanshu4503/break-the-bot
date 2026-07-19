import { Badge } from "@/src/components/ui/Badge";
import { Card } from "@/src/components/ui/Card";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import type { UserProfile } from "@/src/types/api";

/** Read-only profile summary (presentational). Display-name editing is a separate form. */
export function ProfileCard({ profile }: { profile: UserProfile }) {
  return (
    <Card className="p-6">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-subtle-foreground">Username</dt>
          <dd className="mt-1 text-sm text-foreground">{profile.username}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-subtle-foreground">Display name</dt>
          <dd className="mt-1 text-sm text-foreground">{profile.display_name}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-subtle-foreground">Role</dt>
          <dd className="mt-1 text-sm">
            <Badge variant="neutral">{profile.role}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-subtle-foreground">Status</dt>
          <dd className="mt-1 text-sm">
            <StatusBadge status={profile.status} />
          </dd>
        </div>
      </dl>
    </Card>
  );
}
