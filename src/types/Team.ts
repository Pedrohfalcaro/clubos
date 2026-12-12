import type { Kit } from './Kit';
import type { TeamAchievement } from './Achievement';

export type { TeamAchievement };

/** Contagem manual de títulos por competição — Sala de Troféus (editável, não automática). */
export interface TrophyCabinetEntry {
  competitionName: string;
  titles: number;
}

export interface TeamStatistics {
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

/** Capítulo da história do clube, um por temporada fechada. */
export interface CareerChapter {
  season: number;
  title: string;
  text: string;
  /** Fatos curtos que a IA deve lembrar. */
  facts: string[];
  /** false = texto montado pelo jogo (sem IA). */
  aiWritten: boolean;
}

/** Memória da carreira: capítulos por temporada e o resumo corrente enviado à IA. */
export interface CareerChronicle {
  summary: string;
  chapters: CareerChapter[];
}

export interface Team {
  id: string;
  name: string;
  nickname: string;
  country: string;
  budget: number;
  fans: number;
  boardConfidence: number;
  supporterConfidence: number;
  /** Relação com a imprensa (0–100). Baixa → mais notícias ruins no Pulse. */
  mediaConfidence?: number;
  statistics: TeamStatistics;
  /** Kit / brand colors */
  primaryColor?: string;
  secondaryColor?: string;
  /** Cores dos gráficos de dados; vazio = principal (nós) e secundária (adversário). */
  dataColors?: { us?: string; them?: string };
  /** Escudos de outros clubes, por nome normalizado (URL da imagem; '' = sem escudo). */
  crests?: Record<string, string>;
  /** Contado pelo técnico para a IA: o que aconteceu antes dos registros do ClubOS. */
  aiBackstory?: string;
  /** Crônica gerada ao fechar cada temporada (alimenta os prompts da IA). */
  chronicle?: CareerChronicle;
  /** Uniformes (1º, 2º e opcionalmente 3º) — independentes das cores do clube. */
  kits?: Kit[];
  /** Uniforme escolhido para a escalação/tática (id de `kits`); vazio = o 1º. */
  lineupKitId?: string;
  description?: string;
  history?: string;
  /** Sala de Troféus / classificações finais */
  achievements?: TeamAchievement[];
  /** Contagem de troféus por competição — editada manualmente na Sala de Troféus. */
  trophyCabinet?: TrophyCabinetEntry[];
  /**
   * Nacionalidade "oficial" do clube para as tabelas de Recordes de estrangeiros —
   * perguntada uma única vez (na criação da 1ª tabela desse tipo) e salva aqui.
   */
  homeNationality?: string;
  currentMoment?: string;
}
