import { diferencaEmDias, ehDataCivilValida } from './dates';
import { calcularProgresso } from './progress';
import type { DataCivil, EstadoDesafio } from './types';

/** Situação do prazo do desafio em relação a hoje. */
export type SituacaoPrazo = 'em-andamento' | 'grade-completa' | 'prazo-encerrado';

export type IdSaidaAntiDesistencia = 'acelerar-pagamentos' | 'estender-prazo' | 'reduzir-meta';

/** Uma das três saídas honestas oferecidas quando o ritmo pesa. */
export interface SaidaAntiDesistencia {
  readonly id: IdSaidaAntiDesistencia;
  readonly rotulo: string;
  readonly descricao: string;
}

export interface AlertaAntiDesistencia {
  /** Média diária restante que acionou o alerta, em reais. */
  readonly mediaRestante: number;
  /** Mediana dos valores já riscados, em reais. */
  readonly medianaRiscados: number;
  /** 2,5 vezes a mediana; o alerta dispara somente acima deste valor. */
  readonly limite: number;
  /** Frase curta no tom do README. */
  readonly mensagem: string;
  /** As três saídas, sempre nesta ordem: acelerar, estender, reduzir. */
  readonly saidas: readonly SaidaAntiDesistencia[];
}

export interface MediaRestante {
  readonly situacao: SituacaoPrazo;
  /** Dias contando hoje e a data final; 0 quando o prazo já encerrou. */
  readonly diasRestantes: number;
  /** Soma dos valores ainda livres, em reais. */
  readonly somaDosLivres: number;
  /** Média diária restante em reais; null quando o prazo já encerrou. */
  readonly mediaRestante: number | null;
  readonly alerta: AlertaAntiDesistencia | null;
}

export type CodigoErroResiliencia = 'hoje-invalido' | 'data-final-invalida';

export type ResultadoMediaRestante =
  | { readonly ok: true; readonly media: MediaRestante }
  | { readonly ok: false; readonly erro: CodigoErroResiliencia };

export interface SimulacaoEstenderPrazo {
  readonly novaDataFinal: DataCivil;
  readonly media: MediaRestante;
  /** Total já guardado; a simulação nunca muda este número. */
  readonly guardado: number;
  readonly quantidadeRiscada: number;
}

export type ResultadoSimulacao =
  | { readonly ok: true; readonly simulacao: SimulacaoEstenderPrazo }
  | { readonly ok: false; readonly erro: CodigoErroResiliencia };

const MENSAGEM_AJUSTE =
  'A média de hoje ficou alta. Quer esticar o prazo ou diminuir o alvo? Nada do que você guardou muda.';

const SAIDAS_ANTI_DESISTENCIA: readonly SaidaAntiDesistencia[] = Object.freeze([
  Object.freeze({
    id: 'acelerar-pagamentos',
    rotulo: 'Acelerar nos próximos pagamentos',
    descricao:
      'Nos próximos pagamentos, dá pra riscar os maiores valores livres. O que você já guardou continua igual.',
  }),
  Object.freeze({
    id: 'estender-prazo',
    rotulo: 'Estender o prazo',
    descricao: 'Dá pra escolher uma data final mais distante. O que você já guardou continua igual.',
  }),
  Object.freeze({
    id: 'reduzir-meta',
    rotulo: 'Reduzir a meta',
    descricao: 'Dá pra diminuir o alvo do desafio. O que você já guardou continua igual.',
  }),
]);

/** Mediana de uma lista de números (não altera a lista recebida); null se a lista estiver vazia. */
export function mediana(valores: readonly number[]): number | null {
  const vezesDois = medianaVezesDois(valores);
  return vezesDois === null ? null : vezesDois / 2;
}

/**
 * Mediana multiplicada por 2, sempre inteira: evita ponto flutuante na comparação do gatilho.
 * Quantidade ímpar: 2 × valor central. Quantidade par: soma dos dois valores centrais.
 */
function medianaVezesDois(valores: readonly number[]): number | null {
  if (valores.length === 0) {
    return null;
  }
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  if (ordenados.length % 2 === 1) {
    return 2 * (ordenados[meio] as number);
  }
  return (ordenados[meio - 1] as number) + (ordenados[meio] as number);
}

function montarAlerta(somaDosLivres: number, diasRestantes: number, medianaVezesDoisRiscados: number): AlertaAntiDesistencia {
  const medianaRiscados = medianaVezesDoisRiscados / 2;
  return {
    mediaRestante: somaDosLivres / diasRestantes,
    medianaRiscados,
    limite: 2.5 * medianaRiscados,
    mensagem: MENSAGEM_AJUSTE,
    saidas: SAIDAS_ANTI_DESISTENCIA,
  };
}

/**
 * Calcula a média diária restante e avalia o gatilho anti-desistência.
 *
 * - Média = soma dos valores livres ÷ dias restantes, contando hoje e a data final.
 * - Hoje depois da data final: `prazo-encerrado`, sem média (`null`), sem alerta.
 * - Grade completa: `grade-completa`, média 0, sem alerta.
 * - Gatilho: média > 2,5 × mediana dos valores já riscados. Igual não dispara.
 *   Sem nenhum valor riscado o gatilho não é avaliável e não dispara.
 *
 * Puro: não altera o estado nem as datas recebidas.
 */
export function calcularMediaRestante(
  estado: EstadoDesafio,
  hoje: DataCivil,
  dataFinal: DataCivil,
): ResultadoMediaRestante {
  if (typeof hoje !== 'string' || !ehDataCivilValida(hoje)) {
    return { ok: false, erro: 'hoje-invalido' };
  }
  if (typeof dataFinal !== 'string' || !ehDataCivilValida(dataFinal)) {
    return { ok: false, erro: 'data-final-invalida' };
  }

  const progresso = calcularProgresso(estado);
  const somaLivres = progresso.livres.reduce((soma, valor) => soma + valor, 0);

  if (diferencaEmDias(hoje, dataFinal) < 0) {
    return {
      ok: true,
      media: {
        situacao: 'prazo-encerrado',
        diasRestantes: 0,
        somaDosLivres: somaLivres,
        mediaRestante: null,
        alerta: null,
      },
    };
  }

  const diasRestantes = diferencaEmDias(hoje, dataFinal) + 1;

  if (progresso.livres.length === 0) {
    return {
      ok: true,
      media: {
        situacao: 'grade-completa',
        diasRestantes,
        somaDosLivres: 0,
        mediaRestante: 0,
        alerta: null,
      },
    };
  }

  const mediaRestante = somaLivres / diasRestantes;
  const medianaRiscadosVezesDois = medianaVezesDois(estado.riscos.map((risco) => risco.valor));

  // Soma/dias > 2,5 × (medianaVezesDois/2)  ⇔  4 × soma > 5 × medianaVezesDois × dias.
  // Comparação só com inteiros: exatamente 2,5 vezes a mediana não dispara.
  const alerta =
    medianaRiscadosVezesDois !== null && 4 * somaLivres > 5 * medianaRiscadosVezesDois * diasRestantes
      ? montarAlerta(somaLivres, diasRestantes, medianaRiscadosVezesDois)
      : null;

  return {
    ok: true,
    media: {
      situacao: 'em-andamento',
      diasRestantes,
      somaDosLivres: somaLivres,
      mediaRestante,
      alerta,
    },
  };
}

/**
 * Simula estender o prazo: recalcula a média com a nova data final, sem alterar
 * valores riscados, total guardado nem o estado recebido.
 */
export function simularEstenderPrazo(
  estado: EstadoDesafio,
  hoje: DataCivil,
  novaDataFinal: DataCivil,
): ResultadoSimulacao {
  const resultado = calcularMediaRestante(estado, hoje, novaDataFinal);
  if (!resultado.ok) {
    return resultado;
  }

  const progresso = calcularProgresso(estado);
  return {
    ok: true,
    simulacao: {
      novaDataFinal,
      media: resultado.media,
      guardado: progresso.guardado,
      quantidadeRiscada: progresso.quantidadeRiscada,
    },
  };
}
