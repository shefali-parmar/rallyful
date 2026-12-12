/**
 * Connection to the Claude artifact runtime: Ask Claude (`sample`) and the viewer's Tavily
 * connector (`mcp`). Both may be missing; the app works without them.
 */

type Tier = 'quick' | 'default' | 'complex';
type Effort = 'low' | 'medium' | 'high';
interface SampleOpts {
  onText?: (e: { text: string }) => void;
  signal?: AbortSignal;
  modelTier?: Tier;
  model?: string;
  effort?: Effort;
  cache?: boolean;
}
type SampleFn = (input: string, opts?: SampleOpts) => Promise<{ text: string; truncated?: boolean; modelApplied?: string }>;
interface McpCap {
  callTool(server: string, tool: string, input: Record<string, unknown>): Promise<{ payload?: unknown }>;
}

/** The Tavily connector's display name in claude.ai (declared at publish). */
export const TAVILY_SERVER = 'Tavily';

/** Model and effort per AI task (see the plan's "Models and effort"). Tier is the fallback. */
export type AiTask = 'comment' | 'extract';
export const MODEL_PLAN: Record<AiTask, { model: string; effort: Effort; tier: Tier; why: string }> = {
  comment: { model: 'claude-opus-5-5', effort: 'low', tier: 'default', why: 'Short persuasive writing; the user is waiting' },
  extract: { model: 'claude-opus-5-5', effort: 'medium', tier: 'complex', why: 'Messy web text and dates; output is still checked by code' },
};

declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

export type CapState = 'connecting' | 'ready' | 'unavailable';
const listeners = new Set<() => void>();

export const runtime = {
  aiState: 'connecting' as CapState,
  searchState: 'connecting' as CapState,
  isDevPreview: false,
  onChange(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

let ai: SampleFn | null = null;
let mcp: McpCap | null = null;
const emit = () => listeners.forEach((l) => l());

export function connect(): void {
  const c = window.claude;
  if (!c) {
    runtime.isDevPreview = import.meta.env.DEV;
    runtime.aiState = import.meta.env.DEV ? 'ready' : 'unavailable';
    runtime.searchState = import.meta.env.DEV ? 'ready' : 'unavailable';
    emit();
    return;
  }
  const timer = window.setTimeout(() => {
    if (runtime.aiState === 'connecting') runtime.aiState = 'unavailable';
    if (runtime.searchState === 'connecting') runtime.searchState = 'unavailable';
    emit();
  }, 10_000);
  c.use('sample')
    .then((s) => {
      ai = typeof s === 'function' ? (s as SampleFn) : null;
      runtime.aiState = ai ? 'ready' : 'unavailable';
    })
    .catch(() => (runtime.aiState = 'unavailable'))
    .finally(emit);
  c.use('mcp')
    .then((m) => {
      mcp = m && typeof (m as McpCap).callTool === 'function' ? (m as McpCap) : null;
      runtime.searchState = mcp ? 'ready' : 'unavailable';
    })
    .catch(() => (runtime.searchState = 'unavailable'))
    .finally(() => {
      if (runtime.aiState !== 'connecting' && runtime.searchState !== 'connecting') window.clearTimeout(timer);
      emit();
    });
}

/** Resolves when `key` has stopped connecting (or after `ms`). */
export function waitFor(key: 'aiState' | 'searchState', ms = 5_000): Promise<boolean> {
  if (runtime[key] !== 'connecting') return Promise.resolve(runtime[key] === 'ready');
  return new Promise((resolve) => {
    const done = () => {
      off();
      window.clearTimeout(t);
      resolve(runtime[key] === 'ready');
    };
    const off = runtime.onChange(() => runtime[key] !== 'connecting' && done());
    const t = window.setTimeout(done, ms);
  });
}

// ---------------- Device-only conveniences ----------------

const PREFIX = 'showupsf:';
export const device = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* private browsing: just don't remember */
    }
  },
};

// ---------------- Ask Claude ----------------

export type AskResult = { ok: true; text: string } | { ok: false; message: string };

export async function askClaude(prompt: string, opts: { task: AiTask; onText?: (text: string) => void; signal?: AbortSignal }): Promise<AskResult> {
  if (!ai) {
    if (import.meta.env.DEV) return (await import('./devPreview')).devPreviewAnswer(prompt, opts.onText);
    return { ok: false, message: 'Claude works when the app is opened as a published Claude artifact.' };
  }
  const plan = MODEL_PLAN[opts.task];
  try {
    const r = await ai(prompt, {
      onText: opts.onText ? (e) => opts.onText!(e.text) : undefined,
      signal: opts.signal,
      model: plan.model,
      effort: plan.effort,
      modelTier: plan.tier,
      cache: false,
    });
    return { ok: true, text: r.text };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'not_granted') {
      runtime.aiState = 'unavailable';
      emit();
      return { ok: false, message: 'Claude is turned off for this page.' };
    }
    if (code === 'rate_limited') return { ok: false, message: 'Lots of requests right now. Wait a minute and try again.' };
    if ((e as { name?: string }).name === 'AbortError') return { ok: false, message: 'Stopped.' };
    return { ok: false, message: 'Claude couldn’t answer just now. Try again.' };
  }
}

// ---------------- Tavily search ----------------

export type SearchResult = { ok: true; payload: unknown } | { ok: false; message: string };

export async function tavilySearch(query: string): Promise<SearchResult> {
  if (!mcp) {
    if (import.meta.env.DEV) return (await import('./devPreview')).devPreviewSearch();
    return { ok: false, message: 'Live search needs the Tavily connector. Connect it in claude.ai, then open this page again.' };
  }
  try {
    const r = await mcp.callTool(TAVILY_SERVER, 'tavily_search', { query, max_results: 10, search_depth: 'advanced', time_range: 'month' });
    return { ok: true, payload: r.payload };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'server_not_connected') return { ok: false, message: 'Tavily isn’t connected. Connect it in claude.ai to search live.' };
    return { ok: false, message: 'Live search didn’t work just now. The list below is still up to date as of Dec 12.' };
  }
}
