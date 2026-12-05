import styles from './MatchStats.module.css';

interface BarProps {
  us?: number;
  them?: number;
  max?: number;
  /** `true` quando jogamos fora: o adversário (mandante) vai para a esquerda. */
  flip?: boolean;
}

/** Duas barras espelhadas a partir do centro, na mesma escala. */
export function DualBar({ us, them, max, flip }: BarProps) {
  const scale = max ?? Math.max(us ?? 0, them ?? 0, 1);
  const width = (v?: number) => `${Math.min(100, ((v ?? 0) / scale) * 100)}%`;
  const ours = { value: us, className: styles.fillUs };
  const theirs = { value: them, className: styles.fillThem };
  const [left, right] = flip ? [theirs, ours] : [ours, theirs];
  return (
    <div className={styles.dual} aria-hidden>
      <div className={`${styles.track} ${styles.trackLeft}`}>
        <div className={`${left.className} ${styles.fillLeft}`} style={{ width: width(left.value) }} />
      </div>
      <div className={styles.track}>
        <div className={`${right.className} ${styles.fillRight}`} style={{ width: width(right.value) }} />
      </div>
    </div>
  );
}

export function StatRow({ label, us, them, suffix = '', max, flip }: BarProps & { label: string; suffix?: string }) {
  const text = (v?: number) => (v == null ? '—' : `${v.toLocaleString('pt-BR')}${suffix}`);
  return (
    <div className={styles.row}>
      <div className={styles.rowHead}>
        <strong>{text(flip ? them : us)}</strong>
        <span className={styles.rowLabel}>{label}</span>
        <strong>{text(flip ? us : them)}</strong>
      </div>
      <DualBar us={us} them={them} max={max} flip={flip} />
    </div>
  );
}

/** Legenda com os nomes no mesmo lado do placar. */
export function SideNames({ teamName, opponentName, flip }: { teamName: string; opponentName: string; flip?: boolean }) {
  const ours = { name: teamName, dot: styles.dotUs };
  const theirs = { name: opponentName, dot: styles.dotThem };
  const [left, right] = flip ? [theirs, ours] : [ours, theirs];
  return (
    <div className={styles.sides}>
      <span className={styles.sideName}><i className={left.dot} />{left.name}</span>
      <span className={styles.sideName}>{right.name}<i className={right.dot} /></span>
    </div>
  );
}
