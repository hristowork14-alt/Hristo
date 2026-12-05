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

  // Home-page headline; `highlight` is drawn in the aurora gradient.
  headline: { before: 'I turn ideas into', highlight: 'working AI agents', after: '& automations.' },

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
    { name: 'Gemini', use: 'AI in n8n workflows' },
    { name: 'Supabase', use: 'database & auth' },
    { name: 'Neon', use: 'Postgres database' },
    { name: 'Cloudflare', use: 'hosting & workers' },
    { name: 'Vercel', use: 'hosting' },
    { name: 'Netlify', use: 'hosting & functions' },
  ],

  contact: {
    email: 'hristopetkov08@gmail.com',
    linkedin: 'https://www.linkedin.com/in/hristo-undefined-78987a433',
    // TODO: add the Upwork profile URL once it exists. While null, it is not shown.
    upwork: null,
    // Web3Forms access key: public by design (it is in the page HTML). Messages go to the address it was made for.
    web3formsKey: '4acfda8a-1df9-4c66-9444-b73804e69550',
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
    liveUrl: 'https://profilefinder-hristo.netlify.app/',
    image: '/assets/projects/profilefinder.webp',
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
      'SalonAgent: a conversational AI booking agent, built with Claude Code, that handles appointment scheduling automatically. It has separate views for the client, the salon owner and the barber, and runs on Cloudflare. It started as a skill-building project and doubles as a sellable product for salon and barbershop owners.',
    tools: ['Claude Code', 'Cloudflare Workers', 'Supabase'],
    result: null,
    status: 'Live',
    liveUrl: 'https://salonagent.hristowork14.workers.dev',
    image: '/assets/projects/booking-agent.webp',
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
    slug: 'linkedin-post-generator',
    title: 'LinkedIn Post Generator',
    icon: 'workflow',
    hook: 'Drop a topic into a sheet, get a ready LinkedIn draft — nothing is posted until a human approves it.',
    tag: 'n8n · Gemini · Google Sheets',
    problem:
      'Writing LinkedIn posts regularly takes time, but fully automatic posting is risky: nobody checks what goes out.',
    built:
      'An n8n workflow with a human in the loop. A new topic row in Google Sheets triggers Gemini, which writes a post with a hook, short lines, a call to action and hashtags, and saves it back to the row as a Draft. When the Status column changes, the workflow checks whether the post is Approved and not yet posted: if so it marks the row as posted and sends a confirmation email; if not, it keeps the row as a Draft and sends a reminder.',
    tools: ['n8n', 'Google Gemini', 'Google Sheets', 'Gmail'],
    result: null,
    status: 'Working demo',
    note: 'n8n runs privately, so there is no public link. The diagram shows the real nodes and connections.',
    liveUrl: null,
    liveNote: 'Private n8n workflow',
    image: '/assets/projects/linkedin-post-generator.svg',
    imageAlt:
      'Workflow diagram: a new Google Sheets row triggers Gemini to write a draft; a status change runs an approval check that marks the post as shared or keeps it as a draft, and sends an email either way.',
  },
  {
    slug: 'book-wishlist',
    title: 'Book Wishlist App',
    icon: 'bookOpen',
    hook: 'Pick books straight from the shop and keep them in one list — each with a direct buy link.',
    tag: 'Vercel · Neon',
    problem:
      'Tracking books you want to buy and read in free-text notes is messy and easy to lose track of.',
    built:
      "A wishlist app where each entry is a real book picked from the shop — saved with its title, cover image and a direct link to buy it. The interface works in Bulgarian and English.",
    tools: ['Vercel', 'Neon (Postgres)'],
    result: null,
    status: 'Live',
    liveUrl: 'https://book-wishlist-hristo3.vercel.app',
    image: '/assets/projects/book-wishlist.webp',
  },
  {
    slug: 'habit-tracker',
    title: 'Habit Tracker',
    icon: 'circleCheck',
    hook: 'Check off your habits each day and keep your streaks alive.',
    tag: 'Vercel · Neon',
    problem: 'Keeping consistent daily habits needs a simple, frictionless way to track them.',
    built:
      'Daily Habits: a habit tracker with accounts, where you check off each habit every day and the app keeps count of your streaks.',
    tools: ['Vercel', 'Neon (Postgres)'],
    result: null,
    status: 'Live',
    liveUrl: 'https://daily-habits-hristo-dun.vercel.app',
    image: '/assets/projects/habit-tracker.webp',
  },
];
