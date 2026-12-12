import type { LiveLifeMeta } from '../types/LiveLife';
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import type { RecapPending, RecapResult, WeekSnapshot, WeeklyRecap } from '../types/Recap';
import type { SocialPost } from '../types/Social';
import type { ActiveStoryArc } from '../types/StoryArc';
import type { Team } from '../types/Team';

export const RECAP_DAYS = 7;
const KEEP = 12;

function dayNumber(iso: string): number {
  return Math.floor(new Date(`${iso.slice(0, 10)}T12:00:00`).getTime() / 86_400_000);
}

function avgMorale(players: Player[]): number {
  const active = players.filter(p => p.status !== 'Aposentado');
  if (!active.length) return 70;
  return Math.round(active.reduce((s, p) => s + (p.morale ?? 70), 0) / active.length);
}

function snapshot(date: string, players: Player[], balance: number, team: Team | null): WeekSnapshot {
  return {
    date,
    morale: avgMorale(players),
    balance,
    board: team?.boardConfidence ?? 50,
    supporter: team?.supporterConfidence ?? 50,
    media: team?.mediaConfidence ?? 50,
  };
}

function pluralize(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function formatDay(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
}

function buildPending(input: {
  weekMatches: Match[];
  allMatches: Match[];
  today: string;
  players: Player[];
  postDoneIds: string[];
  arc?: ActiveStoryArc | null;
  unreadChats: number;
}): RecapPending[] {
  const out: RecapPending[] = [];
  const lastUndone = [...input.weekMatches]
    .reverse()
    .find(m => !input.postDoneIds.includes(m.id));
  if (lastUndone) {
    out.push({
      label: `Coletiva pós-jogo contra ${lastUndone.opponent}`,
      to: `/press-conference?ctx=post&matchId=${lastUndone.id}`,
    });
  }
  if (input.arc?.pendingPress) {
    out.push({ label: `Coletiva sugerida: ${input.arc.title}`, to: '/press-conference?ctx=arc' });
  }
  if (input.unreadChats > 0) {
    out.push({
      label: pluralize(input.unreadChats, 'conversa esperando resposta', 'conversas esperando resposta'),
      to: '/conversas',
    });
  }
  const injured = input.players.filter(p => p.availability === 'lesionado' && (p.injuryDaysRemaining ?? 0) > 0);
  if (injured.length) {
    out.push({
      label: `${pluralize(injured.length, 'lesionado', 'lesionados')}: ${injured
        .slice(0, 3)
        .map(p => p.name)
        .join(', ')}${injured.length > 3 ? '…' : ''}`,
      to: '/squad',
    });
  }
  const next = input.allMatches
    .filter(m => m.status === 'scheduled' && m.date.slice(0, 10) >= input.today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (next) {
    out.push({ label: `Próximo jogo: ${next.opponent} em ${formatDay(next.date)}`, to: '/matches' });
  }
  return out;
}

function templateLead(results: RecapResult[], moraleDelta: number, balanceDelta: number): string {
  if (!results.length) {
    return `Semana sem jogos. A moral do grupo ${moraleDelta === 0 ? 'ficou estável' : moraleDelta > 0 ? `subiu ${moraleDelta}` : `caiu ${-moraleDelta}`} e o caixa ${balanceDelta >= 0 ? 'fechou no azul' : 'fechou no vermelho'}.`;
  }
  const w = results.filter(r => r.result === 'win').length;
  const d = results.filter(r => r.result === 'draw').length;
  const l = results.filter(r => r.result === 'loss').length;
  const gf = results.reduce((s, r) => s + r.goalsFor, 0);
  const ga = results.reduce((s, r) => s + r.goalsAgainst, 0);
  const tone = l === 0 && w > 0 ? 'Semana positiva' : w === 0 ? 'Semana difícil' : 'Semana mista';
  return `${tone}: ${pluralize(results.length, 'jogo', 'jogos')}, ${w}V ${d}E ${l}D, ${gf} gols marcados e ${ga} sofridos. A moral do grupo ${moraleDelta === 0 ? 'ficou estável' : moraleDelta > 0 ? `subiu ${moraleDelta}` : `caiu ${-moraleDelta}`}.`;
}

/**
 * Abre a semana (primeira vez) ou fecha o recap quando passaram 7 dias de jogo.
 * Devolve o `livelife` atualizado; nada é gerado por IA aqui.
 */
export function tickWeeklyRecap(input: {
  livelife: LiveLifeMeta;
  today: string;
  matches: Match[];
  players: Player[];
  balance: number;
  team: Team | null;
  posts: SocialPost[];
  arc?: ActiveStoryArc | null;
}): LiveLifeMeta {
  const { livelife, today } = input;
  const snap = livelife.weekSnapshot;
  if (!snap) return { ...livelife, weekSnapshot: snapshot(today, input.players, input.balance, input.team) };
  if (dayNumber(today) - dayNumber(snap.date) < RECAP_DAYS) return livelife;

  const weekMatches = input.matches
    .filter(m => m.status === 'completed' && m.result && m.date.slice(0, 10) > snap.date && m.date.slice(0, 10) <= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const results: RecapResult[] = weekMatches.map(m => ({
    date: m.date.slice(0, 10),
    opponent: m.opponent,
    competition: m.competition,
    goalsFor: m.goalsFor,
    goalsAgainst: m.goalsAgainst,
    result: m.result!,
  }));
  const now = snapshot(today, input.players, input.balance, input.team);
  const moraleDelta = now.morale - snap.morale;
  const balanceDelta = now.balance - snap.balance;
  const headlines = input.posts
    .filter(p => p.type === 'headline' && p.date.slice(0, 10) > snap.date && p.date.slice(0, 10) <= today)
    .slice(0, 4)
    .map(p => p.content);

  const recap: WeeklyRecap = {
    id: `recap-${today}`,
    from: snap.date,
    to: today,
    results,
    moraleDelta,
    moraleNow: now.morale,
    balanceDelta,
    balanceNow: now.balance,
    boardDelta: now.board - snap.board,
    supporterDelta: now.supporter - snap.supporter,
    mediaDelta: now.media - snap.media,
    headlines,
    arcTitle: input.arc?.title,
    pending: buildPending({
      weekMatches,
      allMatches: input.matches,
      today,
      players: input.players,
      postDoneIds: livelife.pressPostDoneMatchIds ?? [],
      arc: input.arc,
      unreadChats: livelife.chats?.unread.length ?? 0,
    }),
    lead: templateLead(results, moraleDelta, balanceDelta),
    aiWritten: false,
  };
  return {
    ...livelife,
    weekSnapshot: now,
    recaps: [recap, ...(livelife.recaps ?? []).filter(r => r.id !== recap.id)].slice(0, KEEP),
  };
}
