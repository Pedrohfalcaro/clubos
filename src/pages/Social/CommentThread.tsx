import { useState } from 'react';
import type { SocialComment, SocialPost } from '../../types/Social';
import Avatar from './Avatar';
import { countComments, type SocialActions } from './useSocialActions';
import styles from './Social.module.css';

interface Props {
  post: SocialPost;
  actions: SocialActions;
  open: boolean;
  onToggle: () => void;
}

interface ItemProps {
  post: SocialPost;
  comment: SocialComment;
  rootId: string;
  actions: SocialActions;
  onReply: (rootId: string, author: string) => void;
  nested?: boolean;
}

function CommentItem({ post, comment, rootId, actions, onReply, nested }: ItemProps) {
  return (
    <div className={`${styles.comment} ${nested ? styles.commentNested : ''}`}>
      <Avatar name={comment.author} size="sm" />
      <div className={styles.commentMain}>
        <div className={`${styles.bubble} ${comment.mine ? styles.bubbleMine : ''}`}>
          <span className={styles.commentAuthor}>
            {comment.author}
            {comment.mine && <em className={styles.youTag}>você</em>}
          </span>
          <p className={styles.commentText}>{comment.text}</p>
        </div>
        <div className={styles.commentActions}>
          <button
            type="button"
            className={`${styles.miniBtn} ${comment.liked ? styles.miniBtnOn : ''}`}
            onClick={() => actions.toggleLike(post.id, comment.id)}
            aria-pressed={!!comment.liked}
          >
            {comment.liked ? '♥' : '♡'} {comment.likes}
          </button>
          {!comment.mine && (
            <button type="button" className={styles.miniBtn} onClick={() => onReply(rootId, comment.author)}>
              Responder
            </button>
          )}
          {comment.mine && (
            <button type="button" className={styles.miniBtn} onClick={() => onReply(rootId, '')}>
              Continuar conversa
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CommentThread({ post, actions, open, onToggle }: Props) {
  const comments = post.comments ?? [];
  const total = countComments(comments);
  const [draft, setDraft] = useState('');
  // Qual conversa está recebendo uma resposta agora
  const [replying, setReplying] = useState<{ rootId: string; to: string } | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const postTyping = actions.busy.has(post.id);
  const visible = open ? comments : comments.slice(0, 2);

  function sendTop() {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    void actions.comment(post, text);
  }

  function sendReply() {
    const text = replyDraft.trim();
    if (!text || !replying) return;
    const { rootId, to } = replying;
    setReplyDraft('');
    setReplying(null);
    void actions.comment(post, text, rootId, to || undefined);
  }

  if (!total && !postTyping && !open) return null;

  return (
    <div className={styles.thread}>
      {visible.map(c => (
        <div key={c.id} className={styles.threadGroup}>
          <CommentItem
            post={post}
            comment={c}
            rootId={c.id}
            actions={actions}
            onReply={(rootId, to) => {
              setReplying({ rootId, to });
              setReplyDraft('');
              if (!open) onToggle();
            }}
          />
          {(open || replying?.rootId === c.id) && (c.replies?.length ?? 0) > 0 && (
            <div className={styles.replies}>
              {c.replies!.map(r => (
                <CommentItem
                  key={r.id}
                  post={post}
                  comment={r}
                  rootId={c.id}
                  nested
                  actions={actions}
                  onReply={(rootId, to) => {
                    setReplying({ rootId, to });
                    setReplyDraft('');
                  }}
                />
              ))}
            </div>
          )}
          {!open && (c.replies?.length ?? 0) > 0 && (
            <button type="button" className={styles.moreLink} onClick={onToggle}>
              Ver {c.replies!.length} {c.replies!.length === 1 ? 'resposta' : 'respostas'}
            </button>
          )}
          {actions.busy.has(c.id) && (
            <div className={styles.typing} role="status">
              <span /> <span /> <span />
              <em>digitando…</em>
            </div>
          )}
          {replying?.rootId === c.id && (
            <div className={styles.replyBox}>
              <input
                className={styles.replyInput}
                autoFocus
                maxLength={240}
                value={replyDraft}
                placeholder={replying.to ? `Responder a ${replying.to}…` : 'Continuar a conversa…'}
                onChange={e => setReplyDraft(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') sendReply();
                  if (e.key === 'Escape') setReplying(null);
                }}
              />
              <button type="button" className={styles.replySend} disabled={!replyDraft.trim()} onClick={sendReply}>
                Enviar
              </button>
            </div>
          )}
        </div>
      ))}

      {postTyping && (
        <div className={styles.typing} role="status">
          <span /> <span /> <span />
          <em>{comments.length ? 'mais gente comentando…' : 'a torcida está comentando…'}</em>
        </div>
      )}

      {!open && comments.length > 2 && (
        <button type="button" className={styles.moreLink} onClick={onToggle}>
          Ver todos os {total} comentários
        </button>
      )}

      {open && (
        <div className={styles.replyBox}>
          <input
            className={styles.replyInput}
            maxLength={240}
            value={draft}
            placeholder="Escreva um comentário…"
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendTop()}
          />
          <button type="button" className={styles.replySend} disabled={!draft.trim()} onClick={sendTop}>
            Comentar
          </button>
        </div>
      )}
    </div>
  );
}
