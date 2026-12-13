import { useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { isAiOn, loadAiSettings } from '../ai/aiSettings';
import { generateArc } from '../ai/arcAi';
import { careerMemory } from '../ai/chronicle';
import { findArcSignal } from '../utils/arcSignals';
import { wageBill } from '../utils/finance';

/** Intervalo mínimo entre arcos gerados e chance diária de um surgir. */
const COOLDOWN_DAYS = 21;
const DAILY_CHANCE = 0.4;

const days = (from: string, to: string) =>
  Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86_400_000);

/** Quando não há arco em andamento e algo marcante acontece, a IA escreve um novo. */
export function useArcWriter() {
  const { state, startArc } = useGame();
  const lastTried = useRef('');
  const today = state.currentDate?.slice(0, 10);
  const team = state.team;
  const activeArc = state.social.activeArc;
  const last = state.livelife.lastGeneratedArc;

  useEffect(() => {
    if (!team || !today || activeArc || lastTried.current === today) return;
    if (last && days(last, today) < COOLDOWN_DAYS) return;
    const ai = loadAiSettings();
    if (!isAiOn(ai)) return;
    lastTried.current = today;
    if (Math.random() > DAILY_CHANCE) return;
    const signal = findArcSignal({
      matches: state.matches,
      players: state.players,
      balance: state.finance.balance,
      wageBill: wageBill(state.players),
    });
    if (!signal) return;
    const recent = state.social.posts
      .filter(p => p.type === 'headline')
      .slice(0, 5)
      .map(p => p.content);
    const dossier = [
      `Clube: ${team.name}. Técnico: ${state.manager?.name ?? 'não informado'}.`,
      `Confiança: diretoria ${team.boardConfidence}, torcida ${team.supporterConfidence}.`,
      `Manchetes recentes: ${recent.join(' | ') || 'nenhuma'}`,
      careerMemory(team),
    ]
      .filter(Boolean)
      .join('\n');
    void generateArc(ai, { signal, dossier, today })
      .then(startArc)
      .catch(() => {
        /* sem arco desta vez */
      });
  }, [
    team,
    today,
    activeArc,
    last,
    state.matches,
    state.players,
    state.finance.balance,
    state.social.posts,
    state.manager,
    startArc,
  ]);
}
