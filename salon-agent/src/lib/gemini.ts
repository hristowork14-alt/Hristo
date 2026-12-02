// Google Gemini as a free alternative to Claude (Gemini API free tier, key from Google AI Studio).
// Uses Gemini's OpenAI-compatible chat endpoint with plain fetch, and translates to/from the
// Claude message format the rest of the app uses — so the agent loop, tools, stored history
// and tests stay exactly the same whichever model answers.
import type Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import type { ModelCall } from './agent';

type Params = Anthropic.Beta.MessageCreateParamsNonStreaming;
type Message = Anthropic.Beta.BetaMessage;

const BASE = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const geminiModel = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';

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
      messages.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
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
}): Message {
  const choice = data.choices?.[0];
  const content: Anthropic.Beta.BetaContentBlock[] = [];
  const text = choice?.message?.content?.trim();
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
    model: geminiModel(),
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
  const body: Record<string, unknown> = { model: geminiModel(), messages, max_tokens: 2048 };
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
