import { Badge } from "@/src/components/Badge";
import type { UserProfile } from "@/src/types/api";

/** Read-only participant table (presentational). */
export function UserTable({ users }: { users: UserProfile[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="px-4 py-2 font-medium">Username</th>
            <th className="px-4 py-2 font-medium">Display name</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Role</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {users.map((user) => (
            <tr key={user.id}>
              <td className="px-4 py-2 text-sm">{user.username}</td>
              <td className="px-4 py-2 text-sm">{user.display_name}</td>
              <td className="px-4 py-2 text-sm">
                <Badge variant={user.status === "active" ? "success" : "muted"}>
                  {user.status}
                </Badge>
              </td>
              <td className="px-4 py-2 text-sm">
                <Badge>{user.role}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
