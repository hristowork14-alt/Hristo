export const DEFAULT_ICON = '⭐';

/** Curated stickers offered in the picker. Any other emoji can be typed in. */
export const ICON_GROUPS: { label: string; icons: string[] }[] = [
  { label: 'Body', icons: ['🛏️', '💧', '🏃', '🚶', '🏋️', '🧘', '🚴', '🏊', '🦷', '💊'] },
  { label: 'Food', icons: ['🥗', '🍎', '🥦', '🚫🍔', '🚫🍬', '☕', '🚫🍺', '🍳'] },
  { label: 'Mind', icons: ['📚', '✍️', '🧠', '🙏', '🌅', '🌙', '😊', '🌿'] },
  { label: 'Screens', icons: ['📵', '🚫🎬', '📴', '💻', '🎮', '📺'] },
  { label: 'Make', icons: ['🎨', '🎸', '📷', '🧶', '🌱', '🧹', '💰', '⭐'] },
];

export const ICON_CHOICES = ICON_GROUPS.flatMap((g) => g.icons);

const KEYWORDS: [RegExp, string][] = [
  [/short.?form|tiktok|reels|shorts/, '🚫🎬'],
  [/phone|screen|social/, '📵'],
  [/sleep|bed|nap/, '🛏️'],
  [/junk|fast.?food|burger/, '🚫🍔'],
  [/sugar|sweet|candy/, '🚫🍬'],
  [/alcohol|beer|wine/, '🚫🍺'],
  [/read|book/, '📚'],
  [/water|hydrat/, '💧'],
  [/run|jog/, '🏃'],
  [/walk|steps/, '🚶'],
  [/gym|workout|lift|exercise|push.?up/, '🏋️'],
  [/yoga|meditat|breath/, '🧘'],
  [/write|journal/, '✍️'],
  [/creat|draw|paint|art/, '🎨'],
  [/guitar|music|piano|sing/, '🎸'],
  [/code|program/, '💻'],
  [/eat|food|vegetable|salad|diet/, '🥗'],
  [/floss|teeth/, '🦷'],
  [/vitamin|pill|medic/, '💊'],
  [/clean|tidy/, '🧹'],
  [/save|money|budget/, '💰'],
  [/pray|gratitude|grateful/, '🙏'],
  [/plant|garden/, '🌱'],
];

/** A sensible icon for a habit name, used until the user picks one themselves. */
export function suggestIcon(name: string): string {
  const n = name.toLowerCase();
  for (const [re, icon] of KEYWORDS) if (re.test(n)) return icon;
  return DEFAULT_ICON;
}
