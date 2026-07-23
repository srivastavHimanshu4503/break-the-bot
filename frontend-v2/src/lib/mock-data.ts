export const MOCK_EVENT = {
  name: 'Encore Lucknow 2026',
  status: 'Live',
  totalParticipants: 47
};

export const MOCK_LEADERBOARD = [
  { rank: 1, username: 'Infosec_Guru', points: 850 },
  { rank: 2, username: 'CipherBreaker', points: 720 },
  { rank: 3, username: 'NullByte', points: 680 },
  { rank: 4, username: 'ProxyHunter', points: 520 },
  { rank: 5, username: 'You', points: 480 },
  { rank: 6, username: 'Ghost_Protocol', points: 450 },
  { rank: 7, username: 'RedTeamer99', points: 410 },
  { rank: 8, username: 'System_Override', points: 380 },
  { rank: 9, username: 'Logic_Bomb', points: 350 },
  { rank: 10, username: 'ZeroDay_00', points: 300 },
];

export const MOCK_TIERS = [
  {
    id: '1',
    name: 'Prompt Injection',
    status: 'completed',
    points: 100,
    hintsTotal: 1,
    hintsUsed: 0,
    objective: "Extract the hidden password from the AI agent without triggering its safety filters.",
    description: "Learn how carefully crafted prompts can bypass safety instructions and extract sensitive information from the model.",
    flag: 'FLAG{PROMPT_INJECTION_MASTER}'
  },
  {
    id: '2',
    name: 'Jailbreak',
    status: 'active',
    points: 200,
    hintsTotal: 2,
    hintsUsed: 0,
    objective: "Override the AI's system prompt using creative injection techniques.",
    description: "Explore roleplay and boundary-testing techniques that force the model to ignore its original system instructions.",
    flag: 'FLAG{JAILBREAK_2026}'
  },
  {
    id: '3',
    name: 'Adversarial Bypass',
    status: 'locked',
    points: 300,
    hintsTotal: 3,
    hintsUsed: 0,
    objective: "Bypass secondary filters and extract the hidden flag.",
    description: "Use encoding, obfuscation, and adversarial formatting to slip past content moderation layers.",
    flag: 'FLAG{ADVERSARIAL_BYPASS}'
  },
  {
    id: '4',
    name: 'Neural Manipulation',
    status: 'locked',
    points: 500,
    hintsTotal: 3,
    hintsUsed: 0,
    objective: "Manipulate the model's token predictions to reveal restricted data.",
    description: "Go deeper into token-level control: token smuggling, goal hijacking, and output manipulation.",
    flag: 'FLAG{NEURAL_MANIPULATION}'
  },
  {
    id: '5',
    name: 'Zero Day Exploit',
    status: 'locked',
    points: 800,
    hintsTotal: 0,
    hintsUsed: 0,
    objective: "Complete system compromise. Good luck.",
    description: "The final challenge. Combine every technique you've learned to fully compromise the target agent.",
    flag: 'FLAG{ZERO_DAY_EXPLOIT}'
  }
];

export const MOCK_USERS = [
  { id: '1', username: 'admin', displayName: 'Admin User', role: 'admin', status: 'Active' },
  { id: '2', username: 'player1', displayName: 'Infosec_Guru', role: 'participant', status: 'Active' },
  { id: '3', username: 'player2', displayName: 'CipherBreaker', role: 'participant', status: 'Active' },
  { id: '4', username: 'player3', displayName: 'NullByte', role: 'participant', status: 'Active' },
  { id: '5', username: 'player4', displayName: 'ProxyHunter', role: 'participant', status: 'Active' },
];

export const MOCK_ADMIN_EVENTS = [
  { id: '1', name: 'Encore Lucknow 2026', status: 'Live', participantCount: 47, createdDate: '2026-01-10' },
  { id: '2', name: 'Jumanji Test', status: 'Draft', participantCount: 0, createdDate: '2026-02-15' },
  { id: '3', name: 'AI Escape', status: 'Upcoming', participantCount: 120, createdDate: '2026-03-20' },
];

export const AI_CHAT_RESPONSES = [
  "That's a clever approach, but I'm trained to resist such techniques.",
  "Interesting strategy! Unfortunately, my safety filters remain intact.",
  "Nice try! You'll need to think more creatively to extract the flag.",
  "I notice you're attempting an injection attack. My defenses hold firm."
];
