declare module 'canvas-confetti' {
  export interface Options {
    particleCount?: number;
    angle?: number;
    spread?: number;
    startVelocity?: number;
    decay?: number;
    gravity?: number;
    drift?: number;
    ticks?: number;
    origin?: {
      x?: number;
      y?: number;
    };
    colors?: string[];
    shapes?: Array<'square' | 'circle' | string>;
    scalar?: number;
    zIndex?: number;
    disableForReducedMotion?: boolean;
  }

  export interface ConfettiFunction {
    (options?: Options): Promise<null> | null;
    create(
      canvas?: HTMLCanvasElement,
      options?: { resize?: boolean; useWorker?: boolean }
    ): ConfettiFunction;
    reset(): void;
  }

  const confetti: ConfettiFunction;
  export default confetti;
}
