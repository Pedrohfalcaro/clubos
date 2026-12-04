import styles from './MatchStats.module.css';

/** Duas barras espelhadas a partir do centro, na mesma escala. */
export function DualBar({ us, them, max }: { us?: number; them?: number; max?: number }) {
  const scale = max ?? Math.max(us ?? 0, them ?? 0, 1);
  const width = (v?: number) => `${Math.min(100, ((v ?? 0) / scale) * 100)}%`;
  return (
    <div className={styles.dual} aria-hidden>
      <div className={`${styles.track} ${styles.trackLeft}`}>
        <div className={styles.fillUs} style={{ width: width(us) }} />
      </div>
      <div className={styles.track}>
        <div className={styles.fillThem} style={{ width: width(them) }} />
      </div>
    </div>
  );
}

export function StatRow({
  label,
  us,
  them,
  suffix = '',
  max,
}: {
  label: string;
  us?: number;
  them?: number;
  suffix?: string;
  max?: number;
}) {
  const text = (v?: number) => (v == null ? '—' : `${v.toLocaleString('pt-BR')}${suffix}`);
  return (
    <div className={styles.row}>
      <div className={styles.rowHead}>
        <strong>{text(us)}</strong>
        <span className={styles.rowLabel}>{label}</span>
        <strong>{text(them)}</strong>
      </div>
      <DualBar us={us} them={them} max={max} />
    </div>
  );
}
