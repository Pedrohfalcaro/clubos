import { useEffect, useRef, useState } from 'react';
import TeamCrest from '../TeamCrest/TeamCrest';
import TeamNameInput from '../TeamCrest/TeamNameInput';
import type { StandingRow } from '../../types/Competition';
import { uid } from '../../utils/matchEvents';
import { moveRow, sortByPoints } from '../../utils/standings';
import styles from './CompetitionBoard.module.css';

interface Props {
  rows: StandingRow[];
  /** true = com pontos: só dá para arrastar entre empatados. */
  withPoints: boolean;
  onChange: (rows: StandingRow[]) => void;
}

export default function QuickTable({ rows, withPoints, onChange }: Props) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [newTeam, setNewTeam] = useState('');
  const [renaming, setRenaming] = useState(false);
  const latest = useRef(rows);

  useEffect(() => {
    latest.current = rows;
  });

  function move(id: string, to: number) {
    const list = latest.current;
    const from = list.findIndex(r => r.id === id);
    if (from < 0 || !list[to] || (withPoints && list[to].points !== list[from].points)) return;
    const next = moveRow(list, from, to);
    latest.current = next;
    if (next !== list) onChange(next);
  }

  // Ouve na janela: a linha muda de lugar no DOM durante o arraste
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-row]');
      if (target) move(dragging, Number(target.dataset.row));
    };
    const stop = () => setDragging(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  });

  const tied = (index: number) =>
    rows[index - 1]?.points === rows[index].points || rows[index + 1]?.points === rows[index].points;

  function addPoints(id: string, delta: number) {
    onChange(
      sortByPoints(rows.map(r => (r.id === id ? { ...r, points: Math.max(0, r.points + delta) } : r))),
    );
  }

  function addTeam() {
    const teamName = newTeam.trim();
    if (!teamName || rows.some(r => r.teamName.toLowerCase() === teamName.toLowerCase())) return;
    onChange([...rows, { id: uid(), teamName, points: 0 }]);
    setNewTeam('');
  }

  return (
    <div className={styles.table}>
      <button type="button" className={styles.rename} aria-pressed={renaming} onClick={() => setRenaming(v => !v)}>
        {renaming ? 'Concluir edição' : 'Editar nomes'}
      </button>
      <ol className={styles.rows}>
        {rows.map((row, i) => {
          const draggable = !renaming && (!withPoints || tied(i));
          return (
            <li
              key={row.id}
              data-row={i}
              className={[
                styles.row,
                row.isUserTeam ? styles.userRow : '',
                dragging === row.id ? styles.dragging : '',
              ].join(' ')}
              onPointerDown={e => {
                // No toque o arraste é pela alça, para a página continuar rolando
                const onHandle = !!(e.target as HTMLElement).closest(`.${styles.handle}`);
                const onControl = !!(e.target as HTMLElement).closest('button');
                if (draggable && (onHandle || (e.pointerType === 'mouse' && !onControl))) {
                  e.preventDefault();
                  setDragging(row.id);
                }
              }}
            >
              <button
                type="button"
                className={styles.handle}
                disabled={!draggable}
                aria-label={`Mover ${row.teamName} (setas para cima e para baixo)`}
                onKeyDown={e => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  move(row.id, i + (e.key === 'ArrowUp' ? -1 : 1));
                }}
              >
                {draggable ? '⠿' : ''}
              </button>
              <span className={styles.position}>{i + 1}</span>
              {renaming && !row.isUserTeam ? (
                <span className={styles.name}>
                  <TeamNameInput
                    value={row.teamName}
                    label={`Nome do time na posição ${i + 1}`}
                    onChange={teamName => onChange(rows.map(r => (r.id === row.id ? { ...r, teamName } : r)))}
                  />
                </span>
              ) : (
                <>
                  <TeamCrest name={row.teamName} />
                  <span className={styles.name}>{row.teamName}</span>
                </>
              )}
              {withPoints && (
                <span className={styles.points}>
                  <button type="button" className={styles.minus} onClick={() => addPoints(row.id, -1)} aria-label={`Tirar ponto de ${row.teamName}`}>
                    −
                  </button>
                  <strong>{row.points}</strong>
                  <button type="button" className={styles.plus} onClick={() => addPoints(row.id, 1)} aria-label={`Somar ponto a ${row.teamName}`}>
                    +
                  </button>
                </span>
              )}
              {!row.isUserTeam && (
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => onChange(rows.filter(r => r.id !== row.id))}
                  aria-label={`Remover ${row.teamName}`}
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <form
        className={styles.addRow}
        onSubmit={e => {
          e.preventDefault();
          addTeam();
        }}
      >
        <TeamNameInput value={newTeam} onChange={setNewTeam} placeholder="Adicionar time" label="Adicionar time" />
        <button type="submit" disabled={!newTeam.trim()}>
          Adicionar
        </button>
      </form>
    </div>
  );
}
