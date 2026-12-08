/**
 * Demo catalog used by `npm run seed`. Every item here is marked `is_demo`
 * and shows a "Sample title" label on the site. Delete them from the admin
 * panel (or with `npm run seed -- --remove`) before launch.
 */
export type CoverStyle = "meridian" | "leverage" | "calm" | "signal" | "map" | "playbook" | "empire" | "sleep";

export interface SeedBook {
  slug: string;
  title: string;
  subtitle: string;
  genre: string;
  tags: string[];
  description: string;
  chapters: string[];
  usd: number;
  eur: number;
  daysAgo: number;
  featured?: boolean;
  bestseller?: boolean;
  accent: string;
  style: CoverStyle;
}

export const seedBooks: SeedBook[] = [
  {
    slug: "the-glass-meridian",
    title: "The Glass Meridian",
    subtitle: "A novel of light, longitude and one honest map",
    genre: "fiction",
    tags: ["literary", "speculative", "mystery"],
    description:
      "In a coastal city where every street is surveyed by satellite, a junior cartographer finds a line on an old glass plate that no machine has ever recorded. Following it means trusting her own eyes over the system she was trained to serve.\n\nA quiet, propulsive story about attention, truth and the courage to draw your own map.",
    chapters: ["The Survey Office", "A Line Nobody Drew", "Night Shift at the Lighthouse", "Parallax", "The Meridian Road", "What the Glass Remembered"],
    usd: 1299,
    eur: 1199,
    daysAgo: 64,
    featured: true,
    bestseller: true,
    accent: "#5ea3c7",
    style: "meridian",
  },
  {
    slug: "quiet-leverage",
    title: "Quiet Leverage",
    subtitle: "Small decisions that compound into an outsized career",
    genre: "business",
    tags: ["career", "leadership", "strategy"],
    description:
      "Most careers aren't made in big moments. They're made in the small, repeatable choices nobody notices: what you say yes to, how you write an email, which problems you volunteer for.\n\nQuiet Leverage breaks those choices into practical habits for experienced professionals who want more influence without more hours.",
    chapters: ["The Compounding Week", "Writing That Gets Read", "Choosing Your Problems", "Influence Without Authority", "The Calendar Audit", "Playing the Long Game"],
    usd: 1499,
    eur: 1399,
    daysAgo: 52,
    featured: true,
    accent: "#e2c375",
    style: "leverage",
  },
  {
    slug: "the-unhurried-mind",
    title: "The Unhurried Mind",
    subtitle: "A field guide to calm focus in a loud decade",
    genre: "self-help",
    tags: ["focus", "mindfulness", "habits"],
    description:
      "Notifications, deadlines, family logistics — modern life asks for attention in a hundred places at once. This book offers a calmer operating system: short daily practices, a weekly reset and a simple way to decide what deserves your energy.\n\nNo retreats or rituals required. Just a steadier way to move through full days.",
    chapters: ["The Cost of Hurry", "A Ten-Minute Morning", "Single-Tasking, Practically", "The Weekly Reset", "Saying No Gracefully", "Unhurried, for Good"],
    usd: 999,
    eur: 949,
    daysAgo: 21,
    bestseller: true,
    accent: "#b48fd8",
    style: "calm",
  },
  {
    slug: "signal-over-noise",
    title: "Signal Over Noise",
    subtitle: "A plain-English guide to the AI tools reshaping everyday work",
    genre: "technology",
    tags: ["ai", "productivity", "guide"],
    description:
      "You don't need to become an engineer to use AI well. You need judgment: where these tools help, where they mislead, and how to check their work.\n\nWritten — fittingly — with AI and reviewed by people, this guide walks through writing, research, analysis and automation with real-world examples and honest limits.",
    chapters: ["What the Tools Actually Do", "Prompts as Briefs", "Checking the Machine", "Research Without Rabbit Holes", "Automating the Boring Parts", "Judgment Is the Job"],
    usd: 1699,
    eur: 1599,
    daysAgo: 6,
    featured: true,
    accent: "#4fd1c5",
    style: "signal",
  },
  {
    slug: "the-cartographers-daughter",
    title: "The Cartographer's Daughter",
    subtitle: "Three islands. One missing map. A secret worth sailing for",
    genre: "fiction",
    tags: ["adventure", "mystery", "historical"],
    description:
      "When her father's last map disappears from a locked archive, Iris Vane sails for the three islands he spent his life charting. Each holds a piece of the truth — and someone determined to keep it buried.\n\nAn atmospheric adventure for readers who like their mysteries salt-stained and their heroines stubborn.",
    chapters: ["The Locked Archive", "Departure at Low Tide", "The First Island", "Ink and Salt", "The Keeper's Account", "True North"],
    usd: 1199,
    eur: 1099,
    daysAgo: 88,
    accent: "#d97757",
    style: "map",
  },
  {
    slug: "the-second-half-playbook",
    title: "The Second-Half Playbook",
    subtitle: "Money, meaning and momentum after forty",
    genre: "finance",
    tags: ["personal finance", "planning", "midlife"],
    description:
      "Your forties and fifties bring peak earnings, peak responsibilities and big questions. This playbook helps you organise the money side — savings rates, debt, college, retirement accounts — and connect it to the life you actually want.\n\nGeneral education, not financial advice: clear frameworks you can take to your own adviser.",
    chapters: ["Where You Really Stand", "The Freedom Number", "Debt, Decided", "Kids, College and Boundaries", "Retirement Accounts, Explained", "Spending on What Matters"],
    usd: 1399,
    eur: 1299,
    daysAgo: 45,
    accent: "#c9a227",
    style: "playbook",
  },
  {
    slug: "empires-of-salt-and-silver",
    title: "Empires of Salt and Silver",
    subtitle: "How trade routes built — and broke — the ancient world",
    genre: "history",
    tags: ["ancient history", "trade", "economics"],
    description:
      "Long before shipping containers, salt caravans and silver fleets decided which cities rose and which vanished. This narrative history follows the goods that moved empires, from Saharan salt mines to Roman ports.\n\nA brisk, story-driven tour of the ancient economy and what it still teaches us.",
    chapters: ["White Gold", "The Silver Road", "Ports and Power", "When the Routes Moved", "Coins, Credit and Collapse", "What Trade Remembers"],
    usd: 1299,
    eur: 1199,
    daysAgo: 120,
    accent: "#9fb4c7",
    style: "empire",
  },
  {
    slug: "the-sleep-dividend",
    title: "The Sleep Dividend",
    subtitle: "Rebuilding rest for people with full lives",
    genre: "health",
    tags: ["sleep", "wellness", "energy"],
    description:
      "Better sleep is the cheapest performance upgrade there is — but advice written for people without kids, commutes or deadlines rarely sticks. This book focuses on small, realistic changes that fit a crowded schedule.\n\nEducational content only; talk to a doctor about persistent sleep problems.",
    chapters: ["Why Rest Slipped", "The Evening Runway", "Light, Caffeine and Timing", "Sleeping Around Kids and Work", "When You Wake at 3 A.M.", "Keeping the Dividend"],
    usd: 899,
    eur: 849,
    daysAgo: 3,
    accent: "#7aa2f7",
    style: "sleep",
  },
];

export const seedBundles = [
  {
    slug: "the-founders-shelf",
    title: "The Founder's Shelf",
    subtitle: "Three books for building a career and a life on your terms",
    description: "Career strategy, practical AI and a money plan for the second half — together at a better price.",
    books: ["quiet-leverage", "signal-over-noise", "the-second-half-playbook"],
    usd: 3499,
    eur: 3299,
  },
  {
    slug: "fiction-nights",
    title: "Fiction Nights",
    subtitle: "Two novels for long evenings",
    description: "A luminous literary mystery and a salt-stained island adventure.",
    books: ["the-glass-meridian", "the-cartographers-daughter"],
    usd: 1999,
    eur: 1899,
  },
];
