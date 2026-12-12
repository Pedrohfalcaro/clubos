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
  kind: 'minutes' | 'wins';
  createdAt: string;
  /** Jogos observados a partir da promessa. */
  window: number;
  /** Quantos deles precisam ser cumpridos. */
  need: number;
  status: 'open' | 'kept' | 'broken' | 'cancelled';
}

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
  /** Última temporada em que a diretoria liberou verba extra. */
  fundsSeason?: number;
  /** Última vez que cada um puxou assunto por conta própria. */
  lastInitiative: Record<string, string>;
}
