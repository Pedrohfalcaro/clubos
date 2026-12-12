/**
 * Configuração da IA. Fica só no localStorage deste navegador: a chave da API
 * não entra no estado do jogo nem no save da nuvem.
 */
const STORAGE_KEY = 'clubos.ai';

/**
 * Modelo principal: usado nos textos longos (coletiva, recap, crônica).
 * Os textos curtos (comentários, réplicas, manchete da escalação) sempre usam o Haiku.
 */
export const AI_MODELS = [
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', hint: 'equilibrado · recomendado' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', hint: 'mais barato · textos mais simples' },
] as const;

export type AiModel = (typeof AI_MODELS)[number]['id'];

export interface AiSettings {
  apiKey: string;
  model: AiModel;
  enabled: boolean;
}

const DEFAULTS: AiSettings = { apiKey: '', model: 'claude-sonnet-5-5', enabled: true };

export function loadAiSettings(): AiSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<AiSettings>;
    return {
      apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : DEFAULTS.apiKey,
      // Quem tinha o Opus selecionado passa para o Sonnet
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
