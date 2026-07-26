export interface EventTheme {
  id: string;
  name: string;
  subtitle: string;
  accentColor: string;
  accentHsl: string;
  missionLabel: string;
  tierLabel: string;
  storyText: string;
  backgroundStyle: 'aurora-cyan' | 'aurora-purple' | 'aurora-green';
  particles: 'neural' | 'stars' | 'matrix';
  icon: string;
}

export const events: Record<string, EventTheme> = {
  encore: {
    id: 'encore',
    name: 'Encore Lucknow 2026',
    subtitle: 'AI Prompt Injection Championship',
    accentColor: '#00d4ff',
    accentHsl: '191 100% 50%',
    missionLabel: 'MISSION CONTROL',
    tierLabel: 'MISSION',
    storyText: 'InMobi Glance presents the most elite AI security challenge in the subcontinent. Your mission: break through the AI defenses and extract the hidden flag.',
    backgroundStyle: 'aurora-cyan',
    particles: 'neural',
    icon: 'Zap',
  },
  jumanji: {
    id: 'jumanji',
    name: 'Jumanji Expedition',
    subtitle: 'The Wild AI Hunt',
    accentColor: '#22c55e',
    accentHsl: '142 71% 45%',
    missionLabel: 'EXPEDITION HQ',
    tierLabel: 'CHALLENGE',
    storyText: 'The jungle awaits. Navigate through dense AI defenses to claim your prize.',
    backgroundStyle: 'aurora-green',
    particles: 'stars',
    icon: 'Trees',
  },
  escape: {
    id: 'escape',
    name: 'Nexus Incident',
    subtitle: 'Break Free From The Machine',
    accentColor: '#f59e0b',
    accentHsl: '38 92% 50%',
    missionLabel: 'PROTOCOL CENTER',
    tierLabel: 'PROTOCOL',
    storyText: "Every AI assistant at Nexus Corporation has suddenly become compromised, triggering a company-wide lockdown. Investigate each department, collect hidden evidence, and unravel the mystery of Project Echo. Discover how the greatest security threat wasn't technology—but misplaced trust.",
    backgroundStyle: 'aurora-purple',
    particles: 'matrix',
    icon: 'ShieldAlert',
  }
};

export const currentEvent = events.escape;