/**
 * Guarda o pacote gerado de cada partida, para recarregar a página ou voltar
 * à coletiva não gerar (e cobrar) tudo de novo.
 */
import type { Match } from '../types/Match';
import { newSocialPost, type SocialPost } from '../types/Social';
import { HEADLINE_STYLE_META } from '../utils/socialHeadlines';
import type { PressPack } from './pressRoom';
import { toComments } from './socialAi';

const STORAGE_KEY = 'clubos.ai.lastPack';
const pending = new Map<string, Promise<PressPack>>();

const packKey = (match: Match) => `${match.id}:${match.goalsFor}x${match.goalsAgainst}`;

function stored(key: string): PressPack | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { key: string; pack: PressPack } | null;
    return raw?.key === key ? raw.pack : null;
  } catch {
    return null;
  }
}

/** `onCreated` roda uma única vez, quando o pacote acaba de ser gerado. */
export function postMatchPack(
  match: Match,
  generate: () => Promise<PressPack>,
  onCreated: (pack: PressPack) => void,
): Promise<PressPack> {
  const key = packKey(match);
  const running = pending.get(key);
  if (running) return running;
  const saved = stored(key);
  if (saved) return Promise.resolve(saved);

  const request = generate().then(pack => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ key, pack }));
    } catch {
      /* sem espaço: o pacote fica só em memória */
    }
    onCreated(pack);
    return pack;
  });
  pending.set(key, request);
  // Falha não fica em cache, para permitir tentar de novo
  request.catch(() => pending.delete(key));
  return request;
}

export function packToPosts(pack: PressPack, matchId: string, date: string, won: boolean): SocialPost[] {
  const likes = (base: number) => Math.round(base * (won ? 1.6 : 1) + Math.random() * base);
  return [
    ...pack.headlines.map(h => ({
      ...newSocialPost({
        date,
        type: 'headline' as const,
        content: h.title,
        body: h.body,
        headlineStyle: h.style,
        author: HEADLINE_STYLE_META[h.style].author,
        matchId,
        likes: likes(160),
        comments: toComments(h.comments, 4),
      }),
      origin: 'ai' as const,
    })),
    ...pack.fanPosts.map(p => ({
      ...newSocialPost({
        date,
        type: 'fan_post' as const,
        content: p.text,
        author: p.author.startsWith('@') ? p.author : `@${p.author}`,
        matchId,
        likes: likes(30),
      }),
      origin: 'ai' as const,
    })),
  ];
}
