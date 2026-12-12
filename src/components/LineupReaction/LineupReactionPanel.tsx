import type { LineupReaction } from '../../ai/lineupReaction';
import styles from './LineupReactionPanel.module.css';

interface Props {
  loading: boolean;
  reaction?: LineupReaction;
}

export default function LineupReactionPanel({ loading, reaction }: Props) {
  return (
    <aside className={styles.panel} aria-live="polite">
      <p className={styles.eyebrow}>Repercussão da escalação</p>
      {loading || !reaction ? (
        <div className={styles.loading} role="status">
          <span className={styles.spinner} aria-hidden />A imprensa está avaliando o time…
        </div>
      ) : (
        <>
          <h3 className={styles.title}>{reaction.title}</h3>
          <p className={styles.body}>{reaction.body}</p>
          <ul className={styles.comments}>
            {reaction.comments.map(c => (
              <li key={c.id}>
                <strong>{c.author}</strong>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
          <p className={styles.note}>Publicado no ClubOSocial.</p>
        </>
      )}
    </aside>
  );
}
