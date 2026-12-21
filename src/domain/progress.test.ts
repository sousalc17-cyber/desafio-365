import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from './grid';
import { calcularProgresso, desmarcarValor, marcarValor } from './progress';
import type { EstadoDesafio } from './types';

const HOJE = '2026-03-10';
const ONTEM = '2026-03-09';

function congelar(estado: EstadoDesafio): EstadoDesafio {
  for (const risco of estado.riscos) {
    Object.freeze(risco);
  }
  Object.freeze(estado.riscos);
  return Object.freeze(estado);
}

function marcarOuFalhar(estado: EstadoDesafio, valor: number, data: string): EstadoDesafio {
  const resultado = marcarValor(estado, valor, data);
  if (!resultado.ok) {
    throw new Error(`Esperava sucesso ao marcar ${valor}, veio ${resultado.erro}`);
  }
  return resultado.dados;
}

describe('marcar valores', () => {
  it('aceita vários valores no mesmo dia guardando a data civil de cada risco', () => {
    let estado = criarEstadoInicial('30');
    estado = marcarOuFalhar(estado, 5, HOJE);
    estado = marcarOuFalhar(estado, 12, HOJE);
    estado = marcarOuFalhar(estado, 30, HOJE);

    expect(estado.riscos).toEqual([
      { valor: 5, data: HOJE },
      { valor: 12, data: HOJE },
      { valor: 30, data: HOJE },
    ]);
  });

  it('recusa riscar o mesmo valor duas vezes, inclusive em dias diferentes', () => {
    const estado = marcarOuFalhar(criarEstadoInicial('30'), 10, HOJE);

    expect(marcarValor(estado, 10, HOJE)).toEqual({ ok: false, erro: 'valor-ja-riscado' });
    expect(marcarValor(estado, 10, '2026-03-11')).toEqual({ ok: false, erro: 'valor-ja-riscado' });
    expect(estado.riscos).toHaveLength(1);
  });

  it('recusa valor fora do modo', () => {
    const desafio30 = criarEstadoInicial('30');
    expect(marcarValor(desafio30, 0, HOJE)).toEqual({ ok: false, erro: 'valor-fora-do-modo' });
    expect(marcarValor(desafio30, 31, HOJE)).toEqual({ ok: false, erro: 'valor-fora-do-modo' });
    expect(marcarValor(desafio30, 1.5, HOJE)).toEqual({ ok: false, erro: 'valor-fora-do-modo' });
    expect(marcarValor(desafio30, -3, HOJE)).toEqual({ ok: false, erro: 'valor-fora-do-modo' });

    const desafio365 = criarEstadoInicial('365');
    expect(marcarValor(desafio365, 366, HOJE)).toEqual({ ok: false, erro: 'valor-fora-do-modo' });
    expect(marcarValor(desafio365, 30, HOJE).ok).toBe(true);
  });

  it('recusa data que não é civil válida', () => {
    const estado = criarEstadoInicial('30');
    expect(marcarValor(estado, 5, '10/03/2026')).toEqual({ ok: false, erro: 'data-invalida' });
    expect(marcarValor(estado, 5, '2026-02-30')).toEqual({ ok: false, erro: 'data-invalida' });
    expect(marcarValor(estado, 5, '')).toEqual({ ok: false, erro: 'data-invalida' });
  });

  it('não altera o estado recebido', () => {
    const original = congelar(marcarOuFalhar(criarEstadoInicial('30'), 7, HOJE));
    const copia = structuredClone(original);

    const resultado = marcarValor(original, 8, HOJE);
    expect(resultado.ok).toBe(true);
    expect(original).toEqual(copia);
    if (resultado.ok) {
      expect(resultado.dados).not.toBe(original);
      expect(resultado.dados.riscos).not.toBe(original.riscos);
    }
  });
});

describe('desmarcar valores', () => {
  it('permite desmarcar no mesmo dia e mantém os outros riscos', () => {
    let estado = criarEstadoInicial('30');
    estado = marcarOuFalhar(estado, 5, HOJE);
    estado = marcarOuFalhar(estado, 12, HOJE);

    const resultado = desmarcarValor(estado, 5, HOJE);
    expect(resultado).toEqual({ ok: true, dados: { modo: '30', riscos: [{ valor: 12, data: HOJE }] } });
  });

  it('recusa desmarcar valor riscado em dia anterior', () => {
    const estado = congelar(marcarOuFalhar(criarEstadoInicial('30'), 12, ONTEM));

    expect(desmarcarValor(estado, 12, HOJE)).toEqual({ ok: false, erro: 'desmarcacao-dia-anterior' });
    expect(estado.riscos).toEqual([{ valor: 12, data: ONTEM }]);
  });

  it('recusa desmarcar valor que não está riscado', () => {
    const estado = criarEstadoInicial('30');
    expect(desmarcarValor(estado, 12, HOJE)).toEqual({ ok: false, erro: 'valor-nao-riscado' });

    const comRisco = marcarOuFalhar(estado, 5, HOJE);
    expect(desmarcarValor(comRisco, 6, HOJE)).toEqual({ ok: false, erro: 'valor-nao-riscado' });
    expect(desmarcarValor(comRisco, 31, HOJE)).toEqual({ ok: false, erro: 'valor-nao-riscado' });
  });

  it('recusa data de referência inválida', () => {
    const estado = marcarOuFalhar(criarEstadoInicial('30'), 5, HOJE);
    expect(desmarcarValor(estado, 5, '2026-02-30')).toEqual({ ok: false, erro: 'data-invalida' });
  });

  it('permite riscar de novo um valor desmarcado no mesmo dia', () => {
    const estado = marcarOuFalhar(criarEstadoInicial('30'), 5, HOJE);
    const desmarcado = desmarcarValor(estado, 5, HOJE);
    expect(desmarcado.ok).toBe(true);
    if (!desmarcado.ok) return;

    const remarcado = marcarValor(desmarcado.dados, 5, HOJE);
    expect(remarcado.ok).toBe(true);
    if (remarcado.ok) {
      expect(remarcado.dados.riscos).toEqual([{ valor: 5, data: HOJE }]);
    }
  });

  it('não altera o estado recebido', () => {
    const original = congelar(marcarOuFalhar(criarEstadoInicial('30'), 7, HOJE));
    const copia = structuredClone(original);

    const resultado = desmarcarValor(original, 7, HOJE);
    expect(resultado.ok).toBe(true);
    expect(original).toEqual(copia);
    if (resultado.ok) {
      expect(resultado.dados.riscos).toEqual([]);
    }
  });
});

describe('cálculos de progresso', () => {
  it('desafio vazio: tudo zero e todos os valores livres', () => {
    const progresso = calcularProgresso(criarEstadoInicial('30'));
    expect(progresso).toEqual({
      modo: '30',
      guardado: 0,
      total: 465,
      percentual: 0,
      quantidadeRiscada: 0,
      quantidadeTotal: 30,
      livres: Array.from({ length: 30 }, (_, indice) => indice + 1),
    });
  });

  it('calcula guardado, percentual, quantidade e livres após vários riscos', () => {
    let estado = criarEstadoInicial('30');
    estado = marcarOuFalhar(estado, 5, HOJE);
    estado = marcarOuFalhar(estado, 12, HOJE);
    estado = marcarOuFalhar(estado, 30, '2026-03-11');

    const progresso = calcularProgresso(estado);
    expect(progresso.guardado).toBe(47);
    expect(progresso.total).toBe(465);
    expect(progresso.percentual).toBe(10.1);
    expect(progresso.quantidadeRiscada).toBe(3);
    expect(progresso.quantidadeTotal).toBe(30);
    expect(progresso.livres).toHaveLength(27);
    expect(progresso.livres).not.toContain(5);
    expect(progresso.livres).not.toContain(12);
    expect(progresso.livres).not.toContain(30);
    expect(progresso.livres[0]).toBe(1);
    expect(progresso.livres.at(-1)).toBe(29);
    expect([...progresso.livres].sort((a, b) => a - b)).toEqual(progresso.livres);
  });

  it('desmarcar um valor devolve o valor para os livres e recalcula os números', () => {
    let estado = marcarOuFalhar(criarEstadoInicial('30'), 10, HOJE);
    estado = marcarOuFalhar(estado, 20, HOJE);
    const desmarcado = desmarcarValor(estado, 10, HOJE);
    expect(desmarcado.ok).toBe(true);
    if (!desmarcado.ok) return;

    const progresso = calcularProgresso(desmarcado.dados);
    expect(progresso.guardado).toBe(20);
    expect(progresso.quantidadeRiscada).toBe(1);
    expect(progresso.livres).toContain(10);
    expect(progresso.livres).not.toContain(20);
  });

  it('modo 365: 100 primeiros valores somam R$ 5.050', () => {
    let estado = criarEstadoInicial('365');
    for (let valor = 1; valor <= 100; valor += 1) {
      estado = marcarOuFalhar(estado, valor, HOJE);
    }

    const progresso = calcularProgresso(estado);
    expect(progresso.guardado).toBe(5050);
    expect(progresso.total).toBe(66795);
    expect(progresso.percentual).toBe(7.6);
    expect(progresso.quantidadeRiscada).toBe(100);
    expect(progresso.quantidadeTotal).toBe(365);
    expect(progresso.livres).toHaveLength(265);
    expect(progresso.livres[0]).toBe(101);
  });

  it('grade completa: guardado igual ao total, 100% e nenhum livre', () => {
    let estado = criarEstadoInicial('30');
    for (let valor = 1; valor <= 30; valor += 1) {
      estado = marcarOuFalhar(estado, valor, HOJE);
    }

    const progresso = calcularProgresso(estado);
    expect(progresso.guardado).toBe(465);
    expect(progresso.percentual).toBe(100);
    expect(progresso.quantidadeRiscada).toBe(30);
    expect(progresso.livres).toEqual([]);
  });

  it('não altera o estado recebido e devolve um array de livres novo', () => {
    const original = congelar(marcarOuFalhar(criarEstadoInicial('30'), 9, HOJE));
    const copia = structuredClone(original);

    const primeiro = calcularProgresso(original);
    const segundo = calcularProgresso(original);
    expect(original).toEqual(copia);
    expect(primeiro.livres).not.toBe(segundo.livres);
    expect(primeiro.livres).toEqual(segundo.livres);
  });
});
