// Access to Cloudflare Workers bindings when the app runs on Cloudflare (via OpenNext).
// OpenNext stores the current request's { env, ctx, cf } under this global symbol; outside
// Workers (local dev, tests, Node hosts) it is undefined and these helpers return undefined.

const CF_CONTEXT = Symbol.for('__cloudflare-context__');

export interface CfContext {
  env: Record<string, unknown>;
  ctx?: unknown;
}

/** The current request's Cloudflare context, or undefined when not on Workers. */
export function cfContext(): CfContext | undefined {
  return (globalThis as Record<symbol, CfContext | undefined>)[CF_CONTEXT];
}

/** The Workers AI binding ("ai" in wrangler.jsonc), if present. */
export function cfAi(): { run(model: string, input: unknown): Promise<unknown> } | undefined {
  const ai = cfContext()?.env?.AI as { run?: unknown } | undefined;
  return ai && typeof ai.run === 'function' ? (ai as { run(model: string, input: unknown): Promise<unknown> }) : undefined;
}
