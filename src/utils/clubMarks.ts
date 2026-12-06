/** Marcas do clube calculadas das partidas registradas, sem preenchimento manual. */
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import { playerCumulativeValue } from './records';

export interface Mark {
  title: string;
  value: string;
  detail: string;
}

export interface Idol {
  id: string;
  name: string;
  value: number;
  /** Já saiu do clube. */
  former: boolean;
}

export interface Campaign {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  /** Aproveitamento em % dos pontos possíveis. */
  rate: number;
}

const played = (matches: Match[]) =>
  matches.filter(m => m.status === 'completed').sort((a, b) => a.date.localeCompare(b.date));

const day = (m: Match) => new Date(`${m.date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR');
const score = (m: Match) => `${m.goalsFor} × ${m.goalsAgainst}`;
const against = (m: Match) => `${m.opponent} · ${m.competition} · ${day(m)}`;

export function campaign(matches: Match[]): Campaign {
  const list = played(matches);
  const wins = list.filter(m => m.result === 'win').length;
  const draws = list.filter(m => m.result === 'draw').length;
  return {
    games: list.length,
    wins,
    draws,
    losses: list.length - wins - draws,
    rate: list.length ? Math.round(((wins * 3 + draws) / (list.length * 3)) * 100) : 0,
  };
}

/** Maior sequência de jogos seguidos que atendem à condição. */
function streak(list: Match[], keep: (m: Match) => boolean): { size: number; first?: Match; last?: Match } {
  let best: { size: number; first?: Match; last?: Match } = { size: 0 };
  let start = 0;
  list.forEach((m, i) => {
    if (!keep(m)) {
      start = i + 1;
    } else if (i - start + 1 > best.size) {
      best = { size: i - start + 1, first: list[start], last: m };
    }
  });
  return best;
}

export function clubMarks(matches: Match[], players: Player[]): Mark[] {
  const list = played(matches);
  const marks: Mark[] = [];
  const names = new Map(players.map(p => [p.id, p.name]));
  // Entre empatados fica o mais antigo: quem chegou primeiro à marca
  const top = <T>(items: T[], weight: (item: T) => number) =>
    items.reduce<T | undefined>((best, item) => (!best || weight(item) > weight(best) ? item : best), undefined);

  const win = top(list.filter(m => m.goalsFor > m.goalsAgainst), m => (m.goalsFor - m.goalsAgainst) * 100 + m.goalsFor);
  if (win) marks.push({ title: 'Maior goleada', value: score(win), detail: against(win) });

  const loss = top(list.filter(m => m.goalsFor < m.goalsAgainst), m => (m.goalsAgainst - m.goalsFor) * 100 + m.goalsAgainst);
  if (loss) marks.push({ title: 'Pior derrota', value: score(loss), detail: against(loss) });

  const wild = top(list, m => m.goalsFor + m.goalsAgainst);
  if (wild && wild.goalsFor + wild.goalsAgainst > 0) {
    marks.push({ title: 'Jogo com mais gols', value: score(wild), detail: against(wild) });
  }

  const runs: [string, (m: Match) => boolean][] = [
    ['Vitórias seguidas', m => m.result === 'win'],
    ['Invencibilidade', m => m.result !== 'loss'],
    ['Jogos seguidos marcando', m => m.goalsFor > 0],
    ['Jogos seguidos sem sofrer gol', m => m.goalsAgainst === 0],
  ];
  for (const [title, keep] of runs) {
    const run = streak(list, keep);
    if (run.size > 1) {
      marks.push({ title, value: `${run.size} jogos`, detail: `${day(run.first!)} a ${day(run.last!)}` });
    }
  }

  const performances = list.flatMap(m => {
    const goals = new Map<string, number>();
    for (const g of m.goals) {
      if (!g.isOwnGoal && g.playerId) goals.set(g.playerId, (goals.get(g.playerId) ?? 0) + 1);
    }
    return [...goals].map(([playerId, count]) => ({ playerId, count, match: m }));
  });
  const haul = top(performances, p => p.count);
  if (haul && haul.count > 1) {
    marks.push({
      title: 'Mais gols num jogo',
      value: `${haul.count} gols`,
      detail: `${names.get(haul.playerId) ?? 'Ex-atleta'} contra ${against(haul.match)}`,
    });
  }

  const ratings = list.flatMap(m =>
    (m.playerRatings ?? []).flatMap(r => (r.rating != null ? [{ playerId: r.playerId, rating: r.rating, match: m }] : [])),
  );
  const best = top(ratings, r => r.rating);
  if (best) {
    marks.push({
      title: 'Melhor nota',
      value: best.rating.toFixed(1).replace('.', ','),
      detail: `${names.get(best.playerId) ?? 'Ex-atleta'} contra ${against(best.match)}`,
    });
  }

  return marks;
}

/** Os maiores da história, contando quem já saiu. */
export function idols(
  players: Player[],
  former: Player[],
  matches: Match[],
  metric: 'goals' | 'assists' | 'appearances',
): Idol[] {
  const current = new Set(players.map(p => p.id));
  const everyone = [...players, ...former.filter(p => !current.has(p.id))];
  const unique = new Map(everyone.map(p => [p.id, p]));
  return [...unique.values()]
    .map(p => ({ id: p.id, name: p.name, value: playerCumulativeValue(p, metric, matches), former: !current.has(p.id) }))
    .filter(i => i.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
}
