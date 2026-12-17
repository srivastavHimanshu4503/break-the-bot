import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AnimatedScore } from '@/components/tier/AnimatedScore';

import { stubReducedMotion } from '@/test/reduced-motion';

import { prefersReducedMotion, usePrefersReducedMotion } from './usePrefersReducedMotion';

describe('usePrefersReducedMotion', () => {
  it('follows the system setting and updates when it changes', () => {
    const setReduced = stubReducedMotion(false);
    const { result } = renderHook(() => usePrefersReducedMotion());

    expect(result.current).toBe(false);
    act(() => setReduced(true));
    expect(result.current).toBe(true);
    expect(prefersReducedMotion()).toBe(true);
  });

  it('is off when the browser has no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(prefersReducedMotion()).toBe(false);
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(false);
  });
});

describe('AnimatedScore with reduced motion', () => {
  it('shows a new value at once instead of counting to it', () => {
    stubReducedMotion(true);
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const { rerender } = render(<AnimatedScore value={100} />);

    rerender(<AnimatedScore value={75} />);

    expect(screen.getByText('75')).toBeInTheDocument();
    expect(raf).not.toHaveBeenCalled();
  });

  it('animates when motion is allowed', () => {
    stubReducedMotion(false);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
    const { rerender } = render(<AnimatedScore value={100} />);

    rerender(<AnimatedScore value={75} />);

    expect(raf).toHaveBeenCalled();
    expect(screen.getByText('100')).toBeInTheDocument(); // still easing from the old value
  });
});
