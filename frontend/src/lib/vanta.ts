import CLOUDS2 from "vanta/dist/vanta.clouds2.min";
import FOG from "vanta/dist/vanta.fog.min";
import GLOBE from "vanta/dist/vanta.globe.min";
import HALO from "vanta/dist/vanta.halo.min";
import NET from "vanta/dist/vanta.net.min";
import RINGS from "vanta/dist/vanta.rings.min";

export const VANTA_EFFECTS = {
  clouds2: CLOUDS2,
  fog: FOG, // 2nd
  globe: GLOBE, // good
  halo: HALO,
  net: NET,
  rings: RINGS,
} as const;

export type VantaEffect = keyof typeof VANTA_EFFECTS;