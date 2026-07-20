import { useState } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/src/components/ToastProvider";
import { Badge } from "@/src/components/ui/Badge";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import { Table, THead, TBody, TR, TH, TD } from "@/src/components/ui/Table";
import type { AdminUserRow } from "@/src/types/api";

/** Read-only participant table (presentational). Uses the shared Table primitives. */
export function UserTable({ users }: { users: AdminUserRow[] }) {
  const { showToast } = useToast();
  const [visibleOtps, setVisibleOtps] = useState<Set<string>>(new Set());

  function setOtpVisible(userId: string, visible: boolean) {
    setVisibleOtps((previous) => {
      const next = new Set(previous);
      if (visible) {
        next.add(userId);
      } else {
        next.delete(userId);
      }
      return next;
    });
  }

  async function copyOtp(otp: string) {
    await navigator.clipboard.writeText(otp);
    showToast("One-time password copied.");
  }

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
            <TD>
              {user.one_time_password ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono">
                    {visibleOtps.has(user.id) ? (
                      <span className="font-mono">
                        {user.one_time_password}
                      </span>
                    ) : (
                      <span className="select-none font-mono tracking-wider">
                        {"•".repeat(user.one_time_password.length)}
                      </span>
                    )}
                  </span>

                  <button
                    type="button"
                    aria-label={
                      visibleOtps.has(user.id)
                        ? "Hide one-time password"
                        : "Reveal one-time password"
                    }
                    className="rounded p-1 transition-colors hover:bg-muted"
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      setOtpVisible(user.id, true);
                    }}
                    onPointerUp={(event) => {
                      if (
                        event.currentTarget.hasPointerCapture(event.pointerId)
                      ) {
                        event.currentTarget.releasePointerCapture(
                          event.pointerId,
                        );
                      }

                      setOtpVisible(user.id, false);
                    }}
                    onPointerCancel={(event) => {
                      if (
                        event.currentTarget.hasPointerCapture(event.pointerId)
                      ) {
                        event.currentTarget.releasePointerCapture(
                          event.pointerId,
                        );
                      }

                      setOtpVisible(user.id, false);
                    }}
                  >
                    {visibleOtps.has(user.id) ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label="Copy one-time password"
                    onClick={() => void copyOtp(user.one_time_password ?? "")}
                  >
                    <Copy size={16} />
                  </button>
                </div>
              ) : (
                <span className="text-gray-400">—</span>
              )}
            </TD>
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
