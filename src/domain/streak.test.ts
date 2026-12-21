import { describe, expect, it } from 'vitest';
import { somarDias } from './dates';
import { criarEstadoInicial } from './grid';
import { calcularProgresso, marcarValor } from './progress';
import {
  CONGELAMENTOS_INICIAIS,
  MARCOS_DE_CONGELAMENTO,
  TETO_CONGELAMENTOS,
  calcularSequencia,
} from './streak';
import type { ResumoSequencia } from './streak';
import type { EstadoDesafio, ModoDesafio } from './types';

const PALAVRAS_PROIBIDAS =
  /falh|err|atras|perd|zer|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

const AVISO_ONTEM = 'Ontem foi dia em branco. Usamos seu congelamento e sua sequência continua.';

function congelar(estado: EstadoDesafio): EstadoDesafio {
  for (const risco of estado.riscos) Object.freeze(risco);
  Object.freeze(estado.riscos);
  return Object.freeze(estado);
}

function diasConsecutivos(inicio: string, quantidade: number): string[] {
  const datas: string[] = [];
  let atual = inicio;
  for (let indice = 0; indice < quantidade; indice += 1) {
    datas.push(atual);
    atual = somarDias(atual, 1);
  }
  return datas;
}

/** Um risco por dia, com valores distintos e crescentes (1, 2, 3...). */
function estadoComDatas(datas: readonly string[], modo: ModoDesafio = '30'): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  datas.forEach((data, indice) => {
    const resultado = marcarValor(estado, indice + 1, data);
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    estado = resultado.dados;
  });
  return estado;
}

/** Riscos agrupados por dia: pares [data, valores]. */
function estadoPorDia(entradas: ReadonlyArray<readonly [string, readonly number[]]>): EstadoDesafio {
  let estado = criarEstadoInicial('30');
  for (const [data, valores] of entradas) {
    for (const valor of valores) {
      const resultado = marcarValor(estado, valor, data);
      if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
      estado = resultado.dados;
    }
  }
  return estado;
}

function sequenciaDe(estado: EstadoDesafio, hoje: string): ResumoSequencia {
  const resultado = calcularSequencia(estado, hoje);
  if (!resultado.ok) throw new Error(`Sequência recusada: ${resultado.erro}`);
  return resultado.sequencia;
}

describe('sequência de dias consecutivos', () => {
  it('sem nenhum risco: tudo zero e o congelamento inicial disponível', () => {
    expect(sequenciaDe(criarEstadoInicial('30'), '2026-03-10')).toEqual({
      sequenciaAtual: 0,
      recorde: 0,
      congelamentosDisponiveis: 1,
      congelamentoConsumido: false,
      datasDeCongelamentoConsumido: [],
      aviso: null,
      marcosAlcancados: [],
    });
  });

  it('conta dias consecutivos com depósito', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03']);
    const sequencia = sequenciaDe(estado, '2026-03-03');
    expect(sequencia.sequenciaAtual).toBe(3);
    expect(sequencia.recorde).toBe(3);
    expect(sequencia.congelamentosDisponiveis).toBe(1);
    expect(sequencia.aviso).toBeNull();
    expect(sequencia.marcosAlcancados).toEqual([]);
  });

  it('vários depósitos no mesmo dia contam como um dia só', () => {
    const estado = estadoPorDia([
      ['2026-03-01', [1, 2, 3]],
      ['2026-03-02', [4, 5, 6, 7]],
    ]);
    const sequencia = sequenciaDe(estado, '2026-03-02');
    expect(sequencia.sequenciaAtual).toBe(2);
    expect(sequencia.recorde).toBe(2);
    expect(sequencia.congelamentoConsumido).toBe(false);
  });

  it('hoje ainda sem depósito mantém viva a sequência que terminou ontem', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03']);
    const sequencia = sequenciaDe(estado, '2026-03-04');
    expect(sequencia.sequenciaAtual).toBe(3);
    expect(sequencia.recorde).toBe(3);
    expect(sequencia.congelamentosDisponiveis).toBe(1);
    expect(sequencia.congelamentoConsumido).toBe(false);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual([]);
    expect(sequencia.aviso).toBeNull();
  });

  it('atravessa virada de mês', () => {
    const estado = estadoComDatas(['2026-03-30', '2026-03-31', '2026-04-01', '2026-04-02']);
    expect(sequenciaDe(estado, '2026-04-02').sequenciaAtual).toBe(4);
  });

  it('atravessa virada de ano', () => {
    const estado = estadoComDatas(['2026-12-30', '2026-12-31', '2027-01-01']);
    const sequencia = sequenciaDe(estado, '2027-01-01');
    expect(sequencia.sequenciaAtual).toBe(3);
    expect(sequencia.recorde).toBe(3);
  });

  it('congelamento também atravessa virada de ano', () => {
    const estado = estadoComDatas(['2026-12-31']);
    const sequencia = sequenciaDe(estado, '2027-01-02');
    expect(sequencia.sequenciaAtual).toBe(1);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2027-01-01']);
    expect(sequencia.aviso).toBe(AVISO_ONTEM);
  });
});

describe('congelamento de sequência', () => {
  it('um dia em branco com congelamento: consome 1, mantém a sequência e avisa com gentileza', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03']);
    const sequencia = sequenciaDe(estado, '2026-03-05');
    expect(sequencia.sequenciaAtual).toBe(3);
    expect(sequencia.recorde).toBe(3);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.congelamentoConsumido).toBe(true);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-04']);
    expect(sequencia.aviso).toBe(AVISO_ONTEM);
  });

  it('depois do dia congelado, o depósito de hoje continua a mesma sequência', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05']);
    const sequencia = sequenciaDe(estado, '2026-03-05');
    expect(sequencia.sequenciaAtual).toBe(4);
    expect(sequencia.recorde).toBe(4);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-04']);
    expect(sequencia.aviso).toBe(AVISO_ONTEM);
  });

  it('dois dias seguidos em branco consomem um congelamento por dia', () => {
    // 7 dias seguidos rendem o congelamento do marco de 7: 1 inicial + 1 = 2.
    const estado = estadoComDatas(diasConsecutivos('2026-03-01', 7));
    const sequencia = sequenciaDe(estado, '2026-03-10');
    expect(sequencia.sequenciaAtual).toBe(7);
    expect(sequencia.recorde).toBe(7);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.congelamentoConsumido).toBe(true);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-08', '2026-03-09']);
    expect(sequencia.aviso).toBe('Foram 2 dias em branco. Usamos 2 congelamentos e sua sequência continua.');
  });

  it('sem congelamento disponível a sequência recomeça do próximo depósito, sem apagar recorde nem progresso', () => {
    const estado = congelar(estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03']));
    const progressoAntes = calcularProgresso(estado);
    const copia = structuredClone(estado);

    // 04/03 em branco: consome o congelamento inicial. 05/03 em branco: sem congelamento, a sequência zera.
    const quebrada = sequenciaDe(estado, '2026-03-06');
    expect(quebrada.sequenciaAtual).toBe(0);
    expect(quebrada.recorde).toBe(3);
    expect(quebrada.congelamentosDisponiveis).toBe(0);
    expect(quebrada.congelamentoConsumido).toBe(true);
    expect(quebrada.datasDeCongelamentoConsumido).toEqual(['2026-03-04']);
    expect(quebrada.aviso).toBe(
      'Usamos seu congelamento em um dia em branco. A sequência pausou, e seu recorde de 3 dias continua salvo.',
    );

    // Nada do que já foi guardado mudou.
    expect(estado).toEqual(copia);
    expect(calcularProgresso(estado)).toEqual(progressoAntes);
    expect(progressoAntes.guardado).toBe(6);
    expect(progressoAntes.quantidadeRiscada).toBe(3);
    expect(estado.riscos).toHaveLength(3);
  });

  it('do próximo depósito em diante a sequência recomeça do 1, mas o recorde anterior fica salvo', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-06']);
    const sequencia = sequenciaDe(estado, '2026-03-06');
    expect(sequencia.sequenciaAtual).toBe(1);
    expect(sequencia.recorde).toBe(3);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-04']);
    expect(sequencia.aviso).toBe(
      'Usamos seu congelamento em um dia em branco. A sequência pausou, e seu recorde de 3 dias continua salvo.',
    );
  });

  it('novo recorde supera o anterior quando a sequência continua depois do dia congelado', () => {
    const estado = estadoComDatas([
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-05',
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
    ]);
    const sequencia = sequenciaDe(estado, '2026-03-09');
    expect(sequencia.sequenciaAtual).toBe(8);
    expect(sequencia.recorde).toBe(8);
    expect(sequencia.aviso).toBe(
      'O dia 04/03 ficou em branco. Usamos seu congelamento e sua sequência continua.',
    );
  });

  it('depois de quebrar, uma nova sequência pode superar o recorde antigo', () => {
    const estado = estadoComDatas([
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
    ]);
    const sequencia = sequenciaDe(estado, '2026-03-09');
    expect(sequencia.sequenciaAtual).toBe(4);
    expect(sequencia.recorde).toBe(4);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
  });

  it('quando a sequência pausou depois de dois congelamentos, o aviso é no plural e honesto', () => {
    // 7 dias → 2 congelamentos. Dias 8 e 9 em branco consomem os dois; dia 10 em branco quebra.
    const estado = estadoComDatas(diasConsecutivos('2026-03-01', 7));
    const sequencia = sequenciaDe(estado, '2026-03-11');
    expect(sequencia.sequenciaAtual).toBe(0);
    expect(sequencia.recorde).toBe(7);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-08', '2026-03-09']);
    expect(sequencia.aviso).toBe(
      'Usamos seus 2 congelamentos em dias em branco. A sequência pausou, e seu recorde de 7 dias continua salvo.',
    );
  });
});

describe('marcos, ganho e teto de congelamentos', () => {
  it('constantes aprovadas: 1 inicial, marcos 7/30/100 e teto 3', () => {
    expect(CONGELAMENTOS_INICIAIS).toBe(1);
    expect(MARCOS_DE_CONGELAMENTO).toEqual([7, 30, 100]);
    expect(TETO_CONGELAMENTOS).toBe(3);
  });

  it('ganha +1 ao atingir 7 dias', () => {
    const estado = estadoComDatas(diasConsecutivos('2026-03-01', 7));
    const sequencia = sequenciaDe(estado, '2026-03-07');
    expect(sequencia.sequenciaAtual).toBe(7);
    expect(sequencia.recorde).toBe(7);
    expect(sequencia.congelamentosDisponiveis).toBe(2);
    expect(sequencia.marcosAlcancados).toEqual([7]);
  });

  it('ganha +1 ao atingir 30 dias e chega ao teto de 3', () => {
    const estado = estadoComDatas(diasConsecutivos('2026-01-01', 30), '365');
    const sequencia = sequenciaDe(estado, '2026-01-30');
    expect(sequencia.sequenciaAtual).toBe(30);
    expect(sequencia.recorde).toBe(30);
    expect(sequencia.congelamentosDisponiveis).toBe(3);
    expect(sequencia.marcosAlcancados).toEqual([7, 30]);
  });

  it('aos 100 dias o marco é reconhecido, mas o teto de 3 guardados é respeitado', () => {
    const datas = diasConsecutivos('2026-01-01', 100);
    expect(datas.at(-1)).toBe('2026-04-10');
    const estado = estadoComDatas(datas, '365');
    const sequencia = sequenciaDe(estado, '2026-04-10');
    expect(sequencia.sequenciaAtual).toBe(100);
    expect(sequencia.recorde).toBe(100);
    expect(sequencia.congelamentosDisponiveis).toBe(3);
    expect(sequencia.marcosAlcancados).toEqual([7, 30, 100]);
  });

  it('cada marco é concedido uma única vez: gastar o de 7 e continuar não devolve outro', () => {
    const datas = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-09'];
    const estado = estadoComDatas(datas);
    const sequencia = sequenciaDe(estado, '2026-03-09');
    // Dia 08 em branco consumiu 1 (2 → 1); o marco de 7 não é concedido de novo.
    expect(sequencia.sequenciaAtual).toBe(8);
    expect(sequencia.recorde).toBe(8);
    expect(sequencia.congelamentosDisponiveis).toBe(1);
    expect(sequencia.marcosAlcancados).toEqual([7]);
  });

  it('depois de quebrar e alcançar 7 dias de novo, o marco não paga de novo', () => {
    const estado = estadoComDatas([
      ...diasConsecutivos('2026-03-01', 7),
      ...diasConsecutivos('2026-03-11', 7),
    ]);
    const sequencia = sequenciaDe(estado, '2026-03-17');
    // 2 congelamentos gastos nos dias 08 e 09; dia 10 em branco quebrou. Nova sequência de 7 dias: sem novo ganho.
    expect(sequencia.sequenciaAtual).toBe(7);
    expect(sequencia.recorde).toBe(7);
    expect(sequencia.congelamentosDisponiveis).toBe(0);
    expect(sequencia.marcosAlcancados).toEqual([7]);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-08', '2026-03-09']);
  });

  it('quem gastou um congelamento antes recebe o do marco de 30 e fica com 2', () => {
    // 7 dias, dia 08 em branco (gasta 1), depois mais 23 dias até fechar 30.
    const estado = estadoComDatas([
      ...diasConsecutivos('2026-03-01', 7),
      ...diasConsecutivos('2026-03-09', 23),
    ]);
    const sequencia = sequenciaDe(estado, '2026-03-31');
    expect(sequencia.sequenciaAtual).toBe(30);
    expect(sequencia.recorde).toBe(30);
    expect(sequencia.marcosAlcancados).toEqual([7, 30]);
    expect(sequencia.congelamentosDisponiveis).toBe(2);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-08']);
  });
});

describe('datas futuras, entradas inválidas e pureza', () => {
  it('datas de risco no futuro não contam para a sequência nem para o recorde', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-10']);
    const sequencia = sequenciaDe(estado, '2026-03-02');
    expect(sequencia.sequenciaAtual).toBe(2);
    expect(sequencia.recorde).toBe(2);
    expect(sequencia.congelamentosDisponiveis).toBe(1);
    expect(sequencia.marcosAlcancados).toEqual([]);
  });

  it('só com riscos futuros a sequência é zero', () => {
    const estado = estadoComDatas(['2026-03-10']);
    const sequencia = sequenciaDe(estado, '2026-03-05');
    expect(sequencia.sequenciaAtual).toBe(0);
    expect(sequencia.recorde).toBe(0);
    expect(sequencia.congelamentosDisponiveis).toBe(1);
    expect(sequencia.congelamentoConsumido).toBe(false);
    expect(sequencia.aviso).toBeNull();
  });

  it('risco futuro não impede o consumo de um dia em branco já encerrado', () => {
    const estado = estadoComDatas(['2026-03-01', '2026-03-05']);
    const sequencia = sequenciaDe(estado, '2026-03-04');
    expect(sequencia.sequenciaAtual).toBe(0);
    expect(sequencia.recorde).toBe(1);
    expect(sequencia.datasDeCongelamentoConsumido).toEqual(['2026-03-02']);
    expect(sequencia.aviso).toBe(
      'Usamos seu congelamento em um dia em branco. A sequência pausou, e seu recorde de 1 dia continua salvo.',
    );
  });

  it('recusa data de hoje inválida com erro claro, sem lançar exceção', () => {
    const estado = criarEstadoInicial('30');
    for (const hoje of ['', '2026-02-30', '10/03/2026', '2026-3-10', '2026-03-10T10:00:00Z']) {
      expect(calcularSequencia(estado, hoje)).toEqual({ ok: false, erro: 'hoje-invalido' });
    }
  });

  it('não altera o estado recebido e devolve arrays novos', () => {
    const estado = congelar(estadoComDatas(diasConsecutivos('2026-03-01', 7)));
    const copia = structuredClone(estado);

    const primeira = sequenciaDe(estado, '2026-03-10');
    const segunda = sequenciaDe(estado, '2026-03-10');

    expect(estado).toEqual(copia);
    expect(primeira.datasDeCongelamentoConsumido).not.toBe(segunda.datasDeCongelamentoConsumido);
    expect(primeira.datasDeCongelamentoConsumido).toEqual(segunda.datasDeCongelamentoConsumido);
  });

  it('todos os avisos são curtos, gentis e sem palavra proibida', () => {
    const avisos = new Set<string>();
    const cenarios: Array<[EstadoDesafio, string]> = [
      [estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03']), '2026-03-05'],
      [estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05']), '2026-03-05'],
      [estadoComDatas(diasConsecutivos('2026-03-01', 7)), '2026-03-10'],
      [
        estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09']),
        '2026-03-09',
      ],
      [estadoComDatas(['2026-03-01', '2026-03-02', '2026-03-03']), '2026-03-06'],
      [estadoComDatas(diasConsecutivos('2026-03-01', 7)), '2026-03-11'],
    ];
    for (const [estado, hoje] of cenarios) {
      const aviso = sequenciaDe(estado, hoje).aviso;
      expect(aviso).not.toBeNull();
      if (aviso !== null) avisos.add(aviso);
    }

    // Cinco variantes: ontem, dia específico, plural mantendo, pausou no singular e pausou no plural.
    expect(avisos.size).toBe(5);
    for (const aviso of avisos) {
      expect(aviso).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(aviso.length).toBeLessThanOrEqual(140);
      expect(aviso.endsWith('.')).toBe(true);
    }
  });
});
