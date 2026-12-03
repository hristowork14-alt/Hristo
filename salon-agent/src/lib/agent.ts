// The agent loop: load the conversation, ask Claude, run any tools it calls, repeat,
// and store everything. Every channel (web chat, Telegram, tests) goes through handleChat().
import Anthropic from '@anthropic-ai/sdk';
import { getSql } from './db';
import { callGemini, callWorkersAI } from './gemini';
import { cfAi } from './cloudflare';
import { buildSystemPrompt, type UpcomingBooking } from './prompt';
import { checkReply, stripMarkdown } from './reply';
import { getSalonById, getSalonBySlug, listHours, listServices, type Salon } from './salon';
import { actionReply, freeTimesReply, langOf, type ActionData, type Lang } from './templates';
import { toLocal } from './time';
import { runTool, TOOL_DEFINITIONS, type Customer, type ToolContext } from './tools';

type BetaMessage = Anthropic.Beta.BetaMessage;
type BetaMessageParam = Anthropic.Beta.BetaMessageParam;
/** The request, plus a temperature for the open models (Claude ignores it here). */
type CreateParams = Anthropic.Beta.MessageCreateParamsNonStreaming & { temperature?: number };

/** Calls the model. Tests pass a fake one; production uses the provider chain. */
export type ModelCall = (params: CreateParams) => Promise<BetaMessage>;

export interface ChatInput {
  salonSlug?: string;
  salonId?: string;
  channel: 'web' | 'telegram' | 'test';
  externalId: string; // session_id for web, chat id for Telegram, client-<id> for logged-in clients
  customer?: Customer; // logged-in client: the agent never asks for name/phone
  clientId?: string; // logged-in client's id: their conversations and bookings are linked to it
  text: string;
  now?: Date; // injectable clock for tests
  model?: ModelCall;
}

export interface ChatOutput {
  reply: string;
  conversationId: string;
  handoff: boolean;
}

const MAX_TOOL_ROUNDS = 8; // safety stop for runaway tool loops
const MAX_USER_MESSAGES_PER_HOUR = 30; // cost guard per conversation

export async function handleChat(input: ChatInput): Promise<ChatOutput> {
  const sql = getSql();
  const now = input.now ?? new Date();
  const salon = input.salonId ? await getSalonById(input.salonId) : await getSalonBySlug(input.salonSlug ?? defaultSlug());
  if (!salon) throw new Error('salon_not_found');

  // Find or create the conversation for this session (a logged-in client has their own).
  const [conv] = await sql`
    insert into conversations (salon_id, channel, external_id, last_message_at, client_id)
    values (${salon.id}, ${input.channel}, ${input.externalId}, ${now}, ${input.clientId ?? null})
    on conflict (salon_id, channel, external_id) do update
      set last_message_at = excluded.last_message_at, client_id = coalesce(excluded.client_id, conversations.client_id)
    returning id, handoff, context_from_message_id`;
  const conversationId: string = conv.id;

  const [{ count }] = await sql`
    select count(*)::int as count from messages
    where conversation_id = ${conversationId} and role = 'user' and text is not null
      and created_at > ${new Date(now.getTime() - 3600_000)}`;
  if (count >= MAX_USER_MESSAGES_PER_HOUR) {
    return { reply: fallbackReply(salon, 'rate'), conversationId, handoff: conv.handoff };
  }

  // Recent history, exactly as the API produced it (append-only in the database). The model
  // sees only the latest messages (after "Нов разговор", if the client started one).
  const history = await sql<{ id: number; role: string; content: unknown; text: string | null }[]>`
    select id, role, content, text from messages
    where conversation_id = ${conversationId} and id > ${conv.context_from_message_id ?? 0} order by id`;
  const messages = windowHistory(history, HISTORY_WINDOW).map((m) => ({ role: m.role, content: m.content })) as BetaMessageParam[];

  const userMsg: BetaMessageParam = { role: 'user', content: [{ type: 'text', text: input.text }] };
  messages.push(userMsg);
  const userMessageId = await saveMessage(conversationId, userMsg, input.text);

  if (input.customer) {
    await sql`update conversations set customer_name = ${input.customer.name}, customer_phone = ${input.customer.phone}
              where id = ${conversationId}`;
  }
  const upcoming = input.clientId ? await upcomingBookings(salon, input.clientId, now) : [];
  const system = buildSystemPrompt(salon, await listHours(salon.id), now, input.customer, upcoming);
  const callModel = input.model ?? defaultModel;
  const lang = langOf(input.text);
  // One context for the whole turn: tools check dates against the customer's words and
  // only book / move / cancel after the customer said "yes" to a proposal.
  const ctx: ToolContext = {
    sql, salon, conversationId, now, customer: input.customer, clientId: input.clientId,
    customerText: input.text, confirm: { userMessageId }, turn: { checkedDates: new Set() },
  };

  let modelText = '';
  let lastAction: ActionData | null = null; // proposal or done: the reply is written by code
  let lastCheck: { date: string; today: string; free_times: string[]; closed?: boolean } | null = null;
  const seenCodes = new Set<string>();
  let provider: string | undefined;
  let failed = false;
  let refused = false;

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await callModel(requestParams(system, messages));
      provider = providerOf(response) ?? provider;
      const assistantMsg: BetaMessageParam = { role: 'assistant', content: response.content };

      if (response.stop_reason === 'refusal') {
        // Safety classifier declined. Don't replay the refused turn; hand off to a person.
        console.warn(JSON.stringify({ at: 'agent', conversation: conversationId, refusal: response.stop_details }));
        await runTool('handoff_to_human', { reason: 'Model declined to answer (refusal)' }, ctx);
        refused = true;
        break;
      }

      messages.push(assistantMsg);
      const text = textOf(response);

      if (response.stop_reason !== 'tool_use') {
        modelText = text;
        break;
      }

      // Run each requested tool (one by one, so bookings never race each other) and
      // send all results back in a single user message.
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;
        const result = await runTool(block.name, block.input, ctx);
        results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result.data), is_error: !result.ok });
        const d = result.data as Record<string, unknown>;
        if (typeof d.booking_code === 'string') seenCodes.add(d.booking_code);
        if (result.ok && (d.action === 'book' || d.action === 'reschedule' || d.action === 'cancel')) lastAction = d as unknown as ActionData;
        if (result.ok && block.name === 'check_availability') lastCheck = { date: d.date as string, today: toLocal(now, salon.timezone).date, free_times: d.free_times as string[], closed: d.closed as boolean };
      }
      const toolMsg: BetaMessageParam = { role: 'user', content: results };
      messages.push(toolMsg);
      // Save the tool call and its results together, so the stored history is always valid.
      await saveMessage(conversationId, assistantMsg, text || null);
      await saveMessage(conversationId, toolMsg, null);
    }
  } catch (e) {
    console.error(JSON.stringify({ at: 'agent', conversation: conversationId, error: String(e) }));
    failed = true;
  }

  const [after] = await sql`select handoff from conversations where id = ${conversationId}`;
  let reply: string;
  if (refused) {
    reply = fallbackReply(salon, 'handoff');
  } else if (lastAction) {
    // Proposals and confirmations are written by code from the tool result: always exact.
    reply = actionReply(lastAction, lang);
  } else if (failed) {
    reply = fallbackReply(salon, 'error');
  } else {
    reply = stripMarkdown(modelText);
    const rctx = { customerText: input.text, knownCodes: await knownCodes(conversationId, input.clientId, input.text, seenCodes), knownPrices: await knownPrices(salon.id) };
    let problems = reply ? checkReply(reply, rctx) : ['empty'];
    if (problems.length && reply) {
      // One more try, told what was wrong, with a calm temperature.
      console.warn(JSON.stringify({ at: 'reply_rejected', conversation: conversationId, problems, text: reply.slice(0, 300) }));
      try {
        const retry = await callModel(retryParams(system, messages, lang));
        const text = retry.stop_reason === 'tool_use' ? '' : stripMarkdown(textOf(retry));
        const again = text ? checkReply(text, rctx) : ['empty'];
        if (!again.length) { reply = text; problems = []; } else console.warn(JSON.stringify({ at: 'reply_rejected', conversation: conversationId, retry: true, problems: again }));
      } catch (e) {
        console.error(JSON.stringify({ at: 'agent', conversation: conversationId, retryError: String(e) }));
      }
    }
    if (problems.length) {
      // Some models end silently after a tool call. After a hand-off that is fine: say so.
      reply = lastCheck ? freeTimesReply(lastCheck, lang) : fallbackReply(salon, after.handoff ? 'handoff' : 'error');
    }
  }

  if (!failed && !refused) {
    // What the customer saw is what the model sees next time (never the rejected text).
    await saveMessage(conversationId, { role: 'assistant', content: [{ type: 'text', text: reply }] }, reply);
  }
  if (provider) await countUsage(salon.id, provider, now);
  return { reply, conversationId, handoff: after.handoff };
}

const HISTORY_WINDOW = 24;

/**
 * The latest messages, starting at a real customer message (never in the middle of a tool
 * call and its result, which the API would reject).
 */
export function windowHistory<T extends { role: string; text: string | null }>(rows: T[], max: number): T[] {
  if (rows.length <= max) return rows;
  let start = rows.length - max;
  while (start < rows.length && !(rows[start].role === 'user' && rows[start].text)) start++;
  return rows.slice(start);
}

/** The logged-in client's upcoming bookings at this salon (for the prompt). */
async function upcomingBookings(salon: Salon, clientId: string, now: Date): Promise<UpcomingBooking[]> {
  const rows = await getSql()`
    select b.code, b.starts_at, st.name as barber,
           coalesce((select string_agg(s.name_bg, ' + ' order by array_position(b.service_ids, s.id))
                     from services s where s.id = any(b.service_ids)), sv.name_bg) as services_bg
    from bookings b join services sv on sv.id = b.service_id left join staff st on st.id = b.staff_id
    where b.salon_id = ${salon.id} and b.client_id = ${clientId} and b.status = 'confirmed' and b.starts_at > ${now}
    order by b.starts_at limit 5`;
  return rows.map((r) => {
    const l = toLocal(r.starts_at, salon.timezone);
    return { code: r.code, date: l.date, time: l.time, services_bg: r.services_bg, barber: r.barber };
  });
}

/** Booking codes the reply may mention: this conversation's / client's bookings and what the customer typed. */
async function knownCodes(conversationId: string, clientId: string | undefined, customerText: string, seen: Set<string>) {
  const rows = await getSql()`select code from bookings where conversation_id = ${conversationId}
                              or (${clientId ?? null}::uuid is not null and client_id = ${clientId ?? null}::uuid)`;
  return [...seen, ...rows.map((r) => r.code as string), ...(customerText.toUpperCase().match(/[A-Z0-9]{6}/g) ?? [])];
}

/** Real prices: each service, and sums of up to three (several services in one visit). */
async function knownPrices(salonId: string) {
  const prices = (await listServices(salonId)).map((s) => Number(s.price));
  const out = new Set(prices);
  for (let i = 0; i < prices.length; i++)
    for (let j = i + 1; j < prices.length; j++) {
      out.add(prices[i] + prices[j]);
      for (let k = j + 1; k < prices.length; k++) out.add(prices[i] + prices[j] + prices[k]);
    }
  return [...out];
}

async function countUsage(salonId: string, provider: string, now: Date) {
  await getSql()`
    insert into ai_usage (salon_id, day, provider, calls) values (${salonId}, ${now.toISOString().slice(0, 10)}, ${provider}, 1)
    on conflict (salon_id, day, provider) do update set calls = ai_usage.calls + 1`.catch((e) => console.error('[agent] usage', e));
}

// ── Claude request ─────────────────────────────────────────────────────────────

export const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

function requestParams(system: string, messages: BetaMessageParam[]): CreateParams {
  return {
    model: MODEL(),
    max_tokens: 4096,
    // Low effort: quick, short chat replies. Thinking stays adaptive (the model skips it on
    // simple messages). If the system prompt changed since an earlier turn (new day, owner
    // edited hours), stale thinking blocks are dropped instead of failing the request.
    output_config: { effort: 'low' },
    thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } },
    // If Claude Sonnet 5.5 declines, the API retries on a fallback model automatically.
    betas: ['server-side-fallback-2026-07-01', 'thinking-binding-controls-2026-08-01'],
    fallbacks: 'default',
    // Cache the system prompt + tools + history between turns (cheaper, faster).
    cache_control: { type: 'ephemeral' },
    system,
    tools: TOOL_DEFINITIONS,
    messages,
  };
}

/** A second try after an unusable reply: told what to do, no tools, calm temperature. */
function retryParams(system: string, messages: BetaMessageParam[], lang: Lang): CreateParams {
  const note = lang === 'bg'
    ? 'Предишният ти отговор беше неизползваем. Отговори отново: 1-3 кратки изречения на български, обикновен текст, само факти от инструментите.'
    : 'Your previous answer was unusable. Answer again: 1-3 short sentences in English, plain text, only facts from the tools.';
  // Drop the unusable last answer; the conversation ends with the customer's message or tool results.
  const trimmed = messages[messages.length - 1]?.role === 'assistant' ? messages.slice(0, -1) : messages;
  return {
    model: MODEL(),
    max_tokens: 1024,
    system: `${system}\n\n${note}`,
    messages: stripThinking(trimmed),
    temperature: 0,
  };
}

let client: Anthropic | null = null;

// Routes (web, Telegram) use this. Tests swap in a scripted model with setDefaultModel().
let defaultModel: ModelCall = (params) => callChain(params);
export function setDefaultModel(model: ModelCall | null) {
  defaultModel = model ?? ((params) => callChain(params));
}

export type AiProvider = 'claude' | 'gemini' | 'workers-ai';
const PROVIDERS: AiProvider[] = ['claude', 'gemini', 'workers-ai'];

function configured(p: AiProvider): boolean {
  if (p === 'claude') return !!process.env.ANTHROPIC_API_KEY;
  if (p === 'gemini') return !!process.env.GEMINI_API_KEY;
  return !!cfAi() || !!(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
}

/**
 * Which AIs answer, in order. AI_PROVIDER=claude|gemini|workers-ai forces one. Otherwise
 * AI_PROVIDERS (default "claude,gemini,workers-ai") minus the ones without a key: e.g. Gemini's
 * free tier first and Workers AI (Cloudflare, no key) when Gemini's daily limit is reached.
 */
export function providerChain(): AiProvider[] {
  const forced = process.env.AI_PROVIDER as AiProvider | undefined;
  if (forced && PROVIDERS.includes(forced)) return [forced];
  const order = (process.env.AI_PROVIDERS || PROVIDERS.join(','))
    .split(',').map((p) => p.trim() as AiProvider).filter((p) => PROVIDERS.includes(p));
  const chain = order.filter(configured);
  return chain.length ? chain : ['claude'];
}

/** The AI that answers first. */
export function aiProvider(): AiProvider {
  return providerChain()[0];
}

const CALLS: Record<AiProvider, ModelCall> = {
  claude: (p) => callClaude(p),
  gemini: (p) => callGemini(p),
  'workers-ai': (p) => callWorkersAI(p),
};

// Providers that hit their daily limit, until the end of that (UTC) day. Per Worker instance.
const exhausted = new Map<AiProvider, string>();
/** Tests: forget which providers hit their limit. */
export function resetProviderLimits() {
  exhausted.clear();
}

/** Errors worth trying the next provider for: limits, overload, timeouts, server errors. */
function retryable(e: unknown): boolean {
  const status = (e as { status?: number })?.status;
  if (status === 429 || (status !== undefined && status >= 500)) return true;
  return /\b(?:429|5\d\d)\b|quota|rate.?limit|exhaust|overload|unavailable|timeout|timed out|capacity|neurons|fetch failed/i.test(String(e));
}

const PROVIDER = Symbol('provider');
/** Which provider produced this reply (for the usage counter). */
export function providerOf(m: BetaMessage): string | undefined {
  return (m as unknown as Record<symbol, string>)[PROVIDER];
}

export async function callChain(params: CreateParams): Promise<BetaMessage> {
  const day = new Date().toISOString().slice(0, 10);
  const chain = providerChain();
  const usable = chain.filter((p) => exhausted.get(p) !== day);
  const order = usable.length ? usable : chain.slice(-1); // all used up: try the last one anyway
  let lastError: unknown;
  for (const [i, p] of order.entries()) {
    try {
      const msg = await CALLS[p](params);
      (msg as unknown as Record<symbol, string>)[PROVIDER] = p;
      return msg;
    } catch (e) {
      lastError = e;
      if (!retryable(e) || i === order.length - 1) throw e;
      if (/\b429\b|quota|exhaust|neurons|daily/i.test(String(e))) exhausted.set(p, day);
      console.warn(JSON.stringify({ at: 'agent', provider: p, fallback: order[i + 1], error: String(e).slice(0, 200) }));
    }
  }
  throw lastError;
}

/**
 * True when we talk to api.anthropic.com directly (own ANTHROPIC_API_KEY). Through a
 * gateway such as Netlify AI Gateway (which sets ANTHROPIC_BASE_URL) beta headers are not
 * passed through, so we send a plain request instead.
 */
function directApi(): boolean {
  const base = process.env.ANTHROPIC_BASE_URL;
  return !base || base.includes('api.anthropic.com');
}

/** The same request without beta features (and without old thinking blocks to replay). */
function plainParams(params: CreateParams): CreateParams {
  return {
    model: params.model,
    max_tokens: params.max_tokens,
    output_config: { effort: 'low' },
    cache_control: { type: 'ephemeral' },
    system: params.system,
    tools: params.tools,
    messages: stripThinking(params.messages),
  };
}

export const callClaude: ModelCall = async ({ temperature: _t, ...params }) => {
  client ??= new Anthropic(); // reads ANTHROPIC_API_KEY (+ ANTHROPIC_BASE_URL on Netlify AI Gateway)
  if (!directApi()) return client.beta.messages.create(plainParams(params));
  try {
    return await client.beta.messages.create(params);
  } catch (e) {
    // Safety net: if the account rejects one of the beta features, retry once plain.
    if (e instanceof Anthropic.BadRequestError) {
      console.warn(JSON.stringify({ at: 'agent', retryPlain: e.message }));
      return client.beta.messages.create(plainParams(params));
    }
    throw e;
  }
};

/** Removes thinking blocks; drops an assistant turn that had nothing else. */
function stripThinking(messages: BetaMessageParam[]): BetaMessageParam[] {
  return messages.flatMap((m) => {
    if (typeof m.content === 'string' || m.role !== 'assistant') return [m];
    const content = m.content.filter((b) => b.type !== 'thinking' && b.type !== 'redacted_thinking');
    return content.length ? [{ ...m, content }] : [];
  });
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function textOf(message: BetaMessage): string {
  return message.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

async function saveMessage(conversationId: string, msg: BetaMessageParam, text: string | null): Promise<number> {
  const sql = getSql();
  const [row] = await sql`insert into messages (conversation_id, role, content, text)
            values (${conversationId}, ${msg.role}, ${sql.json(msg.content as never)}, ${text}) returning id`;
  return Number(row.id);
}

function defaultSlug() {
  return process.env.DEFAULT_SALON_SLUG || 'demo-barber';
}

function fallbackReply(salon: Salon, kind: 'error' | 'handoff' | 'rate'): string {
  const phone = salon.phone ? ` ${salon.phone}` : '';
  if (kind === 'rate') return `Получихме много съобщения. Моля, обадете се на${phone}. / Too many messages, please call us${phone}.`;
  if (kind === 'handoff') return `Ще предам въпроса ви на колега, който ще се свърже с вас. Можете да се обадите и на${phone}.`;
  return `Извинете, в момента имам технически проблем. Моля, опитайте пак или се обадете на${phone}.`;
}
