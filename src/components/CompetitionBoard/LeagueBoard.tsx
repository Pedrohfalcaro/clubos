import { useState } from 'react';
import QuickTable from './QuickTable';
import { useGame } from '../../context/GameContext';
import { crestKey } from '../../services/teamCrests';
import type { SeasonCompetition, StandingRow, TableMode } from '../../types/Competition';
import type { SocialPost } from '../../types/Social';
import { leagueHeadline } from '../../utils/competitionHeadlines';
import { buildStandings, sortByPoints, userPosition } from '../../utils/standings';
import styles from './CompetitionBoard.module.css';

interface Props {
  comp: SeasonCompetition;
  matchId?: string;
  /** Nome da terceira opção: "Não quero fazer" no pós-jogo, "Detalhada" na tela de competições. */
  offLabel: string;
  saveLabel: string;
  onSaved: (news: SocialPost | null) => void;
  onOff?: () => void;
}

export default function LeagueBoard({ comp, matchId, offLabel, saveLabel, onSaved, onOff }: Props) {
  const { state, updateCompetition, addSocialPost } = useGame();
  const teamName = state.team?.name ?? 'Meu clube';
  const mode: TableMode = comp.tableMode ?? 'simple';
  const [rows, setRows] = useState<StandingRow[]>(() =>
    buildStandings(comp, teamName, state.matches, state.season),
  );
  const [initial] = useState(() => rows.map(r => crestKey(r.teamName)));
  const [saved, setSaved] = useState(false);

  function setMode(next: TableMode) {
    updateCompetition(comp.id, { tableMode: next });
    if (next === 'full') setRows(sortByPoints);
    if (next === 'off') onOff?.();
  }

  function save() {
    const position = userPosition(rows, teamName);
    // Quem saiu (ou foi renomeado) não volta pelas partidas registradas
    const current = new Set(rows.map(r => crestKey(r.teamName)));
    const removedTeams = [...new Set([...(comp.removedTeams ?? []), ...initial])].filter(k => !current.has(k));
    updateCompetition(comp.id, { standings: rows, tableMode: mode, currentPosition: position, removedTeams });
    const news =
      position != null
        ? leagueHeadline({
            team: teamName,
            competition: comp.name,
            date: (state.currentDate ?? new Date().toISOString()).slice(0, 10),
            matchId,
            position,
            previous: comp.currentPosition ?? null,
            teams: rows.length,
          })
        : null;
    if (news) addSocialPost(news);
    setSaved(true);
    onSaved(news);
  }

  const options: { id: TableMode; label: string; hint: string }[] = [
    { id: 'simple', label: 'Simples', hint: 'Arraste os times até a ordem atual' },
    { id: 'full', label: 'Completa', hint: 'Some pontos no +; arraste só os empatados' },
    { id: 'off', label: offLabel, hint: '' },
  ];

  return (
    <div className={styles.board}>
      <div className={styles.modes} role="tablist" aria-label="Tipo de tabela">
        {options.map(o => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={mode === o.id}
            className={mode === o.id ? styles.modeOn : styles.mode}
            onClick={() => setMode(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {mode !== 'off' && (
        <>
          <p className={styles.hint}>{options.find(o => o.id === mode)!.hint}</p>
          <QuickTable
            rows={rows}
            withPoints={mode === 'full'}
            onChange={next => {
              setRows(next);
              setSaved(false);
            }}
          />
          <button type="button" className={styles.primary} onClick={save}>
            {saved ? 'Salvo ✓' : saveLabel}
          </button>
        </>
      )}
    </div>
  );
}
