import { describe, expect, it } from 'vitest';
import { DEFAULT_HABITS } from '../src/lib/backend';
import { DEFAULT_ICON, ICON_CHOICES, suggestIcon } from '../src/lib/icons';

describe('suggestIcon', () => {
  it('matches common habits', () => {
    expect(suggestIcon('Sleep 8h+')).toBe('🛏️');
    expect(suggestIcon('Read 10 pages')).toBe('📚');
    expect(suggestIcon('Drink 2L of water')).toBe('💧');
    expect(suggestIcon('Morning RUN')).toBe('🏃');
    expect(suggestIcon('No short-form content')).toBe('🚫🎬');
  });

  it('falls back to the default icon', () => {
    expect(suggestIcon('Call grandma')).toBe(DEFAULT_ICON);
    expect(suggestIcon('')).toBe(DEFAULT_ICON);
  });

  it('suggests the same icons the default habits are seeded with', () => {
    for (const h of DEFAULT_HABITS) expect(suggestIcon(h.name)).toBe(h.icon);
  });

  it('every picker choice fits the database limit (1–16 chars)', () => {
    for (const icon of ICON_CHOICES) {
      expect(icon.length).toBeGreaterThan(0);
      expect(icon.length).toBeLessThanOrEqual(16);
    }
  });
});
