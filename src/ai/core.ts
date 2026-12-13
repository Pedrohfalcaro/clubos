/**
 * Orquestrador da IA: todas as chamadas ao Claude passam por aqui.
 * Escolhe o modelo pela tarefa, limita chamadas simultâneas, guarda cache e
 * contabiliza o uso (chamadas e tokens) para a tela /ia.
 */
import type { AiSettings } from './aiSettings';

export type AiTask =
  | 'press' // pacote da partida e coletivas
  | 'judge' // leitura da resposta do técnico
  | 'comments' // comentários e manchetes curtas
  | 'reply' // réplicas em comentários
  | 'lineup' // repercussão da escalação
  | 'chat' // conversa com jogador/diretoria
  | 'chatRp' // conversa além da cota semanal (sem efeito)
  | 'pulse' // cenário dos eventos do Pulse
  | 'morale' // ajuste de moral pós-jogo
  | 'arc' // arcos narrativos gerados
  | 'recap' // semana no clube
  | 'chronicle'; // crônica da carreira

/** `main` usa o modelo escolhido pelo usuário; `light` sempre o Haiku. */
const TASK_TIER: Record<AiTask, 'main' | 'light'> = {
  press: 'main',
  judge: 'main',
  comments: 'light',
  reply: 'light',
  lineup: 'light',
  chat: 'main',
  chatRp: 'light',
  pulse: 'main',
  morale: 'main',
  arc: 'main',
  recap: 'main',
  chronicle: 'main',
};

export const TASK_LABEL: Record<AiTask, string> = {
  press: 'Coletivas e manchetes da partida',
  judge: 'Respostas na coletiva',
  comments: 'Comentários e posts',
  reply: 'Respostas em comentários',
  lineup: 'Repercussão da escalação',
  chat: 'Conversas',
  chatRp: 'Conversas sem efeito (resenha)',
  pulse: 'Pulse',
  morale: 'Moral pós-jogo',
  arc: 'Arcos narrativos',
  recap: 'Semana no clube',
  chronicle: 'Crônica da carreira',
};

const HAIKU = 'claude-haiku-5-5';
const MAX_PARALLEL = 3;
const USAGE_KEY = 'clubos.ai.usage';
const CACHE_KEY = 'clubos.ai.cache';
const CACHE_LIMIT = 40;

export function modelFor(task: AiTask, settings: AiSettings): string {
  return TASK_TIER[task] === 'light' ? HAIKU : settings.model;
}

/* ---------- uso ---------- */

export interface TaskUsage {
  calls: number;
  inputTokens: number;
  outputTokens: number;
}

export type UsageReport = Partial<Record<AiTask, TaskUsage>>;

export function loadUsage(): UsageReport {
  try {
    return JSON.parse(localStorage.getItem(USAGE_KEY) ?? '{}') as UsageReport;
  } catch {
    return {};
  }
}

export function resetUsage() {
  localStorage.removeItem(USAGE_KEY);
}

function addUsage(task: AiTask, input: number, output: number) {
  try {
    const all = loadUsage();
    const cur = all[task] ?? { calls: 0, inputTokens: 0, outputTokens: 0 };
    all[task] = {
      calls: cur.calls + 1,
      inputTokens: cur.inputTokens + input,
      outputTokens: cur.outputTokens + output,
    };
    localStorage.setItem(USAGE_KEY, JSON.stringify(all));
  } catch {
    /* contador é só informativo */
  }
}

/* ---------- fila ---------- */

let running = 0;
const waiting: (() => void)[] = [];

async function slot<T>(job: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>(resolve => waiting.push(resolve));
  running += 1;
  try {
    return await job();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
}

/* ---------- cache ---------- */

const inflight = new Map<string, Promise<unknown>>();

function readCache(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}

function writeCache(key: string, value: unknown) {
  try {
    const all = readCache();
    delete all[key];
    all[key] = value;
    const keys = Object.keys(all);
    for (const old of keys.slice(0, Math.max(0, keys.length - CACHE_LIMIT))) delete all[old];
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    /* sem espaço: segue sem cache */
  }
}

/** Resultado já gerado para esta chave (para não gerar nem cobrar de novo). */
export function cachedResult<T>(key: string): T | undefined {
  return readCache()[key] as T | undefined;
}

/* ---------- chamada ---------- */

export interface AskInput {
  task: AiTask;
  settings: AiSettings;
  prompt: string;
  schema: Record<string, unknown>;
  system: string;
  /** Com `cacheKey`, a mesma pergunta não é refeita (nem em paralelo). */
  cacheKey?: string;
  maxTokens?: number;
}

async function call<T>(input: AskInput): Promise<T> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // Chave do próprio usuário, guardada só no navegador dele
  const client = new Anthropic({ apiKey: input.settings.apiKey.trim(), dangerouslyAllowBrowser: true });
  const model = modelFor(input.task, input.settings);
  const request = {
    model,
    max_tokens: input.maxTokens ?? 16000,
    system: input.system,
    messages: [{ role: 'user' as const, content: input.prompt }],
    output_config: {
      effort: 'low' as const,
      format: { type: 'json_schema' as const, schema: input.schema },
    },
  };
  // O Haiku não tem fallback no servidor; nos outros, uma recusa é refeita por outro modelo
  const response =
    model === HAIKU
      ? await client.messages.create(request)
      : await client.beta.messages.create({
          ...request,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        });

  addUsage(input.task, response.usage?.input_tokens ?? 0, response.usage?.output_tokens ?? 0);

  if (response.stop_reason === 'refusal') throw new Error('A IA se recusou a escrever sobre isto.');
  if (response.stop_reason === 'max_tokens') throw new Error('A resposta da IA veio cortada. Tente de novo.');

  const blocks: { type: string; text?: string }[] = response.content;
  const from = blocks.map(b => b.type).lastIndexOf('fallback') + 1;
  const json = blocks.slice(from).map(b => (b.type === 'text' ? b.text : '')).join('');
  return JSON.parse(json) as T;
}

export async function askAi<T>(input: AskInput): Promise<T> {
  const key = input.cacheKey;
  if (key) {
    const hit = cachedResult<T>(key);
    if (hit !== undefined) return hit;
    const running = inflight.get(key);
    if (running) return running as Promise<T>;
  }
  const request = slot(() => call<T>(input)).then(result => {
    if (key) writeCache(key, result);
    return result;
  });
  if (key) {
    inflight.set(key, request);
    // Falha não fica em cache, para permitir tentar de novo
    request.then(
      () => inflight.delete(key),
      () => inflight.delete(key),
    );
  }
  return request;
}

/* ---------- schema ---------- */

export const text = { type: 'string' } as const;

export function object(properties: Record<string, unknown>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

export const list = (items: unknown) => ({ type: 'array', items });
