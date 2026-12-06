import { useEffect, useRef, useState } from 'react';
import type { MatchLocation, MatchSignificance } from '../../types/Match';
import { MATCH_SIGNIFICANCE_OPTIONS } from '../../types/Match';
import TeamNameInput from '../TeamCrest/TeamNameInput';
import styles from './MatchScheduleModal.module.css';

export interface MatchScheduleFormData {
  opponent: string;
  date: string;
  location: MatchLocation;
  competition: string;
  significance: MatchSignificance;
  secondLegDate?: string;
}

interface MatchScheduleModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: MatchScheduleFormData) => void;
  competitions: string[];
  initialDate?: string;
  initialData?: Partial<MatchScheduleFormData>;
  title?: string;
  /** Competições com mata-mata: liberam o jogo de volta ao agendar. */
  knockoutCompetitions?: string[];
}

export default function MatchScheduleModal({
  open,
  onClose,
  onSubmit,
  competitions,
  initialDate,
  initialData,
  title = 'Agendar Partida',
  knockoutCompetitions = [],
}: MatchScheduleModalProps) {
  const [opponent, setOpponent] = useState('');
  const [date, setDate] = useState(
    () => initialData?.date ?? initialDate ?? new Date().toISOString().slice(0, 10),
  );
  const [location, setLocation] = useState<MatchLocation>('home');
  const [competition, setCompetition] = useState('');
  const [significance, setSignificance] = useState<MatchSignificance>('normal');
  const [twoLegs, setTwoLegs] = useState(false);
  const [secondDate, setSecondDate] = useState('');
  const wasOpen = useRef(false);

  // Só preenche o formulário ao abrir — evita resetar enquanto o usuário digita
  // (pai re-renderiza com novos arrays/objetos e re-disparava o effect).
  useEffect(() => {
    if (open && !wasOpen.current) {
      setOpponent(initialData?.opponent ?? '');
      setDate(
        initialData?.date ??
          initialDate ??
          new Date().toISOString().slice(0, 10),
      );
      setLocation(initialData?.location ?? 'home');
      setCompetition(initialData?.competition ?? competitions[0] ?? '');
      setSignificance(initialData?.significance ?? 'normal');
      setTwoLegs(false);
      setSecondDate('');
    }
    if (!open && wasOpen.current) {
      setOpponent('');
      setLocation('home');
      setCompetition('');
      setSignificance('normal');
    }
    wasOpen.current = open;
  }, [open, initialData, initialDate, competitions]);

  if (!open) return null;

  // Só ao criar: editar uma partida não cria outra
  const canHaveSecondLeg = !initialData?.opponent && knockoutCompetitions.includes(competition);
  const weekLater = () => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = opponent.trim();
    if (!name || !competition) return;
    const secondLegDate = canHaveSecondLeg && twoLegs ? secondDate || weekLater() : undefined;
    onSubmit({ opponent: name, date, location, competition, significance, secondLegDate });
    onClose();
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h2 className={styles.title}>{title}</h2>
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label>Adversário</label>
            <TeamNameInput
              value={opponent}
              onChange={setOpponent}
              placeholder="Nome do adversário"
              label="Adversário"
              required
              autoFocus
            />
          </div>
          <div className={styles.field}>
            <label>Data</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} required />
          </div>
          <div className={styles.field}>
            <label>Local</label>
            <select value={location} onChange={e => setLocation(e.target.value as MatchLocation)}>
              <option value="home">Em Casa</option>
              <option value="away">Fora de Casa</option>
              <option value="neutral">Neutro</option>
            </select>
          </div>
          <div className={styles.field}>
            <label>Competição</label>
            <select value={competition} onChange={e => setCompetition(e.target.value)} required>
              {competitions.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          {canHaveSecondLeg && (
            <div className={styles.field}>
              <label className={styles.check}>
                <input type="checkbox" checked={twoLegs} onChange={e => setTwoLegs(e.target.checked)} />
                Ida e volta
              </label>
              {twoLegs && (
                <>
                  <input
                    type="date"
                    aria-label="Data do jogo de volta"
                    min={date}
                    value={secondDate || weekLater()}
                    onChange={e => setSecondDate(e.target.value)}
                    required
                  />
                  <p className={styles.hint}>
                    Este campo é o jogo de volta, com o mando invertido. As duas entram no calendário.
                  </p>
                </>
              )}
            </div>
          )}
          <div className={styles.field}>
            <label>Tipo de partida</label>
            <select
              value={significance}
              onChange={e => setSignificance(e.target.value as MatchSignificance)}
            >
              {MATCH_SIGNIFICANCE_OPTIONS.map(o => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
            <p className={styles.hint}>
              Define o tom das manchetes no ClubOSocial (clássico, título, rebaixamento…).
            </p>
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.cancelBtn} onClick={onClose}>Cancelar</button>
            <button type="submit" className={styles.submitBtn}>Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}
