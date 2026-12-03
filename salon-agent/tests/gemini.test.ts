// Gemini (free tier) as the AI provider: the OpenAI-format API is mocked, no network.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiProvider, handleChat, providerChain, resetProviderLimits, setDefaultModel } from '../src/lib/agent';
import { fromOpenAI, languageHint, normalizeWorkersAi, toOpenAI } from '../src/lib/gemini';
import { TOOL_DEFINITIONS } from '../src/lib/tools';
import { NOW, resetDb } from './helpers';

let env: Awaited<ReturnType<typeof resetDb>>;
let calls: { body: { model: string; messages: { role: string; content: string | null; tool_call_id?: string; tool_calls?: unknown[] }[]; tools?: { function: { name: string; parameters: Record<string, unknown> } }[] } }[];
const saved = { ...process.env };

/** Mocks Gemini: each queued reply answers one chat/completions call. */
function mockGemini(replies: (object | { status: number; text: string })[]) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (!String(url).startsWith('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions')) throw new Error(`unexpected ${url}`);
    calls.push({ body: JSON.parse(String(init?.body)) });
    const r = replies.shift();
    if (!r) throw new Error('no reply queued');
    if ('status' in r) return new Response((r as { text: string }).text, { status: (r as { status: number }).status });
    return new Response(JSON.stringify(r), { status: 200 });
  });
}
const text = (t: string) => ({ choices: [{ finish_reason: 'stop', message: { content: t } }] });
const tool = (name: string, args: object, id?: string) => ({
  choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ ...(id ? { id } : {}), type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }],
});

beforeEach(async () => {
  env = await resetDb();
  process.env.GEMINI_API_KEY = 'test-key';
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.AI_PROVIDER;
  setDefaultModel(null); // use the real provider choice (-> Gemini)
  resetProviderLimits();
});
afterEach(() => {
  vi.restoreAllMocks();
  process.env = { ...saved };
  setDefaultModel(null);
});

describe('provider choice', () => {
  it('Gemini when only a Gemini key is set; Claude when a Claude key exists; AI_PROVIDER wins', () => {
    expect(aiProvider()).toBe('gemini');
    process.env.ANTHROPIC_API_KEY = 'x';
    expect(aiProvider()).toBe('claude');
    process.env.AI_PROVIDER = 'gemini';
    expect(aiProvider()).toBe('gemini');
    process.env.AI_PROVIDER = 'workers-ai';
    expect(aiProvider()).toBe('workers-ai');
  });

  it('on Cloudflare with only the AI binding, Workers AI answers', () => {
    delete process.env.GEMINI_API_KEY;
    const key = Symbol.for('__cloudflare-context__');
    (globalThis as Record<symbol, unknown>)[key] = { env: { AI: { run: async () => ({}) } } };
    try {
      expect(aiProvider()).toBe('workers-ai');
    } finally {
      delete (globalThis as Record<symbol, unknown>)[key];
    }
    expect(aiProvider()).toBe('claude');
  });
});

describe('Workers AI replies', () => {
  it('adds an English reminder only when the latest customer message is in Latin letters', () => {
    expect(languageHint([{ role: 'user', content: 'Hi, are you open on Sunday?' }])?.content).toMatch(/customer's language/);
    expect(languageHint([{ role: 'user', content: 'Hi' }, { role: 'user', content: 'Колко струва подстригване?' }])).toBeNull();
  });

  it('accepts both the OpenAI format and the short binding format', () => {
    const openai = { choices: [{ message: { content: 'Здравейте' } }] };
    expect(normalizeWorkersAi(openai)).toBe(openai);
    const short = normalizeWorkersAi({ response: null, tool_calls: [{ name: 'check_availability', arguments: { service: 'x', date: '2026-12-03' } }] });
    const m = fromOpenAI(short, '@cf/test');
    expect(m.stop_reason).toBe('tool_use');
    expect(m.content[0]).toMatchObject({ type: 'tool_use', name: 'check_availability', input: { service: 'x', date: '2026-12-03' } });
    expect(m.model).toBe('@cf/test');
  });
});

describe('translation', () => {
  it('tools become functions without additionalProperties; tool results become tool messages', () => {
    const { messages, tools } = toOpenAI({
      model: 'x', max_tokens: 10, system: 'SYS', tools: TOOL_DEFINITIONS,
      messages: [
        { role: 'user', content: [{ type: 'text', text: 'Цени?' }] },
        { role: 'assistant', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'tool_use', id: 'tu1', name: 'get_services', input: {} }] },
        { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu1', content: '{"services":[]}' }] },
      ],
    } as never);
    expect(messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'tool']);
    expect(messages[3]).toMatchObject({ tool_call_id: 'tu1', content: '{"services":[]}' });
    expect(tools.map((t) => t.function.name)).toEqual(TOOL_DEFINITIONS.map((t) => t.name));
    expect(JSON.stringify(tools)).not.toContain('additionalProperties');
    expect((tools[0].function.parameters as { properties: object }).properties).toEqual({});
  });

  it('a tool call without an id gets one; bad JSON arguments become {}', () => {
    const m = fromOpenAI({ choices: [{ finish_reason: 'tool_calls', message: { tool_calls: [{ type: 'function', function: { name: 'get_services', arguments: '{oops' } }] } }] });
    expect(m.stop_reason).toBe('tool_use');
    expect(m.content[0]).toMatchObject({ type: 'tool_use', name: 'get_services', input: {} });
    expect((m.content[0] as { id: string }).id).toMatch(/^call_/);
  });
});

describe('a full booking chat answered by Gemini', () => {
  it('tools run, the booking is made, history replays on the next turn', async () => {
    const haircut = env.svc('Мъжко подстригване').id;
    mockGemini([
      tool('check_availability', { service: haircut, date: '2026-11-17' }, 'g1'),
      text('Утре имаме 15:00 и 16:00. Кое ви е удобно?'),
      tool('book_appointment', { name: 'Петър', phone: '0888 123 456', service: haircut, slot: '2026-11-17 15:00' }), // no id
      text('Да ви запиша ли?'),
      tool('book_appointment', { name: 'Петър', phone: '0888 123 456', service: haircut, slot: '2026-11-17 15:00' }),
      text('Готово!'),
    ]);
    const t1 = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'g-1', text: 'Час утре следобед?', now: NOW });
    expect(t1.reply).toBe('Утре имаме 15:00 и 16:00. Кое ви е удобно?');
    // The tool result went back to Gemini as a "tool" message with the same id.
    expect(calls[1].body.messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'g1' });
    expect(calls[0].body.model).toBe('gemini-3.8-flash');

    const t2 = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'g-1', text: 'В 15:00, Петър, 0888 123 456', now: NOW });
    expect(t2.reply).toMatch(/^Да ви запиша ли за Мъжко подстригване — вторник, 17 ноември \(утре\), 15:00 ч\./);
    // Turn two replayed the whole first turn (stored in the usual format).
    expect(calls[2].body.messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'tool', 'assistant', 'user']);
    const t3 = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'g-1', text: 'да', now: NOW });
    expect(t3.reply).toMatch(/^Готово, Петър! Записах ви/);
    const [b] = await env.sql`select customer_phone, to_char(starts_at at time zone 'Europe/Sofia', 'HH24:MI') as t from bookings`;
    expect(b).toEqual({ customer_phone: '+359888123456', t: '15:00' });
  });

  it('a model that goes silent after handing off still tells the customer a person will call', async () => {
    mockGemini([tool('handoff_to_human', { reason: 'алергия' }, 'h1'), text('')]);
    const out = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'g-3', text: 'Имам алергия, искам човек', now: NOW });
    expect(out.handoff).toBe(true);
    expect(out.reply).toMatch(/колега/);
  });

  it('free-tier limit (429) gives the polite fallback reply', async () => {
    mockGemini([{ status: 429, text: 'RESOURCE_EXHAUSTED' }]);
    const out = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'g-2', text: 'Здравейте', now: NOW });
    expect(out.reply).toMatch(/технически проблем/);
  });
});

describe('provider chain: when the free Gemini quota runs out, Workers AI answers', () => {
  const key = Symbol.for('__cloudflare-context__');
  afterEach(() => {
    delete (globalThis as Record<symbol, unknown>)[key];
  });

  it('Gemini 429 -> Workers AI replies; Gemini is skipped for the rest of the day', async () => {
    const run = vi.fn(async () => ({ response: 'Здравейте от Cloudflare!' }));
    (globalThis as Record<symbol, unknown>)[key] = { env: { AI: { run } } };
    expect(providerChain()).toEqual(['gemini', 'workers-ai']);
    mockGemini([{ status: 429, text: 'RESOURCE_EXHAUSTED: quota' }]);
    const t1 = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'chain-1', text: 'Здравейте', now: NOW });
    expect(t1.reply).toBe('Здравейте от Cloudflare!');
    expect(calls).toHaveLength(1);
    const t2 = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'chain-1', text: 'Пак здравейте', now: NOW });
    expect(t2.reply).toBe('Здравейте от Cloudflare!');
    expect(calls).toHaveLength(1); // Gemini not asked again today
    expect(run).toHaveBeenCalledTimes(2);
    const usage = await env.sql`select provider, calls from ai_usage`;
    expect(usage.map((u) => [u.provider, u.calls])).toEqual([['workers-ai', 2]]);
  });

  it('a bad request (400) is not retried on another provider', async () => {
    const run = vi.fn(async () => ({ response: 'не трябва' }));
    (globalThis as Record<symbol, unknown>)[key] = { env: { AI: { run } } };
    mockGemini([{ status: 400, text: 'bad request' }]);
    const out = await handleChat({ salonId: env.salon.id, channel: 'test', externalId: 'chain-2', text: 'Здравейте', now: NOW });
    expect(out.reply).toMatch(/технически проблем/);
    expect(run).not.toHaveBeenCalled();
  });
});
