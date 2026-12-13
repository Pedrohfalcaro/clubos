/** Partes do reducer das features de IA do Pulse, da moral e dos arcos. */
import type { BoardState } from '../types/Board';
import type { LiveLifeMeta } from '../types/LiveLife';
import type { Player } from '../types/Player';
import type { SocialState } from '../types/Social';
import type { ActiveStoryArc } from '../types/StoryArc';
import type { Team } from '../types/Team';
import type { PulseHistoryEntry, PulseState, PulseStory } from '../pulse/types';
import { PULSE_PRESETS } from '../utils/pulseReactions';

interface AiSlice {
  currentDate: string | null;
  livelife: LiveLifeMeta;
  players: Player[];
  team: Team | null;
  board: BoardState;
  social: SocialState;
  pulse: PulseState;
  pendingDailyPulse: PulseHistoryEntry | null;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function setPulseStory(state: AiSlice, entryId: string, story: PulseStory): Partial<AiSlice> {
  return {
    pulse: { ...state.pulse, history: state.pulse.history.map(h => (h.id === entryId ? { ...h, story } : h)) },
    pendingDailyPulse:
      state.pendingDailyPulse?.id === entryId ? { ...state.pendingDailyPulse, story } : state.pendingDailyPulse,
  };
}

/** Aplica a reação escolhida (uma vez só). */
export function choosePulseReaction(state: AiSlice, entryId: string, index: number): Partial<AiSlice> {
  const entry = state.pulse.history.find(h => h.id === entryId);
  const reaction = entry?.story?.reactions[index];
  if (!entry?.story || !reaction || entry.story.chosen != null) return {};
  const effect = PULSE_PRESETS[reaction.preset] ?? PULSE_PRESETS.ignore;
  const date = (state.currentDate ?? entry.data).slice(0, 10);

  let { players, team, board } = state;
  if (entry.atletaId && effect.moral) {
    players = players.map(p => (p.id === entry.atletaId ? { ...p, morale: clamp((p.morale ?? 70) + effect.moral) } : p));
  }
  if (team && (effect.board || effect.supporter || effect.media)) {
    const nextBoard = clamp(team.boardConfidence + effect.board);
    team = {
      ...team,
      boardConfidence: nextBoard,
      supporterConfidence: clamp(team.supporterConfidence + effect.supporter),
      mediaConfidence: clamp((team.mediaConfidence ?? 50) + effect.media),
    };
    if (effect.board) {
      board = {
        ...board,
        confidenceHistory: [{ date, value: nextBoard, reason: `Pulse: ${entry.titulo}` }, ...board.confidenceHistory].slice(
          0,
          50,
        ),
      };
    }
  }
  return { players, team, board, ...setPulseStory(state, entryId, { ...entry.story, chosen: index }) };
}

export function applyMoraleReview(
  state: AiSlice,
  matchId: string,
  suggestions: { id: string; delta: number; reason: string }[],
): Partial<AiSlice> {
  const review = state.livelife.moraleReview;
  if (!review || review.matchId !== matchId || review.status !== 'pending') return {};
  const items = suggestions.flatMap(s => {
    const player = state.players.find(p => p.id === s.id);
    const delta = Math.max(-3, Math.min(3, Math.round(s.delta)));
    return player && delta ? [{ playerId: player.id, name: player.name, delta, reason: s.reason }] : [];
  });
  const byId = new Map(items.map(i => [i.playerId, i.delta]));
  return {
    players: state.players.map(p => (byId.has(p.id) ? { ...p, morale: clamp((p.morale ?? 70) + byId.get(p.id)!) } : p)),
    livelife: { ...state.livelife, moraleReview: { ...review, status: 'done', items } },
  };
}

export function startGeneratedArc(state: AiSlice, arc: ActiveStoryArc): Partial<AiSlice> {
  if (state.social.activeArc) return {};
  return {
    social: { ...state.social, activeArc: arc },
    livelife: { ...state.livelife, lastGeneratedArc: arc.startedAt },
  };
}
