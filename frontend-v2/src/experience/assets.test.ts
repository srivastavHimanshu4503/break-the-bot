import { describe, expect, it } from 'vitest';

import { findAsset, packModels, packSlides, referencedAssetPaths, resolveAsset } from './assets';
import { activeExperiencePack } from './loader';

describe('local asset provider', () => {
  it('resolves a bundled file by its path under src/assets', () => {
    expect(resolveAsset('spider/event-intro-1.png')).toMatch(/event-intro-1.*\.png/);
    expect(findAsset('lanyard/card.glb')).toMatch(/card.*\.glb/);
  });

  it('throws for a file that is not bundled', () => {
    expect(findAsset('spider/nope.png')).toBeUndefined();
    expect(() => resolveAsset('spider/nope.png')).toThrow('No bundled asset at src/assets/spider/nope.png');
  });

  it("gives the pack's slides and models as URLs", () => {
    const slides = packSlides(activeExperiencePack);

    expect(slides.map((s) => s.title)).toEqual([
      'A New Threat', 'Analyze and Defend', 'Extract Intel', 'Ready for Deployment',
    ]);
    expect(slides[0].image).toBe(resolveAsset('spider/event-intro-1.png'));
    expect(packModels(activeExperiencePack)).toEqual({
      idBadge3D: resolveAsset('lanyard/card.glb'),
      lanyardBand: resolveAsset('lanyard/lanyard.png'),
    });
  });

  it('lists every file a pack names', () => {
    expect(referencedAssetPaths(activeExperiencePack.assets)).toEqual([
      'spider/event-intro-1.png', 'spider/event-intro-2.png', 'spider/event-intro-3.png',
      'spider/event-intro-4.png', 'lanyard/card.glb', 'lanyard/lanyard.png',
    ]);
  });
});
