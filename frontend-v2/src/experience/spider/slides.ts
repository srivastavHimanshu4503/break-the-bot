/**
 * The spider pack's prologue slides. Used when an event does not upload its own.
 * Bundled with content-hashed file names, so browsers cache them across visits.
 */

import intro1 from '@/assets/spider/event-intro-1.png';
import intro2 from '@/assets/spider/event-intro-2.png';
import intro3 from '@/assets/spider/event-intro-3.png';
import intro4 from '@/assets/spider/event-intro-4.png';

export interface PrologueSlide {
  title: string;
  image: string;
}

export const spiderSlides: readonly PrologueSlide[] = [
  { title: 'A New Threat', image: intro1 },
  { title: 'Analyze and Defend', image: intro2 },
  { title: 'Extract Intel', image: intro3 },
  { title: 'Ready for Deployment', image: intro4 },
];
