import { useEffect, useState } from 'react';
import TeamCrest from './TeamCrest';
import { useGame } from '../../context/GameContext';
import { crestKey, searchTeam, type FoundTeam } from '../../services/teamCrests';
import styles from './TeamCrest.module.css';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  label?: string;
}

/** Campo de nome de clube: mostra o escudo e oferece o time encontrado na busca. */
export default function TeamNameInput({ value, onChange, className, label, ...input }: Props) {
  const { state, updateTeam } = useGame();
  const [focused, setFocused] = useState(false);
  const [match, setMatch] = useState<{ key: string; team: FoundTeam } | null>(null);
  const team = state.team;
  const key = crestKey(value);
  const known = !!team?.crests?.[key];

  useEffect(() => {
    if (!focused || known || key.length < 3 || !team) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchTeam(value).then(result => {
        if (!cancelled && result) setMatch({ key, team: result });
      });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, key, focused, known, team]);

  const suggestion = focused && !known && match?.key === key ? match.team : null;

  function accept(found: FoundTeam) {
    updateTeam({ crests: { ...team!.crests, [crestKey(found.name)]: found.badge } });
    onChange(found.name);
    setMatch(null);
  }

  return (
    <div className={styles.field}>
      <TeamCrest name={value} lookup={!focused} />
      <input
        {...input}
        className={className}
        aria-label={label}
        value={value}
        autoComplete="off"
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {suggestion && (
        <button
          type="button"
          className={styles.suggestion}
          // evita que o blur do campo feche a sugestão antes do clique
          onMouseDown={e => e.preventDefault()}
          onClick={() => accept(suggestion)}
        >
          <img src={suggestion.badge} width={24} height={24} alt="" />
          <span>
            {suggestion.name} <small>{suggestion.country}</small>
          </span>
          <strong>usar</strong>
        </button>
      )}
    </div>
  );
}
