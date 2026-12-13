/**
 * Pressão da torcida sobre a escalação: antes do jogo ela pede um nome que está
 * fora do time. Atender (ou não) mexe na confiança da torcida depois do resultado.
 */
import type { FanDemand } from '../types/LiveLife';
import type { Match } from '../types/Match';
import { isPlayerBlockedFromLineup, type Player } from '../types/Player';

const goals = (p: Player) => p.stats?.goals ?? 0;

/** Nota média nos últimos jogos em que o atleta foi avaliado. */
function recentRating(playerId: string, matches: Match[]): number {
  const notes = matches
    .filter(m => m.status === 'completed')
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(m => m.playerRatings?.find(r => r.playerId === playerId)?.rating ?? [])
    .slice(0, 3);
  return notes.length >= 2 ? notes.reduce((a, b) => a + b, 0) / notes.length : 0;
}

/** Quem a torcida pede, dado o time titular previsto. Sem candidato, não há pedido. */
export function pickFanDemand(
  match: Match,
  players: Player[],
  starterIds: string[],
  matches: Match[],
  gameDate: string | null,
): FanDemand {
  const base = { matchId: match.id, status: 'open' as const };
  const starters = new Set(starterIds);
  const out = players.filter(
    p =>
      !starters.has(p.id) &&
      p.status !== 'Aposentado' &&
      p.status !== 'Emprestado' &&
      !isPlayerBlockedFromLineup(p, match.competition, gameDate),
  );
  if (starters.size < 11) return { ...base, status: 'none' };

  const topGoals = Math.max(0, ...players.map(goals));
  const scorer = out.find(p => goals(p) >= 3 && goals(p) === topGoals);
  if (scorer) {
    return { ...base, playerId: scorer.id, name: scorer.name, reason: `artilheiro do time, com ${topGoals} gols` };
  }
  const young = out
    .filter(p => p.age <= 21)
    .map(p => ({ p, rating: recentRating(p.id, matches), involved: goals(p) + (p.stats?.assists ?? 0) }))
    .filter(x => x.rating >= 7 || x.involved >= 2)
    .sort((a, b) => b.involved - a.involved || b.rating - a.rating)[0];
  if (young) {
    return { ...base, playerId: young.p.id, name: young.p.name, reason: `jovem de ${young.p.age} anos em boa fase` };
  }
  return { ...base, status: 'none' };
}

export interface FanOutcome {
  attended: boolean;
  delta: number;
  reason: string;
}

export function fanOutcome(demand: FanDemand, starterIds: string[], result: string): FanOutcome {
  const attended = !!demand.playerId && starterIds.includes(demand.playerId);
  const delta = attended ? (result === 'win' ? 2 : 0) : result === 'win' ? 1 : result === 'loss' ? -3 : 0;
  const reason = attended
    ? `Pedido atendido: ${demand.name} começou jogando`
    : `A torcida pediu ${demand.name} e ficou sem resposta`;
  return { attended, delta, reason };
}
