/** "Semana no clube": resumo de 7 dias de jogo. */
export interface RecapResult {
  date: string;
  opponent: string;
  competition: string;
  goalsFor: number;
  goalsAgainst: number;
  result: 'win' | 'draw' | 'loss';
}

export interface RecapPending {
  label: string;
  /** Rota do app que resolve a pendência. */
  to: string;
}

export interface WeeklyRecap {
  id: string;
  from: string;
  to: string;
  results: RecapResult[];
  moraleDelta: number;
  moraleNow: number;
  balanceDelta: number;
  balanceNow: number;
  boardDelta: number;
  supporterDelta: number;
  mediaDelta: number;
  headlines: string[];
  arcTitle?: string;
  pending: RecapPending[];
  lead: string;
  highlight?: string;
  focus?: string[];
  /** false = texto montado pelo jogo; true = reescrito pela IA. */
  aiWritten: boolean;
}

/** Foto do clube no começo da semana, para medir o que mudou. */
export interface WeekSnapshot {
  date: string;
  morale: number;
  balance: number;
  board: number;
  supporter: number;
  media: number;
}
