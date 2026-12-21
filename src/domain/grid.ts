import type { EstadoDesafio, ModoDesafio } from './types';

export interface ConfigModo {
  readonly modo: ModoDesafio;
  readonly quantidadeValores: number;
  readonly valorMinimo: number;
  readonly valorMaximo: number;
  readonly total: number;
}

/** Configuração dos dois modos do protótipo. */
export const MODOS: Readonly<Record<ModoDesafio, ConfigModo>> = {
  '30': { modo: '30', quantidadeValores: 30, valorMinimo: 1, valorMaximo: 30, total: 465 },
  '365': { modo: '365', quantidadeValores: 365, valorMinimo: 1, valorMaximo: 365, total: 66795 },
};

/** Lista os valores possíveis de um modo, em ordem crescente (novo array a cada chamada). */
export function gerarValores(modo: ModoDesafio): number[] {
  const { valorMinimo, valorMaximo } = MODOS[modo];
  const valores: number[] = [];
  for (let valor = valorMinimo; valor <= valorMaximo; valor += 1) {
    valores.push(valor);
  }
  return valores;
}

/** Soma de todos os valores de um modo, em reais. */
export function totalDoModo(modo: ModoDesafio): number {
  return MODOS[modo].total;
}

/** Diz se o valor é um inteiro em reais que existe no modo informado. */
export function valorPertenceAoModo(modo: ModoDesafio, valor: number): boolean {
  const { valorMinimo, valorMaximo } = MODOS[modo];
  return Number.isInteger(valor) && valor >= valorMinimo && valor <= valorMaximo;
}

/** Estado inicial de um desafio: modo escolhido e nenhum valor riscado. */
export function criarEstadoInicial(modo: ModoDesafio): EstadoDesafio {
  return { modo, riscos: [] };
}
