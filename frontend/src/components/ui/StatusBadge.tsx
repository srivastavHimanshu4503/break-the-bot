import { Badge, type BadgeVariant } from "@/src/components/ui/Badge";

/**
 * Maps a domain status string (event/user/tier state) to a semantic Badge variant + label, so
 * status pills are consistent everywhere instead of each call site hardcoding a color. Unknown
 * statuses fall back to a neutral pill showing the raw value.
 */
const STATUS: Record<string, { variant: BadgeVariant; label: string }> = {
  live: { variant: "success", label: "Live" },
  active: { variant: "success", label: "Active" },
  draft: { variant: "muted", label: "Draft" },
  ended: { variant: "neutral", label: "Ended" },
  inactive: { variant: "muted", label: "Inactive" },
  solved: { variant: "success", label: "Solved" },
  completed: { variant: "success", label: "Completed" },
  current: { variant: "info", label: "Current" },
  available: { variant: "info", label: "Available" },
  revealed: { variant: "muted", label: "Revealed" },
  locked: { variant: "muted", label: "Locked" },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const cfg = STATUS[status.toLowerCase()] ?? { variant: "neutral" as BadgeVariant, label: status };
  return <Badge variant={cfg.variant}>{label ?? cfg.label}</Badge>;
}
