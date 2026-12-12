/**
 * Comentários prontos (sem IA) para manchetes e posts, e respostas de torcedores.
 * Com a IA ligada, os textos vêm de `ai/socialAi.ts`; isto é o plano B.
 */
import type { SocialComment } from '../types/Social';

export type CommentMood = 'win' | 'draw' | 'loss' | 'neutral' | 'celebration' | 'signing' | 'thanks' | 'announcement';

const HANDLES = [
  'torcedor_roxo', 'arquibancada10', 'professor_tatico', 'fiel_da_geral', 'zagueiro_aposentado',
  'resenha_do_apito', 'bola_na_rede', 'doutor_escalacao', 'mineirinho_fc', 'camisa_pesada',
  'chute_colocado', 'geral_em_pe', 'varzea_digital', 'o_anotador', 'cabeca_de_area',
  'gol_de_placa', 'sofredor_oficial', 'ultras_do_bairro', 'lateral_esquecido', 'tio_da_churrasqueira',
];

const POOLS: Record<CommentMood, string[]> = {
  win: [
    'É isso! Bora pra cima, time!',
    'Hoje deu gosto de ver. Que atuação!',
    'Três pontos e moral lá em cima. Segue assim.',
    'Quem duvidava do professor, cadê agora? 😅',
    'Time grande se vê nesses jogos. Parabéns, elenco!',
    'Falta ajustar umas coisinhas, mas o resultado é o que importa.',
    'Já posso ir trabalhar de cabeça erguida segunda-feira.',
    'Torcida lá em cima, sempre junto!',
  ],
  draw: [
    'Empate com gosto de pouco… dava pra ter levado.',
    'Ponto fora de casa a gente leva, mas faltou ousadia.',
    'Faltou o último passe. De novo.',
    'Não foi bom, não foi ruim. Foi o jogo que deu.',
    'Mais um ponto na caminhada, bola pra frente.',
    'Quem perdeu gol não pode reclamar de empate.',
  ],
  loss: [
    'Assim não dá. Time sem alma hoje.',
    'Eu avisei que essa escalação ia dar problema.',
    'Fase ruim passa. Sigo acreditando, mas precisa mudar algo.',
    'Vergonha. Quero ver reação no próximo jogo.',
    'O professor precisa repensar o meio-campo.',
    'Derrota dói, mas time que luta eu apoio até o fim.',
    'Cadê a pegada? Faltou vontade.',
    'Cabeça erguida, galera. A temporada é longa.',
  ],
  neutral: [
    'Acompanhando de perto, vamos ver no que dá.',
    'Notícia importante pro clube. Fico de olho!',
    'Isso muda bastante coisa por aqui…',
    'Quero ver como isso aparece em campo.',
    'Boa matéria, bem escrita.',
    'Sou suspeito, mas apoio o clube sempre.',
  ],
  celebration: [
    'Merecido demais! Parabéns a todos! 👏',
    'Isso aqui é por vocês, torcida! 💪',
    'Que momento! Já arrepiou aqui.',
    'Esse grupo merece cada comemoração.',
    'Bora que o próximo já vem aí!',
    'Orgulho de ser torcedor desse clube.',
  ],
  signing: [
    'Chegou com moral! Bem-vindo ao clube!',
    'Gostei muito dessa contratação, preenche a lacuna.',
    'Será que rende? Vou dar o benefício da dúvida.',
    'Cadê o preço? Quero saber quanto custou…',
    'Reforço de peso! A diretoria acordou.',
    'Já quero ver a estreia!',
    'Espero que seja mais um acerto, estamos precisando.',
  ],
  thanks: [
    'Nós que agradecemos! Sempre juntos. 💙',
    'Que mensagem bonita. Respeito total.',
    'A torcida reconhece quem reconhece a torcida.',
    'Gratidão é isso. Continue assim!',
    'Tamo junto, professor!',
  ],
  announcement: [
    'Ótima comunicação, assim é que se faz.',
    'Foi bom saber disso por vocês primeiro.',
    'Agora fiquei curioso pra ver o que vem por aí…',
    'Transparência é o caminho. Gostei.',
    'Quero ver na prática, mas o discurso é bom.',
    'Isso tem a ver com a bagunça da última semana?',
  ],
};

const REPLIES_POSITIVE = [
  'Combinado! Contando com você, então.',
  'Valeu pela resposta! Fiquei mais tranquilo.',
  'Isso mesmo! É assim que a gente faz o clube crescer.',
  'Obrigado por responder, isso aproxima demais a torcida!',
  'Tô dentro! Bora juntos nessa.',
];

const REPLIES_NEUTRAL = [
  'Entendo o ponto, vamos ver como isso se desenrola.',
  'Justo. Mas quero ver em campo.',
  'Ok, vou acompanhar os próximos jogos pra ver.',
  'Boa, não esperava resposta direta. Respeito!',
  'Hm… vou querer cobrar depois, hein? 😄',
];

const REPLIES_HEATED = [
  'Falar é fácil, o difícil é entregar.',
  'Sem querer ser chato, mas isso não bate com o que vimos em campo.',
  'Olha, respeito, mas continuo discordando.',
  'Se for assim, a gente cobra na próxima rodada.',
];

const AGGRESSIVE = /\b(idiota|burro|lixo|babaca|calado|cala|cala a boca|merda|otário|otario)\b/i;
const FRIENDLY = /\b(obrigad|valeu|conto com|juntos|abraço|abraco|agradec|parabéns|parabens|bora|vamos)\b/i;

export function randomHandle(): string {
  const base = HANDLES[Math.floor(Math.random() * HANDLES.length)];
  const suffix = Math.random() < 0.45 ? String(Math.floor(Math.random() * 99)) : '';
  return `@${base}${suffix}`;
}

function pickMany<T>(list: T[], n: number): T[] {
  const copy = [...list];
  const out: T[] = [];
  while (out.length < n && copy.length) {
    out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  }
  return out;
}

let counter = 0;
export function newCommentId(): string {
  counter += 1;
  return `c-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 5)}`;
}

export function makeComment(author: string, text: string, extra: Partial<SocialComment> = {}): SocialComment {
  return {
    id: newCommentId(),
    author: author.startsWith('@') || extra.mine ? author : `@${author}`,
    text,
    likes: Math.floor(Math.random() * 60),
    ...extra,
  };
}

export function makeComments(mood: CommentMood, count = 3): SocialComment[] {
  const handles = pickMany(HANDLES, count).map(h => `@${h}`);
  return pickMany(POOLS[mood], count).map((text, i) => makeComment(handles[i], text));
}

/** Resposta de um torcedor a algo que o usuário escreveu em um comentário. */
export function makeReply(to: string, userText: string): SocialComment {
  const pool = AGGRESSIVE.test(userText)
    ? REPLIES_HEATED
    : FRIENDLY.test(userText)
      ? REPLIES_POSITIVE
      : [...REPLIES_NEUTRAL, ...REPLIES_POSITIVE.slice(0, 2)];
  const text = pickMany(pool, 1)[0];
  return makeComment(to, text);
}

const SIGNING_TITLES: ((name: string, team: string) => { title: string; body: string })[] = [
  (name, team) => ({
    title: `${name} é o novo reforço do ${team}`,
    body: `O ${team} anunciou a contratação de ${name}, que chega para aumentar a concorrência no elenco. A diretoria trata o negócio como prioridade da janela e a expectativa da torcida é de uma estreia o quanto antes.`,
  }),
  (name, team) => ({
    title: `Oficial: ${name} vira jogador do ${team}`,
    body: `Com a papelada resolvida, ${name} está oficialmente no ${team}. O treinador já aprovou a chegada e deve ter o atleta à disposição nos próximos treinos.`,
  }),
  (name, team) => ({
    title: `${team} fecha com ${name} e mexe com o mercado`,
    body: `Contratação de peso: o ${team} acertou com ${name} e promete usar o atleta como peça importante no restante da temporada. Torcedores já lotam as redes com boas-vindas.`,
  }),
];

export function makeSigningHeadline(name: string, team: string, from?: string) {
  const base = SIGNING_TITLES[Math.floor(Math.random() * SIGNING_TITLES.length)](name, team);
  return from?.trim()
    ? { title: base.title, body: `${base.body} O jogador vem do ${from.trim()}.` }
    : base;
}
