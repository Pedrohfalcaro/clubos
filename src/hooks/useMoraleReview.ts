import { useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { isAiOn, loadAiSettings } from '../ai/aiSettings';
import { reviewMorale } from '../ai/moraleAi';

/** Depois de cada partida registrada, pede à IA o ajuste fino de moral (±3). */
export function useMoraleReview() {
  const { state, applyMoraleSuggestions } = useGame();
  const tried = useRef(new Set<string>());
  const review = state.livelife.moraleReview;
  const teamName = state.team?.name;

  useEffect(() => {
    if (!review || review.status !== 'pending' || !teamName || tried.current.has(review.matchId)) return;
    const match = state.matches.find(m => m.id === review.matchId);
    const ai = loadAiSettings();
    if (!match || !isAiOn(ai)) return;
    tried.current.add(review.matchId);
    void reviewMorale(ai, { match, players: state.players, teamName })
      .then(items => applyMoraleSuggestions(review.matchId, items))
      .catch(() => {
        /* a moral calculada pelo jogo continua valendo */
      });
  }, [review, teamName, state.matches, state.players, applyMoraleSuggestions]);
}
