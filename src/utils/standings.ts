/** Tabela rápida: só ordem (simples) ou ordem e pontos (completa). */
import type { SeasonCompetition, StandingRow } from '../types/Competition';
import type { Match } from '../types/Match';
import { crestKey } from '../services/teamCrests';
import { rowPoints, sortLeagueTable } from './competitionEngine';
import { dropStaleUserRows } from './teamRename';
import { uid } from './matchEvents';

const key = (name: string) => name.trim().toLowerCase();

/** Parte da tabela salva e acrescenta adversários que ainda não estão nela. */
export function buildStandings(
  comp: SeasonCompetition,
  userTeam: string,
  matches: Match[],
  season: number,
): StandingRow[] {
  const base: StandingRow[] = comp.standings?.length
    ? comp.standings
    : sortLeagueTable(comp.leagueTable ?? []).map(row => ({
        id: row.id,
        teamName: row.teamName,
        points: rowPoints(row),
        isUserTeam: row.isUserTeam,
      }));
  const rows = [...dropStaleUserRows(base, userTeam, r => r.points)];
  const known = new Set(rows.map(r => key(r.teamName)));
  const add = (teamName: string, isUserTeam?: boolean) => {
    if (!teamName.trim() || known.has(key(teamName))) return;
    known.add(key(teamName));
    rows.push({ id: uid(), teamName: teamName.trim(), points: 0, isUserTeam });
  };
  add(userTeam, true);
  for (const m of matches) {
    if (m.competition === comp.name && m.status === 'completed' && (m.season == null || m.season === season)) {
      if (!comp.removedTeams?.includes(crestKey(m.opponent))) add(m.opponent);
    }
  }
  return rows;
}

/** Ordena por pontos mantendo a ordem manual entre os empatados. */
export function sortByPoints(rows: StandingRow[]): StandingRow[] {
  return [...rows].sort((a, b) => b.points - a.points);
}

export function moveRow(rows: StandingRow[], from: number, to: number): StandingRow[] {
  if (to < 0 || to >= rows.length || from === to) return rows;
  const next = [...rows];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row);
  return next;
}

export function userPosition(rows: StandingRow[], userTeam: string): number | null {
  const index = rows.findIndex(r => r.isUserTeam || key(r.teamName) === key(userTeam));
  return index < 0 ? null : index + 1;
}
