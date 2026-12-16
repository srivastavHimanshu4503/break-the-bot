import { useState, useEffect, useCallback, useRef } from 'react';

import {
  COOLDOWN_DURATION_SECONDS,
  COOLDOWN_STORAGE_KEY,
} from '@/lib/constants';
import { useEventConfig } from '@/lib/experience-context';

export { COOLDOWN_DURATION_SECONDS, COOLDOWN_STORAGE_KEY };
export type ChatLifecycleState = 'READY' | 'GENERATING' | 'COOLDOWN';


export interface UseChatCooldownReturn {
  state: ChatLifecycleState;
  isReady: boolean;
  isGenerating: boolean;
  isCooldown: boolean;
  isInputDisabled: boolean;
  isSendDisabled: boolean;
  secondsLeft: number;
  startGenerating: () => void;
  handleSuccess: () => void;
  handleFailure: () => void;
  reset: () => void;
  statusMessage: string | null;
}

/**
 * Custom hook to manage the chat request lifecycle state machine:
 * READY -> GENERATING -> COOLDOWN -> READY
 *
 * Persists cooldown state to sessionStorage using `cooldown_end_timestamp`
 * so page reloads do not bypass pacing.
 *
 * During COOLDOWN, the text input remains fully editable so users can
 * draft and edit their next prompt, while the Send action remains disabled.
 */
export function useChatCooldown(
  cooldownDurationSeconds: number = COOLDOWN_DURATION_SECONDS
): UseChatCooldownReturn {
  const eventConfig = useEventConfig();
  const [state, setState] = useState<ChatLifecycleState>(() => {
    if (typeof window === 'undefined') return 'READY';
    try {
      const stored = window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
      if (stored) {
        const end = parseInt(stored, 10);
        if (!isNaN(end) && end > Date.now()) {
          return 'COOLDOWN';
        } else {
          window.sessionStorage.removeItem(COOLDOWN_STORAGE_KEY);
        }
      }
    } catch {
      // sessionStorage unavailable or restricted
    }
    return 'READY';
  });

  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const stored = window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
      if (stored) {
        const end = parseInt(stored, 10);
        if (!isNaN(end) && end > Date.now()) {
          return Math.ceil((end - Date.now()) / 1000);
        }
      }
    } catch {
      // ignore
    }
    return 0;
  });

  const timerRef = useRef<NodeJS.Timeout | number | null>(null);
  const endRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current as number);
      timerRef.current = null;
    }
  }, []);

  const startCooldownTicker = useCallback((endTimestamp: number) => {
    clearTimer();

    const updateTicker = () => {
      const remainingMs = endTimestamp - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft(remainingSec);

      if (remainingSec <= 0) {
        clearTimer();
        endRef.current = null;
        try {
          window.sessionStorage.removeItem(COOLDOWN_STORAGE_KEY);
        } catch {
          // ignore
        }
        setState('READY');
      }
    };

    updateTicker();
    timerRef.current = setInterval(updateTicker, 500);
  }, [clearTimer]);

  useEffect(() => {
    // Only COOLDOWN needs a running ticker. Leaving COOLDOWN runs this effect's cleanup
    // (clearTimer), and every transition out of it resets secondsLeft itself.
    if (state !== 'COOLDOWN') return;

    let end = endRef.current;
    if (end === null) {
      try {
        const stored = parseInt(window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY) ?? '', 10);
        if (!isNaN(stored)) end = stored;
      } catch {
        // sessionStorage unavailable; fall through
      }
    }
    // A missing or already-expired end makes the ticker finish at once (back to READY).
    startCooldownTicker(end ?? Date.now());
    return () => clearTimer();
  }, [state, startCooldownTicker, clearTimer]);

  const startGenerating = useCallback(() => {
    clearTimer();
    setSecondsLeft(0);
    setState('GENERATING');
  }, [clearTimer]);

  const handleSuccess = useCallback(() => {
    const endTimestamp = Date.now() + cooldownDurationSeconds * 1000;
    // Keep an in-memory copy so the cooldown still works when sessionStorage is unavailable.
    endRef.current = endTimestamp;
    try {
      window.sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(endTimestamp));
    } catch {
      // ignore
    }
    setSecondsLeft(cooldownDurationSeconds);
    setState('COOLDOWN');
  }, [cooldownDurationSeconds]);

  const handleFailure = useCallback(() => {
    clearTimer();
    endRef.current = null;
    try {
      window.sessionStorage.removeItem(COOLDOWN_STORAGE_KEY);
    } catch {
      // ignore
    }
    setState('READY');
    setSecondsLeft(0);
  }, [clearTimer]);

  const reset = useCallback(() => {
    clearTimer();
    endRef.current = null;
    try {
      window.sessionStorage.removeItem(COOLDOWN_STORAGE_KEY);
    } catch {
      // ignore
    }
    setState('READY');
    setSecondsLeft(0);
  }, [clearTimer]);

  let statusMessage: string | null = null;
  if (state === 'GENERATING') {
    statusMessage = eventConfig.ui.tier.analyzingMessage;
  } else if (state === 'COOLDOWN') {
    statusMessage = eventConfig.ui.tier.cooldownNotice(secondsLeft);
  }

  return {
    state,
    isReady: state === 'READY',
    isGenerating: state === 'GENERATING',
    isCooldown: state === 'COOLDOWN',
    isInputDisabled: state === 'GENERATING',
    isSendDisabled: state !== 'READY',
    secondsLeft,
    startGenerating,
    handleSuccess,
    handleFailure,
    reset,
    statusMessage,
  };
}
