import { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { isAiOn, loadAiSettings } from '../../ai/aiSettings';
import { careerMemory } from '../../ai/chronicle';
import { writePulseStory } from '../../ai/pulseAi';
import { CATEGORIA_LABELS, RARIDADE_LABELS, type PulseHistoryEntry } from '../../pulse';
import { newSocialPost } from '../../types/Social';
import { presetSummary } from '../../utils/pulseReactions';
import styles from '../../pages/PulseMatch/PulseMatch.module.css';
import extra from './PulseEventCard.module.css';

/** Categorias que viram notícia; o resto fica nos bastidores. */
const PUBLIC = ['torcida', 'imprensa', 'escandalo', 'lesao', 'transferencia', 'patrocinio'];

/** Eventos já enviados à IA nesta sessão. */
const handled = new Set<string>();

export default function PulseEventCard({ entry, titleId }: { entry: PulseHistoryEntry; titleId?: string }) {
  const { state, setPulseStory, choosePulse, addSocialPost } = useGame();
  const [writing, setWriting] = useState(false);
  // A versão mais nova do evento (com o roteiro da IA) está no histórico
  const current = state.pulse.history.find(h => h.id === entry.id) ?? entry;
  const story = current.story;
  const isEvent = current.categoria !== 'nenhum' && !!current.eventoId;

  async function write() {
    const ai = loadAiSettings();
    const team = state.team;
    if (!isEvent || story || handled.has(current.id) || !team || !isAiOn(ai)) return;
    handled.add(current.id);
    const athlete = state.players.find(p => p.id === current.atletaId);
    const previous = state.pulse.history
      .filter(h => h.eventoId && h.id !== current.id)
      .slice(0, 3)
      .map(h => h.titulo);
    const dossier = [
      `Clube: ${team.name}. Técnico: ${state.manager?.name ?? 'não informado'}.`,
      `Confiança: diretoria ${team.boardConfidence}, torcida ${team.supporterConfidence}, mídia ${team.mediaConfidence ?? 50}.`,
      athlete
        ? `Atleta envolvido: ${athlete.name}, ${athlete.position}, ${athlete.age} anos, moral ${athlete.morale ?? 70}${athlete.personality ? `, personalidade ${athlete.personality}` : ''}.`
        : '',
      `Eventos anteriores: ${previous.join(' | ') || 'nenhum'}`,
      careerMemory(team),
    ]
      .filter(Boolean)
      .join('\n');
    const date = (state.currentDate ?? current.data).slice(0, 10);
    setWriting(true);
    try {
      const { story: written, headline } = await writePulseStory(ai, { entry: current, dossier });
      setPulseStory(current.id, written);
      if (PUBLIC.includes(current.categoria) && headline.title) {
        addSocialPost(
          newSocialPost({
            date,
            type: 'headline',
            content: headline.title,
            body: headline.body,
            headlineStyle: 'flash',
            author: 'Gazeta ClubOS',
            comments: headline.comments,
          }),
        );
      }
    } catch {
      handled.delete(current.id);
    } finally {
      setWriting(false);
    }
  }

  // Uma vez por evento: o dossiê é uma foto do momento
  useEffect(() => {
    const timer = window.setTimeout(() => void write(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id]);

  const chosen = story?.chosen;

  return (
    <article className={`${styles.card} ${isEvent ? styles.cardEvent : styles.cardNada}`}>
      <div className={styles.badges}>
        <span className={styles.cat}>{CATEGORIA_LABELS[current.categoria] ?? current.categoria}</span>
        {current.raridade && <span className={styles.rar}>{RARIDADE_LABELS[current.raridade] ?? current.raridade}</span>}
      </div>
      <h2 id={titleId} className={styles.eventTitle}>
        {story?.title ?? current.titulo}
      </h2>
      <p className={styles.desc}>{story?.description ?? current.descricao}</p>
      {writing && (
        <p className={extra.writing} role="status">
          <span className={extra.spinner} aria-hidden />A IA está montando o cenário…
        </p>
      )}
      {current.impactos.length > 0 && (
        <div className={styles.impacts}>
          <p className={styles.impactsLabel}>O que isso impacta</p>
          <ul>
            {current.impactos.map((imp, i) => (
              <li key={i}>{imp}</li>
            ))}
          </ul>
        </div>
      )}
      {story && story.reactions.length > 0 && (
        <div className={extra.reactions}>
          <p className={extra.label}>{chosen == null ? 'Como você reage? (opcional)' : 'Sua reação'}</p>
          {story.reactions.map((r, i) =>
            chosen != null && chosen !== i ? null : (
              <button
                key={r.label}
                type="button"
                className={extra.reaction}
                disabled={chosen != null}
                onClick={() => choosePulse(current.id, i)}
              >
                <strong>{r.label}</strong>
                <small>{presetSummary(r.preset, !!current.atletaId)}</small>
                {chosen === i && <em>{r.outcome}</em>}
              </button>
            ),
          )}
        </div>
      )}
    </article>
  );
}
