import { describe, expect, it } from 'vitest';
import { criarEstadoInicial, gerarValores } from './grid';
import { marcarValor } from './progress';
import { calcularMediaRestante, mediana, simularEstenderPrazo } from './resilience';
import type { MediaRestante } from './resilience';
import type { EstadoDesafio, ModoDesafio } from './types';

const PALAVRAS_PROIBIDAS =
  /falh|err|atras|perd|zer|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

const MENSAGEM_ESPERADA =
  'A média de hoje ficou alta. Quer esticar o prazo ou diminuir o alvo? Nada do que você guardou muda.';

function congelar(estado: EstadoDesafio): EstadoDesafio {
  for (const risco of estado.riscos) Object.freeze(risco);
  Object.freeze(estado.riscos);
  return Object.freeze(estado);
}

function estadoComRiscos(modo: ModoDesafio, valores: number[], data = '2026-02-20'): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  for (const valor of valores) {
    const resultado = marcarValor(estado, valor, data);
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    estado = resultado.dados;
  }
  return estado;
}

function mediaDe(estado: EstadoDesafio, hoje: string, dataFinal: string): MediaRestante {
  const resultado = calcularMediaRestante(estado, hoje, dataFinal);
  if (!resultado.ok) throw new Error(`Média recusada: ${resultado.erro}`);
  return resultado.media;
}

describe('média diária restante', () => {
  it('dia comum: soma dos livres dividida pelos dias, contando hoje e a data final', () => {
    const media = mediaDe(criarEstadoInicial('30'), '2026-03-01', '2026-03-30');
    expect(media.situacao).toBe('em-andamento');
    expect(media.diasRestantes).toBe(30);
    expect(media.somaDosLivres).toBe(465);
    expect(media.mediaRestante).toBe(15.5);
    expect(media.alerta).toBeNull();
  });

  it('conta hoje e a data final mesmo quando estão no mesmo mês ou em meses diferentes', () => {
    const mesmoDia = mediaDe(criarEstadoInicial('30'), '2026-03-30', '2026-03-30');
    expect(mesmoDia.diasRestantes).toBe(1);
    expect(mesmoDia.mediaRestante).toBe(465);

    const viradaDeMes = mediaDe(criarEstadoInicial('30'), '2026-03-30', '2026-04-02');
    expect(viradaDeMes.diasRestantes).toBe(4);
    expect(viradaDeMes.mediaRestante).toBe(465 / 4);

    const viradaDeAno = mediaDe(criarEstadoInicial('30'), '2026-12-30', '2027-01-02');
    expect(viradaDeAno.diasRestantes).toBe(4);
  });

  it('último dia do prazo: resta 1 dia e a média é a soma dos livres', () => {
    const estado = estadoComRiscos('30', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const media = mediaDe(estado, '2026-03-30', '2026-03-30');
    expect(media.situacao).toBe('em-andamento');
    expect(media.diasRestantes).toBe(1);
    expect(media.somaDosLivres).toBe(410);
    expect(media.mediaRestante).toBe(410);
  });

  it('desconta os valores já riscados da soma dos livres', () => {
    const estado = estadoComRiscos('30', [25, 26, 27, 28, 29, 30]);
    const media = mediaDe(estado, '2026-03-01', '2026-03-10');
    expect(media.diasRestantes).toBe(10);
    expect(media.somaDosLivres).toBe(300);
    expect(media.mediaRestante).toBe(30);
    expect(media.alerta).toBeNull();
  });

  it('grade completa: média zero, sem alerta e sem número infinito', () => {
    const estado = estadoComRiscos('30', gerarValores('30'));
    const media = mediaDe(estado, '2026-03-01', '2026-03-30');
    expect(media.situacao).toBe('grade-completa');
    expect(media.diasRestantes).toBe(30);
    expect(media.somaDosLivres).toBe(0);
    expect(media.mediaRestante).toBe(0);
    expect(media.alerta).toBeNull();
    expect(Number.isFinite(media.mediaRestante as number)).toBe(true);
  });

  it('hoje depois da data final: prazo encerrado, sem média e sem alerta', () => {
    const estado = estadoComRiscos('30', [1, 2, 3]);
    const media = mediaDe(estado, '2026-03-31', '2026-03-30');
    expect(media.situacao).toBe('prazo-encerrado');
    expect(media.diasRestantes).toBe(0);
    expect(media.mediaRestante).toBeNull();
    expect(media.alerta).toBeNull();
  });

  it('prazo encerrado vale mesmo com a grade completa, sem dividir por zero', () => {
    const estado = estadoComRiscos('30', gerarValores('30'));
    const media = mediaDe(estado, '2026-04-01', '2026-03-30');
    expect(media.situacao).toBe('prazo-encerrado');
    expect(media.mediaRestante).toBeNull();
    expect(media.alerta).toBeNull();
  });

  it('recusa datas inválidas com erro claro, sem lançar exceção', () => {
    const estado = criarEstadoInicial('30');
    expect(calcularMediaRestante(estado, '2026-02-30', '2026-03-30')).toEqual({
      ok: false,
      erro: 'hoje-invalido',
    });
    expect(calcularMediaRestante(estado, '10/03/2026', '2026-03-30')).toEqual({
      ok: false,
      erro: 'hoje-invalido',
    });
    expect(calcularMediaRestante(estado, '', '2026-03-30')).toEqual({ ok: false, erro: 'hoje-invalido' });
    expect(calcularMediaRestante(estado, '2026-03-01', '2026-02-30')).toEqual({
      ok: false,
      erro: 'data-final-invalida',
    });
    expect(calcularMediaRestante(estado, '2026-03-01', '30/03/2026')).toEqual({
      ok: false,
      erro: 'data-final-invalida',
    });
  });

  it('nunca devolve número infinito nem NaN em nenhuma situação', () => {
    const cenarios: Array<[EstadoDesafio, string, string]> = [
      [criarEstadoInicial('30'), '2026-03-01', '2026-03-30'],
      [estadoComRiscos('30', gerarValores('30')), '2026-03-01', '2026-03-30'],
      [criarEstadoInicial('30'), '2026-04-01', '2026-03-30'],
      [criarEstadoInicial('365'), '2026-01-01', '2026-12-31'],
    ];
    for (const [estado, hoje, dataFinal] of cenarios) {
      const media = mediaDe(estado, hoje, dataFinal);
      if (media.mediaRestante !== null) {
        expect(Number.isFinite(media.mediaRestante)).toBe(true);
      }
      expect(Number.isFinite(media.somaDosLivres)).toBe(true);
    }
  });
});

describe('"pouco" não cria dívida: a média só é recalculada', () => {
  it('riscar o menor valor livre muda apenas os livres e os dias; não registra diferença', () => {
    const inicio = criarEstadoInicial('30');
    expect(mediaDe(inicio, '2026-03-01', '2026-03-30').mediaRestante).toBe(15.5);

    // "Pouco" = menor valor livre (R$ 1).
    const marcado = marcarValor(inicio, 1, '2026-03-01');
    expect(marcado.ok).toBe(true);
    if (!marcado.ok) return;
    const estado = marcado.dados;

    // O estado guarda somente o modo e o risco; não existe campo de dívida ou diferença.
    expect(Object.keys(estado).sort()).toEqual(['modo', 'riscos']);
    expect(estado.riscos).toEqual([{ valor: 1, data: '2026-03-01' }]);
    expect(Object.keys(estado.riscos[0] as object).sort()).toEqual(['data', 'valor']);

    // No dia seguinte, a média é simplesmente recalculada: (465 − 1) ÷ 29 dias = 16.
    const diaSeguinte = mediaDe(estado, '2026-03-02', '2026-03-30');
    expect(diaSeguinte.diasRestantes).toBe(29);
    expect(diaSeguinte.somaDosLivres).toBe(464);
    expect(diaSeguinte.mediaRestante).toBe(16);
    // O alerta segue o mesmo gatilho aprovado (aqui: mediana 1, limite 2,5), sem nenhum registro de dívida.
    expect(diaSeguinte.alerta?.medianaRiscados).toBe(1);
    expect(diaSeguinte.alerta?.limite).toBe(2.5);
  });

  it('sem riscos novos, a média sobe apenas pela passagem dos dias, sem cobrança extra', () => {
    const marcado = marcarValor(criarEstadoInicial('30'), 1, '2026-03-01');
    if (!marcado.ok) throw new Error('Esperava sucesso');

    const doisDiasDepois = mediaDe(marcado.dados, '2026-03-03', '2026-03-30');
    expect(doisDiasDepois.diasRestantes).toBe(28);
    expect(doisDiasDepois.somaDosLivres).toBe(464);
    expect(doisDiasDepois.mediaRestante).toBe(464 / 28);
  });
});

describe('mediana dos valores já riscados', () => {
  it('quantidade ímpar: valor central', () => {
    expect(mediana([30, 10, 20])).toBe(20);
    expect(mediana([7])).toBe(7);
  });

  it('quantidade par: média dos dois valores centrais', () => {
    expect(mediana([10, 20])).toBe(15);
    expect(mediana([1, 2, 3, 10])).toBe(2.5);
    expect(mediana([1, 2, 3, 4, 5, 6])).toBe(3.5);
  });

  it('lista vazia: null; não altera a lista recebida', () => {
    expect(mediana([])).toBeNull();
    const valores = Object.freeze([30, 10, 20, 5]);
    expect(mediana(valores)).toBe(15);
    expect(valores).toEqual([30, 10, 20, 5]);
  });
});

describe('gatilho anti-desistência (média > 2,5 × mediana dos riscados)', () => {
  // Riscados 18, 19, 20, 28, 30 → soma 115, livres 350, mediana 20, limite 50.
  const riscados = estadoComRiscos('30', [18, 19, 20, 28, 30]);

  it('dispara quando a média passa do limite e traz as três saídas e a mensagem', () => {
    // 350 ÷ 6 = 58,33... > 50.
    const media = mediaDe(riscados, '2026-03-01', '2026-03-06');
    expect(media.mediaRestante).toBeCloseTo(58.333, 3);
    expect(media.alerta).not.toBeNull();
    if (media.alerta === null) return;

    expect(media.alerta.mediaRestante).toBe(media.mediaRestante);
    expect(media.alerta.medianaRiscados).toBe(20);
    expect(media.alerta.limite).toBe(50);
    expect(media.alerta.mensagem).toBe(MENSAGEM_ESPERADA);
    expect(media.alerta.saidas.map((saida) => saida.id)).toEqual([
      'acelerar-pagamentos',
      'estender-prazo',
      'reduzir-meta',
    ]);
    for (const saida of media.alerta.saidas) {
      expect(saida.rotulo.length).toBeGreaterThan(0);
      expect(saida.descricao).toMatch(/O que você já guardou continua igual\.$/);
    }
  });

  it('exatamente 2,5 vezes a mediana não dispara', () => {
    // 350 ÷ 7 = 50 = 2,5 × 20, exatamente no limite.
    const media = mediaDe(riscados, '2026-03-01', '2026-03-07');
    expect(media.mediaRestante).toBe(50);
    expect(media.alerta).toBeNull();
  });

  it('mediana de quantidade par: usa a média dos dois valores centrais', () => {
    // Riscados 10 e 20 → mediana 15, limite 37,5, livres 435.
    const estado = estadoComRiscos('30', [10, 20]);

    // 435 ÷ 11 = 39,54... > 37,5 → dispara.
    const dispara = mediaDe(estado, '2026-03-01', '2026-03-11');
    expect(dispara.alerta).not.toBeNull();
    expect(dispara.alerta?.medianaRiscados).toBe(15);
    expect(dispara.alerta?.limite).toBe(37.5);

    // 435 ÷ 12 = 36,25 ≤ 37,5 → não dispara.
    const naoDispara = mediaDe(estado, '2026-03-01', '2026-03-12');
    expect(naoDispara.mediaRestante).toBeCloseTo(36.25, 5);
    expect(naoDispara.alerta).toBeNull();
  });

  it('mediana par com centrais fracionários (2,5) também compara sem erro de arredondamento', () => {
    // Riscados 1, 2, 3, 10 → mediana 2,5, limite 6,25, livres 449.
    const estado = estadoComRiscos('30', [1, 2, 3, 10]);

    // 449 ÷ 71 ≈ 6,3239 > 6,25 → dispara (no modo 365, com 71 dias restantes).
    const dispara = mediaDe(estado, '2026-03-01', '2026-05-10');
    expect(dispara.diasRestantes).toBe(71);
    expect(dispara.alerta?.medianaRiscados).toBe(2.5);
    expect(dispara.alerta?.limite).toBe(6.25);

    // 449 ÷ 72 ≈ 6,2361 ≤ 6,25 → não dispara.
    const naoDispara = mediaDe(estado, '2026-03-01', '2026-05-11');
    expect(naoDispara.diasRestantes).toBe(72);
    expect(naoDispara.alerta).toBeNull();
  });

  it('sem nenhum valor riscado o gatilho não é avaliável e não dispara', () => {
    const media = mediaDe(criarEstadoInicial('30'), '2026-03-01', '2026-03-02');
    expect(media.mediaRestante).toBe(232.5);
    expect(media.alerta).toBeNull();
  });

  it('grade completa não dispara alerta', () => {
    const media = mediaDe(estadoComRiscos('30', gerarValores('30')), '2026-03-01', '2026-03-02');
    expect(media.situacao).toBe('grade-completa');
    expect(media.alerta).toBeNull();
  });
});

describe('simulação de estender o prazo', () => {
  const riscados = congelar(estadoComRiscos('30', [18, 19, 20, 28, 30]));

  it('recalcula a média com a nova data final sem mexer em valores riscados nem no guardado', () => {
    const antes = structuredClone(riscados);
    const progressoAntes = mediaDe(riscados, '2026-03-01', '2026-03-06');
    expect(progressoAntes.alerta).not.toBeNull();

    const resultado = simularEstenderPrazo(riscados, '2026-03-01', '2026-03-16');
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;

    expect(resultado.simulacao.novaDataFinal).toBe('2026-03-16');
    expect(resultado.simulacao.media.situacao).toBe('em-andamento');
    expect(resultado.simulacao.media.diasRestantes).toBe(16);
    expect(resultado.simulacao.media.somaDosLivres).toBe(350);
    expect(resultado.simulacao.media.mediaRestante).toBe(350 / 16);
    expect(resultado.simulacao.media.alerta).toBeNull();
    expect(resultado.simulacao.guardado).toBe(115);
    expect(resultado.simulacao.quantidadeRiscada).toBe(5);

    // Estado recebido intacto: mesmos riscos, mesmas datas, mesma soma guardada.
    expect(riscados).toEqual(antes);
    expect(riscados.riscos).toEqual([
      { valor: 18, data: '2026-02-20' },
      { valor: 19, data: '2026-02-20' },
      { valor: 20, data: '2026-02-20' },
      { valor: 28, data: '2026-02-20' },
      { valor: 30, data: '2026-02-20' },
    ]);
    expect(riscados.riscos.reduce((soma, risco) => soma + risco.valor, 0)).toBe(115);
  });

  it('estender para uma data já encerrada devolve prazo encerrado, sem média e sem mexer no guardado', () => {
    const resultado = simularEstenderPrazo(riscados, '2026-03-20', '2026-03-10');
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.simulacao.media.situacao).toBe('prazo-encerrado');
    expect(resultado.simulacao.media.mediaRestante).toBeNull();
    expect(resultado.simulacao.guardado).toBe(115);
  });

  it('recusa datas inválidas com erro claro', () => {
    expect(simularEstenderPrazo(riscados, '2026-02-30', '2026-03-16')).toEqual({
      ok: false,
      erro: 'hoje-invalido',
    });
    expect(simularEstenderPrazo(riscados, '2026-03-01', '2026-02-30')).toEqual({
      ok: false,
      erro: 'data-final-invalida',
    });
  });
});

describe('tom das mensagens e pureza', () => {
  it('a mensagem de ajuste é a aprovada no README e nenhum texto usa palavra proibida ou culpa', () => {
    const estado = estadoComRiscos('30', [18, 19, 20, 28, 30]);
    const media = mediaDe(estado, '2026-03-01', '2026-03-06');
    const alerta = media.alerta;
    expect(alerta).not.toBeNull();
    if (alerta === null) return;

    expect(alerta.mensagem).toBe(MENSAGEM_ESPERADA);
    expect(alerta.mensagem).toContain('Nada do que você guardou muda.');

    const textos = [alerta.mensagem, ...alerta.saidas.flatMap((saida) => [saida.rotulo, saida.descricao])];
    for (const texto of textos) {
      expect(texto).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(texto.length).toBeLessThanOrEqual(140);
    }
  });

  it('calcular e simular não alteram o estado recebido', () => {
    const estado = congelar(estadoComRiscos('30', [5, 10, 20]));
    const copia = structuredClone(estado);

    calcularMediaRestante(estado, '2026-03-01', '2026-03-10');
    calcularMediaRestante(estado, '2026-03-10', '2026-03-10');
    simularEstenderPrazo(estado, '2026-03-01', '2026-04-01');

    expect(estado).toEqual(copia);
  });
});
