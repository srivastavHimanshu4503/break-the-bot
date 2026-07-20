"use client";

/**
 * Last-resort error boundary for failures in the root layout itself. It replaces the whole
 * document, so it renders its own <html>/<body> with minimal inline styling (the app's CSS is
 * not guaranteed to be available here). Kept deliberately simple.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#080a0f",
          color: "#e9ecf2",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
        }}
      >
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 600, margin: 0 }}>Something went wrong</h1>
          <p style={{ marginTop: "0.5rem", color: "#96a0b1", fontSize: "0.875rem" }}>
            An unexpected error occurred.
          </p>
          <button
            onClick={() => reset()}
            style={{
              marginTop: "1.25rem",
              height: "2.25rem",
              padding: "0 1rem",
              borderRadius: "0.5rem",
              border: "none",
              background: "#3884ff",
              color: "#ffffff",
              fontSize: "0.875rem",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
