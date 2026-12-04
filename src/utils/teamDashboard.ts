/** Agregações do painel "Dados do time" — tudo derivado das partidas concluídas. */
import type { Match } from '../types/Match';
import { autoMatchNumbers, percent, statValue, type StatKey } from './matchDetailStats';
import { getMatchPlayingTime } from './playingTime';

export interface Average {
  total: number;
  /** Partidas com o dado informado. */
  games: number;
  avg: number | null;
}

function average(values: (number | undefined)[]): Average {
  const known = values.filter((v): v is number => v != null);
  const total = known.reduce((a, b) => a + b, 0);
  return { total, games: known.length, avg: known.length ? total / known.length : null };
}

export interface RecordSummary {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  /** Aproveitamento em %. */
  rate: number | null;
}

export function summarize(matches: Match[]): RecordSummary {
  const s = { games: matches.length, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 };
  for (const m of matches) {
    if (m.goalsFor > m.goalsAgainst) s.wins += 1;
    else if (m.goalsFor === m.goalsAgainst) s.draws += 1;
    else s.losses += 1;
    s.goalsFor += m.goalsFor;
    s.goalsAgainst += m.goalsAgainst;
  }
  const points = s.wins * 3 + s.draws;
  return { ...s, points, rate: percent(points, s.games * 3) };
}

export function sideAverage(matches: Match[], side: 'team' | 'opponent', key: StatKey): Average {
  return average(
    matches.map(m => (m.stats ? statValue(m.stats, side, key, autoMatchNumbers(m)) : undefined)),
  );
}

export function possessionAverage(matches: Match[]): Average {
  return average(matches.map(m => m.stats?.possession));
}

/** Pontaria e conversão considerando só partidas com finalizações informadas. */
export function shootingRates(matches: Match[]) {
  let shots = 0;
  let goals = 0;
  let pairedShots = 0;
  let onTarget = 0;
  for (const m of matches) {
    const s = m.stats?.team;
    if (s?.shots == null) continue;
    shots += s.shots;
    goals += autoMatchNumbers(m).teamShotGoals;
    if (s.shotsOnTarget != null) {
      pairedShots += s.shots;
      onTarget += s.shotsOnTarget;
    }
  }
  return { accuracy: percent(onTarget, pairedShots), conversion: percent(goals, shots) };
}

export interface OpponentSummary extends RecordSummary {
  name: string;
}

export function byOpponent(matches: Match[]): OpponentSummary[] {
  const groups = new Map<string, Match[]>();
  for (const m of matches) {
    const key = m.opponent.trim().toLocaleLowerCase('pt-BR');
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.values()].map(list => ({ name: list[0].opponent.trim(), ...summarize(list) }));
}

/** Quem mais vencemos (desempate pelo saldo). */
export function favoriteVictim(list: OpponentSummary[]): OpponentSummary | null {
  const balance = (o: OpponentSummary) => o.goalsFor - o.goalsAgainst;
  return list.filter(o => o.wins > 0).sort((a, b) => b.wins - a.wins || balance(b) - balance(a))[0] ?? null;
}

/** Quem mais nos venceu (desempate pelo saldo). */
export function nemesis(list: OpponentSummary[]): OpponentSummary | null {
  const balance = (o: OpponentSummary) => o.goalsFor - o.goalsAgainst;
  return list.filter(o => o.losses > 0).sort((a, b) => b.losses - a.losses || balance(a) - balance(b))[0] ?? null;
}

export function biggestResult(matches: Match[], kind: 'win' | 'loss'): Match | null {
  const margin = (m: Match) => (kind === 'win' ? 1 : -1) * (m.goalsFor - m.goalsAgainst);
  const goals = (m: Match) => (kind === 'win' ? m.goalsFor : m.goalsAgainst);
  return (
    matches
      .filter(m => margin(m) > 0)
      .sort((a, b) => margin(b) - margin(a) || goals(b) - goals(a) || b.date.localeCompare(a.date))[0] ?? null
  );
}

export interface RankEntry {
  id: string;
  name: string;
  value: number;
  detail?: string;
}

/** Jogadores adversários que mais marcaram contra nós (gols contra nossos ficam de fora). */
export function opponentScorers(matches: Match[]): RankEntry[] {
  const map = new Map<string, { name: string; value: number; club: string }>();
  for (const m of matches) {
    for (const g of m.opponentGoals ?? []) {
      const name = g.scorerName?.trim();
      if (!name || g.isOwnGoal) continue;
      const club = m.opponent.trim();
      const key = `${name}|${club}`.toLocaleLowerCase('pt-BR');
      const entry = map.get(key) ?? { name, value: 0, club };
      entry.value += 1;
      map.set(key, entry);
    }
  }
  return [...map.entries()]
    .map(([id, e]) => ({ id, name: e.name, value: e.value, detail: e.club }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

export interface PlayerTotals {
  id: string;
  name: string;
  matches: number;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
  motm: number;
  ratingSum: number;
  ratingCount: number;
}

export function playerTotals(matches: Match[], names: Map<string, string>): PlayerTotals[] {
  const map = new Map<string, PlayerTotals>();
  const get = (id: string, fallback?: string) => {
    let t = map.get(id);
    if (!t) {
      t = {
        id, name: names.get(id) ?? fallback ?? '', matches: 0, goals: 0, assists: 0,
        yellow: 0, red: 0, motm: 0, ratingSum: 0, ratingCount: 0,
      };
      map.set(id, t);
    }
    if (!t.name && fallback) t.name = fallback;
    return t;
  };
  for (const m of matches) {
    for (const id of getMatchPlayingTime(m).keys()) get(id).matches += 1;
    for (const g of m.goals) if (g.playerId && !g.isOwnGoal) get(g.playerId, g.playerName).goals += 1;
    for (const a of m.assists) if (a.playerId) get(a.playerId, a.playerName).assists += 1;
    for (const c of m.cards) if (c.playerId) get(c.playerId, c.playerName)[c.type] += 1;
    for (const r of m.playerRatings ?? []) {
      if (r.rating == null) continue;
      const t = get(r.playerId);
      t.ratingSum += r.rating;
      t.ratingCount += 1;
    }
    if (m.motmPlayerId) get(m.motmPlayerId).motm += 1;
  }
  return [...map.values()].filter(t => t.name);
}

export function longestStreak(chronological: Match[], keep: (m: Match) => boolean): number {
  let best = 0;
  let run = 0;
  for (const m of chronological) {
    run = keep(m) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export const GOAL_WINDOWS = ['0–15', '16–30', '31–45', '46–60', '61–75', '76–90', '90+'];

/** Acréscimos contam na faixa do tempo-base (45+2 → 31–45; 90+3 → 90+). */
function windowIndex(minute: number, stoppage?: number): number | null {
  if (!minute) return null;
  if (minute > 90 || (minute === 90 && stoppage)) return 6;
  return Math.min(5, Math.floor((minute - 1) / 15));
}

export function goalsByWindow(matches: Match[]): { scored: number[]; conceded: number[] } {
  const scored = GOAL_WINDOWS.map(() => 0);
  const conceded = GOAL_WINDOWS.map(() => 0);
  for (const m of matches) {
    for (const g of m.goals) {
      const i = windowIndex(g.minute, g.stoppage);
      if (i != null) scored[i] += 1;
    }
    for (const g of m.opponentGoals ?? []) {
      // Entradas em branco (etapa do adversário pulada) não têm minuto real
      if (!g.scorerName?.trim()) continue;
      const i = windowIndex(g.minute.base, g.minute.stoppage);
      if (i != null) conceded[i] += 1;
    }
  }
  return { scored, conceded };
}
