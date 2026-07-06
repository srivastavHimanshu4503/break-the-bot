/** Small status pill (presentational). */
export function Badge({
  children,
  variant = "neutral",
}: {
  children: React.ReactNode;
  variant?: "neutral" | "success" | "muted";
}) {
  const styles: Record<string, string> = {
    neutral: "border-slate-700 bg-slate-800 text-slate-200",
    success: "border-emerald-800 bg-emerald-950/50 text-emerald-300",
    muted: "border-slate-800 bg-slate-900 text-slate-500",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${styles[variant]}`}
    >
      {children}
    </span>
  );
}
