import { describe, expect, it } from 'vitest';
import { avaliarConquistas } from './achievements';
import { criarEstadoInicial, gerarValores } from './grid';
import { calcularNivel } from './level';
import {
  DEFINICOES_MISSAO,
  DURACAO_MISSAO_EM_DIAS,
  MENSAGEM_MISSAO_CUMPRIDA,
  MENSAGEM_MISSAO_EXPIRADA,
  avaliarMissaoSemanal,
} from './mission';
import type { AvaliacaoMissao, EntradaMissao, Missao, TipoMissao } from './mission';
import { calcularProgresso, marcarValor } from './progress';
import { calcularMediaRestante } from './resilience';
import { calcularSequencia } from './streak';
import type { EstadoDesafio, ModoDesafio } from './types';

const PALAVRAS_PROIBIDAS =
  /falh|err|atras|perd|zer|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

const INICIO = '2026-03-02'; // janela: 02/03 a 08/03
const FIM = '2026-03-08';

function congelar(estado: EstadoDesafio): EstadoDesafio {
  for (const risco of estado.riscos) Object.freeze(risco);
  Object.freeze(estado.riscos);
  return Object.freeze(estado);
}

function marcar(estado: EstadoDesafio, data: string, valores: readonly number[]): EstadoDesafio {
  let atual = estado;
  for (const valor of valores) {
    const resultado = marcarValor(atual, valor, data);
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    atual = resultado.dados;
  }
  return atual;
}

function estadoComValores(
  modo: ModoDesafio,
  valores: readonly number[],
  data = '2026-02-20',
): EstadoDesafio {
  return marcar(criarEstadoInicial(modo), data, valores);
}

function estadoPorDia(
  entradas: ReadonlyArray<readonly [string, readonly number[]]>,
  modo: ModoDesafio = '30',
): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  for (const [data, valores] of entradas) {
    estado = marcar(estado, data, valores);
  }
  return estado;
}

function avaliar(entrada: EntradaMissao): AvaliacaoMissao {
  const resultado = avaliarMissaoSemanal(entrada);
  if (!resultado.ok) throw new Error(`Missão recusada: ${resultado.erro}`);
  return resultado.avaliacao;
}

function missaoDe(entrada: EntradaMissao): Missao {
  const missao = avaliar(entrada).missao;
  if (missao === null) throw new Error('Esperava uma missão');
  return missao;
}

function base(sobrescritas: Partial<EntradaMissao> = {}): EntradaMissao {
  return {
    estado: criarEstadoInicial('30'),
    hoje: '2026-03-04',
    dataInicio: INICIO,
    diasDePagamento: [15],
    mediaRestante: 10,
    ...sobrescritas,
  };
}

describe('seleção determinística dos três tipos de missão', () => {
  it('com dia de pagamento na janela e valor livre acima da média: Dia de pagamento', () => {
    const missao = missaoDe(base({ diasDePagamento: [5], hoje: '2026-03-02' }));
    expect(missao.tipo).toBe('dia-de-pagamento');
    expect(missao.titulo).toBe('Dia de pagamento');
    expect(missao.id).toBe('missao-2026-03-02-dia-de-pagamento');
    expect(missao.dataInicio).toBe(INICIO);
    expect(missao.dataFinal).toBe(FIM);
    expect(missao.meta).toBe(1);
    expect(missao.progresso).toBe(0);
    expect(missao.falta).toBe(1);
    expect(missao.situacao).toBe('em-andamento');
    expect(missao.descricao).toBe(DEFINICOES_MISSAO['dia-de-pagamento'].descricao);
    expect(DURACAO_MISSAO_EM_DIAS).toBe(7);
  });

  it('sem dia de pagamento na janela alterna pela paridade das missões encerradas', () => {
    const par0 = missaoDe(base({ missoesEncerradas: 0 }));
    expect(par0.tipo).toBe('cinco-valores');
    expect(par0.titulo).toBe('Cinco valores');
    expect(par0.id).toBe('missao-2026-03-02-cinco-valores');
    expect(par0.dataFinal).toBe(FIM);
    expect(par0.meta).toBe(5);

    const padrao = missaoDe(base());
    expect(padrao.tipo).toBe('cinco-valores');

    const impar1 = missaoDe(base({ missoesEncerradas: 1 }));
    expect(impar1.tipo).toBe('quatro-dias');
    expect(impar1.titulo).toBe('Quatro dias');
    expect(impar1.id).toBe('missao-2026-03-02-quatro-dias');
    expect(impar1.meta).toBe(4);

    expect(missaoDe(base({ missoesEncerradas: 2 })).tipo).toBe('cinco-valores');
    expect(missaoDe(base({ missoesEncerradas: 3 })).tipo).toBe('quatro-dias');
    expect(missaoDe(base({ missoesEncerradas: 4 })).tipo).toBe('cinco-valores');
  });

  it('as mesmas entradas geram sempre a mesma missão, sem sorteio', () => {
    const entrada = base({ diasDePagamento: [5], estado: estadoComValores('30', [1, 2]) });
    const primeira = avaliarMissaoSemanal(entrada);
    const segunda = avaliarMissaoSemanal(entrada);
    const terceira = avaliarMissaoSemanal({ ...entrada });
    expect(primeira).toEqual(segunda);
    expect(primeira).toEqual(terceira);
    expect(primeira.ok).toBe(true);
    if (primeira.ok) {
      expect(primeira.avaliacao.missao?.id).toBe('missao-2026-03-02-dia-de-pagamento');
    }
  });

  it('dia de pagamento no primeiro e no último dia da janela', () => {
    const primeiroDia = missaoDe(
      base({ dataInicio: '2026-03-05', hoje: '2026-03-05', diasDePagamento: [5] }),
    );
    expect(primeiroDia.tipo).toBe('dia-de-pagamento');
    expect(primeiroDia.dataInicio).toBe('2026-03-05');
    expect(primeiroDia.dataFinal).toBe('2026-03-11');

    const ultimoDia = missaoDe(base({ diasDePagamento: [8], hoje: INICIO }));
    expect(ultimoDia.tipo).toBe('dia-de-pagamento');
    expect(ultimoDia.dataInicio).toBe(INICIO);
    expect(ultimoDia.dataFinal).toBe(FIM);
  });

  it('dia 31 em mês curto cai no último dia do mês (fevereiro)', () => {
    // Janela 25/02 a 03/03/2026; o dia 31 de fevereiro vira 28/02, dentro da janela.
    const missao = missaoDe(
      base({
        dataInicio: '2026-02-25',
        hoje: '2026-02-25',
        diasDePagamento: [31],
      }),
    );
    expect(missao.tipo).toBe('dia-de-pagamento');
    expect(missao.dataFinal).toBe('2026-03-03');
  });

  it('com dia de pagamento mas sem valor livre acima da média, cai na alternância', () => {
    // Média 30: o maior livre é 30, que não é acima de 30.
    const par = missaoDe(base({ diasDePagamento: [5], mediaRestante: 30 }));
    expect(par.tipo).toBe('cinco-valores');
    const impar = missaoDe(
      base({ diasDePagamento: [5], mediaRestante: 30, missoesEncerradas: 1 }),
    );
    expect(impar.tipo).toBe('quatro-dias');

    // Média 29: 30 é estritamente maior, então vira Dia de pagamento.
    const acima = missaoDe(base({ diasDePagamento: [5], mediaRestante: 29 }));
    expect(acima.tipo).toBe('dia-de-pagamento');

    // Com o 30 já riscado, o maior livre é 29, que empata com a média e não é acima.
    const semAcima = estadoComValores('30', [30]);
    expect(
      missaoDe(base({ estado: semAcima, diasDePagamento: [5], mediaRestante: 29 })).tipo,
    ).toBe('cinco-valores');
  });

  it('janela atravessando virada de ano reconhece o dia de pagamento dentro dela', () => {
    const inicio = '2026-12-29';
    const comPagamento = missaoDe(
      base({ dataInicio: inicio, hoje: inicio, diasDePagamento: [2] }),
    );
    expect(comPagamento.tipo).toBe('dia-de-pagamento');
    expect(comPagamento.dataFinal).toBe('2027-01-04');

    const semPagamento = missaoDe(
      base({ dataInicio: inicio, hoje: inicio, diasDePagamento: [15] }),
    );
    expect(semPagamento.tipo).toBe('cinco-valores');
  });
});

describe('progresso e situação em andamento', () => {
  it('Cinco valores em andamento: riscos fora da janela e futuros não contam', () => {
    const estado = estadoPorDia([
      ['2026-03-01', [1]], // antes da janela
      ['2026-03-02', [2]],
      ['2026-03-04', [3]],
      ['2026-03-05', [4]], // futuro em relação a hoje (04/03)
      ['2026-03-09', [5]], // depois do fim da janela
    ]);
    const hoje = '2026-03-04';
    const missao = missaoDe(base({ estado, hoje }));
    expect(missao.tipo).toBe('cinco-valores');
    expect(missao.situacao).toBe('em-andamento');
    expect(missao.progresso).toBe(2);
    expect(missao.meta).toBe(5);
    expect(missao.falta).toBe(3);

    // No dia 05/03 o risco que era futuro passa a contar; o de 09/03 continua fora.
    const diaSeguinte = missaoDe(base({ estado, hoje: '2026-03-05' }));
    expect(diaSeguinte.progresso).toBe(3);
    expect(diaSeguinte.falta).toBe(2);

    // Depois do fim da janela, o risco de 09/03 não conta: a missão expira com 3 de 5.
    const depois = missaoDe(base({ estado, hoje: '2026-03-10' }));
    expect(depois.situacao).toBe('expirada');
    expect(depois.progresso).toBe(3);
    expect(depois.falta).toBe(2);
  });

  it('primeiro e último dia da janela ainda ficam em andamento; depois expira', () => {
    const noInicio = missaoDe(base({ hoje: INICIO }));
    expect(noInicio.situacao).toBe('em-andamento');
    expect(noInicio.progresso).toBe(0);
    expect(noInicio.falta).toBe(5);

    const noFim = missaoDe(base({ hoje: FIM }));
    expect(noFim.situacao).toBe('em-andamento');

    const depois = missaoDe(base({ hoje: '2026-03-09' }));
    expect(depois.situacao).toBe('expirada');
    expect(depois.progresso).toBe(0);
    expect(depois.falta).toBe(5);
  });

  it('antes do início da janela a missão fica aguardando, sem mensagem', () => {
    const avaliacao = avaliar(base({ dataInicio: '2026-03-10', hoje: '2026-03-08', diasDePagamento: [20] }));
    expect(avaliacao.missao?.situacao).toBe('aguardando');
    expect(avaliacao.missao?.progresso).toBe(0);
    expect(avaliacao.missao?.falta).toBe(5);
    expect(avaliacao.mensagem).toBeNull();
    expect(avaliacao.registroConquista).toBeNull();
  });

  it('Quatro dias: vários depósitos no mesmo dia contam um dia só', () => {
    const estado = estadoPorDia([
      ['2026-03-01', [7]], // antes da janela
      ['2026-03-02', [1, 2, 3]], // três depósitos, um dia
      ['2026-03-03', [4]],
      ['2026-03-05', [5]],
      ['2026-03-09', [8]], // depois da janela
    ]);
    const emAndamento = missaoDe(
      base({ estado, hoje: '2026-03-05', missoesEncerradas: 1 }),
    );
    expect(emAndamento.tipo).toBe('quatro-dias');
    expect(emAndamento.situacao).toBe('em-andamento');
    expect(emAndamento.progresso).toBe(3);
    expect(emAndamento.meta).toBe(4);
    expect(emAndamento.falta).toBe(1);

    // Mais um depósito em dia novo (06/03) cumpre a missão; os de 01/03 e 09/03 não entram.
    const comSextoDia = marcar(estado, '2026-03-06', [6]);
    const cumprida = avaliar(
      base({ estado: comSextoDia, hoje: '2026-03-06', missoesEncerradas: 1 }),
    );
    expect(cumprida.missao?.situacao).toBe('cumprida');
    expect(cumprida.missao?.progresso).toBe(4);
    expect(cumprida.missao?.falta).toBe(0);
    expect(cumprida.mensagem).toBe(MENSAGEM_MISSAO_CUMPRIDA);
  });

  it('Dia de pagamento: só conta risco acima da média num dia de pagamento da janela', () => {
    const pagamento = base({ diasDePagamento: [5], mediaRestante: 10, hoje: '2026-03-05' });

    // Acima da média no dia de pagamento: cumprida.
    const acima = avaliar({
      ...pagamento,
      estado: estadoPorDia([['2026-03-05', [15]]]),
    });
    expect(acima.missao?.tipo).toBe('dia-de-pagamento');
    expect(acima.missao?.situacao).toBe('cumprida');
    expect(acima.missao?.progresso).toBe(1);

    // Igual à média não é acima: segue em andamento.
    const igual = avaliar({
      ...pagamento,
      estado: estadoPorDia([['2026-03-05', [10]]]),
    });
    expect(igual.missao?.situacao).toBe('em-andamento');
    expect(igual.missao?.progresso).toBe(0);
    expect(igual.missao?.falta).toBe(1);

    // Dia comum com valor alto ou dia de pagamento com valor baixo não contam.
    const naoConta = avaliar({
      ...pagamento,
      estado: estadoPorDia([
        ['2026-03-04', [20]],
        ['2026-03-05', [9]],
      ]),
    });
    expect(naoConta.missao?.situacao).toBe('em-andamento');
    expect(naoConta.missao?.progresso).toBe(0);

    // Dia de pagamento fora da janela (05/03, com janela em abril) não conta.
    const foraDaJanela = avaliar({
      ...pagamento,
      dataInicio: '2026-04-02',
      hoje: '2026-04-05',
      estado: estadoPorDia([
        ['2026-03-05', [20]],
        ['2026-04-05', [21]],
      ]),
    });
    expect(foraDaJanela.missao?.dataFinal).toBe('2026-04-08');
    expect(foraDaJanela.missao?.progresso).toBe(1);
    expect(foraDaJanela.missao?.situacao).toBe('cumprida');

    // Risco com data futura em relação a hoje não conta.
    const futuro = estadoPorDia([['2026-03-05', [15]]]);
    const antes = avaliar({ ...pagamento, estado: futuro, hoje: '2026-03-04' });
    expect(antes.missao?.situacao).toBe('em-andamento');
    expect(antes.missao?.progresso).toBe(0);
    const depois = avaliar({ ...pagamento, estado: futuro, hoje: '2026-03-05' });
    expect(depois.missao?.situacao).toBe('cumprida');
  });

  it('progresso fica limitado à meta quando há mais riscos do que o pedido', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1, 2, 3]],
      ['2026-03-03', [4, 5, 6, 7]],
    ]);
    const avaliacao = avaliar(base({ estado, hoje: '2026-03-03' }));
    expect(avaliacao.missao?.situacao).toBe('cumprida');
    expect(avaliacao.missao?.progresso).toBe(5);
    expect(avaliacao.missao?.meta).toBe(5);
    expect(avaliacao.missao?.falta).toBe(0);
  });
});

describe('missão cumprida e registro para a conquista "Missão cumprida"', () => {
  it('Cinco valores cumprida devolve registro com id e contador incrementado', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1, 2]],
      ['2026-03-03', [3]],
      ['2026-03-05', [4, 5]],
    ]);
    const avaliacao = avaliar(base({ estado, hoje: '2026-03-05' }));
    expect(avaliacao.missao?.tipo).toBe('cinco-valores');
    expect(avaliacao.missao?.situacao).toBe('cumprida');
    expect(avaliacao.missao?.progresso).toBe(5);
    expect(avaliacao.missao?.falta).toBe(0);
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_CUMPRIDA);
    expect(avaliacao.registroConquista).toEqual({
      idMissao: 'missao-2026-03-02-cinco-valores',
      missoesCumpridas: 1,
      jaRegistrada: false,
      idsMissoesCumpridas: ['missao-2026-03-02-cinco-valores'],
    });
  });

  it('Quatro dias cumprida devolve registro com id e contador incrementado', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1, 2]],
      ['2026-03-03', [3]],
      ['2026-03-05', [4]],
      ['2026-03-06', [5]],
    ]);
    const avaliacao = avaliar(
      base({ estado, hoje: '2026-03-06', missoesEncerradas: 1, missoesCumpridas: 2 }),
    );
    expect(avaliacao.missao?.tipo).toBe('quatro-dias');
    expect(avaliacao.missao?.situacao).toBe('cumprida');
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_CUMPRIDA);
    expect(avaliacao.registroConquista).toEqual({
      idMissao: 'missao-2026-03-02-quatro-dias',
      missoesCumpridas: 3,
      jaRegistrada: false,
      idsMissoesCumpridas: ['missao-2026-03-02-quatro-dias'],
    });
  });

  it('Dia de pagamento cumprida devolve registro com id e contador incrementado', () => {
    const estado = estadoPorDia([['2026-03-05', [15]]]);
    const avaliacao = avaliar(
      base({ estado, hoje: '2026-03-05', diasDePagamento: [5], mediaRestante: 10 }),
    );
    expect(avaliacao.missao?.tipo).toBe('dia-de-pagamento');
    expect(avaliacao.missao?.situacao).toBe('cumprida');
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_CUMPRIDA);
    expect(avaliacao.registroConquista).toEqual({
      idMissao: 'missao-2026-03-02-dia-de-pagamento',
      missoesCumpridas: 1,
      jaRegistrada: false,
      idsMissoesCumpridas: ['missao-2026-03-02-dia-de-pagamento'],
    });
  });

  it('avaliar de novo com o id já registrado não incrementa o contador outra vez', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1, 2, 3]],
      ['2026-03-03', [4, 5]],
    ]);
    const id = 'missao-2026-03-02-cinco-valores';
    const primeira = avaliar(base({ estado, hoje: '2026-03-03' }));
    expect(primeira.registroConquista?.missoesCumpridas).toBe(1);

    const segunda = avaliar(
      base({
        estado,
        hoje: '2026-03-03',
        missoesCumpridas: primeira.registroConquista?.missoesCumpridas ?? 0,
        idsMissoesCumpridas: primeira.registroConquista?.idsMissoesCumpridas,
      }),
    );
    expect(segunda.registroConquista).toEqual({
      idMissao: id,
      missoesCumpridas: 1,
      jaRegistrada: true,
      idsMissoesCumpridas: [id],
    });

    // Contador maior e id repetido na entrada: não sobe e não duplica.
    const terceira = avaliar(
      base({
        estado,
        hoje: '2026-03-03',
        missoesCumpridas: 3,
        idsMissoesCumpridas: ['outra-missao', id, id],
      }),
    );
    expect(terceira.registroConquista).toEqual({
      idMissao: id,
      missoesCumpridas: 3,
      jaRegistrada: true,
      idsMissoesCumpridas: ['outra-missao', id],
    });
  });

  it('outra missão cumprida depois incrementa o contador e entra na lista de ids', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1, 2, 3]],
      ['2026-03-03', [4, 5]],
      ['2026-03-09', [6, 7, 8]],
      ['2026-03-10', [9, 10]],
    ]);
    const primeira = avaliar(base({ estado, hoje: '2026-03-03' }));
    const id1 = 'missao-2026-03-02-cinco-valores';
    expect(primeira.registroConquista?.idsMissoesCumpridas).toEqual([id1]);

    const segunda = avaliar(
      base({
        estado,
        hoje: '2026-03-10',
        dataInicio: '2026-03-09',
        diasDePagamento: [20],
        missoesEncerradas: 2,
        missoesCumpridas: 1,
        idsMissoesCumpridas: [id1],
      }),
    );
    expect(segunda.missao?.tipo).toBe('cinco-valores');
    expect(segunda.missao?.situacao).toBe('cumprida');
    expect(segunda.registroConquista).toEqual({
      idMissao: 'missao-2026-03-09-cinco-valores',
      missoesCumpridas: 2,
      jaRegistrada: false,
      idsMissoesCumpridas: [id1, 'missao-2026-03-09-cinco-valores'],
    });
  });

  it('cumprida continua cumprida depois do fim da janela, com celebração', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1, 2, 3]],
      ['2026-03-04', [4, 5]],
    ]);
    const avaliacao = avaliar(base({ estado, hoje: '2026-03-20' }));
    expect(avaliacao.missao?.situacao).toBe('cumprida');
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_CUMPRIDA);
    expect(avaliacao.registroConquista?.idMissao).toBe('missao-2026-03-02-cinco-valores');
  });
});

describe('missão expirada não reduz nada', () => {
  it('depois da data final sem meta: expirada, mensagem neutra e sem registro', () => {
    const estado = estadoPorDia([
      ['2026-03-02', [1]],
      ['2026-03-04', [2]],
      ['2026-03-09', [3]], // depois da janela, não conta
    ]);
    const avaliacao = avaliar(
      base({ estado, hoje: '2026-03-09', missoesCumpridas: 2, idsMissoesCumpridas: ['x'] }),
    );
    expect(avaliacao.missao?.situacao).toBe('expirada');
    expect(avaliacao.missao?.progresso).toBe(2);
    expect(avaliacao.missao?.meta).toBe(5);
    expect(avaliacao.missao?.falta).toBe(3);
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_EXPIRADA);
    expect(avaliacao.registroConquista).toBeNull();
    expect(avaliacao.motivoSemMissao).toBeNull();
  });

  it('Dia de pagamento expirada: valor igual à média não cumpriu e nada muda', () => {
    const estado = estadoPorDia([['2026-03-05', [10]]]);
    const avaliacao = avaliar(
      base({ estado, hoje: '2026-03-09', diasDePagamento: [5], mediaRestante: 10 }),
    );
    expect(avaliacao.missao?.tipo).toBe('dia-de-pagamento');
    expect(avaliacao.missao?.situacao).toBe('expirada');
    expect(avaliacao.missao?.progresso).toBe(0);
    expect(avaliacao.missao?.falta).toBe(1);
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_EXPIRADA);
    expect(avaliacao.registroConquista).toBeNull();
  });

  it('expirar não altera estado, progresso, sequência/recorde, nível nem medalhas', () => {
    const estado = congelar(
      estadoPorDia([
        ['2026-03-01', [10]],
        ['2026-03-02', [1]],
        ['2026-03-03', [2]],
        ['2026-03-04', [3]],
      ]),
    );
    const hoje = '2026-03-12';
    const copiaEstado = structuredClone(estado);
    const progressoAntes = calcularProgresso(estado);
    const sequenciaAntes = calcularSequencia(estado, hoje);
    const nivelAntes = calcularNivel(estado);
    const conquistasAntes = avaliarConquistas({
      estado,
      hoje,
      missoesCumpridas: 0,
      recordeAnterior: 0,
    });
    const mediaAntes = calcularMediaRestante(estado, hoje, '2026-03-30');

    const avaliacao = avaliar(
      base({
        estado,
        hoje,
        missoesCumpridas: 0,
        idsMissoesCumpridas: [],
      }),
    );
    expect(avaliacao.missao?.situacao).toBe('expirada');
    expect(avaliacao.mensagem).toBe(MENSAGEM_MISSAO_EXPIRADA);

    expect(estado).toEqual(copiaEstado);
    expect(calcularProgresso(estado)).toEqual(progressoAntes);
    expect(calcularSequencia(estado, hoje)).toEqual(sequenciaAntes);
    expect(calcularNivel(estado)).toEqual(nivelAntes);
    expect(
      avaliarConquistas({ estado, hoje, missoesCumpridas: 0, recordeAnterior: 0 }),
    ).toEqual(conquistasAntes);
    expect(calcularMediaRestante(estado, hoje, '2026-03-30')).toEqual(mediaAntes);
    expect(progressoAntes.guardado).toBe(16);
    expect(progressoAntes.quantidadeRiscada).toBe(4);
    expect(sequenciaAntes.ok).toBe(true);
    if (sequenciaAntes.ok) {
      expect(sequenciaAntes.sequencia.recorde).toBe(4);
    }
  });
});

describe('bordas: janela, meta reduzida, grade completa e modos', () => {
  it('janela atravessando virada de mês: riscos contam só dentro dos 7 dias', () => {
    const estado = estadoPorDia([
      ['2026-03-28', [1]], // antes
      ['2026-03-29', [2]],
      ['2026-04-01', [3]],
      ['2026-04-04', [4]],
      ['2026-04-05', [5]], // depois
    ]);
    const missao = missaoDe(
      base({ estado, dataInicio: '2026-03-29', hoje: '2026-04-04', diasDePagamento: [15] }),
    );
    expect(missao.dataInicio).toBe('2026-03-29');
    expect(missao.dataFinal).toBe('2026-04-04');
    expect(missao.tipo).toBe('cinco-valores');
    expect(missao.situacao).toBe('em-andamento');
    expect(missao.progresso).toBe(3);
    expect(missao.falta).toBe(2);
  });

  it('janela atravessando virada de ano: riscos contam só dentro dos 7 dias', () => {
    const estado = estadoPorDia([
      ['2026-12-28', [1]],
      ['2026-12-31', [2]],
      ['2027-01-02', [3]],
      ['2027-01-05', [4]],
    ]);
    const missao = missaoDe(
      base({
        estado,
        dataInicio: '2026-12-29',
        hoje: '2027-01-02',
        diasDePagamento: [15],
      }),
    );
    expect(missao.dataFinal).toBe('2027-01-04');
    expect(missao.tipo).toBe('cinco-valores');
    expect(missao.progresso).toBe(2);
    expect(missao.falta).toBe(3);
  });

  it('dia de pagamento no primeiro e no último dia da janela também vale no progresso', () => {
    // Primeiro dia: janela 05/03 a 11/03, pagamento dia 5.
    const primeiro = estadoPorDia([['2026-03-05', [15]]]);
    const cumpridaPrimeiro = avaliar(
      base({ estado: primeiro, dataInicio: '2026-03-05', hoje: '2026-03-05', diasDePagamento: [5] }),
    );
    expect(cumpridaPrimeiro.missao?.situacao).toBe('cumprida');

    // Último dia: janela 02/03 a 08/03, pagamento dia 8.
    const ultimo = estadoPorDia([['2026-03-08', [15]]]);
    const cumpridaUltimo = avaliar(
      base({ estado: ultimo, dataInicio: INICIO, hoje: '2026-03-08', diasDePagamento: [8] }),
    );
    expect(cumpridaUltimo.missao?.situacao).toBe('cumprida');

    const diaComum = estadoPorDia([['2026-03-07', [15]]]);
    const naoConta = avaliar(
      base({ estado: diaComum, dataInicio: INICIO, hoje: '2026-03-08', diasDePagamento: [8] }),
    );
    expect(naoConta.missao?.situacao).toBe('em-andamento');
    expect(naoConta.missao?.progresso).toBe(0);
  });

  it('Cinco valores reduz a meta quando restam menos de 5 valores livres', () => {
    // 27 valores riscados antes da janela: restam 3 livres (28, 29 e 30).
    const antes = estadoComValores('30', Array.from({ length: 27 }, (_, indice) => indice + 1));
    const inicio = missaoDe(base({ estado: antes, hoje: '2026-03-02' }));
    expect(inicio.tipo).toBe('cinco-valores');
    expect(inicio.meta).toBe(3);
    expect(inicio.progresso).toBe(0);
    expect(inicio.falta).toBe(3);

    // Marcar 2 dos 3 livres: progresso 2 de 3 (a meta não encolhe junto).
    const doisMarcados = marcar(marcar(antes, '2026-03-02', [28]), '2026-03-03', [29]);
    const meio = missaoDe(base({ estado: doisMarcados, hoje: '2026-03-03' }));
    expect(meio.meta).toBe(3);
    expect(meio.progresso).toBe(2);
    expect(meio.falta).toBe(1);
    expect(meio.situacao).toBe('em-andamento');

    // Com 4 livres a meta é 4; com 5 ou mais, continua 5.
    const quatroLivres = estadoComValores('30', Array.from({ length: 26 }, (_, i) => i + 1));
    expect(missaoDe(base({ estado: quatroLivres })).meta).toBe(4);
    const cincoLivres = estadoComValores('30', Array.from({ length: 25 }, (_, i) => i + 1));
    expect(missaoDe(base({ estado: cincoLivres })).meta).toBe(5);
  });

  it('Quatro dias também não pede mais dias do que os valores disponíveis', () => {
    const antes = estadoComValores('30', Array.from({ length: 27 }, (_, indice) => indice + 1));
    const inicio = missaoDe(base({ estado: antes, hoje: '2026-03-02', missoesEncerradas: 1 }));
    expect(inicio.tipo).toBe('quatro-dias');
    expect(inicio.meta).toBe(3);
    expect(inicio.falta).toBe(3);

    const doisMarcados = marcar(marcar(antes, '2026-03-02', [28]), '2026-03-03', [29]);
    const meio = missaoDe(
      base({ estado: doisMarcados, hoje: '2026-03-03', missoesEncerradas: 1 }),
    );
    expect(meio.meta).toBe(3);
    expect(meio.progresso).toBe(2);
    expect(meio.falta).toBe(1);
  });

  it('no modo 365 a meta também cai com menos de 5 livres e cumpre normalmente', () => {
    const antes = estadoComValores(
      '365',
      Array.from({ length: 362 }, (_, indice) => indice + 1),
    );
    const inicio = missaoDe(base({ estado: antes, hoje: '2026-03-02' }));
    expect(inicio.tipo).toBe('cinco-valores');
    expect(inicio.meta).toBe(3);
    expect(inicio.falta).toBe(3);

    // Com grade cheia no 365, nenhuma missão é gerada.
    const cheio365 = estadoComValores('365', gerarValores('365'));
    const semMissao = avaliar(base({ estado: cheio365, diasDePagamento: [5], mediaRestante: 0 }));
    expect(semMissao.missao).toBeNull();
    expect(semMissao.motivoSemMissao).toBe('sem-valores-livres');
  });

  it('modo 365: Cinco valores em andamento e cumprido', () => {
    const emAndamento = estadoPorDia(
      [
        ['2026-03-02', [1, 2]],
        ['2026-03-04', [3]],
      ],
      '365',
    );
    const missao = missaoDe(base({ estado: emAndamento, hoje: '2026-03-04' }));
    expect(missao.tipo).toBe('cinco-valores');
    expect(missao.progresso).toBe(3);
    expect(missao.meta).toBe(5);
    expect(missao.falta).toBe(2);

    const cumprido = estadoPorDia(
      [
        ['2026-03-02', [1, 2, 3]],
        ['2026-03-04', [4, 5]],
      ],
      '365',
    );
    const avaliacao = avaliar(base({ estado: cumprido, hoje: '2026-03-04' }));
    expect(avaliacao.missao?.situacao).toBe('cumprida');
    expect(avaliacao.registroConquista?.missoesCumpridas).toBe(1);
  });

  it('Desafio 30: cumprida, expirada e sem valores livres', () => {
    const cumprida = estadoPorDia([
      ['2026-03-02', [1, 2]],
      ['2026-03-03', [3, 4, 5]],
    ]);
    expect(avaliar(base({ estado: cumprida, hoje: '2026-03-03' })).missao?.situacao).toBe(
      'cumprida',
    );

    const cheio30 = estadoComValores('30', gerarValores('30'));
    const semMissao = avaliar(base({ estado: cheio30, diasDePagamento: [5], mediaRestante: 0 }));
    expect(semMissao.missao).toBeNull();
    expect(semMissao.motivoSemMissao).toBe('sem-valores-livres');
    expect(semMissao.registroConquista).toBeNull();
    expect(semMissao.mensagem).toBeNull();
  });
});

describe('textos, entradas inválidas e pureza', () => {
  it('nenhuma descrição ou mensagem usa palavra proibida, culpa, dívida ou fracasso', () => {
    const textos: string[] = [
      MENSAGEM_MISSAO_CUMPRIDA,
      MENSAGEM_MISSAO_EXPIRADA,
      ...Object.values(DEFINICOES_MISSAO).flatMap((definicao) => [
        definicao.titulo,
        definicao.descricao,
      ]),
    ];
    expect(textos).toHaveLength(8);
    for (const texto of textos) {
      expect(texto.length).toBeGreaterThan(0);
      expect(texto.length).toBeLessThanOrEqual(140);
      expect(texto).not.toMatch(PALAVRAS_PROIBIDAS);
    }
    for (const definicao of Object.values(DEFINICOES_MISSAO)) {
      expect(definicao.descricao.endsWith('.')).toBe(true);
    }
    expect(MENSAGEM_MISSAO_CUMPRIDA).toBe('Missão cumprida. Boa semana de depósitos.');
    expect(MENSAGEM_MISSAO_EXPIRADA).toBe(
      'A missão da semana passada terminou. Uma nova já está valendo.',
    );
    for (const mensagem of [MENSAGEM_MISSAO_CUMPRIDA, MENSAGEM_MISSAO_EXPIRADA]) {
      expect(mensagem.endsWith('.')).toBe(true);
      expect((mensagem.match(/!/g) ?? []).length).toBe(0);
    }
  });

  it('recusa datas inválidas e dias de pagamento inválidos com erro claro, sem exceção', () => {
    const estado = criarEstadoInicial('30');
    const invalidas = ['', '2026-02-30', '10/03/2026', '2026-3-10', '2026-03-10T10:00:00Z'];
    for (const dataInicio of invalidas) {
      expect(
        avaliarMissaoSemanal({
          estado,
          hoje: '2026-03-04',
          dataInicio,
          diasDePagamento: [15],
          mediaRestante: 10,
        }),
      ).toEqual({ ok: false, erro: 'data-inicio-invalida' });
    }
    for (const hoje of invalidas) {
      expect(
        avaliarMissaoSemanal({
          estado,
          hoje,
          dataInicio: INICIO,
          diasDePagamento: [15],
          mediaRestante: 10,
        }),
      ).toEqual({ ok: false, erro: 'hoje-invalido' });
    }
    expect(
      avaliarMissaoSemanal({
        estado,
        hoje: '2026-03-04',
        dataInicio: INICIO,
        diasDePagamento: [],
        mediaRestante: 10,
      }),
    ).toEqual({ ok: false, erro: 'dias-de-pagamento-vazios' });
    expect(
      avaliarMissaoSemanal({
        estado,
        hoje: '2026-03-04',
        dataInicio: INICIO,
        diasDePagamento: [1, 15, 20],
        mediaRestante: 10,
      }),
    ).toEqual({ ok: false, erro: 'dias-de-pagamento-demais' });
    for (const diasDePagamento of [[0], [32], [1.5], [-1]]) {
      expect(
        avaliarMissaoSemanal({
          estado,
          hoje: '2026-03-04',
          dataInicio: INICIO,
          diasDePagamento,
          mediaRestante: 10,
        }),
      ).toEqual({ ok: false, erro: 'dia-de-pagamento-fora-do-intervalo' });
    }
    expect(
      avaliarMissaoSemanal({
        estado,
        hoje: '2026-03-04',
        dataInicio: INICIO,
        diasDePagamento: [5, 5],
        mediaRestante: 10,
      }),
    ).toEqual({ ok: false, erro: 'dia-de-pagamento-repetido' });
  });

  it('recusa média negativa, contadores inválidos e ids que não são lista', () => {
    const estado = criarEstadoInicial('30');
    for (const mediaRestante of [-0.01, -5, Number.NaN, Number.POSITIVE_INFINITY, '10']) {
      expect(
        avaliarMissaoSemanal({
          estado,
          hoje: '2026-03-04',
          dataInicio: INICIO,
          diasDePagamento: [15],
          mediaRestante: mediaRestante as unknown as number,
        }),
      ).toEqual({ ok: false, erro: 'media-restante-invalida' });
    }
    for (const missoesEncerradas of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        avaliarMissaoSemanal({
          estado,
          hoje: '2026-03-04',
          dataInicio: INICIO,
          diasDePagamento: [15],
          mediaRestante: 10,
          missoesEncerradas: missoesEncerradas as unknown as number,
        }),
      ).toEqual({ ok: false, erro: 'missoes-encerradas-invalidas' });
    }
    for (const missoesCumpridas of [-1, 0.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
      expect(
        avaliarMissaoSemanal({
          estado,
          hoje: '2026-03-04',
          dataInicio: INICIO,
          diasDePagamento: [15],
          mediaRestante: 10,
          missoesCumpridas: missoesCumpridas as unknown as number,
        }),
      ).toEqual({ ok: false, erro: 'missoes-cumpridas-invalidas' });
    }
    expect(
      avaliarMissaoSemanal({
        estado,
        hoje: '2026-03-04',
        dataInicio: INICIO,
        diasDePagamento: [15],
        mediaRestante: 10,
        idsMissoesCumpridas: 'x' as unknown as readonly string[],
      }),
    ).toEqual({ ok: false, erro: 'ids-missoes-cumpridas-invalidos' });
  });

  it('não altera o estado nem as entradas recebidas e devolve estruturas novas', () => {
    const estado = congelar(
      estadoPorDia([
        ['2026-03-02', [1, 2, 3]],
        ['2026-03-03', [4, 5]],
      ]),
    );
    const copiaEstado = structuredClone(estado);
    const dias = Object.freeze([15]);
    const ids = Object.freeze(['outra-missao']);
    const entrada = Object.freeze({
      estado,
      hoje: '2026-03-03',
      dataInicio: INICIO,
      diasDePagamento: dias,
      mediaRestante: 10,
      missoesEncerradas: 0,
      missoesCumpridas: 1,
      idsMissoesCumpridas: ids,
    });

    const primeira = avaliar(entrada);
    const segunda = avaliar(entrada);

    expect(estado).toEqual(copiaEstado);
    expect(dias).toEqual([15]);
    expect(ids).toEqual(['outra-missao']);
    expect(primeira).toEqual(segunda);
    expect(primeira.missao).not.toBe(segunda.missao);
    expect(primeira.registroConquista?.idsMissoesCumpridas).not.toBe(
      segunda.registroConquista?.idsMissoesCumpridas,
    );
    expect(primeira.registroConquista?.idsMissoesCumpridas).not.toBe(ids);
    expect(primeira.registroConquista?.missoesCumpridas).toBe(2);

    // O catálogo exportado continua intacto.
    const tipos: TipoMissao[] = ['cinco-valores', 'quatro-dias', 'dia-de-pagamento'];
    expect(Object.keys(DEFINICOES_MISSAO).sort()).toEqual([...tipos].sort());
  });
});
