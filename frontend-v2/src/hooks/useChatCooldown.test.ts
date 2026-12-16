/**
 * Tests the real hook (the previous node:test file re-implemented the logic instead of
 * calling it). Timers and Date are faked so the cooldown runs instantly and deterministically.
 */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { eventConfig } from '@/lib/event-config';

import {
  COOLDOWN_DURATION_SECONDS,
  COOLDOWN_STORAGE_KEY,
  useChatCooldown,
} from './useChatCooldown';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});

describe('useChatCooldown', () => {
  it('uses the central 10 second cooldown and storage key', () => {
    expect(COOLDOWN_DURATION_SECONDS).toBe(10);
    expect(COOLDOWN_STORAGE_KEY).toBe('cooldown_end_timestamp');
  });

  it('starts READY: input and send enabled, no status message', () => {
    const { result } = renderHook(() => useChatCooldown());

    expect(result.current.state).toBe('READY');
    expect(result.current.isInputDisabled).toBe(false);
    expect(result.current.isSendDisabled).toBe(false);
    expect(result.current.statusMessage).toBeNull();
  });

  it('GENERATING disables both input and send and shows the analyzing message', () => {
    const { result } = renderHook(() => useChatCooldown());

    act(() => result.current.startGenerating());

    expect(result.current.state).toBe('GENERATING');
    expect(result.current.isInputDisabled).toBe(true);
    expect(result.current.isSendDisabled).toBe(true);
    expect(result.current.statusMessage).toBe(eventConfig.ui.tier.analyzingMessage);
  });

  it('success starts a persisted COOLDOWN with editable input and disabled send', () => {
    const { result } = renderHook(() => useChatCooldown());

    act(() => {
      result.current.startGenerating();
      result.current.handleSuccess();
    });

    expect(result.current.state).toBe('COOLDOWN');
    expect(result.current.secondsLeft).toBe(10);
    expect(result.current.isInputDisabled).toBe(false);
    expect(result.current.isSendDisabled).toBe(true);
    expect(result.current.statusMessage).toBe(eventConfig.ui.tier.cooldownNotice(10));
    expect(Number(sessionStorage.getItem(COOLDOWN_STORAGE_KEY))).toBe(Date.now() + 10_000);
  });

  it('counts down and returns to READY when the cooldown expires', () => {
    const { result } = renderHook(() => useChatCooldown());
    act(() => result.current.handleSuccess());

    act(() => vi.advanceTimersByTime(4_000));
    expect(result.current.secondsLeft).toBe(6);
    expect(result.current.state).toBe('COOLDOWN');

    act(() => vi.advanceTimersByTime(6_000));
    expect(result.current.state).toBe('READY');
    expect(result.current.secondsLeft).toBe(0);
    expect(sessionStorage.getItem(COOLDOWN_STORAGE_KEY)).toBeNull();
  });

  it('failure skips the cooldown and returns straight to READY', () => {
    const { result } = renderHook(() => useChatCooldown());

    act(() => {
      result.current.startGenerating();
      result.current.handleFailure();
    });

    expect(result.current.state).toBe('READY');
    expect(sessionStorage.getItem(COOLDOWN_STORAGE_KEY)).toBeNull();
  });

  it('restores an unexpired cooldown after a page reload', () => {
    sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now() + 8_000));

    const { result } = renderHook(() => useChatCooldown());

    expect(result.current.state).toBe('COOLDOWN');
    expect(result.current.secondsLeft).toBe(8);
    expect(result.current.isSendDisabled).toBe(true);
    expect(result.current.isInputDisabled).toBe(false);
  });

  it('ignores and removes an expired stored cooldown', () => {
    sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now() - 1_000));

    const { result } = renderHook(() => useChatCooldown());

    expect(result.current.state).toBe('READY');
    expect(sessionStorage.getItem(COOLDOWN_STORAGE_KEY)).toBeNull();
  });

  it('ignores a corrupted stored value', () => {
    sessionStorage.setItem(COOLDOWN_STORAGE_KEY, 'not-a-number');

    const { result } = renderHook(() => useChatCooldown());

    expect(result.current.state).toBe('READY');
  });

  it('reset clears an active cooldown', () => {
    const { result } = renderHook(() => useChatCooldown());
    act(() => result.current.handleSuccess());

    act(() => result.current.reset());

    expect(result.current.state).toBe('READY');
    expect(sessionStorage.getItem(COOLDOWN_STORAGE_KEY)).toBeNull();
  });

  it('keeps counting down when sessionStorage is unavailable', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    const { result } = renderHook(() => useChatCooldown(3));

    act(() => result.current.handleSuccess());

    expect(result.current.state).toBe('COOLDOWN');
    act(() => vi.advanceTimersByTime(1_000));
    expect(result.current.state).toBe('COOLDOWN');
    expect(result.current.secondsLeft).toBe(2);
    act(() => vi.advanceTimersByTime(2_000));
    expect(result.current.state).toBe('READY');
    setItem.mockRestore();
  });

  it('honors a custom duration', () => {
    const { result } = renderHook(() => useChatCooldown(3));
    act(() => result.current.handleSuccess());

    expect(result.current.secondsLeft).toBe(3);
    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current.state).toBe('READY');
  });
});
