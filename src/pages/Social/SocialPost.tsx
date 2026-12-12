import { useState } from 'react';
import type { PostKind, SocialPost as SocialPostType } from '../../types/Social';
import { HEADLINE_STYLE_META } from '../../utils/socialHeadlines';
import Avatar from './Avatar';
import CommentThread from './CommentThread';
import { countComments, type SocialActions } from './useSocialActions';
import styles from './Social.module.css';

const TYPE_LABEL: Record<SocialPostType['type'], string> = {
  headline: 'Manchete',
  coach_post: 'Técnico',
  player_news: 'Elenco',
  fan_post: 'Torcida',
};

const KIND_LABEL: Record<PostKind, string> = {
  celebration: 'Comemoração',
  signing: 'Contratação',
  thanks: 'Agradecimento',
  announcement: 'Comunicado',
  custom: 'Personalizado',
};

const TYPE_CLASS: Record<SocialPostType['type'], string> = {
  headline: styles.postHeadline,
  coach_post: styles.postCoach,
  player_news: styles.postPlayer,
  fan_post: styles.postFan,
};

function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

interface Props {
  post: SocialPostType;
  actions: SocialActions;
}

export default function SocialPost({ post, actions }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [threadOpen, setThreadOpen] = useState(false);
  const isHeadline = post.type === 'headline';
  const body = post.body?.trim();
  const total = countComments(post.comments);

  const actionBar = (
    <div className={styles.postFooter}>
      <button
        type="button"
        className={`${styles.actionBtn} ${post.liked ? styles.actionBtnOn : ''}`}
        onClick={() => actions.toggleLike(post.id)}
        aria-pressed={!!post.liked}
      >
        <span aria-hidden>{post.liked ? '♥' : '♡'}</span> {post.likes}
      </button>
      <button
        type="button"
        className={`${styles.actionBtn} ${threadOpen ? styles.actionBtnOn : ''}`}
        onClick={() => setThreadOpen(v => !v)}
        aria-expanded={threadOpen}
      >
        <span aria-hidden>💬</span> {total} {total === 1 ? 'comentário' : 'comentários'}
      </button>
    </div>
  );

  const thread = (
    <CommentThread post={post} actions={actions} open={threadOpen} onToggle={() => setThreadOpen(v => !v)} />
  );

  if (isHeadline) {
    return (
      <article className={`${styles.news} ${TYPE_CLASS.headline}`}>
        <div className={styles.newsBar}>
          <Avatar name={post.author} size="sm" square />
          <span className={styles.newsOutlet}>{post.author}</span>
          {post.headlineStyle && (
            <span className={styles.newsStyle}>{HEADLINE_STYLE_META[post.headlineStyle].label}</span>
          )}
          {post.arcTitle && (
            <span className={styles.postArc}>
              {post.arcTitle}
              {post.arcStep != null ? ` · ${post.arcStep}` : ''}
            </span>
          )}
          <time className={styles.postDate} dateTime={post.date}>
            {formatDate(post.date)}
          </time>
        </div>

        <div className={styles.newsBody}>
          <h3 className={styles.newsTitle}>{post.content}</h3>
          {body && (
            <>
              <p className={`${styles.newsText} ${expanded ? '' : styles.newsTextClamp}`}>{body}</p>
              <button
                type="button"
                className={styles.expandHint}
                onClick={() => setExpanded(v => !v)}
                aria-expanded={expanded}
              >
                {expanded ? 'Recolher matéria' : 'Ler matéria completa'}
              </button>
            </>
          )}
        </div>
        {actionBar}
        {thread}
      </article>
    );
  }

  return (
    <article className={`${styles.post} ${TYPE_CLASS[post.type]}`}>
      <div className={styles.postHead}>
        <Avatar name={post.author} size="md" />
        <div className={styles.postWho}>
          <span className={styles.postAuthor}>{post.author}</span>
          <span className={styles.postSub}>
            <span className={styles.postType}>{TYPE_LABEL[post.type]}</span>
            {post.postKind && <span className={styles.kindChip}>{KIND_LABEL[post.postKind]}</span>}
            {post.arcTitle && (
              <span className={styles.postArc}>
                {post.arcTitle}
                {post.arcStep != null ? ` · ${post.arcStep}` : ''}
              </span>
            )}
          </span>
        </div>
        <time className={styles.postDate} dateTime={post.date}>
          {formatDate(post.date)}
        </time>
      </div>

      <p className={styles.postContent}>{post.content}</p>

      {post.imageDataUrl && <img className={styles.postImage} src={post.imageDataUrl} alt="" />}

      {actionBar}
      {thread}
    </article>
  );
}
