// All site copy and links live here. Edit this file, then run `node build.mjs`.
//
// Leaving a field as `null` hides that item on the site instead of showing a dead link
// or an empty box. Fill it in when the real value exists.

export const site = {
  name: 'Hristo Petkov',
  role: 'AI agents & Claude tools · n8n automation',
  // Used in <title> and social previews.
  description:
    'Hristo Petkov builds AI agents and tools with Claude and Claude Code, and workflow automations with n8n.',
  // TODO: set to the custom domain once bought (e.g. 'https://hristoportfolio.com'). Used for social-preview URLs.
  url: null,

  intro:
    "I'm Hristo — I build AI agents and tools using Claude and Claude Code, and automations with n8n. I don't write code by hand; I build fast, working products entirely with AI-native tools, and I'm looking for real projects to take on next.",

  services: [
    {
      icon: 'bot',
      title: 'AI agents & Claude tools',
      primary: true,
      text: 'Conversational agents, internal tools, and automations built with Claude and Claude Code.',
    },
    {
      icon: 'workflow',
      title: 'Workflow automation (n8n)',
      text: 'Connecting your tools together so manual work disappears.',
    },
    {
      icon: 'listChecks',
      title: 'AI data verification & evaluation',
      text: 'Careful, detail-oriented review work for AI training and evaluation pipelines.',
    },
  ],

  // Shown in the hero panel and the skills strip. `use` is what Hristo uses the tool for.
  tools: [
    { name: 'Claude & Claude Code', use: 'agents, apps, tools', primary: true },
    { name: 'n8n', use: 'workflow automation' },
    { name: 'Lovable', use: 'app prototypes' },
    { name: 'Replit', use: 'app prototypes' },
    { name: 'Supabase', use: 'database & auth' },
    { name: 'Netlify', use: 'hosting & functions' },
  ],

  contact: {
    email: 'hristopetkov08@gmail.com',
    // TODO: the URL from the plan (linkedin.com/in/hristo-undefined-78987a433) did not open the
    // profile. Paste the real public profile URL here; while null, LinkedIn is not shown.
    linkedin: null,
    // TODO: add the Upwork profile URL once it exists. While null, it is not shown.
    upwork: null,
    // TODO: Web3Forms access key (free at web3forms.com, made for the address that should
    // receive messages). Public by design. While null, the contact form is hidden.
    web3formsKey: null,
  },
};

// Order = order on the home page (strongest first).
export const projects = [
  {
    slug: 'profilefinder',
    title: 'ProfileFinder',
    icon: 'search',
    hook: "Company + job title in, the real person's LinkedIn profile out.",
    tag: 'Claude API',
    problem:
      "Finding the right person's real LinkedIn profile for a specific role at a specific company is slow, manual work.",
    built:
      'A web app that takes a company + job title and returns the actual person in that role, with a working LinkedIn URL — not just a guess. It uses a web search API for discovery and Claude to rank and verify relevance.',
    tools: ['React / Vite', 'Supabase', 'Netlify Functions', 'Claude API', 'Serper (search API)'],
    result:
      'Sent to my boss for review — he said the idea is very good. Now iterating on search accuracy and testing bulk search at full 100-row capacity.',
    status: 'Live',
    // TODO: live URL
    liveUrl: null,
    // TODO: screenshot or GIF path, e.g. '/assets/projects/profilefinder.png'
    image: null,
  },
  {
    slug: 'booking-agent',
    title: 'AI Booking Agent',
    subtitle: 'for salons & barbershops',
    icon: 'calendarCheck',
    hook: 'A conversational agent that books salon and barbershop appointments automatically — even after hours.',
    tag: 'Claude Code',
    problem:
      'Small salons and barbershops lose bookings to slow manual scheduling over phone and DMs, with no after-hours availability.',
    built:
      'A conversational AI booking agent, built with Claude Code, that handles appointment scheduling automatically. It started as a skill-building project and doubles as a sellable product for salon and barbershop owners.',
    tools: ['Claude Code'],
    result: null,
    status: 'Ready',
    // TODO: live URL or demo video
    liveUrl: null,
    image: null,
  },
  {
    slug: 'ai-automation-demos',
    title: 'AI Automation Demos',
    subtitle: 'for an AI automation company',
    icon: 'workflow',
    hook: 'Demo projects an AI automation company uses to show prospective clients what is possible.',
    tag: 'n8n · Lovable · Replit',
    problem:
      "An AI automation company needed concrete demo projects to show prospective clients what's possible.",
    built:
      'A set of demo projects spanning an n8n automation workflow, a tool built in Lovable, and an app built in Replit, as part of an ongoing working relationship.',
    tools: ['n8n', 'Lovable', 'Replit'],
    result: null,
    status: 'Delivered',
    note: 'The client is not named for confidentiality.',
    liveUrl: null,
    // TODO: screenshot of one demo, if shareable
    image: null,
  },
  {
    slug: 'book-wishlist',
    title: 'Book Wishlist App',
    icon: 'bookOpen',
    hook: 'Save books like items in an online shop — title, cover and a direct buy link.',
    // TODO: primary tool used to build it (hidden while null)
    tag: null,
    problem:
      'Tracking books you want to buy and read in free-text notes is messy and easy to lose track of.',
    built:
      "An app where each entry is a real book, picked like in an online shop — saved with its title, cover image, and a direct buy link.",
    // TODO: tools used (section hidden while empty)
    tools: [],
    result: null,
    status: 'Ready',
    // TODO: live URL
    liveUrl: null,
    image: null,
  },
  {
    slug: 'habit-tracker',
    title: 'Habit Tracker',
    icon: 'circleCheck',
    // TODO: sharper one-liner on what makes this one distinct
    hook: 'A simple, frictionless way to log daily habits and stay consistent.',
    tag: null,
    problem: 'Keeping consistent daily habits needs a simple, frictionless way to track them.',
    built: 'A habit-tracking app for logging and staying consistent with daily habits.',
    tools: [],
    result: null,
    status: 'Ready',
    // TODO: live URL
    liveUrl: null,
    image: null,
  },
];
