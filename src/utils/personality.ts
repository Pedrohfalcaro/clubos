/** Como a personalidade do jogador mexe nos números das conversas. */

interface Temper {
  /** Multiplica o que sobe a moral. */
  gain: number;
  /** Multiplica o que derruba. */
  loss: number;
  /** Vontade de puxar assunto. */
  initiative: number;
  /** Vontade de pedir aumento ou ouvir proposta. */
  money: number;
  hint: string;
}

const NEUTRAL: Temper = { gain: 1, loss: 1, initiative: 1, money: 1, hint: '' };

const TEMPERS: Record<string, Temper> = {
  'Líder': { gain: 1, loss: 0.75, initiative: 1, money: 1, hint: 'aguenta bem uma negativa' },
  Veterano: { gain: 0.75, loss: 0.75, initiative: 1, money: 0.75, hint: 'oscila pouco' },
  Promessa: { gain: 1.25, loss: 1.25, initiative: 1, money: 0.75, hint: 'sente tudo um pouco mais' },
  Temperamental: { gain: 1.25, loss: 1.5, initiative: 1.5, money: 1.25, hint: 'sente demais negativas e cobranças' },
  Vaidoso: { gain: 1.5, loss: 1.25, initiative: 1.25, money: 1.5, hint: 'adora elogio e não gosta de ser contrariado' },
  Ambicioso: { gain: 1, loss: 1.25, initiative: 1.25, money: 2, hint: 'cobra espaço e salário' },
  Reservado: { gain: 0.75, loss: 0.75, initiative: 0.5, money: 0.75, hint: 'reage pouco e raramente procura' },
  Disciplinado: { gain: 1, loss: 0.75, initiative: 0.75, money: 1, hint: 'lida bem com cobrança' },
};

export function temperOf(personality?: string): Temper {
  return (personality && TEMPERS[personality]) || NEUTRAL;
}

/** Aplica a personalidade sem deixar um efeito existente virar zero. */
export function byPersonality(delta: number, personality?: string): number {
  if (!delta) return 0;
  const temper = temperOf(personality);
  const size = Math.max(1, Math.round(Math.abs(delta) * (delta > 0 ? temper.gain : temper.loss)));
  return delta > 0 ? size : -size;
}
