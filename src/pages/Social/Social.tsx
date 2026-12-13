import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../../context/GameContext';
import type { PostKind, SocialPostType } from '../../types/Social';
import { getStoryArcDef } from '../../utils/storyArcs';
import PostComposer from './PostComposer';
import SocialPost from './SocialPost';
import { useSocialActions } from './useSocialActions';
import styles from './Social.module.css';

const COACH_KINDS: PostKind[] = ['celebration', 'signing', 'thanks', 'announcement', 'custom'];

type Filter = 'all' | SocialPostType | 'arc';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'headline', label: 'Manchetes' },
  { id: 'arc', label: 'Arcos' },
  { id: 'coach_post', label: 'Técnico' },
  { id: 'player_news', label: 'Elenco' },
  { id: 'fan_post', label: 'Torcida' },
];

export default function Social() {
  const { state, markSocialSeen } = useGame();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const actions = useSocialActions('técnico', state.manager?.name || state.social.handle);

  useEffect(() => {
    if (state.social.unseenCount > 0) markSocialSeen();
  }, [state.social.unseenCount, markSocialSeen]);

  const activeArc = state.social.activeArc;
  const arcDef = activeArc ? getStoryArcDef(activeArc.id) : undefined;
  const arcTotal = activeArc?.steps?.length ?? arcDef?.steps.length ?? 0;
  const arcDone = activeArc ? Math.min(activeArc.step, arcTotal) : 0;

  const posts = useMemo(() => {
    const list = [...state.social.posts].sort((a, b) => b.date.localeCompare(a.date));
    if (filter === 'all') return list;
    if (filter === 'arc') return list.filter(p => Boolean(p.arcId));
    return list.filter(p => p.type === filter);
  }, [state.social.posts, filter]);

  const hashtag = state.team?.name ? `#${state.team.name.replace(/\s+/g, '')}` : undefined;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>LiveLife · LIFE</p>
          <h1 className={styles.brand}>ClubOSocial</h1>
          <p className={styles.handle}>{state.social.handle}</p>
        </div>
        <div className={styles.filters} role="tablist" aria-label="Filtro do feed">
          {FILTERS.map(f => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`${styles.filterBtn} ${filter === f.id ? styles.filterBtnActive : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      {activeArc && arcTotal > 0 && (
        <div className={styles.arcBanner}>
          <div>
            <p className={styles.arcEyebrow}>Story Arc em andamento</p>
            <p className={styles.arcTitle}>{activeArc.title}</p>
            <p className={styles.arcMeta}>
              Capítulo {Math.max(1, arcDone)}/{arcTotal}
              {activeArc.playerName ? ` · ${activeArc.playerName}` : ''}
              {activeArc.pendingPress ? ' · coletiva sugerida' : ''}
            </p>
            <div className={styles.arcTrack} aria-hidden>
              {Array.from({ length: arcTotal }, (_, i) => (
                <span
                  key={i}
                  className={`${styles.arcDot} ${i < arcDone ? styles.arcDotOn : ''}`}
                />
              ))}
            </div>
          </div>
          {activeArc.pendingPress && (
            <button
              type="button"
              className={styles.arcCta}
              onClick={() => {
                const ctx = activeArc.pendingPressContext ?? 'story_arc';
                if (ctx === 'injury' && activeArc.playerId) {
                  navigate(
                    `/press-conference?ctx=injury&playerId=${activeArc.playerId}`,
                  );
                  return;
                }
                navigate('/press-conference?ctx=arc');
              }}
            >
              Falar com a imprensa
            </button>
          )}
        </div>
      )}

      <div className={styles.layout}>
        <section className={styles.feed} aria-label="Feed">
          {posts.length === 0 ? (
            <div className={styles.empty}>
              Nenhuma publicação ainda. Finalize uma partida para gerar manchetes
              ou publique como técnico. Arcos narrativos surgem ao Avançar Dia
              (vestiário, imprensa, lesão, diretoria).
            </div>
          ) : (
            posts.map(post => <SocialPost key={post.id} post={post} actions={actions} />)
          )}
        </section>

        <PostComposer
          kinds={COACH_KINDS}
          hashtag={hashtag}
          onPublish={input => void actions.publish(input)}
        />
      </div>
    </div>
  );
}
