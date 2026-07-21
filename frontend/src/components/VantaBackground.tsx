"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { VANTA_EFFECTS, VantaEffect } from "../lib/vanta";

interface Props {
  effect?: VantaEffect;
}

export default function VantaBackground({ effect = "fog" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<any>(null);

  useEffect(() => {
    if (!ref.current) return;

    instance.current?.destroy();

    const Vanta = VANTA_EFFECTS[effect];

    instance.current = Vanta({
      el: ref.current,
      THREE,
      mouseControls: true,
      touchControls: true,
      gyroControls: false,
      minHeight: 200.00,
      minWidth: 200.00,
      scale: 1.00,
      scaleMobile: 1.00,
      color: 0x610224,
      backgroundColor: 0x0,
      highlightColor: 0x8913af,
      midtoneColor: 0x1a0ee6,
      lowlightColor: 0x771edc,
      baseColor: 0xb038e3,
      blurFactor: 0.75,
      speed: 4.00,
      zoom: 1.70,
      texturePath: "/gallery/noise.png",
    });

    return () => instance.current?.destroy();
  }, [effect]);

  return <div ref={ref} className="fixed inset-0 -z-10" />;
}