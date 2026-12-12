import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { isAiOn, loadAiSettings } from '../ai/aiSettings';
import { templateChapter, withChapter, writeChapter, type ChapterInput } from '../ai/chronicle';

/**
 * Ao fechar uma temporada, escreve o capítulo dela na crônica da carreira.
 * Com a IA ligada o texto vem do Claude; sem ela (ou se falhar) entra o texto montado pelo jogo,
 * que pode ser reescrito depois na página do Técnico.
 */
export function useChronicleWriter() {
  const { state, updateTeam } = useGame();
  const inFlight = useRef(false);
  // Temporadas já tentadas nesta sessão (evita repetir em caso de falha)
  const [attempted, setAttempted] = useState<number[]>([]);

  const team = state.team;
  const missing = team
    ? state.seasonHistory
        .filter(a => !team.chronicle?.chapters.some(c => c.season === a.season))
        .sort((a, b) => a.season - b.season)
        .slice(-3)
        .find(a => !attempted.includes(a.season))
    : undefined;

  useEffect(() => {
    if (!team || !missing || inFlight.current) return;
    inFlight.current = true;
    const input: ChapterInput = {
      team,
      manager: state.manager,
      archive: missing,
      arcs: state.social.arcHistory ?? [],
    };
    const ai = loadAiSettings();
    const run = isAiOn(ai)
      ? writeChapter(ai, input).catch(() => templateChapter(input))
      : Promise.resolve(templateChapter(input));
    void run
      .then(({ chapter, summary }) => updateTeam({ chronicle: withChapter(team.chronicle, chapter, summary) }))
      .finally(() => {
        inFlight.current = false;
        setAttempted(list => [...list, missing.season]);
      });
  }, [team, missing, state.manager, state.social.arcHistory, updateTeam]);
}
