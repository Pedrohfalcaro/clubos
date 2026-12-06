/** Confrontos de mata-mata a partir das partidas registradas. */
import type { SeasonCompetition } from '../types/Competition';
import type { Match } from '../types/Match';
import { hasKnockoutStage } from './competitionEngine';
import { shootoutWinner } from './shootout';

export function isKnockoutNow(comp: SeasonCompetition | undefined): boolean {
  if (!comp || !hasKnockoutStage(comp.format)) return false;
  return comp.format === 'knockout' || !!comp.knockoutStarted;
}

export interface UserTie {
  opponent: string;
  /** Jogo de ida (ou único). */
  first: Match;
  second?: Match;
  /** Ida e volta, mesmo que a volta ainda não tenha sido jogada. */
  twoLegged: boolean;
  /** Todos os jogos do confronto já foram disputados. */
  complete: boolean;
  aggregate: { for: number; against: number };
  winner: 'us' | 'them' | null;
}

/** Confronto ao qual a partida pertence. */
export function tieOfMatch(match: Match, matches: Match[]): UserTie {
  const legs = match.tie
    ? matches.filter(m => m.tie?.id === match.tie!.id).sort((a, b) => a.tie!.leg - b.tie!.leg)
    : [match];
  const played = legs.filter(m => m.status === 'completed');
  const complete = played.length === legs.length;
  const aggregate = played.reduce(
    (sum, m) => ({ for: sum.for + m.goalsFor, against: sum.against + m.goalsAgainst }),
    { for: 0, against: 0 },
  );
  let winner: UserTie['winner'] = null;
  if (complete) {
    if (aggregate.for !== aggregate.against) winner = aggregate.for > aggregate.against ? 'us' : 'them';
    else {
      const shootout = legs[legs.length - 1].shootout;
      winner = shootout ? shootoutWinner(shootout) : null;
    }
  }
  return {
    opponent: match.opponent,
    first: legs[0],
    second: legs[1],
    twoLegged: legs.length > 1,
    complete,
    aggregate,
    winner,
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Confronto mais recente do clube contra um adversário na competição e temporada. */
export function latestTie(
  matches: Match[],
  competition: string,
  season: number,
  opponent: string,
): UserTie | null {
  const last = matches
    .filter(
      m =>
        m.status === 'completed' &&
        m.competition === competition &&
        (m.season == null || m.season === season) &&
        same(m.opponent, opponent),
    )
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return last ? tieOfMatch(last, matches) : null;
}

/** A partida precisa de pênaltis se terminar com este placar? */
export function needsShootout(
  match: Match,
  goalsFor: number,
  goalsAgainst: number,
  comp: SeasonCompetition | undefined,
  matches: Match[],
): boolean {
  if (match.tie) {
    if (match.tie.leg === 1) return false;
    const first = matches.find(m => m.tie?.id === match.tie!.id && m.tie.leg === 1);
    if (!first || first.status !== 'completed') return false;
    return first.goalsFor + goalsFor === first.goalsAgainst + goalsAgainst;
  }
  return isKnockoutNow(comp) && goalsFor === goalsAgainst;
}
