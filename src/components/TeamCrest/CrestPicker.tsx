import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { crestKey, searchTeam, type FoundTeam } from '../../services/teamCrests';
import TeamCrest from './TeamCrest';
import styles from './TeamCrest.module.css';

/** Escolha do escudo do próprio clube: o encontrado na busca ou só as cores. */
export default function CrestPicker() {
  const { state, updateTeam } = useGame();
  const team = state.team;
  const [query, setQuery] = useState(team?.name ?? '');
  const [found, setFound] = useState<FoundTeam | null>(null);
  const [status, setStatus] = useState('');

  if (!team) return null;

  const save = (badge: string) => {
    updateTeam({ crests: { ...team.crests, [crestKey(team.name)]: badge } });
    setFound(null);
    setStatus(badge ? 'Escudo aplicado.' : 'Usando as cores do clube.');
  };

  async function search() {
    setFound(null);
    setStatus('Procurando…');
    const result = await searchTeam(query);
    setFound(result);
    setStatus(result ? '' : 'Não encontrei. Tente um nome mais curto.');
  }

  return (
    <div className={styles.picker}>
      <span className={styles.pickerLabel}>Escudo</span>
      <div className={styles.pickerRow}>
        <TeamCrest name={team.name} size={40} />
        <input
          value={query}
          aria-label="Nome para buscar o escudo"
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void search();
            }
          }}
        />
        <button type="button" onClick={() => void search()}>
          Buscar
        </button>
        <button type="button" onClick={() => save('')}>
          Usar cores
        </button>
      </div>
      {found && (
        <div className={styles.pickerRow}>
          <img className={styles.badge} src={found.badge} width={40} height={40} alt="" />
          <span>
            {found.name} · {found.country}
          </span>
          <button type="button" onClick={() => save(found.badge)}>
            Usar este
          </button>
        </div>
      )}
      {status && (
        <p className={styles.pickerStatus} role="status">
          {status}
        </p>
      )}
    </div>
  );
}
