// Free alternatives to Claude, both speaking the OpenAI chat format:
//  - Google Gemini (Gemini API free tier, key from Google AI Studio), via plain fetch;
//  - Cloudflare Workers AI (free daily allowance, no key): the "AI" binding when the app runs on
//    Cloudflare Workers, or the REST API with CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN elsewhere.
// Requests and replies are translated to/from the Claude message format the rest of the app
// uses — so the agent loop, tools, stored history and tests stay exactly the same whichever
// model answers.
import type Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import type { ModelCall } from './agent';
import { cfAi } from './cloudflare';

type Params = Anthropic.Beta.MessageCreateParamsNonStreaming;
type Message = Anthropic.Beta.BetaMessage;

const BASE = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const geminiModel = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';
// Gemma 4 handles Bulgarian and tool calls well and is cheap enough for the free daily allowance.
// gpt-oss-120b: reliable tool use in Bulgarian, 1–6 s per reply, available on the Workers Free plan.
export const workersAiModel = () => process.env.WORKERS_AI_MODEL || '@cf/openai/gpt-oss-120b';

/**
 * Open models tend to answer in the language of the (Bulgarian) system prompt. When the
 * customer's latest message is written in Latin letters, add an explicit reminder.
 */
export function languageHint(messages: OaiMessage[]): OaiMessage | null {
  const last = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const latin = (last.match(/[a-z]/gi) ?? []).length;
  const cyrillic = (last.match(/[\u0400-\u04FF]/g) ?? []).length;
  return latin > cyrillic ? { role: 'system', content: "The customer's latest message is not in Bulgarian: reply in the customer's language (English if unsure)." } : null;
}

interface OaiToolCall { id?: string; type: 'function'; function: { name: string; arguments: string } }
interface OaiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: OaiToolCall[];
  tool_call_id?: string;
}

/** Removes JSON-schema keys Gemini's function declarations don't accept. */
function cleanSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(cleanSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'additionalProperties' || k === '$schema') continue;
    out[k] = cleanSchema(v);
  }
  // An object with no properties must still declare an (empty) properties map.
  if (out.type === 'object' && !out.properties) out.properties = {};
  return out;
}

/** Claude-format request -> OpenAI-format messages + tools. */
export function toOpenAI(params: Params) {
  const messages: OaiMessage[] = [];
  const system = typeof params.system === 'string' ? params.system : (params.system ?? []).map((b) => b.text).join('\n');
  if (system) messages.push({ role: 'system', content: system });

  for (const m of params.messages) {
    if (m.role === 'system') {
      const text = typeof m.content === 'string' ? m.content : '';
      if (text) messages.push({ role: 'system', content: text });
      continue;
    }
    if (typeof m.content === 'string') {
      messages.push({ role: m.role, content: m.content });
      continue;
    }
    if (m.role === 'assistant') {
      const text = m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n');
      const calls = m.content
        .filter((b): b is Anthropic.Beta.BetaToolUseBlockParam => b.type === 'tool_use')
        .map((b) => ({ id: b.id, type: 'function' as const, function: { name: b.name, arguments: JSON.stringify(b.input ?? {}) } }));
      if (!text && !calls.length) continue; // e.g. a turn that only had thinking blocks
      // '' rather than null: some OpenAI-format servers (Workers AI gpt-oss) reject null content.
      messages.push({ role: 'assistant', content: text, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    // user turn: tool results become "tool" messages, text stays a user message
    const text: string[] = [];
    for (const b of m.content) {
      if (b.type === 'tool_result') {
        const content = typeof b.content === 'string' ? b.content : JSON.stringify(b.content ?? '');
        messages.push({ role: 'tool', tool_call_id: b.tool_use_id, content });
      } else if (b.type === 'text') {
        text.push(b.text);
      }
    }
    if (text.length) messages.push({ role: 'user', content: text.join('\n') });
  }

  const tools = (params.tools ?? [])
    .filter((t): t is Anthropic.Beta.BetaTool => 'input_schema' in t)
    .map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description ?? '', parameters: cleanSchema(t.input_schema) } }));
  return { messages, tools };
}

/** OpenAI-format completion -> Claude-format message. */
export function fromOpenAI(data: {
  id?: string;
  choices?: { finish_reason?: string; message?: { content?: string | null; tool_calls?: OaiToolCall[] } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}, model: string = geminiModel()): Message {
  const choice = data.choices?.[0];
  const content: Anthropic.Beta.BetaContentBlock[] = [];
  // Some open models leak chat-template markers of their hidden reasoning ("thought ... <channel|>").
  const text = choice?.message?.content?.replace(/^[\s\S]*<channel\|>/, '').trim();
  if (text) content.push({ type: 'text', text, citations: null } as Anthropic.Beta.BetaTextBlock);
  for (const call of choice?.message?.tool_calls ?? []) {
    let input: unknown = {};
    try {
      input = call.function.arguments ? JSON.parse(call.function.arguments) : {};
    } catch {
      input = {}; // invalid JSON -> the tool's own validation answers with invalid_input
    }
    content.push({ type: 'tool_use', id: call.id || `call_${randomUUID()}`, name: call.function.name, input } as Anthropic.Beta.BetaToolUseBlock);
  }
  const usesTools = content.some((b) => b.type === 'tool_use');
  return {
    id: data.id ?? `gemini_${randomUUID()}`,
    type: 'message',
    role: 'assistant',
    model,
    content,
    stop_reason: usesTools ? 'tool_use' : 'end_turn',
    stop_sequence: null,
    stop_details: null,
    usage: { input_tokens: data.usage?.prompt_tokens ?? 0, output_tokens: data.usage?.completion_tokens ?? 0 },
  } as unknown as Message;
}

/** Same signature as callClaude, so the agent loop can use either. */
export const callGemini: ModelCall = async (params) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const { messages, tools } = toOpenAI(params);
  // Low temperature: a receptionist should be consistent, not creative.
  const body: Record<string, unknown> = { model: geminiModel(), messages, max_tokens: 1024, temperature: params.temperature ?? 0.3 };
  if (tools.length) body.tools = tools;
  if (process.env.GEMINI_REASONING_EFFORT) body.reasoning_effort = process.env.GEMINI_REASONING_EFFORT;
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    // 429 = free-tier limit reached. handleChat turns any error into a polite reply.
    throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  return fromOpenAI(await res.json());
};

/**
 * Workers AI answers either in the OpenAI format ({ choices }) or, for some models through the
 * binding, in its own short format ({ response, tool_calls: [{ name, arguments }] }).
 */
export function normalizeWorkersAi(raw: unknown): Parameters<typeof fromOpenAI>[0] {
  const data = (raw ?? {}) as Record<string, unknown>;
  if (Array.isArray(data.choices)) return data as Parameters<typeof fromOpenAI>[0];
  const calls = (Array.isArray(data.tool_calls) ? data.tool_calls : []) as {
    id?: string; name?: string; arguments?: unknown; function?: { name: string; arguments: unknown };
  }[];
  const asText = (a: unknown) => (typeof a === 'string' ? a : JSON.stringify(a ?? {}));
  return {
    choices: [{
      message: {
        content: typeof data.response === 'string' ? data.response : null,
        tool_calls: calls.map((c) => ({
          id: c.id,
          type: 'function' as const,
          function: { name: c.function?.name ?? c.name ?? '', arguments: asText(c.function?.arguments ?? c.arguments) },
        })),
      },
    }],
  };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timeout after ${ms} ms`)), ms))]);
}

/** Same signature as callClaude. Uses the Workers AI binding on Cloudflare, else the REST API. */
export const callWorkersAI: ModelCall = async (params) => {
  const { messages, tools } = toOpenAI(params);
  const hint = languageHint(messages);
  if (hint) messages.push(hint);
  const model = workersAiModel();
  const input: Record<string, unknown> = { messages, max_tokens: 1024, temperature: params.temperature ?? 0.3 };
  if (tools.length) input.tools = tools;
  // Short chat replies don't need step-by-step reasoning; switching it off makes each step
  // ~1 s instead of ~20 s. (gpt-oss models use reasoning_effort; others a chat-template switch.)
  if (process.env.WORKERS_AI_THINKING !== 'on') {
    if (model.includes('gpt-oss')) input.reasoning_effort = 'low';
    else input.chat_template_kwargs = { enable_thinking: false };
  }

  const binding = cfAi();
  let raw: unknown;
  if (binding) {
    raw = await withTimeout(binding.run(model, input), 45_000); // throws on errors, incl. the daily free limit
  } else {
    const account = process.env.CLOUDFLARE_ACCOUNT_ID;
    if (!account) throw new Error('Workers AI: no AI binding and CLOUDFLARE_ACCOUNT_ID is not set');
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? ''}` },
      body: JSON.stringify({ model, ...input }),
    });
    if (!res.ok) throw new Error(`Workers AI ${res.status}: ${(await res.text()).slice(0, 300)}`);
    raw = await res.json();
  }
  return fromOpenAI(normalizeWorkersAi(raw), model);
};
