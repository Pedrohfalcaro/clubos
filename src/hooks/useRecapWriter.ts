import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { isAiOn, loadAiSettings } from '../ai/aiSettings';
import { writeRecap } from '../ai/recap';
import { newSocialPost } from '../types/Social';

/** Com a IA ligada, reescreve o recap da semana e publica a manchete de capa no ClubOSocial. */
export function useRecapWriter() {
  const { state, updateWeeklyRecap, addSocialPost } = useGame();
  const inFlight = useRef(false);
  const [attempted, setAttempted] = useState<string[]>([]);

  const team = state.team;
  const recap = (state.livelife.recaps ?? []).find(r => !r.aiWritten && !attempted.includes(r.id));

  useEffect(() => {
    if (!team || !recap || inFlight.current) return;
    const ai = loadAiSettings();
    if (!isAiOn(ai)) return;
    inFlight.current = true;
    void writeRecap(ai, recap, team)
      .then(out => {
        updateWeeklyRecap(recap.id, { lead: out.lead, highlight: out.highlight, focus: out.focus, aiWritten: true });
        addSocialPost(
          newSocialPost({
            date: recap.to,
            type: 'headline',
            content: out.cover.title,
            body: out.cover.body,
            headlineStyle: 'chronicle',
            author: 'Gazeta ClubOS',
            mood: recap.results.some(r => r.result === 'loss') ? 'loss' : recap.results.length ? 'win' : 'neutral',
          }),
        );
      })
      .catch(() => {
        /* fica o texto do jogo */
      })
      .finally(() => {
        inFlight.current = false;
        setAttempted(list => [...list, recap.id]);
      });
  }, [team, recap, updateWeeklyRecap, addSocialPost]);
}
