/** Contagem e desfecho de uma disputa de pênaltis. */
import type { Shootout, ShootoutKick } from '../types/Match';

export const REGULAR_KICKS = 5;

export function emptyShootout(): Shootout {
  const kicks = () => Array.from({ length: REGULAR_KICKS }, (): ShootoutKick => ({ scored: null }));
  return { us: kicks(), them: kicks() };
}

export function shootoutScore(shootout: Shootout) {
  const goals = (kicks: ShootoutKick[]) => kicks.filter(k => k.scored === true).length;
  return { us: goals(shootout.us), them: goals(shootout.them) };
}

/** Vencedor, ou null enquanto a disputa não está decidida. */
export function shootoutWinner(shootout: Shootout): 'us' | 'them' | null {
  const score = shootoutScore(shootout);
  const taken = (kicks: ShootoutKick[]) => kicks.filter(k => k.scored != null).length;
  const us = taken(shootout.us);
  const them = taken(shootout.them);

  if (us <= REGULAR_KICKS && them <= REGULAR_KICKS) {
    // Decidida quando o outro lado não alcança mais nas cobranças que restam
    if (score.us > score.them + (REGULAR_KICKS - them)) return 'us';
    if (score.them > score.us + (REGULAR_KICKS - us)) return 'them';
    if (us < REGULAR_KICKS || them < REGULAR_KICKS) return null;
  }
  // Alternadas: só vale com o mesmo número de cobranças
  if (us !== them || score.us === score.them) return null;
  return score.us > score.them ? 'us' : 'them';
}

/** Acrescenta uma rodada de cobranças alternadas quando as atuais acabam empatadas. */
export function withSuddenDeath(shootout: Shootout): Shootout {
  const full = (kicks: ShootoutKick[]) => kicks.every(k => k.scored != null);
  if (shootoutWinner(shootout) || !full(shootout.us) || !full(shootout.them)) return shootout;
  return {
    us: [...shootout.us, { scored: null }],
    them: [...shootout.them, { scored: null }],
  };
}
