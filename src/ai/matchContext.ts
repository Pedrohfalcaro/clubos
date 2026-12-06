/** Dossiê da partida enviado à IA: o jogo em si e o momento do clube. */
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import type { SocialPost } from '../types/Social';
import { buildMatchText } from '../utils/matchText';

export interface MatchContextInput {
  match: Match;
  matches: Match[];
  players: Player[];
  formerPlayers: Player[];
  posts: SocialPost[];
  teamName: string;
  managerName?: string;
  season: string | number;
  boardConfidence?: number;
  supporterConfidence?: number;
  mediaConfidence?: number;
  pressFriction?: number;
}

const OUTCOME = { win: 'vitória', draw: 'empate', loss: 'derrota' } as const;

function resultLine(m: Match): string {
  const outcome = m.result ? OUTCOME[m.result] : '';
  return `${m.date.slice(0, 10)} ${m.competition}: ${outcome} ${m.goalsFor}x${m.goalsAgainst} contra ${m.opponent}`;
}

export function buildMatchContext(input: MatchContextInput): string {
  const { match, teamName } = input;
  const names = new Map([...input.formerPlayers, ...input.players].map(p => [p.id, p.name]));
  const previous = input.matches
    .filter(m => m.status === 'completed' && m.id !== match.id && m.date <= match.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  const sameOpponent = previous.filter(m => m.opponent === match.opponent).slice(0, 4);
  const scorers = input.players
    .filter(p => (p.stats?.goals ?? 0) > 0)
    .sort((a, b) => b.stats.goals - a.stats.goals)
    .slice(0, 5)
    .map(p => `${p.name} ${p.stats.goals}`);
  // O que já foi dito e publicado, para a imprensa poder cobrar coerência
  const published = input.posts
    .filter(p => p.matchId !== match.id && (p.type === 'headline' || p.type === 'coach_post'))
    .slice(0, 6)
    .map(p => `${p.author}: ${p.content}${p.body?.includes('Declarações:') ? ` ${p.body.slice(p.body.indexOf('Declarações:'))}` : ''}`);

  const section = (title: string, items: string[]) => (items.length ? ['', title, ...items] : []);

  return [
    `Clube: ${teamName}`,
    `Técnico: ${input.managerName?.trim() || 'não informado'}`,
    `Temporada: ${input.season}`,
    `Confiança (0 a 100): diretoria ${input.boardConfidence ?? 50}, torcida ${input.supporterConfidence ?? 50}, mídia ${input.mediaConfidence ?? 50}`,
    `Atrito com a imprensa (0 a 100): ${input.pressFriction ?? 0}`,
    '',
    'PARTIDA DE HOJE',
    buildMatchText(match, teamName, names),
    ...section('ÚLTIMOS JOGOS ANTES DESTE', previous.slice(0, 5).map(resultLine)),
    ...section(`CONFRONTOS ANTERIORES CONTRA ${match.opponent}`, sameOpponent.map(resultLine)),
    ...section('ARTILHEIROS NA TEMPORADA', scorers),
    ...section('PUBLICADO E DECLARADO RECENTEMENTE', published),
  ].join('\n');
}
