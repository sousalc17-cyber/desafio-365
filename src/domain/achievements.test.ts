import { describe, expect, it } from 'vitest';
import { CONQUISTAS, avaliarConquistas } from './achievements';
import type { AvaliacaoConquistas, ConquistaAvaliada, EntradaConquistas, IdConquista } from './achievements';
import { somarDias } from './dates';
import { criarEstadoInicial } from './grid';
import { desmarcarValor, marcarValor } from './progress';
import type { EstadoDesafio, ModoDesafio } from './types';

const PALAVRAS_PROIBIDAS =
  /falh|err|atras|perd|zer|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

const NOMES_ESPERADOS = [
  'Primeiro risco',
  'Três dias',
  'Sete dias',
  'Trinta valores',
  'Primeiro R$ 100',
  'Primeiro R$ 500',
  'Metade da grade',
  'Missão cumprida',
  'Sobrou!',
  'Novo recorde',
];

const IDS_ESPERADOS: IdConquista[] = [
  'primeiro-risco',
  'tres-dias',
  'sete-dias',
  'trinta-valores',
  'primeiro-cem-reais',
  'primeiro-quinhentos-reais',
  'metade-da-grade',
  'missao-cumprida',
  'sobrou',
  'novo-recorde',
];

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

function estadoComValores(
  modo: ModoDesafio,
  valores: readonly number[],
  data = '2026-03-01',
): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  for (const valor of valores) {
    const resultado = marcarValor(estado, valor, data);
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    estado = resultado.dados;
  }
  return estado;
}

function estadoComSequencia(modo: ModoDesafio, dias: readonly string[]): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  dias.forEach((data, indice) => {
    const resultado = marcarValor(estado, indice + 1, data);
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    estado = resultado.dados;
  });
  return estado;
}

function avaliar(entrada: EntradaConquistas): AvaliacaoConquistas {
  const resultado = avaliarConquistas(entrada);
  if (!resultado.ok) throw new Error(`Avaliação recusada: ${resultado.erro}`);
  return resultado.avaliacao;
}

function conquista(avaliacao: AvaliacaoConquistas, id: IdConquista): ConquistaAvaliada {
  const encontrada = avaliacao.conquistas.find((item) => item.id === id);
  if (!encontrada) throw new Error(`Conquista ausente: ${id}`);
  return encontrada;
}

const HOJE = '2026-03-20';

describe('catálogo das 10 conquistas', () => {
  it('são exatamente as 10 do README, na ordem e com os nomes aprovados', () => {
    expect(CONQUISTAS).toHaveLength(10);
    expect(CONQUISTAS.map((item) => item.nome)).toEqual(NOMES_ESPERADOS);
    expect(CONQUISTAS.map((item) => item.id)).toEqual(IDS_ESPERADOS);
    expect(new Set(CONQUISTAS.map((item) => item.id)).size).toBe(10);
  });

  it('cada conquista tem descrição curta e medalha com o nome da conquista', () => {
    for (const item of CONQUISTAS) {
      expect(item.descricao.length).toBeGreaterThan(0);
      expect(item.descricao.length).toBeLessThanOrEqual(140);
      expect(item.medalha.nome).toBe(item.nome);
      expect(item.medalha.id).toBe(`medalha-${item.id}`);
    }
    expect(new Set(CONQUISTAS.map((item) => item.medalha.id)).size).toBe(10);
  });

  it('nenhuma descrição usa palavra proibida nem linguagem de culpa', () => {
    for (const item of CONQUISTAS) {
      expect(item.descricao).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(item.descricao.endsWith('.')).toBe(true);
    }
  });
});

describe('desbloqueio de cada uma das 10 conquistas', () => {
  it('Primeiro risco: futuro sem risco, desbloqueia com 1 valor riscado', () => {
    const vazio = avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE });
    const futuro = conquista(vazio, 'primeiro-risco');
    expect(futuro.situacao).toBe('futura');
    expect(futuro.progressoAtual).toBe(0);
    expect(futuro.meta).toBe(1);
    expect(futuro.falta).toBe(1);
    expect(futuro.unidade).toBe('valores');
    expect(vazio.novas).toEqual([]);
    expect(vazio.mensagens).toEqual([]);

    const um = avaliar({ estado: estadoComValores('30', [1]), hoje: HOJE });
    const ganha = conquista(um, 'primeiro-risco');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(1);
    expect(ganha.falta).toBe(0);
    expect(ganha.medalha.nome).toBe('Primeiro risco');
    expect(um.novas.map((item) => item.id)).toEqual(['primeiro-risco']);
    expect(um.novas[0]?.mensagem).toBe('Medalha nova: Primeiro risco.');
    expect(um.mensagens).toEqual(['Medalha nova: Primeiro risco.']);
    expect(um.idsDesbloqueados).toEqual(['primeiro-risco']);
  });

  it('Três dias: futuro com recorde 2, desbloqueia com recorde 3', () => {
    const dois = estadoComSequencia('30', diasConsecutivos('2026-03-01', 2));
    const futuro = conquista(avaliar({ estado: dois, hoje: '2026-03-02' }), 'tres-dias');
    expect(futuro.situacao).toBe('futura');
    expect(futuro.progressoAtual).toBe(2);
    expect(futuro.meta).toBe(3);
    expect(futuro.falta).toBe(1);
    expect(futuro.unidade).toBe('dias');

    const tres = estadoComSequencia('30', diasConsecutivos('2026-03-01', 3));
    const avaliacao = avaliar({ estado: tres, hoje: '2026-03-03' });
    const ganha = conquista(avaliacao, 'tres-dias');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(3);
    expect(ganha.falta).toBe(0);
    expect(avaliacao.novas.map((item) => item.id)).toContain('tres-dias');
    expect(avaliacao.mensagens).toContain('Medalha nova: Três dias.');
  });

  it('Sete dias: futuro com recorde 6, desbloqueia com recorde 7', () => {
    const seis = estadoComSequencia('30', diasConsecutivos('2026-03-01', 6));
    const futuro = conquista(avaliar({ estado: seis, hoje: '2026-03-06' }), 'sete-dias');
    expect(futuro.situacao).toBe('futura');
    expect(futuro.progressoAtual).toBe(6);
    expect(futuro.meta).toBe(7);
    expect(futuro.falta).toBe(1);

    const sete = estadoComSequencia('30', diasConsecutivos('2026-03-01', 7));
    const avaliacao = avaliar({ estado: sete, hoje: '2026-03-07' });
    const ganha = conquista(avaliacao, 'sete-dias');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(7);
    expect(ganha.falta).toBe(0);
    expect(avaliacao.mensagens).toContain('Medalha nova: Sete dias.');
  });

  it('Trinta valores: futuro com 29, desbloqueia com 30 valores riscados', () => {
    const valores29 = Array.from({ length: 29 }, (_, indice) => indice + 1);
    const valores30 = Array.from({ length: 30 }, (_, indice) => indice + 1);

    const futuro = conquista(
      avaliar({ estado: estadoComValores('365', valores29), hoje: HOJE }),
      'trinta-valores',
    );
    expect(futuro.situacao).toBe('futura');
    expect(futuro.progressoAtual).toBe(29);
    expect(futuro.meta).toBe(30);
    expect(futuro.falta).toBe(1);

    const avaliacao = avaliar({ estado: estadoComValores('365', valores30), hoje: HOJE });
    const ganha = conquista(avaliacao, 'trinta-valores');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(30);
    expect(ganha.falta).toBe(0);
    expect(avaliacao.mensagens).toContain('Medalha nova: Trinta valores.');
  });

  it('Primeiro R$ 100: futuro com R$ 99, desbloqueia com R$ 100 guardados', () => {
    // 30 + 29 + 28 + 12 = 99.
    const noventaENove = estadoComValores('30', [30, 29, 28, 12]);
    const futuro = conquista(avaliar({ estado: noventaENove, hoje: HOJE }), 'primeiro-cem-reais');
    expect(futuro.situacao).toBe('futura');
    expect(futuro.progressoAtual).toBe(99);
    expect(futuro.meta).toBe(100);
    expect(futuro.falta).toBe(1);
    expect(futuro.unidade).toBe('reais');

    const cem = estadoComValores('30', [30, 29, 28, 12, 1]);
    const avaliacao = avaliar({ estado: cem, hoje: HOJE });
    const ganha = conquista(avaliacao, 'primeiro-cem-reais');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(100);
    expect(ganha.falta).toBe(0);
    expect(avaliacao.mensagens).toContain('Medalha nova: Primeiro R$ 100.');
  });

  it('Primeiro R$ 500: desbloqueia no modo 365 e fica futura visível no Desafio 30', () => {
    // No Desafio 30 o total é R$ 465: mesmo com a grade completa fica futura, sem travar nada.
    const completo30 = estadoComValores('30', Array.from({ length: 30 }, (_, indice) => indice + 1));
    const avaliacao30 = avaliar({ estado: completo30, hoje: HOJE });
    const futura30 = conquista(avaliacao30, 'primeiro-quinhentos-reais');
    expect(futura30.situacao).toBe('futura');
    expect(futura30.progressoAtual).toBe(465);
    expect(futura30.meta).toBe(500);
    expect(futura30.falta).toBe(35);
    expect(avaliacao30.idsDesbloqueados).not.toContain('primeiro-quinhentos-reais');
    expect(avaliacao30.mensagens).not.toContain('Medalha nova: Primeiro R$ 500.');

    // No modo 365: 1..30 somam 465; +35 chega a R$ 500.
    const valoresBase = Array.from({ length: 30 }, (_, indice) => indice + 1);
    const quatrocentosESessentaECinco = estadoComValores('365', valoresBase);
    const futuro365 = conquista(
      avaliar({ estado: quatrocentosESessentaECinco, hoje: HOJE }),
      'primeiro-quinhentos-reais',
    );
    expect(futuro365.situacao).toBe('futura');
    expect(futuro365.progressoAtual).toBe(465);
    expect(futuro365.falta).toBe(35);

    const quinhentos = estadoComValores('365', [...valoresBase, 35]);
    const avaliacao365 = avaliar({ estado: quinhentos, hoje: HOJE });
    const ganha = conquista(avaliacao365, 'primeiro-quinhentos-reais');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(500);
    expect(ganha.falta).toBe(0);
    expect(avaliacao365.mensagens).toContain('Medalha nova: Primeiro R$ 500.');
  });

  it('Metade da grade: 15 valores no Desafio 30 e 183 no modo 365', () => {
    const catorze = estadoComValores('30', Array.from({ length: 14 }, (_, indice) => indice + 1));
    const futuro30 = conquista(avaliar({ estado: catorze, hoje: HOJE }), 'metade-da-grade');
    expect(futuro30.situacao).toBe('futura');
    expect(futuro30.progressoAtual).toBe(14);
    expect(futuro30.meta).toBe(15);
    expect(futuro30.falta).toBe(1);

    const quinze = estadoComValores('30', Array.from({ length: 15 }, (_, indice) => indice + 1));
    const ganha30 = conquista(avaliar({ estado: quinze, hoje: HOJE }), 'metade-da-grade');
    expect(ganha30.situacao).toBe('desbloqueada');
    expect(ganha30.meta).toBe(15);

    const centoEOitentaEDois = estadoComValores(
      '365',
      Array.from({ length: 182 }, (_, indice) => indice + 1),
    );
    const futuro365 = conquista(
      avaliar({ estado: centoEOitentaEDois, hoje: HOJE }),
      'metade-da-grade',
    );
    expect(futuro365.situacao).toBe('futura');
    expect(futuro365.progressoAtual).toBe(182);
    expect(futuro365.meta).toBe(183);
    expect(futuro365.falta).toBe(1);

    const centoEOitentaETres = estadoComValores(
      '365',
      Array.from({ length: 183 }, (_, indice) => indice + 1),
    );
    const avaliacao365 = avaliar({ estado: centoEOitentaETres, hoje: HOJE });
    const ganha365 = conquista(avaliacao365, 'metade-da-grade');
    expect(ganha365.situacao).toBe('desbloqueada');
    expect(ganha365.progressoAtual).toBe(183);
    expect(ganha365.falta).toBe(0);
    expect(avaliacao365.mensagens).toContain('Medalha nova: Metade da grade.');
  });

  it('Missão cumprida: padrão 0 fica futura, 1 missão desbloqueia', () => {
    const padrao = conquista(
      avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE }),
      'missao-cumprida',
    );
    expect(padrao.situacao).toBe('futura');
    expect(padrao.progressoAtual).toBe(0);
    expect(padrao.meta).toBe(1);
    expect(padrao.falta).toBe(1);
    expect(padrao.unidade).toBe('missoes');

    const zero = conquista(
      avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE, missoesCumpridas: 0 }),
      'missao-cumprida',
    );
    expect(zero.situacao).toBe('futura');

    const avaliacao = avaliar({
      estado: criarEstadoInicial('30'),
      hoje: HOJE,
      missoesCumpridas: 1,
    });
    const ganha = conquista(avaliacao, 'missao-cumprida');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(1);
    expect(ganha.falta).toBe(0);
    expect(avaliacao.mensagens).toContain('Medalha nova: Missão cumprida.');

    const varias = conquista(
      avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE, missoesCumpridas: 5 }),
      'missao-cumprida',
    );
    expect(varias.situacao).toBe('desbloqueada');
    expect(varias.progressoAtual).toBe(1);
    expect(varias.falta).toBe(0);
  });

  it('Sobrou!: padrão 0 fica futura, 1 depósito em dia de sobrou desbloqueia', () => {
    const padrao = conquista(avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE }), 'sobrou');
    expect(padrao.situacao).toBe('futura');
    expect(padrao.progressoAtual).toBe(0);
    expect(padrao.meta).toBe(1);
    expect(padrao.falta).toBe(1);
    expect(padrao.unidade).toBe('depositos');

    const avaliacao = avaliar({
      estado: criarEstadoInicial('30'),
      hoje: HOJE,
      depositosSobrou: 1,
    });
    const ganha = conquista(avaliacao, 'sobrou');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(1);
    expect(ganha.falta).toBe(0);
    expect(ganha.medalha.nome).toBe('Sobrou!');
    expect(avaliacao.novas.map((item) => item.id)).toEqual(['sobrou']);
    // Nome termina em "!": a mensagem não ganha um ponto extra depois da exclamação.
    expect(avaliacao.novas[0]?.mensagem).toBe('Medalha nova: Sobrou!');
    expect(avaliacao.mensagens).toEqual(['Medalha nova: Sobrou!']);
  });

  it('Novo recorde: sem recorde anterior fica futura visível; desbloqueia ao superar o anterior', () => {
    const sete = estadoComSequencia('30', diasConsecutivos('2026-03-01', 7));

    const semEntrada = conquista(avaliar({ estado: sete, hoje: '2026-03-07' }), 'novo-recorde');
    expect(semEntrada.situacao).toBe('futura');
    expect(semEntrada.progressoAtual).toBe(7);
    expect(semEntrada.meta).toBe(8);
    expect(semEntrada.falta).toBe(1);
    expect(semEntrada.unidade).toBe('dias');

    const empatado = conquista(
      avaliar({ estado: sete, hoje: '2026-03-07', recordeAnterior: 7 }),
      'novo-recorde',
    );
    expect(empatado.situacao).toBe('futura');
    expect(empatado.progressoAtual).toBe(7);
    expect(empatado.meta).toBe(8);
    expect(empatado.falta).toBe(1);

    const oito = estadoComSequencia('30', diasConsecutivos('2026-03-01', 8));
    const avaliacao = avaliar({ estado: oito, hoje: '2026-03-08', recordeAnterior: 7 });
    const ganha = conquista(avaliacao, 'novo-recorde');
    expect(ganha.situacao).toBe('desbloqueada');
    expect(ganha.progressoAtual).toBe(8);
    expect(ganha.meta).toBe(8);
    expect(ganha.falta).toBe(0);
    expect(avaliacao.mensagens).toContain('Medalha nova: Novo recorde.');

    // Recorde anterior 0 e nenhum risco: ainda futuro (0 não supera 0).
    const zero = conquista(
      avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE, recordeAnterior: 0 }),
      'novo-recorde',
    );
    expect(zero.situacao).toBe('futura');
    expect(zero.progressoAtual).toBe(0);
    expect(zero.meta).toBe(1);
    expect(zero.falta).toBe(1);

    // Com 1 dia de recorde, supera o recorde anterior 0.
    const um = estadoComSequencia('30', ['2026-03-01']);
    const ganhaZero = conquista(
      avaliar({ estado: um, hoje: '2026-03-01', recordeAnterior: 0 }),
      'novo-recorde',
    );
    expect(ganhaZero.situacao).toBe('desbloqueada');
    expect(ganhaZero.progressoAtual).toBe(1);
    expect(ganhaZero.falta).toBe(0);
  });
});

describe('progresso das conquistas futuras', () => {
  it('mostra progresso, meta e quanto falta sem cobrança (ex.: 12 de 30, faltam 18)', () => {
    // 12 valores riscados (1..12, soma 78), em 2 dias seguidos → recorde 2.
    let estado = criarEstadoInicial('365');
    for (let valor = 1; valor <= 12; valor += 1) {
      const data = valor <= 6 ? '2026-03-19' : '2026-03-20';
      const resultado = marcarValor(estado, valor, data);
      if (!resultado.ok) throw new Error('Esperava sucesso');
      estado = resultado.dados;
    }

    const avaliacao = avaliar({
      estado,
      hoje: '2026-03-20',
      recordeAnterior: 10,
      idsDesbloqueados: ['metade-da-grade'],
    });

    const trinta = conquista(avaliacao, 'trinta-valores');
    expect(trinta.situacao).toBe('futura');
    expect(trinta.progressoAtual).toBe(12);
    expect(trinta.meta).toBe(30);
    expect(trinta.falta).toBe(18);
    expect(trinta.unidade).toBe('valores');

    const cem = conquista(avaliacao, 'primeiro-cem-reais');
    expect(cem.situacao).toBe('futura');
    expect(cem.progressoAtual).toBe(78);
    expect(cem.meta).toBe(100);
    expect(cem.falta).toBe(22);
    expect(cem.unidade).toBe('reais');

    const tres = conquista(avaliacao, 'tres-dias');
    expect(tres.situacao).toBe('futura');
    expect(tres.progressoAtual).toBe(2);
    expect(tres.meta).toBe(3);
    expect(tres.falta).toBe(1);

    const sete = conquista(avaliacao, 'sete-dias');
    expect(sete.situacao).toBe('futura');
    expect(sete.progressoAtual).toBe(2);
    expect(sete.meta).toBe(7);
    expect(sete.falta).toBe(5);

    const metade = conquista(avaliacao, 'metade-da-grade');
    expect(metade.situacao).toBe('desbloqueada');
    expect(metade.progressoAtual).toBe(183);
    expect(metade.falta).toBe(0);

    const recorde = conquista(avaliacao, 'novo-recorde');
    expect(recorde.situacao).toBe('futura');
    expect(recorde.progressoAtual).toBe(2);
    expect(recorde.meta).toBe(11);
    expect(recorde.falta).toBe(9);
  });

  it('todas as conquistas futuras aparecem com progresso, meta e falta coerentes', () => {
    const avaliacao = avaliar({ estado: criarEstadoInicial('30'), hoje: HOJE });
    expect(avaliacao.conquistas).toHaveLength(10);
    for (const item of avaliacao.conquistas) {
      expect(item.situacao).toBe('futura');
      expect(item.progressoAtual).toBeGreaterThanOrEqual(0);
      expect(item.meta).toBeGreaterThan(0);
      expect(item.falta).toBe(item.meta - item.progressoAtual);
      expect(item.falta).toBeGreaterThan(0);
    }
  });
});

describe('conquista nunca religa e nunca desbloqueia duas vezes', () => {
  it('avaliar de novo com os ids já desbloqueados não devolve a conquista como nova', () => {
    const estado = estadoComValores('30', [1]);
    const primeira = avaliar({ estado, hoje: HOJE });
    expect(primeira.novas.map((item) => item.id)).toEqual(['primeiro-risco']);

    const segunda = avaliar({
      estado,
      hoje: HOJE,
      idsDesbloqueados: primeira.idsDesbloqueados,
    });
    expect(segunda.novas).toEqual([]);
    expect(segunda.mensagens).toEqual([]);
    expect(segunda.idsDesbloqueados).toEqual(['primeiro-risco']);
    expect(conquista(segunda, 'primeiro-risco').situacao).toBe('desbloqueada');
  });

  it('desmarcar no mesmo dia não apaga a medalha já conquistada', () => {
    const comRisco = estadoComValores('30', [1], HOJE);
    const primeira = avaliar({ estado: comRisco, hoje: HOJE });
    expect(primeira.idsDesbloqueados).toEqual(['primeiro-risco']);

    const desmarcado = desmarcarValor(comRisco, 1, HOJE);
    expect(desmarcado.ok).toBe(true);
    if (!desmarcado.ok) return;
    expect(desmarcado.dados.riscos).toEqual([]);

    const depois = avaliar({
      estado: desmarcado.dados,
      hoje: HOJE,
      idsDesbloqueados: primeira.idsDesbloqueados,
    });
    const medalha = conquista(depois, 'primeiro-risco');
    expect(medalha.situacao).toBe('desbloqueada');
    expect(medalha.progressoAtual).toBe(1);
    expect(medalha.falta).toBe(0);
    expect(depois.novas).toEqual([]);
    expect(depois.mensagens).toEqual([]);
    expect(depois.idsDesbloqueados).toEqual(['primeiro-risco']);
  });

  it('desmarcar antes de qualquer avaliação não gera conquista', () => {
    const comRisco = estadoComValores('30', [1], HOJE);
    const desmarcado = desmarcarValor(comRisco, 1, HOJE);
    expect(desmarcado.ok).toBe(true);
    if (!desmarcado.ok) return;

    const avaliacao = avaliar({ estado: desmarcado.dados, hoje: HOJE });
    expect(avaliacao.novas).toEqual([]);
    expect(avaliacao.mensagens).toEqual([]);
    expect(avaliacao.idsDesbloqueados).toEqual([]);
    for (const item of avaliacao.conquistas) {
      expect(item.situacao).toBe('futura');
    }
  });

  it('ids desconhecidos ou repetidos na entrada são ignorados sem erro', () => {
    const entrada: EntradaConquistas = {
      estado: criarEstadoInicial('30'),
      hoje: HOJE,
      idsDesbloqueados: ['nao-existe', 'primeiro-risco', 'primeiro-risco', 'outro', 'sobrou'],
    };
    const avaliacao = avaliar(entrada);
    expect(avaliacao.novas).toEqual([]);
    expect(avaliacao.mensagens).toEqual([]);
    // Só os ids conhecidos permanecem, sem repetição e na ordem do catálogo.
    expect(avaliacao.idsDesbloqueados).toEqual(['primeiro-risco', 'sobrou']);
    expect(conquista(avaliacao, 'primeiro-risco').situacao).toBe('desbloqueada');
    expect(conquista(avaliacao, 'sobrou').situacao).toBe('desbloqueada');
    expect(conquista(avaliacao, 'tres-dias').situacao).toBe('futura');
  });

  it('todas as 10 desbloqueiam juntas e cada uma rende uma mensagem', () => {
    let estado = criarEstadoInicial('365');
    const dias = diasConsecutivos('2026-03-01', 7);
    for (let valor = 1; valor <= 183; valor += 1) {
      const data = dias[(valor - 1) % 7] as string;
      const resultado = marcarValor(estado, valor, data);
      if (!resultado.ok) throw new Error('Esperava sucesso');
      estado = resultado.dados;
    }

    const avaliacao = avaliar({
      estado,
      hoje: '2026-03-07',
      missoesCumpridas: 1,
      depositosSobrou: 1,
      recordeAnterior: 0,
    });

    expect(avaliacao.novas.map((item) => item.id)).toEqual(IDS_ESPERADOS);
    expect(avaliacao.idsDesbloqueados).toEqual(IDS_ESPERADOS);
    expect(avaliacao.mensagens).toEqual([
      'Medalha nova: Primeiro risco.',
      'Medalha nova: Três dias.',
      'Medalha nova: Sete dias.',
      'Medalha nova: Trinta valores.',
      'Medalha nova: Primeiro R$ 100.',
      'Medalha nova: Primeiro R$ 500.',
      'Medalha nova: Metade da grade.',
      'Medalha nova: Missão cumprida.',
      'Medalha nova: Sobrou!',
      'Medalha nova: Novo recorde.',
    ]);
    expect(avaliacao.novas.map((item) => item.medalha.nome)).toEqual(NOMES_ESPERADOS);
    for (const item of avaliacao.conquistas) {
      expect(item.situacao).toBe('desbloqueada');
      expect(item.falta).toBe(0);
      expect(item.progressoAtual).toBe(item.meta);
    }
  });
});

describe('mensagens, entradas inválidas e pureza', () => {
  it('nenhuma mensagem usa palavra proibida, culpa, dívida ou fracasso', () => {
    let estado = criarEstadoInicial('365');
    const dias = diasConsecutivos('2026-03-01', 7);
    for (let valor = 1; valor <= 183; valor += 1) {
      const data = dias[(valor - 1) % 7] as string;
      const resultado = marcarValor(estado, valor, data);
      if (!resultado.ok) throw new Error('Esperava sucesso');
      estado = resultado.dados;
    }
    const avaliacao = avaliar({
      estado,
      hoje: '2026-03-07',
      missoesCumpridas: 1,
      depositosSobrou: 1,
      recordeAnterior: 0,
    });

    expect(avaliacao.mensagens).toHaveLength(10);
    for (const mensagem of avaliacao.mensagens) {
      expect(mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(mensagem.length).toBeLessThanOrEqual(140);
      expect(mensagem.startsWith('Medalha nova: ')).toBe(true);
      expect(mensagem.endsWith('.') || mensagem.endsWith('!')).toBe(true);
      // Uma exclamação no máximo, e só porque "Sobrou!" faz parte do nome aprovado.
      expect((mensagem.match(/!/g) ?? []).length).toBeLessThanOrEqual(1);
    }
    expect(avaliacao.mensagens[0]).toBe('Medalha nova: Primeiro risco.');
  });

  it('recusa hoje inválido com erro claro, sem lançar exceção', () => {
    const estado = criarEstadoInicial('30');
    for (const hoje of ['', '2026-02-30', '10/03/2026', '2026-3-10', '2026-03-10T10:00:00Z']) {
      expect(avaliarConquistas({ estado, hoje })).toEqual({ ok: false, erro: 'hoje-invalido' });
    }
    expect(
      avaliarConquistas({ estado, hoje: undefined as unknown as string }),
    ).toEqual({ ok: false, erro: 'hoje-invalido' });
  });

  it('recusa contadores negativos ou não inteiros e recorde anterior inválido', () => {
    const estado = criarEstadoInicial('30');
    for (const missoes of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '1']) {
      expect(
        avaliarConquistas({
          estado,
          hoje: HOJE,
          missoesCumpridas: missoes as unknown as number,
        }),
      ).toEqual({ ok: false, erro: 'missoes-cumpridas-invalidas' });
    }
    for (const depositos of [-1, 0.5, Number.NaN, Number.NEGATIVE_INFINITY, null]) {
      expect(
        avaliarConquistas({
          estado,
          hoje: HOJE,
          depositosSobrou: depositos as unknown as number,
        }),
      ).toEqual({ ok: false, erro: 'depositos-sobrou-invalidos' });
    }
    for (const recorde of [-1, 2.5, Number.NaN, Number.POSITIVE_INFINITY, null, '3']) {
      expect(
        avaliarConquistas({
          estado,
          hoje: HOJE,
          recordeAnterior: recorde as unknown as number,
        }),
      ).toEqual({ ok: false, erro: 'recorde-anterior-invalido' });
    }
    expect(
      avaliarConquistas({
        estado,
        hoje: HOJE,
        idsDesbloqueados: 'primeiro-risco' as unknown as readonly string[],
      }),
    ).toEqual({ ok: false, erro: 'ids-desbloqueados-invalidos' });
  });

  it('não altera o estado nem as entradas recebidas e devolve arrays novos', () => {
    const estado = congelar(estadoComValores('30', [1, 2, 3]));
    const copia = structuredClone(estado);
    const ids = Object.freeze(['primeiro-risco', 'repetido', 'primeiro-risco']);
    const idsCopia = [...ids];
    const entrada = Object.freeze({
      estado,
      hoje: HOJE,
      missoesCumpridas: 1,
      depositosSobrou: 0,
      recordeAnterior: 0,
      idsDesbloqueados: ids,
    });

    const primeira = avaliar(entrada);
    const segunda = avaliar(entrada);

    expect(estado).toEqual(copia);
    expect(ids).toEqual(idsCopia);
    expect(primeira.conquistas).not.toBe(segunda.conquistas);
    expect(primeira.novas).not.toBe(segunda.novas);
    expect(primeira.idsDesbloqueados).not.toBe(segunda.idsDesbloqueados);
    expect(primeira).toEqual(segunda);

    // O catálogo exportado continua intacto depois da avaliação.
    expect(CONQUISTAS.map((item) => item.nome)).toEqual(NOMES_ESPERADOS);
  });
});
