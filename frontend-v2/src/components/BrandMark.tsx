import { Bot } from 'lucide-react';

/** The platform's own wordmark ("Break the Bot"), shown in the header and on the login page. */
export const PLATFORM_NAME = 'Break the Bot';

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-mono font-bold uppercase tracking-wider text-white ${className}`}
      aria-label={PLATFORM_NAME}
    >
      <Bot size={22} className="text-theme shrink-0" aria-hidden="true" />
      <span aria-hidden="true">{PLATFORM_NAME}</span>
    </span>
  );
}
