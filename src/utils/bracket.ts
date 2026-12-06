/** Chaveamento: montagem, avanço de quem passa e ligação com as fases do clube. */
import type { Bracket, BracketTie, KnockoutPhase, KnockoutStage } from '../types/Competition';
import { createInitialKnockoutPhase } from './competitionEngine';
import { uid } from './matchEvents';
import type { UserTie } from './ties';

export const BRACKET_SIZES = [
  { teams: 32, label: '32 times' },
  { teams: 16, label: 'Oitavas' },
  { teams: 8, label: 'Quartas' },
  { teams: 4, label: 'Semifinal' },
  { teams: 2, label: 'Final' },
] as const;

const ROUND_BY_TIES: Record<number, { name: string; stage: KnockoutStage }> = {
  16: { name: '32 avos de final', stage: 'r32' },
  8: { name: 'Oitavas de final', stage: 'r16' },
  4: { name: 'Quartas de final', stage: 'qf' },
  2: { name: 'Semifinal', stage: 'sf' },
  1: { name: 'Final', stage: 'final' },
};

export function roundInfo(ties: number) {
  return ROUND_BY_TIES[ties] ?? { name: `Fase com ${ties} jogos`, stage: undefined };
}

const same = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();

export function createBracket(teams: number, userTeam: string, opponent: string, offset: number): Bracket {
  const rounds: BracketTie[][] = [];
  for (let ties = teams / 2; ties >= 1; ties /= 2) {
    rounds.push(Array.from({ length: ties }, () => ({ id: uid(), home: '', away: '' })));
  }
  rounds[0][0] = { ...rounds[0][0], home: userTeam, away: opponent };
  return { rounds, offset };
}

export function setBracketTeam(
  bracket: Bracket,
  round: number,
  index: number,
  side: 'home' | 'away',
  name: string,
): Bracket {
  return {
    ...bracket,
    rounds: bracket.rounds.map((ties, r) =>
      r === round ? ties.map((t, i) => (i === index ? { ...t, [side]: name, winner: undefined } : t)) : ties,
    ),
  };
}

/** Marca quem passou e leva o nome para a fase seguinte. */
export function setBracketWinner(
  bracket: Bracket,
  round: number,
  index: number,
  winner: 'home' | 'away',
): Bracket {
  const tie = bracket.rounds[round][index];
  const name = tie[winner];
  if (!name.trim()) return bracket;
  const rounds = bracket.rounds.map(ties => ties.map(t => ({ ...t })));
  rounds[round][index].winner = winner;
  const next = rounds[round + 1]?.[Math.floor(index / 2)];
  if (next) {
    next[index % 2 === 0 ? 'home' : 'away'] = name;
    next.winner = undefined;
  }
  return { ...bracket, rounds };
}

/** Confronto do clube mais adiantado no chaveamento. */
export function userBracketTie(bracket: Bracket, userTeam: string) {
  for (let round = bracket.rounds.length - 1; round >= 0; round--) {
    const index = bracket.rounds[round].findIndex(t => same(t.home, userTeam) || same(t.away, userTeam));
    if (index < 0) continue;
    const tie = bracket.rounds[round][index];
    const side: 'home' | 'away' = same(tie.home, userTeam) ? 'home' : 'away';
    return { round, index, tie, side, opponent: side === 'home' ? tie.away : tie.home };
  }
  return null;
}

/** Preenche a fase aberta do clube com o que foi jogado, para o motor premiar e avançar. */
export function fillOpenPhase(
  phases: KnockoutPhase[],
  input: {
    opponent: string;
    winner: 'us' | 'them';
    played: UserTie | null;
    round?: { name: string; stage?: KnockoutStage };
    isFinal: boolean;
  },
): KnockoutPhase[] {
  const list = phases.some(p => !p.advanced) ? phases : [...phases, createInitialKnockoutPhase()];
  const index = list.findIndex(p => !p.advanced);
  const { played, winner } = input;
  // Sem jogo registrado, o placar simbólico só indica quem passou
  const legs = played
    ? [played.first, played.second]
    : [{ goalsFor: winner === 'us' ? 1 : 0, goalsAgainst: winner === 'us' ? 0 : 1, location: undefined }];
  const aggregate = played?.aggregate;
  const tied = !!aggregate && aggregate.for === aggregate.against;
  const filled: KnockoutPhase = {
    ...list[index],
    name: input.round?.name ?? list[index].name,
    stage: input.round?.stage ?? list[index].stage,
    opponent: input.opponent,
    goalsFor: legs[0]!.goalsFor,
    goalsAgainst: legs[0]!.goalsAgainst,
    location: legs[0]!.location,
    twoLegged: !!legs[1],
    secondLeg: legs[1] ? { goalsFor: legs[1].goalsFor, goalsAgainst: legs[1].goalsAgainst } : undefined,
    decidedOnPenalties: tied,
    penaltyWinner: tied ? winner : undefined,
    isFinal: input.isFinal,
  };
  return list.map((p, i) => (i === index ? filled : p));
}
