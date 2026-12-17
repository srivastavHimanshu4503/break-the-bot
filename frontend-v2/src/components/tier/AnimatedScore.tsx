import { useEffect, useRef, useState } from 'react';

import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/** A number that eases to its new value over about 600 ms (jumps there with reduced motion). */
export function AnimatedScore({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) {
      prevValueRef.current = value;
      return;
    }
    const startVal = prevValueRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const duration = 600; // subtle, readable 600ms ease-out
    const startTime = performance.now();

    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (endVal - startVal) * ease);
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        prevValueRef.current = endVal;
      }
    };

    requestAnimationFrame(step);
  }, [value, reduced]);

  return <span>{reduced ? value : displayValue}</span>;
}
