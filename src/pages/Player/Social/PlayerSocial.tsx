import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../../context/GameContext';
import type { PostKind, SocialPostType } from '../../../types/Social';
import PostComposer from '../../Social/PostComposer';
import SocialPost from '../../Social/SocialPost';
import { useSocialActions } from '../../Social/useSocialActions';
import styles from '../../Social/Social.module.css';

const PLAYER_KINDS: PostKind[] = ['celebration', 'thanks', 'announcement', 'custom'];

type Filter = 'all' | SocialPostType;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'headline', label: 'Manchetes' },
  { id: 'player_news', label: 'Meus posts' },
];

export default function PlayerSocial() {
  const { state, markSocialSeen } = useGame();
  const player = state.careerPlayer;
  const [filter, setFilter] = useState<Filter>('all');
  const actions = useSocialActions('jogador', player?.name ?? 'Jogador');

  useEffect(() => {
    if (state.social.unseenCount > 0) markSocialSeen();
  }, [state.social.unseenCount, markSocialSeen]);

  const posts = useMemo(() => {
    const list = [...state.social.posts].sort((a, b) => b.date.localeCompare(a.date));
    if (filter === 'all') return list;
    return list.filter(p => p.type === filter);
  }, [state.social.posts, filter]);

  if (!player) return null;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>ClubOS</p>
          <h1 className={styles.brand}>Redes Sociais</h1>
          <p className={styles.handle}>Manchetes e posts da sua carreira</p>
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

      <div className={styles.layout}>
        <section className={styles.feed} aria-label="Feed">
          {posts.length === 0 ? (
            <div className={styles.empty}>
              Nenhuma publicação ainda. Registre o desempenho de uma partida para
              gerar manchetes ou publique algo como {player.name}.
            </div>
          ) : (
            posts.map(post => <SocialPost key={post.id} post={post} actions={actions} />)
          )}
        </section>

        <PostComposer
          kinds={PLAYER_KINDS}
          onPublish={input => void actions.publish(input)}
        />
      </div>
    </div>
  );
}
