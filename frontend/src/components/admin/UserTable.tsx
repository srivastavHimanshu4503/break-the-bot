import { Badge } from "@/src/components/ui/Badge";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import { Table, THead, TBody, TR, TH, TD } from "@/src/components/ui/Table";
import type { AdminUserRow } from "@/src/types/api";

/** Read-only participant table (presentational). Uses the shared Table primitives. */
export function UserTable({ users }: { users: AdminUserRow[] }) {
  return (
    <Table>
      <THead>
        <TR>
          <TH>Username</TH>
          <TH>Display name</TH>
          <TH>One Time Password</TH>
          <TH>Status</TH>
          <TH>Role</TH>
        </TR>
      </THead>
      <TBody>
        {users.map((user) => (
          <TR key={user.id}>
            <TD>{user.username}</TD>
            <TD>{user.display_name}</TD>
            <TD>{user.one_time_password ?? (
              <span className="text-gray-400">-</span>
            )}</TD>
            <TD>
              <StatusBadge status={user.status} />
            </TD>
            <TD>
              <Badge variant="neutral">{user.role}</Badge>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
