/**
 * Regras das conversas: quanto elas mudam moral/confiança, a cota semanal de conversas
 * com efeito, as promessas e quando alguém puxa assunto. A IA só escreve e classifica;
 * todos os números saem daqui.
 */
import type {
  BoardRequest,
  ChatJudgement,
  ChatMessage,
  ChatPromise,
  ChatState,
  ChatWeek,
} from '../types/Chat';
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';

/** Conversas com efeito por semana de jogo (somando todo mundo) e por pessoa. */
export const WEEK_QUOTA = 6;
export const PER_PERSON_QUOTA = 2;
const MAX_MESSAGES = 40;

export const BOARD_THREADS = [
  { id: 'board:president', name: 'Presidente', role: 'presidente do clube, preocupado com resultados e imagem' },
  { id: 'board:director', name: 'Diretor de futebol', role: 'diretor de futebol, pragmático, cuida do elenco e das contratações' },
  { id: 'board:finance', name: 'Diretor financeiro', role: 'diretor financeiro, cauteloso, obcecado com o caixa e a folha' },
] as const;

export const playerThread = (playerId: string) => `player:${playerId}`;

function dayNumber(iso: string): number {
  return Math.floor(new Date(`${iso.slice(0, 10)}T12:00:00`).getTime() / 86_400_000);
}

function freshWeek(today: string): ChatWeek {
  return { start: today, effective: 0, byThread: {}, tones: {} };
}

export function emptyChats(today: string): ChatState {
  return { threads: {}, unread: [], week: freshWeek(today), promises: [], lastInitiative: {} };
}

export function currentChats(chats: ChatState | undefined, today: string): ChatState {
  const base = chats ?? emptyChats(today);
  const elapsed = dayNumber(today) - dayNumber(base.week.start);
  return elapsed >= 7 || elapsed < 0 ? { ...base, week: freshWeek(today) } : base;
}

export function hasEffectLeft(chats: ChatState, threadId: string): boolean {
  return chats.week.effective < WEEK_QUOTA && (chats.week.byThread[threadId] ?? 0) < PER_PERSON_QUOTA;
}

let counter = 0;
export function chatMessage(from: ChatMessage['from'], text: string, date: string): ChatMessage {
  counter += 1;
  return { id: `m-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 5)}`, from, text, date };
}

export function appendMessages(chats: ChatState, threadId: string, messages: ChatMessage[]): ChatState {
  const list = [...(chats.threads[threadId] ?? []), ...messages].slice(-MAX_MESSAGES);
  return { ...chats, threads: { ...chats.threads, [threadId]: list } };
}

/** Moral que uma conversa dá ao jogador: de -6 a +6, rendendo menos quando repete o tom. */
export function moraleDelta(judgement: ChatJudgement, repeats: number): number {
  const base = Math.max(-2, Math.min(2, Math.round(judgement.quality))) * 3;
  if (base <= 0) return base;
  return Math.floor(base / (repeats + 1));
}

/** Confiança da diretoria numa conversa sem pedido: de -4 a +3. */
export function boardChatDelta(judgement: ChatJudgement, repeats: number): number {
  const q = Math.max(-2, Math.min(2, Math.round(judgement.quality)));
  if (q <= 0) return q * 2;
  return Math.floor((q + 1) / (repeats + 1));
}

export interface BoardContext {
  boardConfidence: number;
  wageBill: number;
  season: number;
}

export interface BoardDecision {
  approved: boolean;
  reason: string;
  amount?: number;
  boardDelta?: number;
  promise?: { window: number; need: number };
}

/** A diretoria decide antes de a IA falar, para a resposta nunca prometer o que o jogo não dá. */
export function boardDecision(request: BoardRequest, chats: ChatState, ctx: BoardContext): BoardDecision | null {
  if (request === 'none') return null;
  const pending = chats.promises.some(p => p.kind === 'wins' && p.status === 'open');
  if (pending) {
    return { approved: false, reason: 'já existe uma meta de vitórias combinada que ainda não foi cumprida' };
  }
  if (request === 'funds') {
    if (chats.fundsSeason === ctx.season) return { approved: false, reason: 'a verba extra desta temporada já foi liberada' };
    if (ctx.boardConfidence < 65) return { approved: false, reason: 'a confiança atual não justifica um aporte' };
    if (ctx.wageBill <= 0) return { approved: false, reason: 'não há folha salarial registrada para calcular o aporte' };
    return {
      approved: true,
      reason: 'aporte equivalente a um mês de folha, com meta de 3 vitórias nos próximos 5 jogos',
      amount: Math.round(ctx.wageBill),
      promise: { window: 5, need: 3 },
    };
  }
  if (ctx.boardConfidence < 20) return { approved: false, reason: 'a situação está no limite e não há mais prazo' };
  return {
    approved: true,
    reason: 'voto de confiança, com meta de 2 vitórias nos próximos 5 jogos',
    boardDelta: 4,
    promise: { window: 5, need: 2 },
  };
}

export function makePromise(
  threadId: string,
  kind: ChatPromise['kind'],
  today: string,
  window: number,
  need: number,
): ChatPromise {
  return { id: `p-${threadId}-${Date.now().toString(36)}`, threadId, kind, createdAt: today, window, need, status: 'open' };
}

export interface ChatTickResult {
  chats: ChatState;
  moraleByPlayer: Record<string, number>;
  boardDelta: number;
}

function resolvePromise(
  promise: ChatPromise,
  matches: Match[],
  players: Player[],
): 'open' | 'kept' | 'broken' | 'cancelled' {
  const games = matches
    .filter(m => m.status === 'completed' && m.date.slice(0, 10) >= promise.createdAt)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, promise.window);
  if (promise.kind === 'wins') {
    const wins = games.filter(m => m.result === 'win').length;
    if (wins >= promise.need) return 'kept';
    return games.length >= promise.window ? 'broken' : 'open';
  }
  const playerId = promise.threadId.replace('player:', '');
  const player = players.find(p => p.id === playerId);
  if (!player) return 'cancelled';
  const played = games.filter(m => m.playerMatches?.includes(playerId)).length;
  if (played >= promise.need) return 'kept';
  if (player.availability === 'lesionado') return 'cancelled';
  return games.length >= promise.window ? 'broken' : 'open';
}

type Reason = 'unhappy' | 'injured' | 'minutes' | 'contract';

const OPENERS: Record<Reason, string[]> = {
  unhappy: [
    'Professor, posso falar um minuto? Não estou bem com as coisas por aqui.',
    'Preciso ser sincero com o senhor: ando desanimado.',
  ],
  injured: [
    'Professor, o departamento médico não para de me dar trabalho. Só queria saber se o senhor ainda conta comigo.',
    'Está difícil ficar fora. Como o senhor está vendo minha volta?',
  ],
  minutes: [
    'Professor, eu treino forte e não jogo. O que está faltando?',
    'Queria entender meu espaço no time. Estou ficando para trás.',
  ],
  contract: [
    'Meu contrato está acabando, professor. O clube pensa em renovar comigo?',
    'Meu empresário anda perguntando sobre o meu futuro aqui. O que o senhor acha?',
  ],
};

function initiativeReason(player: Player, completed: number): Reason | null {
  if ((player.morale ?? 70) < 45) return 'unhappy';
  if (player.availability === 'lesionado' && (player.injuryDaysRemaining ?? 0) >= 14) return 'injured';
  if (completed >= 5 && (player.stats?.matches ?? 0) === 0 && player.overall >= 70) return 'minutes';
  if (player.contractYearsLeft === 1 && Math.random() < 0.15) return 'contract';
  return null;
}

/** Roda ao avançar o dia: cobra promessas e, às vezes, alguém puxa assunto. */
export function tickChats(input: {
  chats: ChatState | undefined;
  today: string;
  matches: Match[];
  players: Player[];
}): ChatTickResult {
  let chats = currentChats(input.chats, input.today);
  const moraleByPlayer: Record<string, number> = {};
  let boardDelta = 0;

  const notify = (threadId: string, text: string, from: ChatMessage['from']) => {
    chats = appendMessages(chats, threadId, [chatMessage(from, text, input.today)]);
    chats = { ...chats, unread: [...new Set([...chats.unread, threadId])] };
  };

  chats = {
    ...chats,
    promises: chats.promises.map(promise => {
      if (promise.status !== 'open') return promise;
      const status = resolvePromise(promise, input.matches, input.players);
      if (status === 'open') return promise;
      if (promise.kind === 'minutes') {
        const id = promise.threadId.replace('player:', '');
        if (status === 'kept') moraleByPlayer[id] = (moraleByPlayer[id] ?? 0) + 5;
        if (status === 'broken') moraleByPlayer[id] = (moraleByPlayer[id] ?? 0) - 9;
      } else {
        if (status === 'kept') boardDelta += 5;
        if (status === 'broken') boardDelta -= 8;
      }
      return { ...promise, status };
    }),
  };
  // Avisos depois do map, para não perder as mensagens ao recriar a lista
  for (const promise of chats.promises) {
    const before = input.chats?.promises.find(p => p.id === promise.id);
    if (before?.status !== 'open' || promise.status === 'open') continue;
    if (promise.status === 'kept') notify(promise.threadId, 'Promessa cumprida. Isso contou a seu favor.', 'system');
    if (promise.status === 'broken') notify(promise.threadId, 'Promessa não cumprida. A relação sentiu.', 'system');
  }

  // Alguém puxa assunto (no máximo 3 conversas esperando resposta)
  const completed = input.matches.filter(m => m.status === 'completed').length;
  if (chats.unread.length < 3 && Math.random() < 0.2) {
    const candidates = input.players.flatMap(player => {
      if (player.status === 'Aposentado' || player.status === 'Emprestado') return [];
      const last = chats.lastInitiative[player.id];
      if (last && dayNumber(input.today) - dayNumber(last) < 14) return [];
      const reason = initiativeReason(player, completed);
      return reason ? [{ player, reason }] : [];
    });
    if (candidates.length) {
      const { player, reason } = candidates[Math.floor(Math.random() * candidates.length)];
      const lines = OPENERS[reason];
      notify(playerThread(player.id), lines[Math.floor(Math.random() * lines.length)], 'them');
      chats = { ...chats, lastInitiative: { ...chats.lastInitiative, [player.id]: input.today } };
    }
  }

  return { chats, moraleByPlayer, boardDelta };
}
