import { describe, expect, it } from 'vitest';
import {
  MODOS,
  criarEstadoInicial,
  gerarValores,
  totalDoModo,
  valorPertenceAoModo,
} from './grid';

describe('modos do desafio', () => {
  it('modo 365 vai de 1 a 365 e soma R$ 66.795', () => {
    const valores = gerarValores('365');
    expect(valores).toHaveLength(365);
    expect(valores[0]).toBe(1);
    expect(valores.at(-1)).toBe(365);
    expect(valores.reduce((soma, valor) => soma + valor, 0)).toBe(66795);
    expect(totalDoModo('365')).toBe(66795);
  });

  it('Desafio 30 vai de 1 a 30 e soma R$ 465', () => {
    const valores = gerarValores('30');
    expect(valores).toEqual(Array.from({ length: 30 }, (_, indice) => indice + 1));
    expect(valores.reduce((soma, valor) => soma + valor, 0)).toBe(465);
    expect(totalDoModo('30')).toBe(465);
  });

  it('cada chamada devolve um array novo', () => {
    const primeiro = gerarValores('30');
    const segundo = gerarValores('30');
    expect(primeiro).not.toBe(segundo);
    expect(primeiro).toEqual(segundo);
  });

  it('a configuração de cada modo bate com a quantidade de valores gerada', () => {
    for (const modo of ['30', '365'] as const) {
      expect(MODOS[modo].quantidadeValores).toBe(gerarValores(modo).length);
    }
  });

  it('aceita somente inteiros dentro do intervalo do modo', () => {
    expect(valorPertenceAoModo('365', 1)).toBe(true);
    expect(valorPertenceAoModo('365', 365)).toBe(true);
    expect(valorPertenceAoModo('30', 1)).toBe(true);
    expect(valorPertenceAoModo('30', 30)).toBe(true);
    expect(valorPertenceAoModo('365', 30)).toBe(true);

    expect(valorPertenceAoModo('365', 0)).toBe(false);
    expect(valorPertenceAoModo('365', 366)).toBe(false);
    expect(valorPertenceAoModo('30', 0)).toBe(false);
    expect(valorPertenceAoModo('30', 31)).toBe(false);
    expect(valorPertenceAoModo('30', 1.5)).toBe(false);
    expect(valorPertenceAoModo('30', Number.NaN)).toBe(false);
    expect(valorPertenceAoModo('30', Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('cria estado inicial vazio para o modo escolhido', () => {
    expect(criarEstadoInicial('30')).toEqual({ modo: '30', riscos: [] });
    expect(criarEstadoInicial('365')).toEqual({ modo: '365', riscos: [] });
  });
});
