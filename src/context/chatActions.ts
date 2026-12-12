/** Partes do reducer das conversas (fora do GameContext para não inflar o arquivo). */
import type { ChatJudgement } from '../types/Chat';
import type { BoardState } from '../types/Board';
import type { ClubFinance } from '../types/Finance';
import type { LiveLifeMeta } from '../types/LiveLife';
import type { Player } from '../types/Player';
import type { Team } from '../types/Team';
import {
  appendMessages,
  boardChatDelta,
  boardDecision,
  chatMessage,
  currentChats,
  hasEffectLeft,
  makePromise,
  moraleDelta,
} from '../utils/chat';
import { wageBill } from '../utils/finance';

interface ChatSlice {
  currentDate: string | null;
  season: number;
  livelife: LiveLifeMeta;
  players: Player[];
  team: Team | null;
  board: BoardState;
  finance: ClubFinance;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function today(state: ChatSlice): string {
  return (state.currentDate ?? new Date().toISOString()).slice(0, 10);
}

export function sendChatMessage(state: ChatSlice, threadId: string, text: string): Partial<ChatSlice> {
  const date = today(state);
  const chats = appendMessages(currentChats(state.livelife.chats, date), threadId, [chatMessage('me', text, date)]);
  return { livelife: { ...state.livelife, chats } };
}

export function markChatRead(state: ChatSlice, threadId: string): Partial<ChatSlice> {
  const chats = state.livelife.chats;
  if (!chats?.unread.includes(threadId)) return {};
  return { livelife: { ...state.livelife, chats: { ...chats, unread: chats.unread.filter(id => id !== threadId) } } };
}

/** Acrescenta a resposta e aplica o efeito, se ainda houver cota nesta semana. */
export function resolveChatReply(
  state: ChatSlice,
  threadId: string,
  reply: string,
  judgement: ChatJudgement,
): Partial<ChatSlice> {
  const date = today(state);
  let chats = currentChats(state.livelife.chats, date);
  let { players, team, board, finance } = state;
  const notes: string[] = [];
  const effective = hasEffectLeft(chats, threadId);
  let used = false;
  const toneKey = `${threadId}:${judgement.tone}`;
  const repeats = chats.week.tones[toneKey] ?? 0;

  const changeBoard = (delta: number, reason: string) => {
    if (!team || !delta) return;
    const value = clamp(team.boardConfidence + delta);
    team = { ...team, boardConfidence: value };
    board = { ...board, confidenceHistory: [{ date, value, reason }, ...board.confidenceHistory].slice(0, 50) };
    notes.push(`Confiança da diretoria ${signed(delta)}`);
    used = true;
  };

  if (effective && threadId.startsWith('player:')) {
    const playerId = threadId.slice('player:'.length);
    const delta = moraleDelta(judgement, repeats);
    if (delta) {
      players = players.map(p => (p.id === playerId ? { ...p, morale: clamp((p.morale ?? 70) + delta) } : p));
      notes.push(`Moral ${signed(delta)}`);
      used = true;
    }
    const open = chats.promises.some(p => p.threadId === threadId && p.status === 'open');
    if (judgement.promiseMinutes && !open) {
      chats = { ...chats, promises: [...chats.promises, makePromise(threadId, 'minutes', date, 3, 2)].slice(-30) };
      notes.push('Promessa registrada: jogar 2 dos próximos 3 jogos');
      used = true;
    }
  } else if (effective && team) {
    const decision = boardDecision(judgement.request, chats, {
      boardConfidence: team.boardConfidence,
      wageBill: wageBill(players),
      season: state.season,
    });
    if (decision) {
      used = true;
      if (!decision.approved) notes.push(`Pedido negado: ${decision.reason}`);
      else {
        notes.push(`Pedido aprovado: ${decision.reason}`);
        if (decision.amount) {
          const balance = finance.balance + decision.amount;
          finance = {
            ...finance,
            balance,
            ledger: [
              {
                id: `aporte-${Date.now()}`,
                date,
                season: state.season,
                type: 'other_in' as const,
                amount: decision.amount,
                label: 'Aporte extra da diretoria',
              },
              ...finance.ledger,
            ],
          };
          team = { ...team, budget: balance };
          chats = { ...chats, fundsSeason: state.season };
        }
        if (decision.boardDelta) changeBoard(decision.boardDelta, 'Voto de confiança');
        if (decision.promise) {
          chats = {
            ...chats,
            promises: [
              ...chats.promises,
              makePromise(threadId, 'wins', date, decision.promise.window, decision.promise.need),
            ].slice(-30),
          };
        }
      }
    } else {
      changeBoard(boardChatDelta(judgement, repeats), 'Conversa com o técnico');
    }
  }

  if (used) {
    chats = {
      ...chats,
      week: {
        ...chats.week,
        effective: chats.week.effective + 1,
        byThread: { ...chats.week.byThread, [threadId]: (chats.week.byThread[threadId] ?? 0) + 1 },
        tones: { ...chats.week.tones, [toneKey]: repeats + 1 },
      },
    };
  }

  const messages = [chatMessage('them', reply, date)];
  if (notes.length) messages.push(chatMessage('system', notes.join(' · '), date));
  chats = appendMessages(chats, threadId, messages);

  return { players, team, board, finance, livelife: { ...state.livelife, chats } };
}
