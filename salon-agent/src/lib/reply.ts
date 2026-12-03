// Checks a model reply before a customer sees it. Free open models sometimes produce broken
// output: leaked reasoning ("Oops! The assistant's final output is garbled"), strings of dots,
// letters from other alphabets, Markdown stars. Such a reply is retried once and otherwise
// replaced by a reply written in code (see agent.ts).
import { langOf } from './templates';

export interface ReplyContext {
  customerText: string;
  /** Every booking code and price that appeared in this conversation's tool results. */
  knownCodes?: string[];
  knownPrices?: number[];
}

const META = /(?<![\p{L}])(?:the assistant|the user|as an ai|need to|we need|we should|let'?s (?:respond|answer|output)|final (?:output|answer|response)|oops|analysis|system prompt|tool_call|function call|assistantfinal)(?![\p{L}])|<\|[^|]*\|>|\bjson\b\s*[{[]/iu;
// Allowed: Latin, Cyrillic, digits, whitespace, common punctuation and symbols, emoji.
const FOREIGN = /[^\p{Script=Latin}\p{Script=Cyrillic}\p{N}\s\p{P}\p{S}\p{Extended_Pictographic}‍️]/u;

/** Problems with the reply; empty list = fine to show. */
export function checkReply(text: string, ctx: ReplyContext): string[] {
  const problems: string[] = [];
  const t = text.trim();
  if (!t) return ['empty'];
  if (t.length > 700) problems.push('too_long');
  const lines = t.split('\n').filter((l) => l.trim());
  if (lines.length > 8) problems.push('too_many_lines');
  if (lines.filter((l) => !/[\p{L}\p{N}]/u.test(l)).length >= 3) problems.push('junk_lines');
  if (/(?:\.{3,}|…|\*{3,})(?:\s*(?:\.{3,}|…|\*{3,})){3,}/.test(t)) problems.push('junk_lines');
  if (FOREIGN.test(t)) problems.push('foreign_script');
  if (META.test(t)) problems.push('meta_talk');
  // Wrong language: a Bulgarian customer gets a mostly-English answer, or the other way round.
  const want = langOf(ctx.customerText);
  const letters = (t.match(/\p{L}/gu) ?? []).length;
  const cyr = (t.match(/[Ѐ-ӿ]/g) ?? []).length;
  if (letters > 20 && want === 'bg' && cyr / letters < 0.5) problems.push('wrong_language');
  if (letters > 20 && want === 'en' && cyr / letters > 0.5) problems.push('wrong_language');
  // A booking code the tools never returned (6 capitals/digits, like K7M2QX) is made up.
  if (ctx.knownCodes) {
    for (const m of t.matchAll(/(?<![A-Z0-9])(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6}(?![A-Z0-9])/g)) {
      if (!ctx.knownCodes.includes(m[0])) problems.push('unknown_booking_code');
    }
  }
  // A price that is not a real one (allows sums of listed prices for combined services).
  if (ctx.knownPrices?.length) {
    for (const m of t.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|eur|евро|лв\.?|bgn)/gi)) {
      const n = Number(m[1].replace(',', '.'));
      if (!ctx.knownPrices.some((p) => Math.abs(p - n) < 0.001)) problems.push('unknown_price');
    }
  }
  return [...new Set(problems)];
}

/** Chat bubbles are plain text: remove Markdown the model may still add. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/gs, '$1')
    .replace(/__(.+?)__/gs, '$1')
    .replace(/(?<![\p{L}\p{N}])\*(\S(?:.*?\S)?)\*(?![\p{L}\p{N}])/gu, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
