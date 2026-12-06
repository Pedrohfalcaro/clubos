/** Mantém tabelas e chaveamentos coerentes quando o clube do usuário muda de nome. */
import type { SeasonCompetition } from '../types/Competition';
import { crestKey } from '../services/teamCrests';

interface UserRow {
  teamName: string;
  isUserTeam?: boolean;
}

/**
 * Deixa uma única linha do usuário, com o nome atual. Linhas marcadas como "seu time"
 * com outro nome são sobras de um nome antigo: viram a atual se ela ainda não existe,
 * senão saem da tabela.
 */
export function dropStaleUserRows<T extends UserRow>(
  rows: T[],
  teamName: string,
  weight: (row: T) => number,
): T[] {
  const current = crestKey(teamName);
  const stale = rows.filter(r => r.isUserTeam && crestKey(r.teamName) !== current);
  if (!stale.length) return rows;
  const hasCurrent = rows.some(r => crestKey(r.teamName) === current);
  const heir = hasCurrent ? null : stale.reduce((a, b) => (weight(b) > weight(a) ? b : a));
  return rows.flatMap(r => {
    if (r === heir) return [{ ...r, teamName }];
    return stale.includes(r) ? [] : [r];
  });
}

export function renameInCompetitions(
  comps: SeasonCompetition[],
  oldName: string,
  newName: string,
): SeasonCompetition[] {
  const old = crestKey(oldName);
  const mine = <T extends UserRow>(row: T): T =>
    crestKey(row.teamName) === old ? { ...row, teamName: newName, isUserTeam: true } : row;
  const side = (name: string) => (crestKey(name) === old ? newName : name);

  return comps.map(comp => ({
    ...comp,
    leagueTable: comp.leagueTable && dropStaleUserRows(comp.leagueTable.map(mine), newName, r => r.matches),
    standings: comp.standings && dropStaleUserRows(comp.standings.map(mine), newName, r => r.points),
    bracket: comp.bracket && {
      ...comp.bracket,
      rounds: comp.bracket.rounds.map(round => round.map(t => ({ ...t, home: side(t.home), away: side(t.away) }))),
    },
  }));
}
