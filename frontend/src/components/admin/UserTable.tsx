import { useState } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/src/components/ToastProvider";
import { Badge } from "@/src/components/ui/Badge";
import { StatusBadge } from "@/src/components/ui/StatusBadge";
import { Table, THead, TBody, TR, TH, TD } from "@/src/components/ui/Table";
import type { AdminUserRow } from "@/src/types/api";

function formatOtp(value: string) {
  return value.match(/.{1,4}/g)?.join(" ") ?? value;
}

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
          <TR key={user.id} className="group hover:bg-white/[0.03] transition-colors duration-150">
            <TD>{user.username}</TD>
            <TD>{user.display_name}</TD>
            <TD>
              {user.one_time_password ? (
                <div className="flex items-center group">
                  <span className="inline-block min-w-[20ch] font-mono text-sm">
                    {visibleOtps.has(user.id) ? (
                      <span className="font-mono font-semibold text-cyan-300 tracking-normal">
                        {formatOtp(user.one_time_password)}
                      </span>
                    ) : (
                      <span className="select-none font-mono text-white/70 tracking-normal">
                        {formatOtp("•".repeat(user.one_time_password.length))}
                      </span>
                    )}
                  </span>

                  <div className="ml-3 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                    <button
                      type="button"
                      aria-label={
                        visibleOtps.has(user.id)
                          ? "Hide one-time password"
                          : "Reveal one-time password"
                      }
                      className="rounded p-1 transition-all duration-150 text-white/60 hover:bg-cyan-500/10 hover:text-cyan-300 cursor-pointer"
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
                      onPointerLeave={(event) => {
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
                      className="rounded p-1 transition-all duration-150 text-white/60 hover:bg-emerald-500/10 hover:text-emerald-300 cursor-pointer"
                      onClick={() => void copyOtp(user.one_time_password ?? "")}
                    >
                      <Copy size={16} />
                    </button>
                  </div>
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
