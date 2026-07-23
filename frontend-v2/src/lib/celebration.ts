import confetti from 'canvas-confetti';

export function celebrate() {
  const duration = 2600;
  const end = Date.now() + duration;
  const colors = ['#00d4ff', '#7c3aed', '#ffffff', '#a855f7', '#22d3ee', '#f59e0b'];

  (function frame() {
    // Bottom-left burst shooting up-right
    confetti({
      particleCount: 6,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 1 },
      colors,
      disableForReducedMotion: true,
      scalar: 1.15,
      gravity: 0.8,
      drift: 0.4,
    });
    // Bottom-right burst shooting up-left
    confetti({
      particleCount: 6,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 1 },
      colors,
      disableForReducedMotion: true,
      scalar: 1.15,
      gravity: 0.8,
      drift: -0.4,
    });

    if (Date.now() < end) {
      requestAnimationFrame(frame);
    }
  })();
}
