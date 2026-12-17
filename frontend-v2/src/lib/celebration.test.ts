import { describe, expect, it, vi } from 'vitest';

import { stubReducedMotion } from '@/test/reduced-motion';

const fire = vi.hoisted(() => vi.fn());
vi.mock('canvas-confetti', () => ({ default: fire }));

const { celebrate } = await import('./celebration');

describe('celebrate', () => {
  it('fires confetti from both bottom corners', () => {
    stubReducedMotion(false);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
    fire.mockClear();

    celebrate();

    expect(fire).toHaveBeenCalledTimes(2);
    expect(fire.mock.calls.map(([options]) => options.origin)).toEqual([{ x: 0, y: 1 }, { x: 1, y: 1 }]);
  });

  it('does nothing when the player reduces motion', () => {
    stubReducedMotion(true);
    fire.mockClear();

    celebrate();

    expect(fire).not.toHaveBeenCalled();
  });
});
