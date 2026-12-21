import { diasNoMes, ehDataCivilValida, partesDaData, somarDias } from './dates';
import { calcularProgresso } from './progress';
import type { DataCivil, EstadoDesafio, Risco } from './types';

/** Os três tipos de missão do protótipo. */
export type TipoMissao = 'cinco-valores' | 'quatro-dias' | 'dia-de-pagamento';

/** Situação da missão em relação a hoje. */
export type SituacaoMissao = 'aguardando' | 'em-andamento' | 'cumprida' | 'expirada';

/** Duração da janela da missão, contando o dia de início e o dia final. */
export const DURACAO_MISSAO_EM_DIAS = 7;

/** Meta padrão de "Cinco valores" (pode cair quando restam menos valores livres). */
export const META_CINCO_VALORES = 5;

/** Meta padrão de "Quatro dias" (pode cair quando restam menos valores livres). */
export const META_QUATRO_DIAS = 4;

export interface DefinicaoMissao {
  readonly tipo: TipoMissao;
  readonly titulo: string;
}

/** Títulos curtos no tom do README, por tipo de missão. */
export const DEFINICOES_MISSAO: Readonly<Record<TipoMissao, DefinicaoMissao>> = Object.freeze({
  'cinco-valores': Object.freeze({ tipo: 'cinco-valores', titulo: 'Cinco valores' }),
  'quatro-dias': Object.freeze({ tipo: 'quatro-dias', titulo: 'Quatro dias' }),
  'dia-de-pagamento': Object.freeze({ tipo: 'dia-de-pagamento', titulo: 'Dia de pagamento' }),
});

const NUMEROS_POR_EXTENSO = [
  'zero',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
] as const;

function numeroPorExtenso(valor: number): string {
  return NUMEROS_POR_EXTENSO[valor] ?? String(valor);
}

/** Descrição curta que acompanha a meta atual da missão. */
export function descricaoDaMissao(tipo: TipoMissao, meta: number): string {
  if (tipo === 'cinco-valores') {
    return `Risque ${numeroPorExtenso(meta)} ${meta === 1 ? 'valor' : 'valores'} em até sete dias.`;
  }
  if (tipo === 'quatro-dias') {
    if (meta === 1) {
      return 'Risque um valor em um dia.';
    }
    return `Risque valores em ${numeroPorExtenso(meta)} dias diferentes.`;
  }
  return 'Num dia de pagamento, risque um valor acima da média restante.';
}

export const MENSAGEM_MISSAO_CUMPRIDA = 'Missão cumprida. Boa semana de depósitos.';
export const MENSAGEM_MISSAO_EXPIRADA =
  'A missão da semana passada terminou. Uma nova já está valendo.';

export interface Missao {
  /** Id estável derivado da data de início e do tipo. */
  readonly id: string;
  readonly tipo: TipoMissao;
  readonly titulo: string;
  readonly descricao: string;
  readonly dataInicio: DataCivil;
  readonly dataFinal: DataCivil;
  readonly meta: number;
  /** Progresso atual, limitado à meta (missão cumprida aparece com a meta completa). */
  readonly progresso: number;
  /** Quanto falta para a meta; 0 quando cumprida. */
  readonly falta: number;
  readonly situacao: SituacaoMissao;
}

/** Registro estruturado para a conquista "Missão cumprida" (issue #7). */
export interface RegistroConquistaMissao {
  readonly idMissao: string;
  /** Contador de missões cumpridas já incrementado, sem contar a mesma missão duas vezes. */
  readonly missoesCumpridas: number;
  /** Se esta missão já estava registrada antes desta avaliação. */
  readonly jaRegistrada: boolean;
  /** Conjunto final de ids de missões cumpridas registradas, sem repetição. */
  readonly idsMissoesCumpridas: readonly string[];
}

export interface AvaliacaoMissao {
  /** A missão selecionada e avaliada; null quando não há valores livres e a missão não foi cumprida. */
  readonly missao: Missao | null;
  /** Motivo estruturado quando nenhuma missão é gerada; null quando há missão. */
  readonly motivoSemMissao: 'sem-valores-livres' | null;
  /** Registro para a conquista "Missão cumprida"; só quando a missão está cumprida. */
  readonly registroConquista: RegistroConquistaMissao | null;
  /** Celebração (cumprida) ou aviso neutro (expirada); null nos demais casos. */
  readonly mensagem: string | null;
}

export interface EntradaMissao {
  readonly estado: EstadoDesafio;
  readonly hoje: DataCivil;
  /** Data de início da janela de 7 dias (inclusive); pode ser qualquer dia da semana. */
  readonly dataInicio: DataCivil;
  /** Um ou dois dias fixos do mês (1 a 31), sem repetir. */
  readonly diasDePagamento: readonly number[];
  /** Média diária restante da issue #5, em reais. */
  readonly mediaRestante: number;
  /** Missões já encerradas (cumpridas + expiradas) para a alternância; padrão 0. */
  readonly missoesEncerradas?: number;
  /** Contador de missões cumpridas já registradas; padrão 0. */
  readonly missoesCumpridas?: number;
  /** Ids de missões cumpridas já registrados; padrão nenhum. */
  readonly idsMissoesCumpridas?: readonly string[];
}

export type CodigoErroMissao =
  | 'data-inicio-invalida'
  | 'hoje-invalido'
  | 'dias-de-pagamento-vazios'
  | 'dias-de-pagamento-demais'
  | 'dia-de-pagamento-fora-do-intervalo'
  | 'dia-de-pagamento-repetido'
  | 'media-restante-invalida'
  | 'missoes-encerradas-invalidas'
  | 'missoes-cumpridas-invalidas'
  | 'ids-missoes-cumpridas-invalidos';

export type ResultadoMissao =
  | { readonly ok: true; readonly avaliacao: AvaliacaoMissao }
  | { readonly ok: false; readonly erro: CodigoErroMissao };

function ehContadorValido(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0;
}

/** Dia efetivo de pagamento no mês: dia 31 em mês curto cai no último dia daquele mês. */
function ehDiaDePagamento(data: DataCivil, diasDePagamento: readonly number[]): boolean {
  const { ano, mes, dia } = partesDaData(data);
  const ultimoDia = diasNoMes(ano, mes);
  return diasDePagamento.some((diaPagamento) => Math.min(diaPagamento, ultimoDia) === dia);
}

function haDiaDePagamentoNaJanela(
  dataInicio: DataCivil,
  dataFinal: DataCivil,
  diasDePagamento: readonly number[],
): boolean {
  let dia = dataInicio;
  while (dia <= dataFinal) {
    if (ehDiaDePagamento(dia, diasDePagamento)) {
      return true;
    }
    dia = somarDias(dia, 1);
  }
  return false;
}

function idDaMissao(dataInicio: DataCivil, tipo: TipoMissao): string {
  return `missao-${dataInicio}-${tipo}`;
}

/**
 * Escolhe o tipo da missão de forma determinística:
 * - Dia de pagamento na janela + algum valor livre acima da média restante → "Dia de pagamento".
 * - Dia de pagamento na janela + um risco já feito nesse dia acima da média → mantém
 *   "Dia de pagamento", mesmo que não sobre valor livre acima da média (grade completa).
 * - Caso contrário, alterna por paridade das missões encerradas:
 *   par → "Cinco valores"; ímpar → "Quatro dias".
 */
function selecionarTipo(
  dataInicio: DataCivil,
  dataFinal: DataCivil,
  diasDePagamento: readonly number[],
  livres: readonly number[],
  riscosNaJanela: readonly Risco[],
  mediaRestante: number,
  missoesEncerradas: number,
): TipoMissao {
  const temDiaDePagamento = haDiaDePagamentoNaJanela(dataInicio, dataFinal, diasDePagamento);
  const temLivreAcimaDaMedia = livres.some((valor) => valor > mediaRestante);
  const jaRiscouAcimaDaMediaNoPagamento = riscosNaJanela.some(
    (risco) =>
      ehDiaDePagamento(risco.data, diasDePagamento) && risco.valor > mediaRestante,
  );
  if (temDiaDePagamento && (temLivreAcimaDaMedia || jaRiscouAcimaDaMediaNoPagamento)) {
    return 'dia-de-pagamento';
  }
  return missoesEncerradas % 2 === 0 ? 'cinco-valores' : 'quatro-dias';
}

function validarDiasDePagamento(dias: readonly number[]): CodigoErroMissao | null {
  if (!Array.isArray(dias) || dias.length === 0) {
    return 'dias-de-pagamento-vazios';
  }
  if (dias.length > 2) {
    return 'dias-de-pagamento-demais';
  }
  const vistos = new Set<number>();
  for (const dia of dias) {
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) {
      return 'dia-de-pagamento-fora-do-intervalo';
    }
    if (vistos.has(dia)) {
      return 'dia-de-pagamento-repetido';
    }
    vistos.add(dia);
  }
  return null;
}

/**
 * Seleciona e avalia a missão semanal (uma missão por vez, janela de 7 dias a partir
 * de `dataInicio`, inclusive) sobre o estado atual do desafio e a data de hoje.
 *
 * - Riscos fora da janela ou com data futura em relação a hoje não contam.
 * - Vários riscos no mesmo dia contam um dia só em "Quatro dias".
 * - Meta nunca pede o impossível: com menos valores livres que a meta padrão, ela cai
 *   para a quantidade disponível e a descrição acompanha a meta. Sem nenhum valor livre,
 *   só há missão se a missão da janela foi cumprida riscando os últimos valores.
 * - A descrição é gerada conforme a meta atual, no mesmo tom.
 * - Missão cumprida devolve o registro para a conquista "Missão cumprida", sem contar
 *   a mesma missão duas vezes.
 * - Missão expirada não altera nada: é só um aviso neutro e gentil.
 * - Entrada inválida devolve `{ ok: false, erro }`, sem lançar exceção.
 *
 * Pura: não altera o estado nem as entradas recebidas.
 */
export function avaliarMissaoSemanal(entrada: EntradaMissao): ResultadoMissao {
  if (typeof entrada.dataInicio !== 'string' || !ehDataCivilValida(entrada.dataInicio)) {
    return { ok: false, erro: 'data-inicio-invalida' };
  }
  if (typeof entrada.hoje !== 'string' || !ehDataCivilValida(entrada.hoje)) {
    return { ok: false, erro: 'hoje-invalido' };
  }

  const erroDias = validarDiasDePagamento(entrada.diasDePagamento);
  if (erroDias !== null) {
    return { ok: false, erro: erroDias };
  }

  if (
    typeof entrada.mediaRestante !== 'number' ||
    !Number.isFinite(entrada.mediaRestante) ||
    entrada.mediaRestante < 0
  ) {
    return { ok: false, erro: 'media-restante-invalida' };
  }

  const missoesEncerradas = entrada.missoesEncerradas === undefined ? 0 : entrada.missoesEncerradas;
  if (!ehContadorValido(missoesEncerradas)) {
    return { ok: false, erro: 'missoes-encerradas-invalidas' };
  }

  const missoesCumpridas = entrada.missoesCumpridas === undefined ? 0 : entrada.missoesCumpridas;
  if (!ehContadorValido(missoesCumpridas)) {
    return { ok: false, erro: 'missoes-cumpridas-invalidas' };
  }

  const idsEntrada: unknown =
    entrada.idsMissoesCumpridas === undefined ? [] : entrada.idsMissoesCumpridas;
  if (!Array.isArray(idsEntrada)) {
    return { ok: false, erro: 'ids-missoes-cumpridas-invalidos' };
  }

  const progresso = calcularProgresso(entrada.estado);
  const dataFinal = somarDias(entrada.dataInicio, DURACAO_MISSAO_EM_DIAS - 1);

  // Riscos dentro da janela e já ocorridos até hoje (datas futuras não contam).
  const riscosNaJanela = entrada.estado.riscos.filter(
    (risco) =>
      risco.data >= entrada.dataInicio && risco.data <= dataFinal && risco.data <= entrada.hoje,
  );

  const tipo = selecionarTipo(
    entrada.dataInicio,
    dataFinal,
    entrada.diasDePagamento,
    progresso.livres,
    riscosNaJanela,
    entrada.mediaRestante,
    missoesEncerradas,
  );
  const definicao = DEFINICOES_MISSAO[tipo];

  let progressoBruto: number;
  if (tipo === 'cinco-valores') {
    progressoBruto = riscosNaJanela.length;
  } else if (tipo === 'quatro-dias') {
    progressoBruto = new Set(riscosNaJanela.map((risco) => risco.data)).size;
  } else {
    progressoBruto = riscosNaJanela.some(
      (risco) =>
        ehDiaDePagamento(risco.data, entrada.diasDePagamento) &&
        risco.valor > entrada.mediaRestante,
    )
      ? 1
      : 0;
  }

  // Valores que estavam disponíveis para a missão: livres agora + já riscados na janela.
  const disponiveis = progresso.livres.length + riscosNaJanela.length;
  let meta: number;
  if (tipo === 'cinco-valores') {
    meta = Math.min(META_CINCO_VALORES, disponiveis);
  } else if (tipo === 'quatro-dias') {
    meta = Math.min(META_QUATRO_DIAS, disponiveis);
  } else {
    meta = 1;
  }

  const progressoAtual = Math.min(progressoBruto, meta);
  const falta = meta - progressoAtual;
  const cumprida = meta > 0 && progressoBruto >= meta;

  // Sem valores livres: a missão só continua existindo se foi cumprida na janela
  // (ex.: riscando os últimos valores livres). Caso contrário, não há missão.
  if (progresso.livres.length === 0 && !cumprida) {
    return {
      ok: true,
      avaliacao: {
        missao: null,
        motivoSemMissao: 'sem-valores-livres',
        registroConquista: null,
        mensagem: null,
      },
    };
  }

  let situacao: SituacaoMissao;
  if (cumprida) {
    situacao = 'cumprida';
  } else if (entrada.hoje > dataFinal) {
    situacao = 'expirada';
  } else if (entrada.hoje < entrada.dataInicio) {
    situacao = 'aguardando';
  } else {
    situacao = 'em-andamento';
  }

  const id = idDaMissao(entrada.dataInicio, tipo);
  let registroConquista: RegistroConquistaMissao | null = null;
  let mensagem: string | null = null;

  if (situacao === 'cumprida') {
    mensagem = MENSAGEM_MISSAO_CUMPRIDA;
    const idsExistentes: string[] = [];
    for (const item of idsEntrada) {
      if (typeof item === 'string' && !idsExistentes.includes(item)) {
        idsExistentes.push(item);
      }
    }
    const jaRegistrada = idsExistentes.includes(id);
    registroConquista = {
      idMissao: id,
      missoesCumpridas: jaRegistrada ? missoesCumpridas : missoesCumpridas + 1,
      jaRegistrada,
      idsMissoesCumpridas: jaRegistrada ? idsExistentes : [...idsExistentes, id],
    };
  } else if (situacao === 'expirada') {
    mensagem = MENSAGEM_MISSAO_EXPIRADA;
  }

  return {
    ok: true,
    avaliacao: {
      missao: {
        id,
        tipo,
        titulo: definicao.titulo,
        descricao: descricaoDaMissao(tipo, meta),
        dataInicio: entrada.dataInicio,
        dataFinal,
        meta,
        progresso: progressoAtual,
        falta,
        situacao,
      },
      motivoSemMissao: null,
      registroConquista,
      mensagem,
    },
  };
}
