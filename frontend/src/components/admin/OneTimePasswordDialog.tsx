"use client";

import { useEffect, useRef } from "react";

/**
 * Shown once after a participant is created: the generated one-time password to hand off. The
 * password is never persisted client-side; closing the dialog discards it (the list has
 * already refreshed in the background). Keyboard-accessible: focus moves to the close button on
 * open, and Escape closes.
 */
export function OneTimePasswordDialog({
  username,
  password,
  onClose,
}: {
  username: string;
  password: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="otp-title"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <h2 id="otp-title" className="text-lg font-semibold">
          Participant created
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Share these credentials with the participant. The password is shown only once.
        </p>

        <dl className="mt-4 space-y-2 rounded-lg bg-slate-950 p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">Username</dt>
            <dd className="font-medium">{username}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-400">One-time password</dt>
            <dd className="font-mono">{password}</dd>
          </div>
        </dl>

        <div className="mt-5 flex justify-end">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
