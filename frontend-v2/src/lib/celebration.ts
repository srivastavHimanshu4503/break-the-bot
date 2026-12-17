import confetti from 'canvas-confetti';

import { prefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

// Some bundles expose the function as the module's `default` export (CommonJS interop).
const fireConfetti: typeof confetti =
  (confetti as unknown as { default?: typeof confetti }).default ?? confetti;

/** Two streams of confetti for a solved tier; skipped when the player reduces motion. */
export function celebrate() {
  if (prefersReducedMotion()) return;
  const duration = 2500;
  const end = Date.now() + duration;
  const colors = ['#00d4ff', '#7c3aed', '#ffffff', '#a855f7', '#22d3ee', '#f59e0b', '#ef4444'];

  // Streaming side cannons strictly from bottom-left and bottom-right
  (function frame() {
    // Bottom-left cannon shooting up-right
    fireConfetti({
      particleCount: 4,
      angle: 60,
      spread: 60,
      origin: { x: 0, y: 1 },
      colors,
      zIndex: 9999,
      disableForReducedMotion: false,
      scalar: 1.1,
      gravity: 1,
      startVelocity: 55,
      drift: 0.2,
    });
    // Bottom-right cannon shooting up-left
    fireConfetti({
      particleCount: 4,
      angle: 120,
      spread: 60,
      origin: { x: 1, y: 1 },
      colors,
      zIndex: 9999,
      disableForReducedMotion: false,
      scalar: 1.1,
      gravity: 1,
      startVelocity: 55,
      drift: -0.2,
    });

    if (Date.now() < end) {
      requestAnimationFrame(frame);
    }
  })();
}


