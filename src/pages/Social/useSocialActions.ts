import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { isAiOn, loadAiSettings } from '../../ai/aiSettings';
import { generatePostReactions, generateReply } from '../../ai/socialAi';
import {
  newSocialPost,
  type PostKind,
  type SocialComment,
  type SocialPost,
} from '../../types/Social';
import {
  makeComment,
  makeComments,
  makeReply,
  makeSigningHeadline,
  randomHandle,
  type CommentMood,
} from '../../utils/socialComments';
import { HEADLINE_STYLE_META } from '../../utils/socialHeadlines';

export interface PublishInput {
  kind: PostKind;
  text: string;
  imageDataUrl?: string;
  signing?: { name: string; from?: string };
}

const KIND_MOOD: Record<PostKind, CommentMood> = {
  celebration: 'celebration',
  signing: 'signing',
  thanks: 'thanks',
  announcement: 'announcement',
  custom: 'neutral',
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function flatten(list: SocialComment[]): SocialComment[] {
  return list.flatMap(c => [c, ...flatten(c.replies ?? [])]);
}

export function countComments(list: SocialComment[] | undefined): number {
  return list ? flatten(list).length : 0;
}

/**
 * Publicar, comentar e responder no ClubOSocial. Os comentários chegam um a um
 * (como se a torcida estivesse reagindo); com a IA ligada, vêm do Claude, e se
 * ela falhar ou estiver desligada entram os textos prontos.
 */
export function useSocialActions(role: 'técnico' | 'jogador', authorName: string) {
  const { state, addSocialPost, addSocialComments, toggleSocialLike } = useGame();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const mark = useCallback((id: string, on: boolean) => {
    setBusy(prev => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const drip = useCallback(
    async (postId: string, comments: SocialComment[], parentId?: string) => {
      for (const c of comments) {
        await wait(500 + Math.random() * 700);
        addSocialComments(postId, [c], parentId);
      }
    },
    [addSocialComments],
  );

  function recentSummary(): string {
    const s = stateRef.current;
    const lines = s.matches
      .filter(m => m.status === 'completed')
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3)
      .map(m => `${m.date.slice(0, 10)}: ${m.goalsFor}x${m.goalsAgainst} contra ${m.opponent}`);
    return lines.length ? lines.join('\n') : 'Sem jogos recentes.';
  }

  async function publish(input: PublishInput) {
    const s = stateRef.current;
    const date = (s.currentDate ?? new Date().toISOString()).slice(0, 10);
    const teamName = s.team?.name ?? 'Clube';
    const post = newSocialPost({
      date,
      type: role === 'técnico' ? 'coach_post' : 'player_news',
      content: input.text,
      author: authorName,
      imageDataUrl: input.imageDataUrl,
      postKind: input.kind,
      comments: [],
    });
    addSocialPost(post);
    mark(post.id, true);

    const signing = input.kind === 'signing' ? input.signing : undefined;
    let comments: SocialComment[] = [];
    let headline: { title: string; body: string } | null = null;

    const ai = loadAiSettings();
    if (isAiOn(ai)) {
      try {
        const out = await generatePostReactions(ai, {
          kind: input.kind,
          postText: input.text,
          authorName,
          role,
          teamName,
          recent: recentSummary(),
          signing,
        });
        comments = out.comments;
        headline = out.headline;
      } catch {
        /* cai nos textos prontos */
      }
    } else {
      await wait(700);
    }
    if (!comments.length) comments = makeComments(KIND_MOOD[input.kind], 4);
    if (signing && !headline) headline = makeSigningHeadline(signing.name, teamName, signing.from);

    if (headline) {
      addSocialPost(
        newSocialPost({
          date,
          type: 'headline',
          content: headline.title,
          body: headline.body,
          headlineStyle: 'journalistic',
          author: HEADLINE_STYLE_META.journalistic.author,
          mood: 'signing',
          likes: 120 + Math.floor(Math.random() * 260),
        }),
      );
    }
    await drip(post.id, comments);
    mark(post.id, false);
  }

  /**
   * `rootId` é o comentário principal da conversa (respostas ficam todas sob ele);
   * sem `rootId`, é um comentário novo no post.
   */
  async function comment(post: SocialPost, text: string, rootId?: string, replyTo?: string) {
    const mine = makeComment(authorName, text, { mine: true, likes: 0 });
    const thread = rootId
      ? flatten(post.comments ?? []).find(c => c.id === rootId)
      : undefined;
    const target = replyTo ?? thread?.author ?? randomHandle();
    const parentId = rootId ?? mine.id;
    const typingKey = parentId;

    addSocialComments(post.id, [mine], rootId);
    mark(typingKey, true);

    let reply: SocialComment | null = null;
    const ai = loadAiSettings();
    if (isAiOn(ai)) {
      try {
        const lines = thread
          ? flatten([thread]).map(c => `${c.author}: ${c.text}`)
          : [];
        lines.push(`${authorName}: ${text}`);
        reply = await generateReply(ai, {
          postText: post.content,
          thread: lines,
          commentAuthor: target,
          userReply: text,
        });
      } catch {
        /* cai na resposta pronta */
      }
    }
    await wait(1100 + Math.random() * 900);
    addSocialComments(post.id, [reply ?? makeReply(target, text)], parentId);
    mark(typingKey, false);
  }

  return { busy, publish, comment, toggleLike: toggleSocialLike };
}

export type SocialActions = ReturnType<typeof useSocialActions>;
