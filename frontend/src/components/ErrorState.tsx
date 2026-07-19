/** Error banner with an optional retry action (presentational). Used for 5xx failures. */
export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-danger/30 bg-danger/10 p-6 text-center"
    >
      <p className="text-sm text-danger-foreground">{message ?? "Something went wrong."}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-md border border-danger/40 px-3 py-1.5 text-sm text-danger-foreground transition-colors hover:bg-danger/15"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
