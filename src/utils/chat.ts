/**
 * Regras das conversas: quanto elas mudam moral/confiança, a cota semanal de conversas
 * com efeito, as promessas e quando alguém puxa assunto. A IA só escreve e classifica;
 * todos os números saem daqui.
 */
import type {
  BoardRequest,
  ChatDemand,
  ChatJudgement,
  ChatMessage,
  ChatPromise,
  ChatState,
  ChatWeek,
  DemandChoice,
} from '../types/Chat';
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import type { PulseCategory, PulseHistoryEntry } from '../pulse/types';
import { byPersonality, temperOf } from './personality';

/** Conversas com efeito por semana de jogo (somando todo mundo) e por pessoa. */
export const WEEK_QUOTA = 6;
export const PER_PERSON_QUOTA = 2;
const MAX_MESSAGES = 40;
/** Dias que um pedido espera resposta antes de azedar. */
export const DEMAND_DAYS = 14;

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
  amount?: number,
): ChatPromise {
  const id = `p-${threadId}-${kind}-${Date.now().toString(36)}`;
  return { id, threadId, kind, createdAt: today, window, need, status: 'open', ...(amount ? { amount } : {}) };
}

/** Jogos disputados desde a promessa, dentro da janela combinada. */
function promiseGames(promise: ChatPromise, matches: Match[]): Match[] {
  return matches
    .filter(m => m.status === 'completed' && m.date.slice(0, 10) >= promise.createdAt)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, promise.window);
}

/** Quanto da promessa já foi feito (para a tela de Metas). */
export function promiseProgress(promise: ChatPromise, matches: Match[]): { done: number; games: number } {
  const games = promiseGames(promise, matches);
  const playerId = promise.threadId.replace('player:', '');
  const done = games.filter(m =>
    promise.kind === 'wins' ? m.result === 'win' : m.playerMatches?.includes(playerId),
  ).length;
  return { done, games: games.length };
}

export interface DemandOutcome {
  /** Moral antes de a personalidade entrar na conta. */
  morale: number;
  /** Novo salário, quando o técnico paga. */
  salary?: number;
  status: ChatDemand['status'];
  promise?: ChatPromise['kind'];
  note: string;
}

export function demandOutcome(demand: ChatDemand, choice: DemandChoice): DemandOutcome {
  const offer = demand.kind === 'offer';
  if (choice === 'accept') {
    return {
      morale: offer ? 5 : 6,
      salary: demand.amount,
      status: 'accepted',
      note: offer ? 'Proposta coberta' : 'Aumento concedido',
    };
  }
  if (choice === 'promise') {
    return offer
      ? { morale: 3, status: 'promised', promise: 'minutes', note: 'Promessa registrada: jogar 2 dos próximos 3 jogos' }
      : { morale: 2, status: 'promised', promise: 'raise', note: 'Promessa registrada: reajustar o salário em até 5 jogos' };
  }
  if (choice === 'stall') return { morale: -2, status: 'open', note: 'Resposta adiada' };
  return { morale: offer ? -7 : -6, status: 'denied', note: offer ? 'Proposta não coberta' : 'Aumento negado' };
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
  const games = promiseGames(promise, matches);
  if (promise.kind === 'wins') {
    const wins = games.filter(m => m.result === 'win').length;
    if (wins >= promise.need) return 'kept';
    return games.length >= promise.window ? 'broken' : 'open';
  }
  const playerId = promise.threadId.replace('player:', '');
  const player = players.find(p => p.id === playerId);
  if (!player) return 'cancelled';
  if (promise.kind === 'raise') {
    if ((player.salary ?? 0) >= (promise.amount ?? 0)) return 'kept';
    return games.length >= promise.window ? 'broken' : 'open';
  }
  const played = games.filter(m => m.playerMatches?.includes(playerId)).length;
  if (played >= promise.need) return 'kept';
  if (player.availability === 'lesionado') return 'cancelled';
  return games.length >= promise.window ? 'broken' : 'open';
}

type Reason = 'unhappy' | 'injured' | 'minutes' | 'contract' | 'raise' | 'offer';

const OPENERS: Record<Exclude<Reason, 'raise' | 'offer'>, string[]> = {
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

const money = (value: number) => `R$ ${value.toLocaleString('pt-BR')}`;

interface SquadContext {
  completed: number;
  averageOverall: number;
  averageSalary: number;
  season: number;
  demands: ChatDemand[];
}

/** Um pedido por vez no elenco, e no máximo um de cada tipo por jogador na temporada. */
function moneyReason(player: Player, ctx: SquadContext): 'raise' | 'offer' | null {
  const salary = player.salary ?? 0;
  if (salary <= 0 || ctx.completed < 4 || ctx.demands.some(d => d.status === 'open')) return null;
  const asked = (kind: ChatDemand['kind']) =>
    ctx.demands.some(d => d.playerId === player.id && d.kind === kind && d.season === ctx.season);
  const appetite = temperOf(player.personality).money;
  const played = player.stats?.matches ?? 0;
  const involved = (player.stats?.goals ?? 0) + (player.stats?.assists ?? 0);
  const inForm = played >= 6 && (involved >= played * 0.35 || player.overall >= ctx.averageOverall + 2);
  if (!asked('offer') && player.overall >= ctx.averageOverall + 3 && Math.random() < 0.03 * appetite) return 'offer';
  if (!asked('raise') && inForm && salary < ctx.averageSalary * 1.3 && Math.random() < 0.06 * appetite) return 'raise';
  return null;
}

function newDemand(player: Player, kind: ChatDemand['kind'], today: string, season: number, matches: Match[]): ChatDemand {
  const salary = player.salary ?? 0;
  const amount = Math.max(salary + 1, Math.round((salary * (kind === 'offer' ? 1.35 : 1.2)) / 100) * 100);
  const rivals = [...new Set(matches.map(m => m.opponent))];
  return {
    id: `d-${player.id}-${Date.now().toString(36)}`,
    playerId: player.id,
    kind,
    createdAt: today,
    season,
    amount,
    ...(kind === 'offer'
      ? { club: rivals[Math.floor(Math.random() * rivals.length)] ?? 'um clube de fora' }
      : {}),
    status: 'open',
  };
}

function demandOpener(demand: ChatDemand, salary: number): string {
  return demand.kind === 'offer'
    ? `Professor, chegou uma proposta: ${demand.club} me oferece ${money(demand.amount)} por mês. Quero ouvir o senhor antes de responder.`
    : `Professor, pelo que venho entregando, queria conversar sobre o salário. Hoje são ${money(salary)}; acho justo ${money(demand.amount)}.`;
}

const PULSE_OPENERS: Partial<Record<PulseCategory, string>> = {
  lesao: 'Queria que o senhor soubesse por mim como estou.',
  familia: 'É coisa de casa, mas achei melhor o senhor saber.',
  escandalo: 'Sei que o assunto correu. Queria me explicar.',
  transferencia: 'Antes que falem por mim, queria conversar.',
  imprensa: 'O senhor viu o que saiu na imprensa?',
  torcida: 'O que o senhor achou dessa história com a torcida?',
  diretoria: 'Fiquei sabendo que isso chegou na diretoria.',
};

/** Um evento do Pulse que envolve um jogador faz ele procurar o técnico. */
export function openPulseChat(
  input: ChatState | undefined,
  entry: PulseHistoryEntry | null | undefined,
  players: Player[],
  today: string,
): ChatState | undefined {
  if (!entry?.atletaId || entry.categoria === 'nenhum') return input;
  const player = players.find(p => p.id === entry.atletaId);
  if (!player || player.status === 'Aposentado' || player.status === 'Emprestado') return input;
  const threadId = playerThread(player.id);
  const opener = PULSE_OPENERS[entry.categoria] ?? 'Queria falar com o senhor sobre isso.';
  const chats = appendMessages(currentChats(input, today), threadId, [
    chatMessage('them', `Professor, sobre "${entry.titulo}": ${opener}`, today),
  ]);
  return {
    ...chats,
    unread: [...new Set([...chats.unread, threadId])],
    lastInitiative: { ...chats.lastInitiative, [player.id]: today },
  };
}

function initiativeReason(player: Player, completed: number): Exclude<Reason, 'raise' | 'offer'> | null {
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
  season: number;
}): ChatTickResult {
  let chats = currentChats(input.chats, input.today);
  const moraleByPlayer: Record<string, number> = {};
  let boardDelta = 0;

  const notify = (threadId: string, text: string, from: ChatMessage['from']) => {
    chats = appendMessages(chats, threadId, [chatMessage(from, text, input.today)]);
    chats = { ...chats, unread: [...new Set([...chats.unread, threadId])] };
  };

  const moveMorale = (playerId: string, delta: number) => {
    const player = input.players.find(p => p.id === playerId);
    moraleByPlayer[playerId] = (moraleByPlayer[playerId] ?? 0) + byPersonality(delta, player?.personality);
  };

  chats = {
    ...chats,
    promises: chats.promises.map(promise => {
      if (promise.status !== 'open') return promise;
      const status = resolvePromise(promise, input.matches, input.players);
      if (status === 'open') return promise;
      if (promise.kind !== 'wins') {
        const id = promise.threadId.replace('player:', '');
        if (status === 'kept') moveMorale(id, 5);
        if (status === 'broken') moveMorale(id, -9);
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

  // Pedidos sem resposta perdem a validade
  chats = {
    ...chats,
    demands: (chats.demands ?? []).map(demand => {
      if (demand.status !== 'open') return demand;
      const player = input.players.find(p => p.id === demand.playerId);
      const gone = !player || player.status === 'Aposentado' || player.status === 'Emprestado';
      if (gone) return { ...demand, status: 'expired' as const };
      if (dayNumber(input.today) - dayNumber(demand.createdAt) < DEMAND_DAYS) return demand;
      moveMorale(demand.playerId, -6);
      return { ...demand, status: 'expired' as const };
    }),
  };
  for (const demand of chats.demands ?? []) {
    const before = input.chats?.demands?.find(d => d.id === demand.id);
    if (before?.status === 'open' && demand.status === 'expired' && moraleByPlayer[demand.playerId]) {
      notify(playerThread(demand.playerId), 'O pedido ficou sem resposta. A relação sentiu.', 'system');
    }
  }

  // Alguém puxa assunto (no máximo 3 conversas esperando resposta)
  const completed = input.matches.filter(m => m.status === 'completed').length;
  if (chats.unread.length < 3 && Math.random() < 0.2) {
    const squad = input.players.filter(p => p.status !== 'Aposentado' && p.status !== 'Emprestado');
    const average = (value: (p: Player) => number) =>
      squad.reduce((sum, p) => sum + value(p), 0) / Math.max(1, squad.length);
    const ctx: SquadContext = {
      completed,
      averageOverall: average(p => p.overall),
      averageSalary: average(p => p.salary ?? 0),
      season: input.season,
      demands: chats.demands ?? [],
    };
    const candidates = squad.flatMap(player => {
      const last = chats.lastInitiative[player.id];
      if (last && dayNumber(input.today) - dayNumber(last) < 14) return [];
      const reason: Reason | null = moneyReason(player, ctx) ?? initiativeReason(player, completed);
      return reason ? [{ player, reason, weight: temperOf(player.personality).initiative }] : [];
    });
    if (candidates.length) {
      // Quem é mais expansivo aparece mais; dinheiro na mesa passa na frente
      const urgent = candidates.filter(c => c.reason === 'raise' || c.reason === 'offer');
      const pool = urgent.length ? urgent : candidates;
      let ticket = Math.random() * pool.reduce((sum, c) => sum + c.weight, 0);
      const { player, reason } = pool.find(c => (ticket -= c.weight) <= 0) ?? pool[0];
      if (reason === 'raise' || reason === 'offer') {
        const demand = newDemand(player, reason, input.today, input.season, input.matches);
        chats = { ...chats, demands: [...(chats.demands ?? []), demand].slice(-30) };
        notify(playerThread(player.id), demandOpener(demand, player.salary ?? 0), 'them');
      } else {
        const lines = OPENERS[reason];
        notify(playerThread(player.id), lines[Math.floor(Math.random() * lines.length)], 'them');
      }
      chats = { ...chats, lastInitiative: { ...chats.lastInitiative, [player.id]: input.today } };
    }
  }

  return { chats, moraleByPlayer, boardDelta };
}
