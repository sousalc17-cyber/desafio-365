import { describe, expect, it } from 'vitest';
import { avaliarConquistas } from '../domain/achievements';
import { calcularNivel } from '../domain/level';
import { calcularProgresso } from '../domain/progress';
import { calcularMediaRestante } from '../domain/resilience';
import { calcularSequencia } from '../domain/streak';
import { CHAVE_ESTADO, carregarEstado } from '../state/persistence';
import type { ArmazenamentoLocal } from '../state/persistence';
import { criarGamificacaoInicial } from '../state/state';
import type { EstadoPersistido, GamificacaoPersistida } from '../state/state';
import {
  MENSAGEM_ADIADO_DEPOSITO,
  MENSAGEM_ESCOLHA_VALOR,
  MENSAGEM_SUGESTAO_INDISPONIVEL,
  SINAIS_DEPOSITO,
  aplicarAcaoNaCenaDeposito,
  cenaDepositoInicial,
  despacharAcaoNoDeposito,
  montarResumoDeposito,
} from './fluxoDeposito';
import type { CenaDeposito } from './fluxoDeposito';
import { aplicarSincronizacao, montarResumo } from './resumoProgresso';

const PALAVRAS_PROIBIDAS =
  /\bfalh|\berr|\batras|\bperd|\bzer(?!o\b)|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

const MENSAGEM_ALERTA_APROVADA =
  'A média de hoje ficou alta. Quer esticar o prazo ou diminuir o alvo? Nada do que você guardou muda.';

const MENSAGEM_GRAVACAO_INDISPONIVEL =
  'Não conseguimos salvar neste navegador. Seus dados continuam como estavam.';

interface ArmazenamentoFake {
  readonly armazenamento: ArmazenamentoLocal;
  readonly dados: Map<string, string>;
  readonly contagem: { readonly leituras: number; readonly gravacoes: number };
}

function criarArmazenamento(inicial: Record<string, string> = {}): ArmazenamentoFake {
  const dados = new Map(Object.entries(inicial));
  const contagem = { leituras: 0, gravacoes: 0 };
  const armazenamento: ArmazenamentoLocal = {
    getItem(chave) {
      contagem.leituras += 1;
      return dados.has(chave) ? (dados.get(chave) as string) : null;
    },
    setItem(chave, valor) {
      contagem.gravacoes += 1;
      dados.set(chave, valor);
    },
    removeItem(chave) {
      dados.delete(chave);
    },
  };
  return { armazenamento, dados, contagem };
}

function armazenamentoQueRecusa(): ArmazenamentoLocal {
  return {
    getItem() {
      throw new Error('sem acesso');
    },
    setItem() {
      throw new Error('sem acesso');
    },
    removeItem() {
      throw new Error('sem acesso');
    },
  };
}

function criarEstado(
  sobrescritas: Partial<Omit<EstadoPersistido, 'gamificacao'>> & {
    readonly gamificacao?: Partial<GamificacaoPersistida>;
  } = {},
): EstadoPersistido {
  const { gamificacao, ...resto } = sobrescritas;
  return {
    versao: 1,
    modo: '30',
    riscos: [],
    dataInicioDesafio: '2026-03-01',
    dataFinalDesafio: '2026-03-31',
    diasDePagamento: [20],
    tetoDiario: null,
    nome: '',
    apelido: '',
    arroba: '',
    ...resto,
    gamificacao: { ...criarGamificacaoInicial(), ...gamificacao },
  };
}

const HOJE_SUGESTAO = '2026-03-04';
const HOJE = '2026-03-10';
const HOJE_INTEGRACAO = '2026-03-04';

/**
 * Estado base do Desafio 30 com três valores já riscados hoje, já sincronizado:
 * nível 3, sequência de 1 dia, missão "Cinco valores" em 3 de 5, sem medalha nova pendente.
 */
function estadoLeve(): EstadoPersistido {
  return criarEstado({
    riscos: [
      { valor: 1, data: HOJE },
      { valor: 2, data: HOJE },
      { valor: 3, data: HOJE },
    ],
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco'],
      missoesEncerradas: 0,
      dataInicioMissaoAtual: HOJE,
      recordeAnterior: 1,
    },
  });
}

describe('sugestão de hoje nos três sinais', () => {
  it('Pouco, Normal e Sobrou mostram valor livre com motivo de uma frase e atualizam na hora sem gravar', () => {
    const estado = criarEstado({
      riscos: [
        { valor: 1, data: '2026-03-03' },
        { valor: 30, data: '2026-03-03' },
      ],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        missoesCumpridas: 0,
        dataInicioMissaoAtual: HOJE_SUGESTAO,
        recordeAnterior: 1,
      },
    });
    const { armazenamento, contagem, dados } = criarArmazenamento();
    const inicial = cenaDepositoInicial(estado, HOJE_SUGESTAO);

    expect(inicial.sinal).toBe('normal');
    expect(inicial.selecao).toEqual({ valor: 15, origem: 'sugestao' });
    expect(inicial.celebracao).toBeNull();

    const resumoNormal = montarResumoDeposito(inicial, HOJE_SUGESTAO);
    expect(resumoNormal.sugestao).toEqual({
      valor: 15,
      origem: 'dia-comum',
      motivo: 'Dia comum: R$ 15 fica no meio dos valores livres.',
    });
    expect(resumoNormal.progresso.livres).toContain(15);
    expect(estado.riscos.some((risco) => risco.valor === 15)).toBe(false);

    const pouco = despacharAcaoNoDeposito(armazenamento, inicial, {
      tipo: 'sinal',
      sinal: 'pouco',
      hoje: HOJE_SUGESTAO,
    });
    expect(pouco.gravacao).toBeNull();
    expect(pouco.depositou).toBe(false);
    expect(pouco.cena.estado).toBe(estado);
    expect(pouco.cena.sinal).toBe('pouco');
    expect(pouco.cena.selecao).toEqual({ valor: 2, origem: 'sugestao' });
    expect(montarResumoDeposito(pouco.cena, HOJE_SUGESTAO).sugestao).toEqual({
      valor: 2,
      origem: 'pouco',
      motivo: 'Hoje é dia de pouco: R$ 2, o menor valor livre.',
    });

    const sobrou = despacharAcaoNoDeposito(armazenamento, pouco.cena, {
      tipo: 'sinal',
      sinal: 'sobrou',
      hoje: HOJE_SUGESTAO,
    });
    expect(sobrou.gravacao).toBeNull();
    expect(sobrou.cena.estado).toBe(estado);
    expect(sobrou.cena.sinal).toBe('sobrou');
    expect(sobrou.cena.selecao).toEqual({ valor: 29, origem: 'sugestao' });
    expect(montarResumoDeposito(sobrou.cena, HOJE_SUGESTAO).sugestao).toEqual({
      valor: 29,
      origem: 'sobrou',
      motivo: 'Sobrou: R$ 29, o maior valor livre.',
    });

    const deVolta = despacharAcaoNoDeposito(armazenamento, sobrou.cena, {
      tipo: 'sinal',
      sinal: 'normal',
      hoje: HOJE_SUGESTAO,
    });
    expect(deVolta.cena.selecao).toEqual({ valor: 15, origem: 'sugestao' });

    expect(contagem.gravacoes).toBe(0);
    expect(dados.has(CHAVE_ESTADO)).toBe(false);
    expect(estado.riscos).toEqual([
      { valor: 1, data: '2026-03-03' },
      { valor: 30, data: '2026-03-03' },
    ]);
  });

  it('nenhum sinal sugere valor já riscado e grade completa fica sem sugestão', () => {
    const estado = criarEstado({
      riscos: [
        { valor: 1, data: HOJE_SUGESTAO },
        { valor: 29, data: HOJE_SUGESTAO },
        { valor: 30, data: HOJE_SUGESTAO },
      ],
    });
    for (const opcao of SINAIS_DEPOSITO) {
      const cena = aplicarAcaoNaCenaDeposito(cenaDepositoInicial(estado, HOJE_SUGESTAO), {
        tipo: 'sinal',
        sinal: opcao.id,
        hoje: HOJE_SUGESTAO,
      }).cena;
      const resumo = montarResumoDeposito(cena, HOJE_SUGESTAO);
      expect(resumo.selecao).not.toBeNull();
      const valor = resumo.selecao?.valor ?? -1;
      expect(estado.riscos.some((risco) => risco.valor === valor)).toBe(false);
      expect(resumo.progresso.livres).toContain(valor);
      expect(sinaisComRotulo()).toContain(opcao.rotulo);
    }

    const completo = criarEstado({
      riscos: Array.from({ length: 30 }, (_, indice) => ({
        valor: indice + 1,
        data: HOJE_SUGESTAO,
      })),
    });
    const cenaCompleta = cenaDepositoInicial(completo, HOJE_SUGESTAO);
    expect(cenaCompleta.selecao).toBeNull();
    const resumoCompleto = montarResumoDeposito(cenaCompleta, HOJE_SUGESTAO);
    expect(resumoCompleto.sugestao).toBeNull();
    expect(resumoCompleto.sugestaoIndisponivel).toBe(false);
    expect(resumoCompleto.valoresLivres).toEqual([]);
  });

  it('sinal com data inválida informa sugestão indisponível sem marcar nem gravar', () => {
    const estado = criarEstado();
    const cena = cenaDepositoInicial(estado, 'data-invalida');
    const resumo = montarResumoDeposito(cena, 'data-invalida');
    expect(cena.selecao).toBeNull();
    expect(resumo.sugestaoIndisponivel).toBe(true);
    expect(MENSAGEM_SUGESTAO_INDISPONIVEL).not.toMatch(PALAVRAS_PROIBIDAS);
  });
});

function sinaisComRotulo(): string[] {
  return SINAIS_DEPOSITO.map((opcao) => opcao.rotulo);
}

describe('escolha manual de valor livre', () => {
  it('seleciona qualquer valor livre sem gravar nem riscar, e recusa valor riscado ou fora do modo', () => {
    const estado = criarEstado({
      riscos: [{ valor: 1, data: HOJE_SUGESTAO }],
    });
    const { armazenamento, contagem } = criarArmazenamento();
    const inicial = cenaDepositoInicial(estado, HOJE_SUGESTAO);

    const manual = despacharAcaoNoDeposito(armazenamento, inicial, {
      tipo: 'selecionar',
      valor: 17,
    });
    expect(manual.gravacao).toBeNull();
    expect(manual.cena.estado).toBe(estado);
    expect(manual.cena.selecao).toEqual({ valor: 17, origem: 'manual' });
    expect(manual.cena.aviso).toBeNull();
    expect(estado.riscos).toEqual([{ valor: 1, data: HOJE_SUGESTAO }]);

    const jaRiscado = despacharAcaoNoDeposito(armazenamento, manual.cena, {
      tipo: 'selecionar',
      valor: 1,
    });
    expect(jaRiscado.cena.selecao).toEqual({ valor: 17, origem: 'manual' });
    expect(jaRiscado.cena.aviso).toEqual({
      tipo: 'atencao',
      texto: MENSAGEM_ESCOLHA_VALOR,
    });
    expect(jaRiscado.gravacao).toBeNull();

    const foraDoModo = despacharAcaoNoDeposito(armazenamento, manual.cena, {
      tipo: 'selecionar',
      valor: 31,
    });
    expect(foraDoModo.cena.selecao).toEqual({ valor: 17, origem: 'manual' });
    expect(foraDoModo.cena.aviso?.tipo).toBe('atencao');
    expect(foraDoModo.gravacao).toBeNull();
    expect(contagem.gravacoes).toBe(0);
  });

  it('confirmar usa o valor escolhido manualmente, não a sugestão', () => {
    const estado = estadoLeve();
    const { armazenamento, contagem } = criarArmazenamento();
    const inicial = cenaDepositoInicial(estado, HOJE);
    const manual = aplicarAcaoNaCenaDeposito(inicial, { tipo: 'selecionar', valor: 4 });
    const confirmado = despacharAcaoNoDeposito(armazenamento, manual.cena, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(confirmado.depositou).toBe(true);
    expect(confirmado.cena.estado.riscos).toEqual([
      ...estado.riscos,
      { valor: 4, data: HOJE },
    ]);
    expect(confirmado.cena.celebracao?.valor).toBe(4);
    expect(confirmado.cena.celebracao?.destaque).toBe('R$ 4 guardados.');
    expect(contagem.gravacoes).toBe(1);
  });
});

describe('celebração leve e celebração específica', () => {
  it('depósito comum mostra valor riscado, novo total guardado e percentual, sem medalha nem nível', () => {
    const estado = estadoLeve();
    const { armazenamento, contagem } = criarArmazenamento();
    const inicial = cenaDepositoInicial(estado, HOJE);
    expect(inicial.selecao).toEqual({ valor: 17, origem: 'sugestao' });

    const confirmado = despacharAcaoNoDeposito(armazenamento, inicial, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(confirmado.depositou).toBe(true);
    expect(confirmado.gravacao).toEqual({ ok: true });
    expect(contagem.gravacoes).toBe(1);
    expect(confirmado.cena.aviso).toBeNull();
    expect(confirmado.cena.selecao).toBeNull();
    expect(confirmado.cena.celebracao).toEqual({
      tipo: 'leve',
      valor: 17,
      destaque: 'R$ 17 guardados.',
      resumo: '4 de 30 valores. R$ 23 guardados. 4,9% da grade.',
      guardado: 23,
      percentual: 4.9,
      quantidadeRiscada: 4,
      quantidadeTotal: 30,
      medalhas: [],
      nivel: null,
      avisoCongelamento: null,
    });
    expect(confirmado.cena.celebracao?.destaque).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(confirmado.cena.celebracao?.resumo).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(confirmado.cena.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
    ]);

    const progresso = calcularProgresso(confirmado.cena.estado);
    expect(progresso).toMatchObject({
      guardado: 23,
      quantidadeRiscada: 4,
      percentual: 4.9,
    });
  });

  it('primeiro depósito desbloqueia "Primeiro risco" com celebração específica de conquista', () => {
    const estado = criarEstado({ dataInicioDesafio: HOJE, dataFinalDesafio: '2026-03-30' });
    const { armazenamento } = criarArmazenamento();
    const inicial = cenaDepositoInicial(estado, HOJE);
    const confirmado = despacharAcaoNoDeposito(armazenamento, inicial, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(confirmado.cena.celebracao?.tipo).toBe('conquista');
    expect(confirmado.cena.celebracao?.medalhas).toEqual([
      {
        id: 'primeiro-risco',
        nome: 'Primeiro risco',
        mensagem: 'Medalha nova: Primeiro risco.',
      },
    ]);
    expect(confirmado.cena.celebracao?.nivel).toBeNull();
    expect(confirmado.cena.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
    ]);
    expect(confirmado.cena.estado.gamificacao.dataInicioMissaoAtual).toBe(HOJE);
    expect(confirmado.cena.estado.gamificacao.recordeAnterior).toBe(1);
  });

  it('sinal Sobrou com o maior valor livre registra "Sobrou!" uma vez e celebra a medalha', () => {
    const estado = estadoLeve();
    const { armazenamento, contagem } = criarArmazenamento();
    const inicial = cenaDepositoInicial(estado, HOJE);
    const comSobrou = aplicarAcaoNaCenaDeposito(inicial, {
      tipo: 'sinal',
      sinal: 'sobrou',
      hoje: HOJE,
    }).cena;
    expect(comSobrou.selecao).toEqual({ valor: 30, origem: 'sugestao' });

    const confirmado = despacharAcaoNoDeposito(armazenamento, comSobrou, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(confirmado.cena.celebracao?.tipo).toBe('conquista');
    expect(confirmado.cena.celebracao?.valor).toBe(30);
    expect(confirmado.cena.celebracao?.medalhas).toEqual([
      { id: 'sobrou', nome: 'Sobrou!', mensagem: 'Medalha nova: Sobrou!' },
    ]);
    expect(confirmado.cena.celebracao?.nivel).toBeNull();
    expect(confirmado.cena.estado.gamificacao.depositosSobrou).toBe(1);
    expect(confirmado.cena.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
      'sobrou',
    ]);
    expect(contagem.gravacoes).toBe(1);
  });

  it('Sobrou com valor manual diferente do maior livre não registra a conquista "Sobrou!"', () => {
    const estado = estadoLeve();
    const { armazenamento } = criarArmazenamento();
    const comSobrou = aplicarAcaoNaCenaDeposito(cenaDepositoInicial(estado, HOJE), {
      tipo: 'sinal',
      sinal: 'sobrou',
      hoje: HOJE,
    }).cena;
    const manual = aplicarAcaoNaCenaDeposito(comSobrou, { tipo: 'selecionar', valor: 5 }).cena;
    expect(manual.selecao).toEqual({ valor: 5, origem: 'manual' });
    expect(manual.sinal).toBe('sobrou');

    const confirmado = despacharAcaoNoDeposito(armazenamento, manual, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(confirmado.cena.celebracao?.tipo).toBe('leve');
    expect(confirmado.cena.celebracao?.valor).toBe(5);
    expect(confirmado.cena.estado.gamificacao.depositosSobrou).toBe(0);
    expect(confirmado.cena.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
    ]);
  });
});

describe('confirmação integrada com progresso, sequência, missão, conquistas e nível', () => {
  function estadoIntegracao(): EstadoPersistido {
    return criarEstado({
      dataInicioDesafio: '2026-03-01',
      dataFinalDesafio: '2026-03-31',
      diasDePagamento: [20],
      riscos: [
        { valor: 1, data: '2026-03-01' },
        { valor: 2, data: '2026-03-01' },
        { valor: 3, data: '2026-03-02' },
        { valor: 4, data: '2026-03-03' },
        { valor: 5, data: '2026-03-03' },
      ],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco', 'tres-dias'],
        missoesEncerradas: 1,
        dataInicioMissaoAtual: '2026-03-01',
        recordeAnterior: 3,
      },
    });
  }

  it('confirma uma única vez, persiste e atualiza nível, sequência, missão e duas medalhas novas', () => {
    const estado = estadoIntegracao();
    const antes = calcularProgresso(estado);
    expect(antes).toMatchObject({ guardado: 15, quantidadeRiscada: 5, percentual: 3.2 });
    expect(calcularNivel(estado).nivel).toBe(3);

    const cenaInicial = cenaDepositoInicial(estado, HOJE_INTEGRACAO);
    expect(cenaInicial.selecao).toEqual({ valor: 18, origem: 'sugestao' });

    const resumoAntes = montarResumoDeposito(cenaInicial, HOJE_INTEGRACAO);
    expect(resumoAntes.media?.mediaRestante).toBeCloseTo((465 - 15) / 28, 10);
    expect(resumoAntes.alertaAntiDesistencia).toBe(MENSAGEM_ALERTA_APROVADA);

    const { armazenamento, contagem } = criarArmazenamento();
    const resultado = despacharAcaoNoDeposito(armazenamento, cenaInicial, {
      tipo: 'confirmar',
      hoje: HOJE_INTEGRACAO,
    });

    expect(resultado.depositou).toBe(true);
    expect(resultado.gravacao).toEqual({ ok: true });
    expect(contagem.gravacoes).toBe(1);

    const cena = resultado.cena;
    expect(cena.estado.riscos).toEqual([
      ...estado.riscos,
      { valor: 18, data: HOJE_INTEGRACAO },
    ]);
    expect(calcularProgresso(cena.estado)).toMatchObject({
      guardado: 33,
      quantidadeRiscada: 6,
      quantidadeTotal: 30,
      percentual: 7.1,
    });

    const sequencia = calcularSequencia(cena.estado, HOJE_INTEGRACAO);
    expect(sequencia.ok && sequencia.sequencia).toMatchObject({
      sequenciaAtual: 4,
      recorde: 4,
      congelamentosDisponiveis: 1,
    });
    expect(calcularNivel(cena.estado)).toMatchObject({
      nivel: 4,
      proximoNivel: 5,
      valoresParaProximoNivel: 5,
    });

    expect(cena.estado.gamificacao.missoesCumpridas).toBe(1);
    expect(cena.estado.gamificacao.idsMissoesCumpridas).toEqual([
      'missao-2026-03-01-quatro-dias',
    ]);
    expect(cena.estado.gamificacao.missoesEncerradas).toBe(1);
    expect(cena.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
      'tres-dias',
      'missao-cumprida',
      'novo-recorde',
    ]);

    expect(cena.celebracao).toEqual({
      tipo: 'conquista-e-nivel',
      valor: 18,
      destaque: 'R$ 18 guardados.',
      resumo: '6 de 30 valores. R$ 33 guardados. 7,1% da grade.',
      guardado: 33,
      percentual: 7.1,
      quantidadeRiscada: 6,
      quantidadeTotal: 30,
      medalhas: [
        {
          id: 'missao-cumprida',
          nome: 'Missão cumprida',
          mensagem: 'Medalha nova: Missão cumprida.',
        },
        {
          id: 'novo-recorde',
          nome: 'Novo recorde',
          mensagem: 'Medalha nova: Novo recorde.',
        },
      ],
      nivel: { anterior: 3, novo: 4, mensagem: 'Nível novo: 4.' },
      avisoCongelamento: null,
    });

    // Reabrir o progresso mostra tudo sincronizado sem gravar de novo.
    const lido = carregarEstado(armazenamento);
    expect(lido.situacao).toBe('ok');
    if (lido.situacao !== 'ok') {
      return;
    }
    expect(lido.estado).toEqual(cena.estado);

    const sincronizadoAoVoltar = aplicarSincronizacao(
      armazenamento,
      lido.estado,
      HOJE_INTEGRACAO,
    );
    expect(sincronizadoAoVoltar.gravacao).toBeNull();
    expect(contagem.gravacoes).toBe(1);
    expect(sincronizadoAoVoltar.resumo).toMatchObject({
      guardado: 33,
      percentual: 7.1,
      quantidadeRiscada: 6,
      nivel: { nivel: 4 },
    });
    expect(sincronizadoAoVoltar.resumo.sequencia).toMatchObject({
      sequenciaAtual: 4,
      recorde: 4,
    });
    expect(sincronizadoAoVoltar.resumo.missao).toMatchObject({
      situacao: 'cumprida',
      progresso: 4,
      meta: 4,
      falta: 0,
      mensagem: 'Missão cumprida. Boa semana de depósitos.',
    });

    // Reabrir o fluxo não reexibe a celebração nem duplica conquista ou nível.
    const reaberta = cenaDepositoInicial(lido.estado, HOJE_INTEGRACAO);
    expect(reaberta.celebracao).toBeNull();
    expect(reaberta.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
      'tres-dias',
      'missao-cumprida',
      'novo-recorde',
    ]);
    expect(reaberta.estado.gamificacao.missoesCumpridas).toBe(1);
    expect(calcularNivel(reaberta.estado).nivel).toBe(4);

    // Repetir a confirmação na cena já celebrada é inerte: não grava nem celebra de novo.
    const repetida = despacharAcaoNoDeposito(armazenamento, cena, {
      tipo: 'confirmar',
      hoje: HOJE_INTEGRACAO,
    });
    expect(repetida.gravacao).toBeNull();
    expect(repetida.depositou).toBe(false);
    expect(repetida.cena).toBe(cena);
    expect(contagem.gravacoes).toBe(1);

    // O resumo aprovado da issue #11 também reflete a atualização.
    const resumoProgresso = montarResumo(cena.estado, HOJE_INTEGRACAO);
    expect(resumoProgresso).toMatchObject({
      guardado: 33,
      percentual: 7.1,
      quantidadeRiscada: 6,
    });
    expect(resumoProgresso.missao?.situacao).toBe('cumprida');
    expect(resumoProgresso.nivel.nivel).toBe(4);
    expect(resumoProgresso.conquista?.nome).toBe('Novo recorde');
  });

  it('se a gravação recusar, nada muda e aparece aviso gentil sem celebração', () => {
    const estado = estadoLeve();
    const cena = cenaDepositoInicial(estado, HOJE);
    const resultado = despacharAcaoNoDeposito(armazenamentoQueRecusa(), cena, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(resultado.gravacao?.ok).toBe(false);
    expect(resultado.depositou).toBe(false);
    expect(resultado.cena.estado).toBe(estado);
    expect(resultado.cena.estado.riscos).toEqual(estado.riscos);
    expect(resultado.cena.celebracao).toBeNull();
    expect(resultado.cena.aviso).toEqual({
      tipo: 'atencao',
      texto: MENSAGEM_GRAVACAO_INDISPONIVEL,
    });
    expect(resultado.cena.aviso?.texto).not.toMatch(PALAVRAS_PROIBIDAS);
  });
});

describe('adiar para amanhã', () => {
  it('não marca nada, não grava e não altera progresso, sequência, missão nem medalha', () => {
    const estado = estadoLeve();
    const { armazenamento, contagem, dados } = criarArmazenamento({
      [CHAVE_ESTADO]: 'conteudo-anterior',
    });
    const antes = structuredClone(estado);
    const progressoAntes = calcularProgresso(estado);
    const sequenciaAntes = calcularSequencia(estado, HOJE);
    const avaliacaoAntes = avaliarConquistas({
      estado,
      hoje: HOJE,
      missoesCumpridas: estado.gamificacao.missoesCumpridas,
      depositosSobrou: estado.gamificacao.depositosSobrou,
      recordeAnterior: estado.gamificacao.recordeAnterior ?? undefined,
      idsDesbloqueados: estado.gamificacao.idsConquistasDesbloqueadas,
    });
    const cena = cenaDepositoInicial(estado, HOJE);

    const resultado = despacharAcaoNoDeposito(armazenamento, cena, { tipo: 'adiar' });

    expect(resultado.adiado).toBe(true);
    expect(resultado.depositou).toBe(false);
    expect(resultado.gravacaoNecessaria).toBe(false);
    expect(resultado.gravacao).toBeNull();
    expect(resultado.mensagem).toBe(MENSAGEM_ADIADO_DEPOSITO);
    expect(resultado.cena).toBe(cena);
    expect(resultado.cena.estado).toBe(estado);
    expect(resultado.cena.estado).toEqual(antes);
    expect(resultado.cena.celebracao).toBeNull();
    expect(calcularProgresso(resultado.cena.estado)).toEqual(progressoAntes);
    expect(calcularSequencia(resultado.cena.estado, HOJE)).toEqual(sequenciaAntes);
    expect(
      avaliarConquistas({
        estado: resultado.cena.estado,
        hoje: HOJE,
        missoesCumpridas: resultado.cena.estado.gamificacao.missoesCumpridas,
        depositosSobrou: resultado.cena.estado.gamificacao.depositosSobrou,
        recordeAnterior: resultado.cena.estado.gamificacao.recordeAnterior ?? undefined,
        idsDesbloqueados: resultado.cena.estado.gamificacao.idsConquistasDesbloqueadas,
      }),
    ).toEqual(avaliacaoAntes);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.leituras).toBe(0);
    expect(dados.get(CHAVE_ESTADO)).toBe('conteudo-anterior');
    expect(MENSAGEM_ADIADO_DEPOSITO).not.toMatch(PALAVRAS_PROIBIDAS);
  });
});

describe('regra anti-desistência (issue #5)', () => {
  it('mostra a mensagem aprovada quando a média passa de 2,5 vezes a mediana, sem esconder a média', () => {
    const estado = criarEstado({
      dataFinalDesafio: '2026-03-31',
      riscos: [{ valor: 1, data: '2026-03-02' }],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        recordeAnterior: 1,
        dataInicioMissaoAtual: '2026-03-02',
        missoesEncerradas: 0,
      },
    });
    const cena = cenaDepositoInicial(estado, '2026-03-02');
    const resumo = montarResumoDeposito(cena, '2026-03-02');

    expect(resumo.media).not.toBeNull();
    expect(resumo.media?.situacao).toBe('em-andamento');
    expect(resumo.media?.mediaRestante).toBeCloseTo(464 / 30, 10);
    expect(resumo.media?.alerta).not.toBeNull();
    expect(resumo.alertaAntiDesistencia).toBe(MENSAGEM_ALERTA_APROVADA);
    expect(resumo.alertaAntiDesistencia).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(resumo.selecao).not.toBeNull();
  });

  it('não mostra a mensagem quando a média fica dentro do limite', () => {
    const estado = criarEstado({
      dataFinalDesafio: '2026-03-31',
      riscos: [{ valor: 30, data: '2026-03-02' }],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        recordeAnterior: 1,
        dataInicioMissaoAtual: '2026-03-02',
        missoesEncerradas: 0,
      },
    });
    const resumo = montarResumoDeposito(cenaDepositoInicial(estado, '2026-03-02'), '2026-03-02');
    const direto = calcularMediaRestante(estado, '2026-03-02', estado.dataFinalDesafio);

    expect(direto.ok && direto.media.alerta).toBeNull();
    expect(resumo.media?.alerta).toBeNull();
    expect(resumo.alertaAntiDesistencia).toBeNull();
    expect(resumo.media?.mediaRestante).toBeCloseTo(435 / 30, 10);
  });
});

describe('textos do fluxo no tom do README', () => {
  it('todas as mensagens e celebrações evitam o glossário proibido', () => {
    const estado = estadoIntegracaoParaTextos();
    const { armazenamento } = criarArmazenamento();
    const confirmado = despacharAcaoNoDeposito(
      armazenamento,
      cenaDepositoInicial(estado, HOJE_INTEGRACAO),
      { tipo: 'confirmar', hoje: HOJE_INTEGRACAO },
    );
    const celebracao = confirmado.cena.celebracao;
    expect(celebracao).not.toBeNull();
    const textos = [
      ...SINAIS_DEPOSITO.map((opcao) => opcao.rotulo),
      MENSAGEM_ADIADO_DEPOSITO,
      MENSAGEM_ESCOLHA_VALOR,
      MENSAGEM_SUGESTAO_INDISPONIVEL,
      MENSAGEM_ALERTA_APROVADA,
      celebracao?.destaque ?? '',
      celebracao?.resumo ?? '',
      ...(celebracao?.medalhas.map((medalha) => medalha.mensagem) ?? []),
      celebracao?.nivel?.mensagem ?? '',
    ];
    for (const texto of textos) {
      expect(texto).not.toMatch(PALAVRAS_PROIBIDAS);
    }
  });
});

function estadoIntegracaoParaTextos(): EstadoPersistido {
  return criarEstado({
    dataInicioDesafio: '2026-03-01',
    dataFinalDesafio: '2026-03-31',
    diasDePagamento: [20],
    riscos: [
      { valor: 1, data: '2026-03-01' },
      { valor: 2, data: '2026-03-01' },
      { valor: 3, data: '2026-03-02' },
      { valor: 4, data: '2026-03-03' },
      { valor: 5, data: '2026-03-03' },
    ],
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco', 'tres-dias'],
      missoesEncerradas: 1,
      dataInicioMissaoAtual: '2026-03-01',
      recordeAnterior: 3,
    },
  });
}

// Garante que a cena pós-confirmação também fica sem ações pendentes na reabertura.
describe('cenas após celebração', () => {
  it('trocar sinal ou selecionar depois de celebrado não altera a cena', () => {
    const { armazenamento } = criarArmazenamento();
    const confirmado = despacharAcaoNoDeposito(
      armazenamento,
      cenaDepositoInicial(estadoLeve(), HOJE),
      { tipo: 'confirmar', hoje: HOJE },
    );
    const celebrada: CenaDeposito = confirmado.cena;

    const sinal = aplicarAcaoNaCenaDeposito(celebrada, {
      tipo: 'sinal',
      sinal: 'pouco',
      hoje: HOJE,
    });
    expect(sinal.cena).toBe(celebrada);
    expect(sinal.gravacaoNecessaria).toBe(false);

    const selecao = aplicarAcaoNaCenaDeposito(celebrada, { tipo: 'selecionar', valor: 25 });
    expect(selecao.cena).toBe(celebrada);
    expect(selecao.gravacaoNecessaria).toBe(false);
  });
});
