/**
 * Configuração da IA. Fica só no localStorage deste navegador: a chave da API
 * não entra no estado do jogo nem no save da nuvem.
 */
const STORAGE_KEY = 'clubos.ai';

export const AI_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', hint: 'melhor texto · cerca de US$ 0,06 por jogo' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', hint: 'equilibrado · cerca de US$ 0,03 por jogo' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', hint: 'mais barato · menos de US$ 0,01 por jogo' },
] as const;

export type AiModel = (typeof AI_MODELS)[number]['id'];

export interface AiSettings {
  apiKey: string;
  model: AiModel;
  enabled: boolean;
}

const DEFAULTS: AiSettings = { apiKey: '', model: 'claude-opus-5-5', enabled: true };

export function loadAiSettings(): AiSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<AiSettings>;
    return {
      apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : DEFAULTS.apiKey,
      model: AI_MODELS.some(m => m.id === raw.model) ? raw.model! : DEFAULTS.model,
      enabled: raw.enabled ?? DEFAULTS.enabled,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveAiSettings(settings: AiSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function isAiOn(settings = loadAiSettings()): boolean {
  return settings.enabled && settings.apiKey.trim().length > 0;
}
