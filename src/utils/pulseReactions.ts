/** Efeito de cada tipo de reação a um evento do Pulse. A IA só escolhe o tipo. */
export const PULSE_PRESETS = {
  support: { description: 'acolhe o atleta', moral: 4, board: 0, supporter: 0, media: 0 },
  firm: { description: 'cobra com firmeza', moral: -3, board: 2, supporter: 0, media: 0 },
  defend: { description: 'compra a briga em público', moral: 2, board: 0, supporter: 2, media: -2 },
  calm: { description: 'apazigua e dá explicações', moral: 0, board: 0, supporter: -1, media: 2 },
  ignore: { description: 'deixa passar', moral: 0, board: 0, supporter: 0, media: 0 },
} as const;

export type PulsePreset = keyof typeof PULSE_PRESETS;

export function presetSummary(preset: PulsePreset, hasAthlete: boolean): string {
  const p = PULSE_PRESETS[preset] ?? PULSE_PRESETS.ignore;
  const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
  const parts = [
    hasAthlete && p.moral ? `moral do atleta ${signed(p.moral)}` : '',
    p.board ? `diretoria ${signed(p.board)}` : '',
    p.supporter ? `torcida ${signed(p.supporter)}` : '',
    p.media ? `mídia ${signed(p.media)}` : '',
  ].filter(Boolean);
  return parts.join(' · ') || 'sem efeito';
}
