/** A single toast notification (presentational). */
export function Toast({
  message,
  variant = "success",
}: {
  message: string;
  variant?: "success" | "error";
}) {
  const styles: Record<string, string> = {
    success: "border-emerald-800 bg-emerald-950 text-emerald-200",
    error: "border-red-800 bg-red-950 text-red-200",
  };
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto rounded-lg border px-4 py-2 text-sm shadow-lg ${styles[variant]}`}
    >
      {message}
    </div>
  );
}
