/** Sugestões de mensagem e respostas prontas (usadas sem IA ou quando ela falha). */
import type { BoardRequest, ChatDemand, ChatJudgement, ChatTone, DemandChoice } from '../types/Chat';
import type { BoardDecision } from './chat';

export interface ChatSuggestion {
  label: string;
  text: string;
  judgement: ChatJudgement;
}

const judge = (
  tone: ChatTone,
  quality: number,
  extra: { promiseMinutes?: boolean; request?: BoardRequest } = {},
): ChatJudgement => ({ tone, quality, promiseMinutes: false, request: 'none', ...extra });

export function playerSuggestions(morale: number): ChatSuggestion[] {
  return [
    {
      label: 'Elogiar',
      text: 'Você vem fazendo um ótimo trabalho e quero que saiba que eu estou vendo.',
      judgement: judge('supportive', 1),
    },
    {
      label: 'Cobrar mais',
      text: 'Preciso de mais de você. Sei que pode entregar bem mais do que está entregando.',
      judgement: judge('demanding', morale >= 65 ? 1 : -1),
    },
    {
      label: 'Prometer minutos',
      text: 'Vou te dar minutos nos próximos jogos. Esteja pronto.',
      judgement: judge('supportive', 1, { promiseMinutes: true }),
    },
    {
      label: 'Perguntar como está',
      text: 'Como você está? Pode falar a verdade comigo.',
      judgement: judge('neutral', morale < 50 ? 1 : 0),
    },
  ];
}

export function boardSuggestions(confidence: number): ChatSuggestion[] {
  return [
    {
      label: 'Pedir verba',
      text: 'Preciso de um aporte para reforçar o elenco. O grupo precisa de mais opções.',
      judgement: judge('honest', 0, { request: 'funds' }),
    },
    {
      label: 'Pedir paciência',
      text: 'Peço um voto de confiança. O trabalho está no caminho certo e os resultados vão vir.',
      judgement: judge('honest', 0, { request: 'patience' }),
    },
    {
      label: 'Alinhar o trabalho',
      text: 'Queria alinhar com vocês: o grupo está trabalhando bem e o plano segue de pé.',
      judgement: judge('honest', confidence < 50 ? 1 : 0),
    },
  ];
}

export interface DemandOption {
  choice: DemandChoice;
  label: string;
  /** O que o técnico manda na conversa. */
  text: string;
}

export function demandOptions(demand: ChatDemand): DemandOption[] {
  const offer = demand.kind === 'offer';
  const options: DemandOption[] = [
    {
      choice: 'accept',
      label: offer ? 'Cobrir a proposta' : 'Aceitar o aumento',
      text: offer ? 'Vamos cobrir essa proposta. Quero você aqui.' : 'Fechado. O aumento é seu, você mereceu.',
    },
    {
      choice: 'promise',
      label: offer ? 'Prometer protagonismo' : 'Prometer revisar',
      text: offer
        ? 'Não vou igualar o dinheiro agora, mas você vai jogar. Fica comigo.'
        : 'Agora não dá, mas prometo revisar o seu salário nas próximas semanas.',
    },
    { choice: 'stall', label: 'Deixar para depois', text: 'Me dá um tempo. Vamos voltar nesse assunto em breve.' },
    {
      choice: 'deny',
      label: 'Negar',
      text: offer ? 'Não vou cobrir essa proposta.' : 'Não vai haver aumento agora.',
    },
  ];
  return demand.stalled ? options.filter(o => o.choice !== 'stall') : options;
}

export function templateVerdictReply(choice: DemandChoice): string {
  const replies: Record<DemandChoice, string[]> = {
    accept: ['Obrigado, professor. Vou retribuir em campo.', 'Era isso que eu queria ouvir. Conte comigo.'],
    promise: ['Vou confiar na sua palavra, professor.', 'Tudo bem. Mas eu vou cobrar, hein.'],
    stall: ['Entendo, mas não posso esperar muito.', 'Tá certo. Só não demora, professor.'],
    deny: ['Poxa… eu esperava outra coisa.', 'Entendido. Não vou fingir que gostei.'],
  };
  return pick(replies[choice]);
}

const AGGRESSIVE = /\b(idiota|burro|lixo|inútil|inutil|vergonha|cala|calado|merda|otário|otario|vai embora)\b/i;
const FRIENDLY = /(obrigad|parabéns|parabens|confio|conto com|excelente|ótimo|otimo|bom trabalho|acredito)/i;

/** Sem IA, uma leitura simples do texto livre. */
export function guessJudgement(message: string, isBoard: boolean): ChatJudgement {
  const quality = AGGRESSIVE.test(message) ? -2 : FRIENDLY.test(message) ? 1 : 0;
  return judge(quality < 0 ? 'aggressive' : quality > 0 ? 'supportive' : 'neutral', quality, {
    promiseMinutes: !isBoard && /(vai jogar|te dar minutos|ser titular|vou te escalar)/i.test(message),
    request: !isBoard
      ? 'none'
      : /(verba|contrata|reforç|dinheiro|aporte)/i.test(message)
        ? 'funds'
        : /(prazo|paciência|paciencia|voto de confiança)/i.test(message)
          ? 'patience'
          : 'none',
  });
}

const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];

export function templateReply(
  judgement: ChatJudgement,
  isBoard: boolean,
  decision: BoardDecision | null,
): string {
  if (isBoard) {
    if (decision) {
      return decision.approved
        ? `Conversei com o conselho e está aprovado: ${decision.reason}.`
        : `Desta vez não vai dar: ${decision.reason}.`;
    }
    if (judgement.quality < 0) return 'Não é assim que se fala com a diretoria. Vamos deixar isso registrado.';
    return pick(['Recebido. Seguimos acompanhando de perto.', 'Obrigado pelo retorno. O conselho quer ver em campo.']);
  }
  if (judgement.promiseMinutes) return pick(['Combinado, professor. Vou cobrar, hein.', 'Era o que eu precisava ouvir. Estarei pronto.']);
  if (judgement.quality > 0) return pick(['Valeu, professor. Pode contar comigo.', 'Obrigado pela confiança. Vou retribuir em campo.']);
  if (judgement.quality < 0) return pick(['Se é assim que o senhor vê… tudo bem.', 'Não gostei muito disso, professor.']);
  return pick(['Entendi, professor.', 'Certo. Vou continuar trabalhando.', 'Beleza, professor. Qualquer coisa estou aqui.']);
}
