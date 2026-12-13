import { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { isAiOn, loadAiSettings } from '../ai/aiSettings';
import { generateHeadlineComments } from '../ai/socialAi';
import type { SocialPost } from '../types/Social';
import { isStockText } from '../utils/socialComments';

/** Só as manchetes mais recentes: não vale gastar IA com o feed antigo. */
const RECENT_POSTS = 8;
const BATCH = 4;

function hasStockComments(post: SocialPost): boolean {
  if (post.type !== 'headline' || !post.comments?.length) return false;
  if (post.autoComments === false) return false;
  return post.autoComments === true || post.comments.every(c => isStockText(c.text));
}

/** Com a IA ligada, troca os comentários prontos por comentários sobre a própria manchete. */
export function useCommentWriter() {
  const { state, replaceSocialComments } = useGame();
  const inFlight = useRef(false);
  const [attempted, setAttempted] = useState<string[]>([]);

  const teamName = state.team?.name;
  const donePress = state.livelife.pressPostDoneMatchIds ?? [];
  const today = state.currentDate?.slice(0, 10);
  const pending = state.social.posts
    .slice(0, RECENT_POSTS)
    .filter(
      p =>
        !attempted.includes(p.id) &&
        hasStockComments(p) &&
        // A manchete automática do jogo de hoje ainda pode ser trocada pela coletiva
        !(p.origin === 'auto' && p.date === today && p.matchId && !donePress.includes(p.matchId)),
    )
    .slice(0, BATCH);
  const key = pending.map(p => p.id).join('|');

  useEffect(() => {
    if (!teamName || !key || inFlight.current) return;
    const ai = loadAiSettings();
    if (!isAiOn(ai)) return;
    inFlight.current = true;
    const posts = pending.map(p => ({ id: p.id, title: p.content, body: p.body ?? '' }));
    const avoid = state.social.posts
      .slice(0, RECENT_POSTS)
      .filter(p => p.autoComments === false)
      .flatMap(p => p.comments ?? [])
      .slice(0, 8)
      .map(c => c.text);
    void generateHeadlineComments(ai, { teamName, posts, avoid })
      .then(result => {
        for (const post of posts) {
          const comments = result.get(post.id);
          if (comments?.length) replaceSocialComments(post.id, comments);
        }
      })
      .catch(() => {
        /* ficam os comentários prontos */
      })
      .finally(() => {
        inFlight.current = false;
        setAttempted(list => [...list, ...posts.map(p => p.id)]);
      });
    // `pending` é identificado por `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamName, key, replaceSocialComments]);
}
