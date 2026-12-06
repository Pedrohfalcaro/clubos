import { useEffect, useState } from 'react';
import ClubCrest from '../ClubCrest/ClubCrest';
import { useGame } from '../../context/GameContext';
import { crestKey, searchTeam } from '../../services/teamCrests';
import { DEFAULT_PRIMARY, DEFAULT_SECONDARY } from '../../utils/clubColors';
import styles from './TeamCrest.module.css';

interface Props {
  name: string;
  size?: number;
  /** false = não consulta a internet (campos ainda sendo digitados). */
  lookup?: boolean;
}

/** Escudo de qualquer clube: o do usuário, o encontrado na busca ou as iniciais. */
export default function TeamCrest({ name, size = 22, lookup = true }: Props) {
  const { state, updateTeam } = useGame();
  const team = state.team;
  const key = crestKey(name);
  const isUser = !!team && key === crestKey(team.name);
  const saved = team?.crests?.[key];
  const [found, setFound] = useState<{ key: string; badge: string } | null>(null);
  const [broken, setBroken] = useState('');

  useEffect(() => {
    if (!lookup || saved != null || !team) return;
    let cancelled = false;
    searchTeam(name).then(result => {
      // Automático só com nome idêntico; parecidos precisam de confirmação no campo
      if (!cancelled && result && crestKey(result.name) === key) setFound({ key, badge: result.badge });
    });
    return () => {
      cancelled = true;
    };
  }, [name, key, lookup, saved, team]);

  const badge = saved ?? (found?.key === key ? found.badge : undefined);

  useEffect(() => {
    if (!team || saved != null || found?.key !== key) return;
    updateTeam({ crests: { ...team.crests, [key]: found.badge } });
  }, [team, saved, found, key, updateTeam]);

  if (badge && badge !== broken) {
    return (
      <img
        className={styles.badge}
        src={badge}
        width={size}
        height={size}
        alt=""
        loading="lazy"
        onError={() => setBroken(badge)}
      />
    );
  }
  // Sem escudo, o clube do usuário aparece com as próprias cores
  if (isUser) {
    return (
      <ClubCrest
        primary={team.primaryColor ?? DEFAULT_PRIMARY}
        secondary={team.secondaryColor ?? DEFAULT_SECONDARY}
        size={size}
      />
    );
  }
  const initials = key
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();
  return (
    <span className={styles.initials} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>
      {initials || '?'}
    </span>
  );
}
