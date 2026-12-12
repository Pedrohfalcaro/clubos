/** Dossiê da partida enviado à IA: o jogo em si e o momento do clube. */
import { KNOCKOUT_STAGE_LABELS, type SeasonCompetition } from '../types/Competition';
import type { Manager } from '../types/Manager';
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
  manager?: Manager | null;
  season: string | number;
  boardConfidence?: number;
  supporterConfidence?: number;
  mediaConfidence?: number;
  pressFriction?: number;
  competition?: SeasonCompetition;
  backstory?: string;
}

const OUTCOME = { win: 'vitória', draw: 'empate', loss: 'derrota' } as const;

function resultLine(m: Match): string {
  const outcome = m.result ? OUTCOME[m.result] : '';
  return `${m.date.slice(0, 10)} ${m.competition}: ${outcome} ${m.goalsFor}x${m.goalsAgainst} contra ${m.opponent}`;
}

/** O perfil que o usuário escreveu na tela do técnico (contatos ficam de fora). */
export function managerLines(manager: Manager | null | undefined): string[] {
  const text = (value?: string) => value?.trim().slice(0, 800);
  const who = [manager?.nationality?.trim(), manager?.age ? `${manager.age} anos` : ''].filter(Boolean).join(', ');
  const awards = manager?.awards?.map(a => `${a.title} (${a.season})`).join(', ');
  return [
    `Técnico: ${manager?.name?.trim() || 'não informado'}${who ? ` (${who})` : ''}`,
    ...(text(manager?.bio) ? [`Biografia do técnico: ${text(manager?.bio)}`] : []),
    ...(text(manager?.tacticalNotes) ? [`Ideias de jogo do técnico: ${text(manager?.tacticalNotes)}`] : []),
    ...(awards ? [`Prêmios individuais: ${awards}`] : []),
  ];
}

/** Onde o clube está na competição depois deste jogo. */
function campaignLines(comp: SeasonCompetition | undefined, opponent: string): string[] {
  if (!comp) return [];
  const lines: string[] = [];
  const phases = comp.knockoutPhases ?? [];
  const last = [...phases].reverse().find(p => p.advanced);
  const open = phases.find(p => !p.advanced);
  if (comp.currentPosition && !comp.knockoutStarted) {
    lines.push(`Posição atual: ${comp.currentPosition}º`);
    const top = comp.standings?.slice(0, 5).map((r, i) => `${i + 1}º ${r.teamName}${comp.tableMode === 'full' ? ` (${r.points} pts)` : ''}`);
    if (top?.length) lines.push(`Topo da tabela: ${top.join(', ')}`);
  }
  if (last && last.opponent === opponent) {
    const outcome = last.outcome === 'won' ? (last.isFinal ? 'conquistou o título' : 'se classificou') : 'foi eliminado';
    lines.push(`Mata-mata: o clube ${outcome} na fase ${last.name}`);
  } else if (open?.stage) {
    lines.push(`Fase atual do mata-mata: ${KNOCKOUT_STAGE_LABELS[open.stage]}`);
  }
  return lines;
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
    ...managerLines(input.manager),
    `Temporada: ${input.season}`,
    `Confiança (0 a 100): diretoria ${input.boardConfidence ?? 50}, torcida ${input.supporterConfidence ?? 50}, mídia ${input.mediaConfidence ?? 50}`,
    `Atrito com a imprensa (0 a 100): ${input.pressFriction ?? 0}`,
    ...section(
      'HISTÓRIA ATÉ AQUI (contada pelo técnico e pela crônica da carreira; pode ser anterior aos jogos listados abaixo)',
      input.backstory?.trim() ? [input.backstory.trim()] : [],
    ),
    '',
    'PARTIDA DE HOJE',
    buildMatchText(match, teamName, names),
    ...section('ÚLTIMOS JOGOS ANTES DESTE', previous.slice(0, 5).map(resultLine)),
    ...section(`CONFRONTOS ANTERIORES CONTRA ${match.opponent}`, sameOpponent.map(resultLine)),
    ...section(`SITUAÇÃO NA COMPETIÇÃO (${match.competition})`, campaignLines(input.competition, match.opponent)),
    ...section('ARTILHEIROS NA TEMPORADA', scorers),
    ...section('PUBLICADO E DECLARADO RECENTEMENTE', published),
  ].join('\n');
}
