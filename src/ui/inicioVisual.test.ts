import { describe, expect, it } from 'vitest';
import { criarEstadoInicialPersistido } from '../state/state';
import type { EstadoPersistido } from '../state/state';
import type { ResumoConquista } from './resumoProgresso';
import {
  LIMITE_PREVIA_365,
  faixaValoresInicio,
  legendaPreviaValores,
  montarDestaqueMedalha,
  montarPreviaValores,
  percentualPorValores,
  periodoDesafioInicio,
} from './inicioVisual';

function estadoBase(
  sobrescritas: Partial<EstadoPersistido> = {},
): EstadoPersistido {
  return {
    ...criarEstadoInicialPersistido({
      modo: '30',
      dataInicioDesafio: '2026-12-10',
      dataFinalDesafio: '2027-01-08',
      diasDePagamento: [5, 20],
      nome: 'Ana Souza',
      apelido: 'Aninha',
      arroba: 'ana.souza',
    }),
    ...sobrescritas,
  };
}

function destaque(
  sobrescritas: Partial<ResumoConquista> = {},
): ResumoConquista {
  return {
    tipo: 'proxima',
    id: 'tres-dias',
    nome: 'Três dias',
    descricao: 'Três dias seguidos de sequência.',
    progressoAtual: 2,
    meta: 3,
    falta: 1,
    unidade: 'dias',
    ...sobrescritas,
  };
}

describe('topo e faixa da tela inicial', () => {
  it('mostra o período real do desafio com as datas salvas', () => {
    expect(periodoDesafioInicio('2026-12-10', '2027-01-08')).toBe(
      'De 10/12/2026 a 08/01/2027',
    );
    expect(periodoDesafioInicio('2026-01-01', '2026-12-31')).toBe(
      'De 01/01/2026 a 31/12/2026',
    );
  });

  it('mostra a faixa real de valores de cada modo', () => {
    expect(faixaValoresInicio('30')).toBe('De R$ 1 a R$ 30');
    expect(faixaValoresInicio('365')).toBe('De R$ 1 a R$ 365');
  });
});

describe('destaque de medalha da tela inicial', () => {
  it('sem conquista avaliada, explica sem inventar medalha e oferece tentar de novo', () => {
    const semMedalha = montarDestaqueMedalha(null);
    expect(semMedalha).toEqual({
      tipo: null,
      selo: null,
      titulo: 'Suas medalhas',
      detalhe: 'Medalhas indisponíveis agora. Tente de novo depois.',
    });
  });

  it('usa o nome real da medalha recente e a falta zero vira meta alcançada', () => {
    expect(
      montarDestaqueMedalha(
        destaque({ tipo: 'recente', nome: 'Primeiro risco', falta: 0, progressoAtual: 1, meta: 1 }),
      ),
    ).toEqual({
      tipo: 'recente',
      selo: 'Medalha recente',
      titulo: 'Primeiro risco',
      detalhe: 'Meta alcançada.',
    });
  });

  it('na próxima medalha, escreve a falta no singular e no plural', () => {
    expect(montarDestaqueMedalha(destaque({ falta: 1 }))).toMatchObject({
      selo: 'Próxima medalha',
      titulo: 'Três dias',
      detalhe: 'Falta 1 dia.',
    });
    expect(
      montarDestaqueMedalha(destaque({ falta: 2, unidade: 'dias', nome: 'Sete dias' })),
    ).toMatchObject({
      titulo: 'Sete dias',
      detalhe: 'Faltam 2 dias.',
    });
    expect(
      montarDestaqueMedalha(
        destaque({ falta: 1, unidade: 'valores', nome: 'Trinta valores' }),
      ),
    ).toMatchObject({ detalhe: 'Falta 1 valor.' });
    expect(
      montarDestaqueMedalha(
        destaque({ falta: 25, unidade: 'valores', nome: 'Trinta valores' }),
      ),
    ).toMatchObject({ detalhe: 'Faltam 25 valores.' });
  });

  it('formata a falta em reais e nas demais unidades sem centavos desnecessários', () => {
    expect(
      montarDestaqueMedalha(
        destaque({ unidade: 'reais', falta: 100, nome: 'Primeiro R$ 100' }),
      ),
    ).toMatchObject({ detalhe: 'Faltam R$ 100.' });
    expect(
      montarDestaqueMedalha(
        destaque({ unidade: 'reais', falta: 1, nome: 'Primeiro R$ 100' }),
      ),
    ).toMatchObject({ detalhe: 'Falta R$ 1.' });
    expect(
      montarDestaqueMedalha(
        destaque({ unidade: 'missoes', falta: 1, nome: 'Missão cumprida' }),
      ),
    ).toMatchObject({ detalhe: 'Falta 1 missão.' });
    expect(
      montarDestaqueMedalha(
        destaque({ unidade: 'depositos', falta: 2, nome: 'Sobrou!' }),
      ),
    ).toMatchObject({ detalhe: 'Faltam 2 depósitos.' });
  });
});

describe('progresso do desafio por valores', () => {
  it('mede a proporção de valores riscados, para casar com a legenda X de N valores', () => {
    expect(percentualPorValores(0, 30)).toBe(0);
    expect(percentualPorValores(3, 30)).toBe(10);
    expect(percentualPorValores(15, 30)).toBe(50);
    expect(percentualPorValores(30, 30)).toBe(100);
    expect(percentualPorValores(5, 365)).toBe(1.4);
    expect(percentualPorValores(365, 365)).toBe(100);
  });

  it('limita valores fora da faixa e evita divisão por zero', () => {
    expect(percentualPorValores(0, 0)).toBe(0);
    expect(percentualPorValores(40, 30)).toBe(100);
    expect(percentualPorValores(-3, 30)).toBe(0);
  });
});

describe('prévia real dos valores do desafio', () => {
  it('no Desafio 30 mostra a grade inteira, com contagens reais e legenda nula', () => {
    const estado = estadoBase({
      riscos: [
        { valor: 1, data: '2026-12-24' },
        { valor: 2, data: '2026-12-25' },
        { valor: 3, data: '2026-12-25' },
      ],
    });
    const previa = montarPreviaValores(estado, '2026-12-26');

    expect(previa.celulas).toHaveLength(30);
    expect(previa.quantidadeTotal).toBe(30);
    expect(previa.quantidadeExibida).toBe(30);
    expect(previa.completa).toBe(true);
    expect(previa.riscados).toBe(3);
    expect(previa.livres + previa.riscados + (previa.sugestao === null ? 0 : 1)).toBe(30);
    expect(previa.celulas[0]).toMatchObject({ valor: 1, estado: 'riscado' });
    expect(previa.celulas[1]).toMatchObject({ valor: 2, estado: 'riscado' });
    expect(previa.celulas[2]).toMatchObject({ valor: 3, estado: 'riscado' });
    expect(previa.celulas[3]).toMatchObject({ valor: 4, estado: 'livre' });
    expect(previa.rotuloAcessivel).toMatch(/^Valores do desafio: 3 riscados, \d+ livres/);
    expect(legendaPreviaValores(previa)).toBeNull();
  });

  it('no Desafio 365 mostra só os primeiros 18 valores como prévia e liga a legenda à grade completa', () => {
    const estado = estadoBase({
      modo: '365',
      dataInicioDesafio: '2026-01-01',
      dataFinalDesafio: '2026-12-31',
      riscos: [
        { valor: 5, data: '2026-12-25' },
        { valor: 300, data: '2026-12-25' },
      ],
    });
    const previa = montarPreviaValores(estado, '2026-12-26');

    expect(LIMITE_PREVIA_365).toBe(18);
    expect(previa.celulas).toHaveLength(18);
    expect(previa.quantidadeTotal).toBe(365);
    expect(previa.quantidadeExibida).toBe(18);
    expect(previa.completa).toBe(false);
    expect(previa.riscados).toBe(1);
    expect(previa.celulas[0]?.valor).toBe(1);
    expect(previa.celulas[4]).toMatchObject({ valor: 5, estado: 'riscado' });
    expect(previa.celulas[17]?.valor).toBe(18);
    expect(previa.celulas.some((celula) => celula.valor === 300)).toBe(false);
    expect(legendaPreviaValores(previa)).toBe(
      'Prévia dos 18 primeiros de 365 valores.',
    );
    expect(previa.rotuloAcessivel).toMatch(
      /^Prévia dos primeiros 18 de 365 valores: 1 riscado e 17 livres/,
    );
  });

  it('não altera o estado recebido e acompanha a sugestão real de hoje quando ela cai na prévia', () => {
    const estado = estadoBase();
    const antes = JSON.stringify(estado);
    const primeira = montarPreviaValores(estado, '2026-12-26');
    const segunda = montarPreviaValores(estado, '2026-12-26');

    expect(JSON.stringify(estado)).toBe(antes);
    expect(segunda).toEqual(primeira);
    const sugeridas = primeira.celulas.filter((celula) => celula.estado === 'sugerido');
    expect(sugeridas.length).toBeLessThanOrEqual(1);
    if (sugeridas.length === 1) {
      expect(primeira.sugestao).toBe(sugeridas[0]?.valor);
    }
  });
});
