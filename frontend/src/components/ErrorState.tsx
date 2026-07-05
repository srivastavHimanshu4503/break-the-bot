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
      className="rounded-xl border border-red-900 bg-red-950/40 p-6 text-center"
    >
      <p className="text-sm text-red-300">{message ?? "Something went wrong."}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-md border border-red-800 px-3 py-1.5 text-sm text-red-200 hover:bg-red-900/40"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
