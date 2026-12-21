import { describe, expect, it } from 'vitest';
import { criarEstadoInicial, gerarValores } from './grid';
import { marcarValor } from './progress';
import { classificarDia, sugerirValorHoje } from './suggestion';
import type { SinalValor, SugestaoDoDia } from './suggestion';
import type { EstadoDesafio, ModoDesafio } from './types';

const PALAVRAS_PROIBIDAS =
  /falh|err|atras|perd|zer|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu/i;

function congelar(estado: EstadoDesafio): EstadoDesafio {
  for (const risco of estado.riscos) Object.freeze(risco);
  Object.freeze(estado.riscos);
  return Object.freeze(estado);
}

function estadoComRiscos(modo: ModoDesafio, valores: number[]): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  for (const valor of valores) {
    const resultado = marcarValor(estado, valor, '2026-01-01');
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    estado = resultado.dados;
  }
  return estado;
}

function sugerir(
  estado: EstadoDesafio,
  hoje: string,
  diasDePagamento: readonly number[],
  sinal: SinalValor = 'normal',
): SugestaoDoDia | null {
  const resultado = sugerirValorHoje({ estado, hoje, diasDePagamento, sinal });
  if (!resultado.ok) throw new Error(`Sugestão recusada: ${resultado.erro}`);
  return resultado.sugestao;
}

function exigirSugestao(
  estado: EstadoDesafio,
  hoje: string,
  diasDePagamento: readonly number[],
  sinal: SinalValor = 'normal',
): SugestaoDoDia {
  const sugestao = sugerir(estado, hoje, diasDePagamento, sinal);
  if (sugestao === null) throw new Error('Esperava uma sugestão, veio null');
  return sugestao;
}

const VAZIO_30 = criarEstadoInicial('30');

describe('sugestão normal pelo calendário de pagamento', () => {
  it('no dia de pagamento sugere o maior valor livre', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-10', [10])).toEqual({
      valor: 30,
      origem: 'pagamento',
      motivo: 'Dia de pagamento: hoje dá R$ 30.',
    });
  });

  it('nos dois dias seguintes ao pagamento sugere o maior valor livre', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-11', [10])).toEqual({
      valor: 30,
      origem: 'pagamento',
      motivo: 'Um dia depois do pagamento: hoje dá R$ 30.',
    });
    expect(exigirSugestao(VAZIO_30, '2026-03-12', [10])).toEqual({
      valor: 30,
      origem: 'pagamento',
      motivo: 'Dois dias depois do pagamento: hoje dá R$ 30.',
    });
  });

  it('três dias depois já é dia comum', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-13', [10])).toEqual({
      valor: 15,
      origem: 'dia-comum',
      motivo: 'Dia comum: R$ 15 fica no meio dos valores livres.',
    });
  });

  it('na véspera sugere o menor valor livre e diz quantos dias faltam', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-09', [10])).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    });
    expect(exigirSugestao(VAZIO_30, '2026-03-08', [10])).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Faltam 2 dias pro seu pagamento, então hoje dá R$ 1.',
    });
  });

  it('três dias antes já é dia comum', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-07', [10])).toEqual({
      valor: 15,
      origem: 'dia-comum',
      motivo: 'Dia comum: R$ 15 fica no meio dos valores livres.',
    });
  });

  it('ignora valores já riscados ao escolher o maior e o menor', () => {
    const estado = estadoComRiscos('30', [1, 2, 3, 26, 27, 28, 29, 30]);
    expect(exigirSugestao(estado, '2026-03-10', [10])).toEqual({
      valor: 25,
      origem: 'pagamento',
      motivo: 'Dia de pagamento: hoje dá R$ 25.',
    });
    expect(exigirSugestao(estado, '2026-03-09', [10])).toEqual({
      valor: 4,
      origem: 'vespera',
      motivo: 'Falta 1 dia pro seu pagamento, então hoje dá R$ 4.',
    });
  });
});

describe('dia comum pela mediana dos valores livres', () => {
  it('grade completa do Desafio 30: mediana 15,5 com empate entre 15 e 16, vence o menor', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-20', [1]).valor).toBe(15);
    expect(exigirSugestao(VAZIO_30, '2026-03-20', [1]).origem).toBe('dia-comum');
  });

  it('livres [1, 2, 4, 5]: mediana 3, empate entre 2 e 4, vence o menor', () => {
    const estado = estadoComRiscos('30', [3, ...Array.from({ length: 25 }, (_, i) => i + 6)]);
    const sugestao = exigirSugestao(estado, '2026-03-20', [1]);
    expect(sugestao.valor).toBe(2);
    expect(sugestao.origem).toBe('dia-comum');
  });

  it('livres [1, 2, 3, 10, 30]: mediana 3, sugere o próprio 3', () => {
    const riscados = [
      ...Array.from({ length: 6 }, (_, i) => i + 4),
      ...Array.from({ length: 19 }, (_, i) => i + 11),
    ];
    const estado = estadoComRiscos('30', riscados);
    expect(exigirSugestao(estado, '2026-03-20', [1]).valor).toBe(3);
  });

  it('livres 11 a 30: mediana 20,5, empate entre 20 e 21, vence o menor', () => {
    const estado = estadoComRiscos('30', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(exigirSugestao(estado, '2026-03-20', [1]).valor).toBe(20);
  });

  it('mediana ímpar com valores riscados no meio da grade', () => {
    const estado = estadoComRiscos('30', [5, 12, 30]);
    expect(exigirSugestao(estado, '2026-03-20', [1]).valor).toBe(16);
  });
});

describe('pouco e sobrou vencem o calendário', () => {
  it('"pouco" sugere o menor valor livre mesmo no dia de pagamento', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-10', [10], 'pouco')).toEqual({
      valor: 1,
      origem: 'pouco',
      motivo: 'Hoje é dia de pouco: R$ 1, o menor valor livre.',
    });
  });

  it('"sobrou" sugere o maior valor livre mesmo na véspera do pagamento', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-09', [10], 'sobrou')).toEqual({
      valor: 30,
      origem: 'sobrou',
      motivo: 'Sobrou: R$ 30, o maior valor livre.',
    });
  });

  it('"pouco" e "sobrou" respeitam os valores já riscados', () => {
    const estado = estadoComRiscos('30', [1, 2, 3, 26, 27, 28, 29, 30]);
    expect(exigirSugestao(estado, '2026-03-20', [1], 'pouco').valor).toBe(4);
    expect(exigirSugestao(estado, '2026-03-20', [1], 'sobrou').valor).toBe(25);
  });
});

describe('grade completa', () => {
  it('devolve "sem sugestão" de forma explícita, sem erro, para qualquer sinal', () => {
    const estado = estadoComRiscos('30', gerarValores('30'));
    for (const sinal of ['pouco', 'normal', 'sobrou'] as const) {
      expect(sugerirValorHoje({ estado, hoje: '2026-03-10', diasDePagamento: [10], sinal })).toEqual({
        ok: true,
        sugestao: null,
      });
    }
  });
});

describe('virada de mês e de ano', () => {
  it('pagamento dia 1: véspera cai no fim do mês anterior', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-31', [1])).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    });
    expect(exigirSugestao(VAZIO_30, '2026-03-30', [1])).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Faltam 2 dias pro seu pagamento, então hoje dá R$ 1.',
    });
    expect(exigirSugestao(VAZIO_30, '2026-04-01', [1]).origem).toBe('pagamento');
    expect(exigirSugestao(VAZIO_30, '2026-04-03', [1]).motivo).toBe(
      'Dois dias depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2026-04-04', [1]).origem).toBe('dia-comum');
  });

  it('pagamento dia 30: os dias seguintes caem no mês seguinte', () => {
    expect(exigirSugestao(VAZIO_30, '2026-05-01', [30])).toEqual({
      valor: 30,
      origem: 'pagamento',
      motivo: 'Um dia depois do pagamento: hoje dá R$ 30.',
    });
    expect(exigirSugestao(VAZIO_30, '2026-05-02', [30]).motivo).toBe(
      'Dois dias depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2026-05-03', [30]).origem).toBe('dia-comum');
    expect(exigirSugestao(VAZIO_30, '2026-04-29', [30]).motivo).toBe(
      'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    );
  });

  it('virada de ano: pagamento dia 1 em janeiro', () => {
    expect(exigirSugestao(VAZIO_30, '2026-12-31', [1])).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    });
    expect(exigirSugestao(VAZIO_30, '2026-12-30', [1])).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Faltam 2 dias pro seu pagamento, então hoje dá R$ 1.',
    });
    expect(exigirSugestao(VAZIO_30, '2027-01-01', [1]).motivo).toBe('Dia de pagamento: hoje dá R$ 30.');
    expect(exigirSugestao(VAZIO_30, '2027-01-03', [1]).motivo).toBe(
      'Dois dias depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2027-01-04', [1]).origem).toBe('dia-comum');
  });

  it('virada de ano: pagamento dia 31 em dezembro alcança o dia 1 e 2 de janeiro', () => {
    expect(exigirSugestao(VAZIO_30, '2027-01-01', [31]).motivo).toBe(
      'Um dia depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2027-01-02', [31]).motivo).toBe(
      'Dois dias depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2027-01-03', [31]).origem).toBe('dia-comum');
  });
});

describe('pagamento dia 31 em mês curto', () => {
  it('fevereiro comum: dia 31 vale no dia 28', () => {
    expect(exigirSugestao(VAZIO_30, '2026-02-28', [31]).motivo).toBe('Dia de pagamento: hoje dá R$ 30.');
    expect(exigirSugestao(VAZIO_30, '2026-02-27', [31]).motivo).toBe(
      'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    );
    expect(exigirSugestao(VAZIO_30, '2026-02-26', [31]).motivo).toBe(
      'Faltam 2 dias pro seu pagamento, então hoje dá R$ 1.',
    );
    expect(exigirSugestao(VAZIO_30, '2026-02-25', [31]).origem).toBe('dia-comum');
    expect(exigirSugestao(VAZIO_30, '2026-03-01', [31]).motivo).toBe(
      'Um dia depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2026-03-02', [31]).motivo).toBe(
      'Dois dias depois do pagamento: hoje dá R$ 30.',
    );
  });

  it('fevereiro bissexto: dia 31 vale no dia 29', () => {
    expect(exigirSugestao(VAZIO_30, '2028-02-29', [31]).motivo).toBe('Dia de pagamento: hoje dá R$ 30.');
    expect(exigirSugestao(VAZIO_30, '2028-02-28', [31]).motivo).toBe(
      'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    );
    expect(exigirSugestao(VAZIO_30, '2028-02-27', [31]).motivo).toBe(
      'Faltam 2 dias pro seu pagamento, então hoje dá R$ 1.',
    );
    expect(exigirSugestao(VAZIO_30, '2028-02-26', [31]).origem).toBe('dia-comum');
    expect(exigirSugestao(VAZIO_30, '2028-03-01', [31]).motivo).toBe(
      'Um dia depois do pagamento: hoje dá R$ 30.',
    );
    expect(exigirSugestao(VAZIO_30, '2028-03-02', [31]).motivo).toBe(
      'Dois dias depois do pagamento: hoje dá R$ 30.',
    );
  });

  it('abril (30 dias): dia 31 vale no dia 30', () => {
    expect(exigirSugestao(VAZIO_30, '2026-04-30', [31]).motivo).toBe('Dia de pagamento: hoje dá R$ 30.');
    expect(exigirSugestao(VAZIO_30, '2026-04-29', [31]).motivo).toBe(
      'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    );
    expect(exigirSugestao(VAZIO_30, '2026-05-01', [31]).motivo).toBe(
      'Um dia depois do pagamento: hoje dá R$ 30.',
    );
  });

  it('dia 30 em fevereiro também cai no último dia do mês', () => {
    expect(exigirSugestao(VAZIO_30, '2026-02-28', [30]).motivo).toBe('Dia de pagamento: hoje dá R$ 30.');
    expect(exigirSugestao(VAZIO_30, '2028-02-29', [30]).motivo).toBe('Dia de pagamento: hoje dá R$ 30.');
    expect(exigirSugestao(VAZIO_30, '2026-03-01', [30]).motivo).toBe(
      'Um dia depois do pagamento: hoje dá R$ 30.',
    );
  });
});

describe('dois dias de pagamento e janelas cruzadas', () => {
  it('pagamentos 10 e 12: no dia 11 a janela de pagamento vence a véspera', () => {
    expect(classificarDia('2026-03-09', [10, 12])).toEqual({ tipo: 'vespera', diasAte: 1 });
    expect(classificarDia('2026-03-10', [10, 12])).toEqual({ tipo: 'pagamento', diasDepois: 0 });
    expect(classificarDia('2026-03-11', [10, 12])).toEqual({ tipo: 'pagamento', diasDepois: 1 });
    expect(classificarDia('2026-03-12', [10, 12])).toEqual({ tipo: 'pagamento', diasDepois: 0 });
    expect(classificarDia('2026-03-13', [10, 12])).toEqual({ tipo: 'pagamento', diasDepois: 1 });
    expect(classificarDia('2026-03-14', [10, 12])).toEqual({ tipo: 'pagamento', diasDepois: 2 });
    expect(classificarDia('2026-03-15', [10, 12])).toEqual({ tipo: 'comum' });
  });

  it('no dia 11 com pagamentos 10 e 12 sugere o maior valor, não o menor', () => {
    expect(exigirSugestao(VAZIO_30, '2026-03-11', [10, 12])).toEqual({
      valor: 30,
      origem: 'pagamento',
      motivo: 'Um dia depois do pagamento: hoje dá R$ 30.',
    });
  });

  it('pagamentos 10 e 11: o dia 12 é "um dia depois" do pagamento do dia 11', () => {
    expect(classificarDia('2026-03-11', [10, 11])).toEqual({ tipo: 'pagamento', diasDepois: 0 });
    expect(classificarDia('2026-03-12', [10, 11])).toEqual({ tipo: 'pagamento', diasDepois: 1 });
    expect(classificarDia('2026-03-13', [10, 11])).toEqual({ tipo: 'pagamento', diasDepois: 2 });
    expect(classificarDia('2026-03-14', [10, 11])).toEqual({ tipo: 'comum' });
  });

  it('pagamentos 5 e 20: cobre vésperas, pagamentos e dias comuns do mês', () => {
    const esperado: Array<[string, string, string]> = [
      ['2026-03-03', 'vespera', 'vespera'],
      ['2026-03-04', 'vespera', 'vespera'],
      ['2026-03-05', 'pagamento', 'pagamento'],
      ['2026-03-06', 'pagamento', 'pagamento'],
      ['2026-03-07', 'pagamento', 'pagamento'],
      ['2026-03-08', 'dia-comum', 'comum'],
      ['2026-03-18', 'vespera', 'vespera'],
      ['2026-03-19', 'vespera', 'vespera'],
      ['2026-03-20', 'pagamento', 'pagamento'],
      ['2026-03-21', 'pagamento', 'pagamento'],
      ['2026-03-22', 'pagamento', 'pagamento'],
      ['2026-03-23', 'dia-comum', 'comum'],
    ];
    for (const [dia, origem, tipo] of esperado) {
      expect(exigirSugestao(VAZIO_30, dia, [5, 20]).origem).toBe(origem);
      expect(classificarDia(dia, [5, 20]).tipo).toBe(tipo);
    }
  });

  it('a ordem dos dias informados não importa', () => {
    for (const dia of ['2026-03-04', '2026-03-05', '2026-03-06', '2026-03-19', '2026-03-20', '2026-03-23']) {
      expect(classificarDia(dia, [20, 5])).toEqual(classificarDia(dia, [5, 20]));
      expect(exigirSugestao(VAZIO_30, dia, [20, 5])).toEqual(exigirSugestao(VAZIO_30, dia, [5, 20]));
    }
  });

  it('janelas que atravessam o mês com dois pagamentos', () => {
    expect(classificarDia('2026-12-31', [1, 15])).toEqual({ tipo: 'vespera', diasAte: 1 });
    expect(classificarDia('2027-01-01', [1, 15])).toEqual({ tipo: 'pagamento', diasDepois: 0 });
    expect(classificarDia('2026-12-30', [1, 15])).toEqual({ tipo: 'vespera', diasAte: 2 });
    expect(classificarDia('2027-01-02', [1, 15])).toEqual({ tipo: 'pagamento', diasDepois: 1 });
    expect(classificarDia('2027-01-03', [1, 15])).toEqual({ tipo: 'pagamento', diasDepois: 2 });
    expect(classificarDia('2027-01-04', [1, 15])).toEqual({ tipo: 'comum' });
  });
});

describe('entradas inválidas são recusadas sem lançar exceção', () => {
  function erroDe(entrada: Parameters<typeof sugerirValorHoje>[0]): string | null {
    const resultado = sugerirValorHoje(entrada);
    return resultado.ok ? null : resultado.erro;
  }

  it('data inválida', () => {
    for (const hoje of ['', '2026-02-30', '10/03/2026', '2026-3-10', '2026-03-10T10:00:00Z']) {
      expect(erroDe({ estado: VAZIO_30, hoje, diasDePagamento: [10], sinal: 'normal' })).toBe('data-invalida');
    }
  });

  it('nenhum dia de pagamento', () => {
    expect(erroDe({ estado: VAZIO_30, hoje: '2026-03-10', diasDePagamento: [], sinal: 'normal' })).toBe(
      'dias-de-pagamento-vazios',
    );
  });

  it('mais de dois dias de pagamento', () => {
    expect(erroDe({ estado: VAZIO_30, hoje: '2026-03-10', diasDePagamento: [1, 10, 20], sinal: 'normal' })).toBe(
      'dias-de-pagamento-demais',
    );
  });

  it('dia de pagamento fora de 1 a 31 ou não inteiro', () => {
    for (const diasDePagamento of [[0], [32], [-1], [1.5], [Number.NaN], [10, 0], [10, 32]]) {
      expect(erroDe({ estado: VAZIO_30, hoje: '2026-03-10', diasDePagamento, sinal: 'normal' })).toBe(
        'dia-de-pagamento-fora-do-intervalo',
      );
    }
  });

  it('dia de pagamento repetido', () => {
    expect(erroDe({ estado: VAZIO_30, hoje: '2026-03-10', diasDePagamento: [10, 10], sinal: 'normal' })).toBe(
      'dia-de-pagamento-repetido',
    );
  });

  it('sinal desconhecido', () => {
    expect(
      erroDe({
        estado: VAZIO_30,
        hoje: '2026-03-10',
        diasDePagamento: [10],
        sinal: 'muito' as SinalValor,
      }),
    ).toBe('sinal-invalido');
  });
});

describe('garantias: nunca sugere valor riscado, não altera entradas, motivo no tom', () => {
  it('em um mês inteiro e nos três sinais, a sugestão é sempre um valor livre', () => {
    const estado = estadoComRiscos('30', [1, 5, 15, 16, 30]);
    const riscados = new Set(estado.riscos.map((risco) => risco.valor));
    const livres = gerarValores('30').filter((valor) => !riscados.has(valor));
    const dias = Array.from({ length: 31 }, (_, indice) => `2026-01-${String(indice + 1).padStart(2, '0')}`);

    for (const hoje of dias) {
      for (const sinal of ['pouco', 'normal', 'sobrou'] as const) {
        const sugestao = exigirSugestao(estado, hoje, [1, 15], sinal);
        expect(riscados.has(sugestao.valor)).toBe(false);
        expect(livres).toContain(sugestao.valor);
        expect(sugestao.motivo).toContain(`R$ ${sugestao.valor}`);
      }
    }
  });

  it('o estado e os dias de pagamento recebidos não são alterados', () => {
    const estado = congelar(estadoComRiscos('30', [3, 9, 27]));
    const copia = structuredClone(estado);
    const diasDePagamento = Object.freeze([10, 25]);

    sugerirValorHoje({ estado, hoje: '2026-03-10', diasDePagamento, sinal: 'normal' });
    sugerirValorHoje({ estado, hoje: '2026-03-09', diasDePagamento, sinal: 'pouco' });
    sugerirValorHoje({ estado, hoje: '2026-03-20', diasDePagamento, sinal: 'sobrou' });

    expect(estado).toEqual(copia);
    expect(diasDePagamento).toEqual([10, 25]);
  });

  it('todos os motivos são curtos, terminam com ponto e não usam palavra proibida', () => {
    const estado = estadoComRiscos('30', [2, 3, 14, 15, 28, 29]);
    const motivos = new Set<string>();
    const dias = Array.from({ length: 31 }, (_, indice) => `2026-01-${String(indice + 1).padStart(2, '0')}`);

    for (const hoje of dias) {
      for (const sinal of ['pouco', 'normal', 'sobrou'] as const) {
        for (const diasDePagamento of [[1], [31], [1, 31], [10, 12], [5, 20]] as const) {
          motivos.add(exigirSugestao(estado, hoje, diasDePagamento, sinal).motivo);
        }
      }
    }

    // São 8 tipos de motivo: pouco, sobrou, pagamento hoje, +1, +2, véspera 1, véspera 2 e dia comum.
    expect(motivos.size).toBe(8);
    for (const motivo of motivos) {
      expect(motivo.endsWith('.')).toBe(true);
      expect(motivo.length).toBeLessThanOrEqual(80);
      expect(motivo).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(motivo).not.toMatch(/R\$\d/);
    }
  });
});
