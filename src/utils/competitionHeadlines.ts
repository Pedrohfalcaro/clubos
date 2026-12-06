/** Manchetes sobre a campanha: classificação, queda, título e posição na tabela. */
import { newSocialPost, type SocialPost } from '../types/Social';

interface Base {
  team: string;
  competition: string;
  date: string;
  matchId?: string;
}

function post(base: Base, content: string, body: string, big = false): SocialPost {
  return newSocialPost({
    date: base.date,
    type: 'headline',
    content,
    body,
    headlineStyle: big ? 'sensational' : 'journalistic',
    author: big ? 'Meia-Noite Esportiva' : 'Gazeta ClubOS',
    matchId: base.matchId,
    likes: (big ? 600 : 150) + Math.floor(Math.random() * 300),
  });
}

export function knockoutHeadline(
  input: Base & { opponent: string; round?: string; outcome: 'advanced' | 'eliminated' | 'champion'; next?: string },
): SocialPost {
  const { team, competition, opponent, round, next } = input;
  const phase = round ? ` (${round.toLowerCase()})` : '';
  if (input.outcome === 'champion') {
    return post(
      input,
      `É CAMPEÃO! ${team} conquista ${competition}`,
      `O ${team} superou o ${opponent} na final e levanta a taça de ${competition}. A festa não tem hora para acabar.`,
      true,
    );
  }
  if (input.outcome === 'eliminated') {
    return post(
      input,
      `Fim da linha: ${team} cai em ${competition}`,
      `O ${opponent} eliminou o ${team}${phase}. A campanha termina antes do esperado e a cobrança vem aí.`,
    );
  }
  return post(
    input,
    `${team} avança em ${competition}`,
    `Vaga garantida sobre o ${opponent}${phase}.${next ? ` Agora vem a ${next.toLowerCase()}.` : ''}`,
    next === 'Final',
  );
}

/** Só vira notícia o que muda a história: liderança, entrada no G4 ou queda forte. */
export function leagueHeadline(
  input: Base & { position: number; previous: number | null; teams: number },
): SocialPost | null {
  const { team, competition, position, previous, teams } = input;
  if (position === previous) return null;
  if (position === 1 && teams > 1) {
    return post(input, `${team} é o novo líder de ${competition}`, `A ponta da tabela tem dono: o ${team} assume o primeiro lugar.`, true);
  }
  if (previous == null) return null;
  if (previous === 1) {
    return post(input, `${team} perde a liderança de ${competition}`, `O ${team} cai para a ${position}ª posição e vê o rival passar à frente.`);
  }
  if (position <= 4 && previous > 4 && teams > 6) {
    return post(input, `${team} entra no G4 de ${competition}`, `Agora em ${position}º, o ${team} passa a brigar entre os primeiros.`);
  }
  if (position - previous >= 3) {
    return post(input, `${team} despenca na tabela de ${competition}`, `De ${previous}º para ${position}º: o momento liga o alerta no clube.`);
  }
  if (previous - position >= 3) {
    return post(input, `${team} dispara na tabela de ${competition}`, `De ${previous}º para ${position}º: o time vive grande fase.`);
  }
  return null;
}
