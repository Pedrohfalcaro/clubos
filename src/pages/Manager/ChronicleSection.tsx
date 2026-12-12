import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { isAiOn, loadAiSettings } from '../../ai/aiSettings';
import { templateChapter, withChapter, writeChapter, SUMMARY_LIMIT } from '../../ai/chronicle';
import { describeAiError } from '../../ai/pressRoom';
import styles from './Manager.module.css';

export default function ChronicleSection() {
  const { state, updateTeam } = useGame();
  const team = state.team;
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  if (!team) return null;

  const chronicle = team.chronicle;
  const chapters = [...(chronicle?.chapters ?? [])].sort((a, b) => b.season - a.season);
  const aiOn = isAiOn(loadAiSettings());

  async function rewrite(season: number) {
    const archive = state.seasonHistory.find(a => a.season === season);
    if (!archive || !team) return;
    setBusy(season);
    setError('');
    const input = { team, manager: state.manager, archive, arcs: state.social.arcHistory ?? [] };
    try {
      const { chapter, summary } = aiOn
        ? await writeChapter(loadAiSettings(), input)
        : templateChapter(input);
      updateTeam({ chronicle: withChapter(chronicle, chapter, summary) });
    } catch (e) {
      setError(describeAiError(e));
    } finally {
      setBusy(null);
    }
  }

  function saveEdit(season: number) {
    const chapter = chronicle?.chapters.find(c => c.season === season);
    if (!chapter) return;
    updateTeam({
      chronicle: withChapter(chronicle, { ...chapter, text: draft.trim() || chapter.text }, chronicle?.summary ?? ''),
    });
    setEditing(null);
  }

  return (
    <section className={styles.card}>
      <h2 className={styles.cardTitle}>Crônica da carreira</h2>
      <p className={styles.emptyInline}>
        Ao fechar cada temporada, um capítulo da história do clube é escrito e entra no resumo que a IA
        lê em coletivas, manchetes e comentários. O que você contou em “Resumo até aqui” continua valendo.
      </p>

      {chapters.length === 0 && (
        <p className={styles.emptyInline}>Nenhum capítulo ainda: o primeiro sai ao fechar a temporada.</p>
      )}

      {chapters.map(c => (
        <article key={c.season} className={styles.chapter}>
          <header className={styles.chapterHead}>
            <h3>{c.title}</h3>
            <span>{c.aiWritten ? 'escrito pela IA' : 'resumo do jogo'}</span>
          </header>
          {editing === c.season ? (
            <>
              <textarea className={styles.textarea} rows={5} value={draft} onChange={e => setDraft(e.target.value)} />
              <div className={styles.actions}>
                <button type="button" className={styles.btnPrimary} onClick={() => saveEdit(c.season)}>
                  Salvar
                </button>
                <button type="button" className={styles.btnGhost} onClick={() => setEditing(null)}>
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <>
              <p className={styles.chapterText}>{c.text}</p>
              {c.facts.length > 0 && (
                <ul className={styles.chapterFacts}>
                  {c.facts.map(f => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.btnGhost}
                  onClick={() => {
                    setEditing(c.season);
                    setDraft(c.text);
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className={styles.btnGhost}
                  disabled={busy !== null}
                  onClick={() => void rewrite(c.season)}
                >
                  {busy === c.season ? 'Escrevendo…' : aiOn ? 'Reescrever com IA' : 'Refazer resumo'}
                </button>
              </div>
            </>
          )}
        </article>
      ))}
      {error && <p className={styles.emptyInline}>{error}</p>}
      {chronicle?.summary && (
        <details className={styles.summaryBox}>
          <summary>Resumo que a IA lê ({chronicle.summary.length}/{SUMMARY_LIMIT})</summary>
          <textarea
            className={styles.textarea}
            rows={6}
            maxLength={SUMMARY_LIMIT}
            value={chronicle.summary}
            onChange={e => updateTeam({ chronicle: { ...chronicle, summary: e.target.value } })}
          />
        </details>
      )}
    </section>
  );
}
