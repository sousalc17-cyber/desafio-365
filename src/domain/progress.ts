import { ehDataCivilValida } from './dates';
import { MODOS, gerarValores, valorPertenceAoModo } from './grid';
import type { DataCivil, EstadoDesafio, ModoDesafio, Resultado } from './types';

/** Números do desafio em um dado momento. */
export interface Progresso {
  readonly modo: ModoDesafio;
  /** Soma dos valores riscados, em reais. */
  readonly guardado: number;
  /** Soma de todos os valores do modo, em reais. */
  readonly total: number;
  /** Percentual do total já guardado, com uma casa decimal (0 a 100). */
  readonly percentual: number;
  /** Quantidade de valores riscados. */
  readonly quantidadeRiscada: number;
  /** Quantidade total de valores do modo. */
  readonly quantidadeTotal: number;
  /** Valores ainda livres, em ordem crescente. */
  readonly livres: number[];
}

function arredondarUmaCasa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/**
 * Marca um valor como guardado na data civil informada.
 * Puro: devolve um novo estado e nunca altera o recebido.
 */
export function marcarValor(
  estado: EstadoDesafio,
  valor: number,
  data: DataCivil,
): Resultado<EstadoDesafio> {
  if (!valorPertenceAoModo(estado.modo, valor)) {
    return { ok: false, erro: 'valor-fora-do-modo' };
  }
  if (!ehDataCivilValida(data)) {
    return { ok: false, erro: 'data-invalida' };
  }
  if (estado.riscos.some((risco) => risco.valor === valor)) {
    return { ok: false, erro: 'valor-ja-riscado' };
  }

  return {
    ok: true,
    dados: {
      modo: estado.modo,
      riscos: [...estado.riscos, { valor, data }],
    },
  };
}

/**
 * Desmarca um valor riscado, somente se o risco tiver sido feito no mesmo dia (`hoje`).
 * Puro: devolve um novo estado e nunca altera o recebido.
 */
export function desmarcarValor(
  estado: EstadoDesafio,
  valor: number,
  hoje: DataCivil,
): Resultado<EstadoDesafio> {
  if (!ehDataCivilValida(hoje)) {
    return { ok: false, erro: 'data-invalida' };
  }

  const risco = estado.riscos.find((item) => item.valor === valor);
  if (!risco) {
    return { ok: false, erro: 'valor-nao-riscado' };
  }
  if (risco.data !== hoje) {
    return { ok: false, erro: 'desmarcacao-dia-anterior' };
  }

  return {
    ok: true,
    dados: {
      modo: estado.modo,
      riscos: estado.riscos.filter((item) => item.valor !== valor),
    },
  };
}

/** Calcula guardado, percentual, quantidade riscada e valores livres do estado. */
export function calcularProgresso(estado: EstadoDesafio): Progresso {
  const total = MODOS[estado.modo].total;
  const riscados = new Set(estado.riscos.map((risco) => risco.valor));

  let guardado = 0;
  for (const risco of estado.riscos) {
    guardado += risco.valor;
  }

  const livres = gerarValores(estado.modo).filter((valor) => !riscados.has(valor));

  return {
    modo: estado.modo,
    guardado,
    total,
    percentual: total === 0 ? 0 : arredondarUmaCasa((guardado / total) * 100),
    quantidadeRiscada: estado.riscos.length,
    quantidadeTotal: MODOS[estado.modo].quantidadeValores,
    livres,
  };
}
