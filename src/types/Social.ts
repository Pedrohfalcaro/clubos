import { makeComments, topicOf, type CommentMood } from '../utils/socialComments';
import type { ActiveStoryArc, StoryArcHistoryEntry } from './StoryArc';

export type SocialPostType = 'headline' | 'coach_post' | 'player_news' | 'fan_post';

/** Estilo editorial da manchete automática. */
export type HeadlineStyle =
  | 'journalistic'
  | 'analytical'
  | 'sensational'
  | 'chronicle'
  | 'flash';

/** Base que guia um post feito pelo perfil. */
export type PostKind = 'celebration' | 'signing' | 'thanks' | 'announcement' | 'custom';

/** Comentário em um post ou manchete; respostas ficam aninhadas em `replies`. */
export interface SocialComment {
  id: string;
  author: string;
  text: string;
  likes: number;
  liked?: boolean;
  /** Escrito pelo próprio usuário. */
  mine?: boolean;
  replies?: SocialComment[];
}

export interface SocialPost {
  id: string;
  date: string; // gameDate ISO
  type: SocialPostType;
  /** Título (manchete) ou texto principal (posts). */
  content: string;
  /** Corpo expandido da manchete. */
  body?: string;
  headlineStyle?: HeadlineStyle;
  /** Imagem embutida (data URL) — posts do técnico. */
  imageDataUrl?: string;
  author: string;
  likes: number;
  matchId?: string;
  /** 'auto' = manchete pronta do jogo, substituída quando a IA escreve; 'ai' = escrito pela IA. */
  origin?: 'auto' | 'ai';
  /** Story Arc — amarra o post a um arco narrativo. */
  arcId?: string;
  arcStep?: number;
  arcTitle?: string;
  /** Comentários da torcida/leitores. */
  comments?: SocialComment[];
  /** Comentários vieram das frases prontas; a IA pode reescrevê-los. */
  autoComments?: boolean;
  /** Base escolhida ao criar o post pelo perfil. */
  postKind?: PostKind;
  liked?: boolean;
}

export interface SocialState {
  handle: string;
  posts: SocialPost[];
  unseenCount: number;
  activeArc?: ActiveStoryArc | null;
  arcHistory?: StoryArcHistoryEntry[];
}

function slugHandle(teamName: string): string {
  const slug = teamName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  return `@${slug || 'clube'}_oficial`;
}

export function createDefaultSocialState(teamName = 'Clube'): SocialState {
  return {
    handle: slugHandle(teamName),
    posts: [],
    unseenCount: 0,
    activeArc: null,
    arcHistory: [],
  };
}

export function newSocialPost(
  input: Omit<SocialPost, 'id' | 'likes'> & { likes?: number; mood?: CommentMood },
): SocialPost {
  // Toda manchete já nasce com alguns comentários, para o feed não ficar solto
  const auto = !input.comments && input.type === 'headline';
  const comments =
    input.comments ?? (auto ? makeComments(topicOf(input.content, input.body) ?? input.mood ?? 'neutral', 3) : undefined);
  return {
    id: `social-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    likes: input.likes ?? Math.floor(40 + Math.random() * 220),
    date: input.date,
    type: input.type,
    content: input.content,
    body: input.body,
    headlineStyle: input.headlineStyle,
    imageDataUrl: input.imageDataUrl,
    author: input.author,
    matchId: input.matchId,
    arcId: input.arcId,
    arcStep: input.arcStep,
    arcTitle: input.arcTitle,
    comments,
    autoComments: auto || undefined,
    postKind: input.postKind,
  };
}
