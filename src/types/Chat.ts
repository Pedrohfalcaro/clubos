/** Conversas do técnico com jogadores e diretoria. */
export type ChatFrom = 'me' | 'them' | 'system';

export interface ChatMessage {
  id: string;
  from: ChatFrom;
  text: string;
  /** Data do jogo. */
  date: string;
}

export type ChatTone = 'supportive' | 'honest' | 'demanding' | 'dismissive' | 'aggressive' | 'neutral';

export type BoardRequest = 'none' | 'funds' | 'patience';

export interface ChatJudgement {
  tone: ChatTone;
  /** -2 (péssima) a 2 (ótima) do ponto de vista de quem recebe. */
  quality: number;
  /** O técnico prometeu minutos em campo. */
  promiseMinutes: boolean;
  request: BoardRequest;
}

export interface ChatPromise {
  id: string;
  threadId: string;
  kind: 'minutes' | 'wins' | 'raise';
  /** Salário prometido (só em 'raise'). */
  amount?: number;
  createdAt: string;
  /** Jogos observados a partir da promessa. */
  window: number;
  /** Quantos deles precisam ser cumpridos. */
  need: number;
  status: 'open' | 'kept' | 'broken' | 'cancelled';
}

/** Pedido que um jogador leva ao técnico e que espera uma decisão. */
export interface ChatDemand {
  id: string;
  playerId: string;
  /** Aumento de salário ou proposta de outro clube. */
  kind: 'raise' | 'offer';
  createdAt: string;
  season: number;
  /** Salário pedido (ou oferecido pelo outro clube). */
  amount: number;
  club?: string;
  status: 'open' | 'accepted' | 'promised' | 'denied' | 'expired';
  /** O técnico já pediu para conversar depois. */
  stalled?: boolean;
}

export type DemandChoice = 'accept' | 'promise' | 'stall' | 'deny';

export interface ChatWeek {
  start: string;
  /** Conversas que tiveram efeito nesta semana. */
  effective: number;
  byThread: Record<string, number>;
  /** Tons já usados, por conversa (repetir rende menos). */
  tones: Record<string, number>;
}

export interface ChatState {
  threads: Record<string, ChatMessage[]>;
  unread: string[];
  week: ChatWeek;
  promises: ChatPromise[];
  demands?: ChatDemand[];
  /** Última temporada em que a diretoria liberou verba extra. */
  fundsSeason?: number;
  /** Última vez que cada um puxou assunto por conta própria. */
  lastInitiative: Record<string, string>;
}
