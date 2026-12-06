import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { Match } from '../../types/Match';
import { buildMatchText } from '../../utils/matchText';

interface Props {
  match: Match;
  teamName: string;
  className?: string;
}

export default function CopyMatchButton({ match, teamName, className }: Props) {
  const { state } = useGame();
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function copy() {
    const names = new Map([...state.formerPlayers, ...state.players].map(p => [p.id, p.name]));
    try {
      await navigator.clipboard.writeText(buildMatchText(match, teamName, names));
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    setTimeout(() => setStatus('idle'), 2500);
  }

  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {status === 'copied' ? 'Copiado!' : status === 'failed' ? 'Não consegui copiar' : 'Copiar em texto'}
    </button>
  );
}
