import { MODOS } from '../domain/grid';
import { formatarReais } from '../domain/money';
import type { ModoDesafio } from '../domain/types';
import type { EstadoPersistido } from '../state/state';
import type { UnidadeProgresso } from '../domain/achievements';
import type { DataCivil } from '../domain/types';
import { montarGrade } from './gradeValores';
import type { CelulaGrade } from './gradeValores';
import { formatarDataParaTela } from './fluxoInicial';
import type { ResumoConquista } from './resumoProgresso';

/**
 * Quantos valores a prévia da tela inicial mostra no modo 365.
 * No modo 30 a grade inteira cabe na prévia. A grade completa continua na tela Grade.
 */
export const LIMITE_PREVIA_365 = 18;

/** Leitura visual do destaque de medalha na tela inicial, sem inventar dados. */
export interface DestaqueMedalhaInicio {
  readonly tipo: 'recente' | 'proxima' | null;
  readonly selo: string | null;
  readonly titulo: string;
  readonly detalhe: string;
}

function rotuloUnidade(unidade: UnidadeProgresso, quantidade: number): string {
  switch (unidade) {
    case 'reais':
      return 'reais';
    case 'valores':
      return quantidade === 1 ? 'valor' : 'valores';
    case 'dias':
      return quantidade === 1 ? 'dia' : 'dias';
    case 'missoes':
      return quantidade === 1 ? 'missão' : 'missões';
    case 'depositos':
      return quantidade === 1 ? 'depósito' : 'depósitos';
  }
}

/** "Falta 1 dia." / "Faltam 2 dias." / "Falta R$ 100." / "Meta alcançada." */
function fraseFaltaInicio(falta: number, unidade: UnidadeProgresso): string {
  if (falta <= 0) {
    return 'Meta alcançada.';
  }
  const verbo = falta === 1 ? 'Falta' : 'Faltam';
  if (unidade === 'reais') {
    return `${verbo} ${formatarReais(falta)}.`;
  }
  return `${verbo} ${falta} ${rotuloUnidade(unidade, falta)}.`;
}

/**
 * Traduz a medalha escolhida por `resumoProgresso.ts` (mais recente ou próxima)
 * em selo, nome e falta. Não cria medalha, nível ou meta que não existam no domínio.
 */
export function montarDestaqueMedalha(conquista: ResumoConquista | null): DestaqueMedalhaInicio {
  if (conquista === null) {
    return {
      tipo: null,
      selo: null,
      titulo: 'Suas medalhas',
      detalhe: 'Medalhas indisponíveis agora. Tente de novo depois.',
    };
  }
  return {
    tipo: conquista.tipo,
    selo: conquista.tipo === 'recente' ? 'Medalha recente' : 'Próxima medalha',
    titulo: conquista.nome,
    detalhe: fraseFaltaInicio(conquista.falta, conquista.unidade),
  };
}

/** Faixa real do modo: "De R$ 1 a R$ 30" ou "De R$ 1 a R$ 365". */
export function faixaValoresInicio(modo: ModoDesafio): string {
  const config = MODOS[modo];
  return `De ${formatarReais(config.valorMinimo)} a ${formatarReais(config.valorMaximo)}`;
}

/** Período real do desafio para o topo da Início, com as datas salvas. */
export function periodoDesafioInicio(dataInicio: DataCivil, dataFinal: DataCivil): string {
  return `De ${formatarDataParaTela(dataInicio)} a ${formatarDataParaTela(dataFinal)}`;
}

/** Arredonda para uma casa decimal, como os percentuais exibidos no app. */
function arredondarUmaCasa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/**
 * Progresso por quantidade de valores riscados, para casar com a legenda
 * "X de N valores" do card de progresso da Início. Diferente de
 * `ResumoProgresso.percentual`, que mede o total guardado em reais.
 */
export function percentualPorValores(quantidadeRiscada: number, quantidadeTotal: number): number {
  if (quantidadeTotal <= 0) {
    return 0;
  }
  const limitado = Math.max(0, Math.min(quantidadeTotal, quantidadeRiscada));
  return arredondarUmaCasa((limitado / quantidadeTotal) * 100);
}

/** Prévia testável dos valores do desafio mostrados no Início. */
export interface PreviaValoresInicio {
  readonly celulas: readonly CelulaGrade[];
  readonly quantidadeTotal: number;
  readonly quantidadeExibida: number;
  readonly riscados: number;
  readonly livres: number;
  /** Valor sugerido para hoje quando ele aparece na prévia; null caso contrário. */
  readonly sugestao: number | null;
  readonly completa: boolean;
  /** Texto acessível com as contagens reais da prévia. */
  readonly rotuloAcessivel: string;
}

function descreverContagens(riscados: number, livres: number, sugestao: number | null): string {
  const marcados = `${riscados} ${riscados === 1 ? 'riscado' : 'riscados'}`;
  const pendentes = `${livres} ${livres === 1 ? 'livre' : 'livres'}`;
  if (sugestao === null) {
    return `${marcados} e ${pendentes}`;
  }
  return `${marcados}, ${pendentes} e 1 sugestão de hoje (${formatarReais(sugestao)})`;
}

/**
 * Monta a prévia do Início a partir da mesma grade real da tela Grade:
 * - Desafio 30: os 30 valores, com riscados, livres e sugestão reais;
 * - Desafio 365: os primeiros 18 valores, deixando claro que é uma prévia.
 * Pura: não grava nem altera o estado.
 */
export function montarPreviaValores(estado: EstadoPersistido, hoje: DataCivil): PreviaValoresInicio {
  const grade = montarGrade(estado, hoje, 'todos');
  const limite =
    estado.modo === '30' ? MODOS[estado.modo].quantidadeValores : LIMITE_PREVIA_365;
  const celulas = grade.celulas.slice(0, limite);
  const riscados = celulas.filter((celula) => celula.estado === 'riscado').length;
  const livres = celulas.filter((celula) => celula.estado === 'livre').length;
  const sugerida = celulas.find((celula) => celula.estado === 'sugerido');
  const sugestao = sugerida?.valor ?? null;
  const quantidadeExibida = celulas.length;
  const completa = quantidadeExibida === grade.celulas.length;
  const contagens = descreverContagens(riscados, livres, sugestao);

  return {
    celulas,
    quantidadeTotal: grade.quantidadeTotal,
    quantidadeExibida,
    riscados,
    livres,
    sugestao,
    completa,
    rotuloAcessivel: completa
      ? `Valores do desafio: ${contagens}.`
      : `Prévia dos primeiros ${quantidadeExibida} de ${grade.quantidadeTotal} valores: ${contagens}.`,
  };
}

/** Legenda curta da prévia quando a grade inteira não aparece na Início; null no modo 30. */
export function legendaPreviaValores(previa: PreviaValoresInicio): string | null {
  if (previa.completa) {
    return null;
  }
  return `Prévia dos ${previa.quantidadeExibida} primeiros de ${previa.quantidadeTotal} valores.`;
}
