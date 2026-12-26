import { describe, expect, it } from 'vitest';
import { MARCOS_DE_NIVEL } from '../domain/level';
import type { ResumoNivel } from '../domain/level';
import {
  calcularAnelProgresso,
  calcularPercentualConquista,
  calcularProgressoNivelVisual,
  formatarDias,
  limitarPercentual,
} from './gamificacaoVisual';

function criarNivel(
  sobrescritas: Partial<ResumoNivel> & Pick<ResumoNivel, 'nivel' | 'percentual'>,
): ResumoNivel {
  return {
    valoresRiscados: 0,
    valoresTotais: 30,
    proximoNivel: null,
    proximoNivelPercentual: null,
    valoresParaProximoNivel: null,
    pontosPercentuaisParaProximoNivel: null,
    ...sobrescritas,
  };
}

describe('XP visual do nível', () => {
  it('calcula a fração percorrida entre o marco atual e o próximo', () => {
    const nivel = criarNivel({
      nivel: 2,
      percentual: 6.7,
      proximoNivel: 3,
      proximoNivelPercentual: 10,
      valoresParaProximoNivel: 1,
      pontosPercentuaisParaProximoNivel: 3.3,
    });

    expect(calcularProgressoNivelVisual(nivel)).toEqual({
      nivel: 2,
      nivelMaximo: 10,
      xpPercentual: 34,
      proximoNivel: 3,
      maximo: false,
    });
  });

  it('começa em 0% no primeiro nível e chega a 100% no nível máximo', () => {
    const inicial = criarNivel({
      nivel: 1,
      percentual: 0,
      proximoNivel: 2,
      proximoNivelPercentual: 5,
      valoresParaProximoNivel: 2,
      pontosPercentuaisParaProximoNivel: 5,
    });
    const maximo = criarNivel({ nivel: 10, percentual: 100 });

    expect(calcularProgressoNivelVisual(inicial)).toMatchObject({
      nivel: 1,
      xpPercentual: 0,
      proximoNivel: 2,
      maximo: false,
    });
    expect(calcularProgressoNivelVisual(maximo)).toEqual({
      nivel: 10,
      nivelMaximo: 10,
      xpPercentual: 100,
      proximoNivel: null,
      maximo: true,
    });
  });

  it('limita o XP entre 0% e 100% mesmo com percentual fora da faixa do marco', () => {
    const antesDoMarco = criarNivel({
      nivel: 4,
      percentual: 18,
      proximoNivel: 5,
      proximoNivelPercentual: 35,
    });
    const depoisDoMarco = criarNivel({
      nivel: 4,
      percentual: 40,
      proximoNivel: 5,
      proximoNivelPercentual: 35,
    });

    expect(calcularProgressoNivelVisual(antesDoMarco).xpPercentual).toBe(0);
    expect(calcularProgressoNivelVisual(depoisDoMarco).xpPercentual).toBe(100);
  });

  it('usa todos os marcos aprovados como referência do nível máximo', () => {
    expect(MARCOS_DE_NIVEL).toHaveLength(10);
    const ultimo = MARCOS_DE_NIVEL[MARCOS_DE_NIVEL.length - 1];
    const penultimo = MARCOS_DE_NIVEL[MARCOS_DE_NIVEL.length - 2];
    if (!ultimo || !penultimo) {
      throw new Error('marcos de nível ausentes');
    }
    const meio = criarNivel({
      nivel: penultimo.nivel,
      percentual: (penultimo.percentual + ultimo.percentual) / 2,
      proximoNivel: ultimo.nivel,
      proximoNivelPercentual: ultimo.percentual,
    });

    expect(calcularProgressoNivelVisual(meio)).toMatchObject({
      xpPercentual: 50,
      proximoNivel: 10,
      maximo: false,
    });
  });
});

describe('anel de progresso', () => {
  it('calcula a circunferência e o deslocamento proporcional ao percentual', () => {
    const vazio = calcularAnelProgresso(0, 48);
    const meio = calcularAnelProgresso(50, 48);
    const cheio = calcularAnelProgresso(100, 48);

    expect(vazio.circunferencia).toBeCloseTo(2 * Math.PI * 48, 5);
    expect(vazio.deslocamento).toBeCloseTo(vazio.circunferencia, 5);
    expect(meio.deslocamento).toBeCloseTo(meio.circunferencia / 2, 5);
    expect(cheio.deslocamento).toBeCloseTo(0, 5);
  });

  it('limita valores fora de 0 a 100 e trata número inválido como 0', () => {
    expect(limitarPercentual(-5)).toBe(0);
    expect(limitarPercentual(150)).toBe(100);
    expect(limitarPercentual(Number.NaN)).toBe(0);
    expect(calcularAnelProgresso(150).percentual).toBe(100);
    expect(calcularAnelProgresso(-20).deslocamento).toBeCloseTo(
      calcularAnelProgresso(0).circunferencia,
      5,
    );
  });
});

describe('percentual de medalha', () => {
  it('converte o progresso em percentual inteiro limitado entre 0 e 100', () => {
    expect(calcularPercentualConquista(0, 3)).toBe(0);
    expect(calcularPercentualConquista(1, 3)).toBe(33);
    expect(calcularPercentualConquista(2, 3)).toBe(67);
    expect(calcularPercentualConquista(3, 3)).toBe(100);
    expect(calcularPercentualConquista(5, 3)).toBe(100);
  });

  it('trata meta zero ou números inválidos como 0%', () => {
    expect(calcularPercentualConquista(0, 0)).toBe(0);
    expect(calcularPercentualConquista(2, -3)).toBe(0);
    expect(calcularPercentualConquista(Number.NaN, 3)).toBe(0);
    expect(calcularPercentualConquista(2, Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('texto de dias', () => {
  it('usa singular só para 1 dia', () => {
    expect(formatarDias(0)).toBe('0 dias');
    expect(formatarDias(1)).toBe('1 dia');
    expect(formatarDias(2)).toBe('2 dias');
  });
});
