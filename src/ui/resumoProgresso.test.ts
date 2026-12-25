import { describe, expect, it } from 'vitest';
import { avaliarConquistas } from '../domain/achievements';
import { calcularNivel } from '../domain/level';
import { avaliarMissaoSemanal, MENSAGEM_MISSAO_CUMPRIDA } from '../domain/mission';
import { calcularProgresso } from '../domain/progress';
import { calcularMediaRestante } from '../domain/resilience';
import { calcularSequencia } from '../domain/streak';
import { sugerirValorHoje } from '../domain/suggestion';
import { somarDias } from '../domain/dates';
import { CHAVE_ESTADO, carregarEstado } from '../state/persistence';
import type { ArmazenamentoLocal } from '../state/persistence';
import type { EstadoPersistido, GamificacaoPersistida } from '../state/state';
import {
  aplicarSincronizacao,
  montarResumo,
  sincronizarEresumir,
} from './resumoProgresso';

interface ArmazenamentoFake {
  readonly armazenamento: ArmazenamentoLocal;
  readonly dados: Map<string, string>;
  readonly contagem: { readonly leituras: number; readonly gravacoes: number; readonly remocoes: number };
}

function criarArmazenamento(inicial: Record<string, string> = {}): ArmazenamentoFake {
  const dados = new Map(Object.entries(inicial));
  const contagem = { leituras: 0, gravacoes: 0, remocoes: 0 };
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
      contagem.remocoes += 1;
      dados.delete(chave);
    },
  };
  return { armazenamento, dados, contagem };
}

function criarGamificacao(sobrescritas: Partial<GamificacaoPersistida> = {}): GamificacaoPersistida {
  return {
    idsConquistasDesbloqueadas: [],
    missoesCumpridas: 0,
    idsMissoesCumpridas: [],
    missoesEncerradas: 0,
    dataInicioMissaoAtual: '2026-03-02',
    depositosSobrou: 0,
    recordeAnterior: 0,
    ultimoAvisoCongelamento: null,
    ...sobrescritas,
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
    dataInicioDesafio: '2026-03-02',
    dataFinalDesafio: '2026-03-31',
    diasDePagamento: [5, 20],
    tetoDiario: null,
    apelido: '',
    ...resto,
    gamificacao: criarGamificacao(gamificacao),
  };
}

const ESTADO_30_COM_DOIS_RISCOS = criarEstado({
  riscos: [
    { valor: 3, data: '2026-03-02' },
    { valor: 14, data: '2026-03-03' },
  ],
  gamificacao: {
    idsConquistasDesbloqueadas: ['primeiro-risco'],
    recordeAnterior: 2,
  },
});

describe('resumo da tela inicial — Desafio 30', () => {
  const resumo = montarResumo(ESTADO_30_COM_DOIS_RISCOS, '2026-03-04');

  it('mostra guardado, percentual e "X de 30 valores" sem o total gigante', () => {
    expect(resumo.modo).toBe('30');
    expect(resumo.nomeModo).toBe('Desafio 30');
    expect(resumo.guardado).toBe(17);
    expect(resumo.percentual).toBe(3.7);
    expect(resumo.quantidadeRiscada).toBe(2);
    expect(resumo.quantidadeTotal).toBe(30);
  });

  it('mostra a sugestão de hoje com o motivo aprovado', () => {
    expect(resumo.sugestao).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    });
    expect(resumo.sugestaoIndisponivel).toBe(false);
  });

  it('mostra a média diária restante e o alerta anti-desistência só quando dispara', () => {
    expect(resumo.media).toEqual({
      situacao: 'em-andamento',
      diasRestantes: 28,
      somaDosLivres: 448,
      mediaRestante: 16,
      alerta: null,
    });
  });

  it('mostra sequência, recorde e congelamentos disponíveis', () => {
    expect(resumo.sequencia).toEqual({
      sequenciaAtual: 2,
      recorde: 2,
      congelamentosDisponiveis: 1,
      congelamentoConsumido: false,
      datasDeCongelamentoConsumido: [],
      aviso: null,
      marcosAlcancados: [],
    });
    expect(resumo.avisoCongelamento).toBeNull();
  });

  it('mostra nível atual e quanto falta para o próximo nível', () => {
    expect(resumo.nivel).toMatchObject({
      nivel: 2,
      percentual: 6.7,
      proximoNivel: 3,
      proximoNivelPercentual: 10,
      valoresParaProximoNivel: 1,
    });
  });

  it('mostra missão semanal com título, progresso, meta e quanto falta', () => {
    expect(resumo.missao).toEqual({
      id: 'missao-2026-03-02-dia-de-pagamento',
      tipo: 'dia-de-pagamento',
      titulo: 'Dia de pagamento',
      descricao: 'Num dia de pagamento, risque um valor acima da média restante.',
      dataInicio: '2026-03-02',
      dataFinal: '2026-03-08',
      meta: 1,
      progresso: 0,
      falta: 1,
      situacao: 'em-andamento',
      mensagem: null,
    });
  });

  it('mostra a medalha mais recente pelo fim da lista salva, sem inventar data', () => {
    expect(resumo.conquista).toEqual({
      tipo: 'recente',
      id: 'primeiro-risco',
      nome: 'Primeiro risco',
      descricao: 'Você riscou seu primeiro valor. O jogo começou.',
      progressoAtual: 1,
      meta: 1,
      falta: 0,
      unidade: 'valores',
    });
    expect(resumo.todasConquistas).toBe(false);
  });

  it('lista as 10 medalhas com situação e progresso para a tela de Medalhas e o contador do menu', () => {
    expect(resumo.totalMedalhas).toBe(10);
    expect(resumo.medalhas).toHaveLength(10);
    expect(resumo.medalhasDesbloqueadas).toBe(1);
    expect(
      resumo.medalhas
        .filter((medalha) => medalha.situacao === 'desbloqueada')
        .map((medalha) => medalha.id),
    ).toEqual(['primeiro-risco']);
    expect(resumo.medalhas[0]).toEqual({
      id: 'primeiro-risco',
      nome: 'Primeiro risco',
      descricao: 'Você riscou seu primeiro valor. O jogo começou.',
      situacao: 'desbloqueada',
      progressoAtual: 1,
      meta: 1,
      falta: 0,
      unidade: 'valores',
    });
    const futura = resumo.medalhas.find((medalha) => medalha.situacao === 'futura');
    expect(futura).toBeDefined();
    if (futura) {
      expect(futura.falta).toBeGreaterThan(0);
      expect(futura.progressoAtual + futura.falta).toBe(futura.meta);
      expect(futura.nome.length).toBeGreaterThan(0);
      expect(futura.descricao.length).toBeGreaterThan(0);
    }
  });
});

describe('resumo da tela inicial — Desafio 365', () => {
  const estado365 = criarEstado({
    modo: '365',
    dataInicioDesafio: '2026-03-02',
    dataFinalDesafio: somarDias('2026-03-02', 364),
    diasDePagamento: [20],
    gamificacao: { recordeAnterior: 0 },
  });
  const resumo = montarResumo(estado365, '2026-03-02');

  it('usa os números do modo 365 com "X de 365 valores"', () => {
    expect(resumo.modo).toBe('365');
    expect(resumo.nomeModo).toBe('Desafio 365');
    expect(resumo.guardado).toBe(0);
    expect(resumo.percentual).toBe(0);
    expect(resumo.quantidadeRiscada).toBe(0);
    expect(resumo.quantidadeTotal).toBe(365);
    expect(resumo.dataFinal).toBe('2027-03-01');
  });

  it('sugere o valor do meio da grade livre com motivo', () => {
    expect(resumo.sugestao).toEqual({
      valor: 183,
      origem: 'dia-comum',
      motivo: 'Dia comum: R$ 183 fica no meio dos valores livres.',
    });
  });

  it('mostra média restante, sequência, nível e missão sem valores riscados', () => {
    expect(resumo.media).toEqual({
      situacao: 'em-andamento',
      diasRestantes: 365,
      somaDosLivres: 66795,
      mediaRestante: 183,
      alerta: null,
    });
    expect(resumo.sequencia).toMatchObject({
      sequenciaAtual: 0,
      recorde: 0,
      congelamentosDisponiveis: 1,
    });
    expect(resumo.nivel).toMatchObject({
      nivel: 1,
      percentual: 0,
      proximoNivel: 2,
      proximoNivelPercentual: 5,
      valoresParaProximoNivel: 19,
    });
    expect(resumo.missao).toMatchObject({
      id: 'missao-2026-03-02-cinco-valores',
      tipo: 'cinco-valores',
      titulo: 'Cinco valores',
      meta: 5,
      progresso: 0,
      falta: 5,
      situacao: 'em-andamento',
    });
  });

  it('sem medalhas desbloqueadas mostra a próxima com progresso e quanto falta', () => {
    expect(resumo.conquista).toEqual({
      tipo: 'proxima',
      id: 'primeiro-risco',
      nome: 'Primeiro risco',
      descricao: 'Você riscou seu primeiro valor. O jogo começou.',
      progressoAtual: 0,
      meta: 1,
      falta: 1,
      unidade: 'valores',
    });
  });
});

describe('alerta anti-desistência e casos de borda do resumo', () => {
  it('mostra o alerta gentil quando a média restante passa de 2,5 vezes a mediana', () => {
    const estado = criarEstado({
      riscos: [{ valor: 1, data: '2026-03-02' }],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        recordeAnterior: 1,
      },
    });
    const resumo = montarResumo(estado, '2026-03-02');
    expect(resumo.media?.mediaRestante).toBeCloseTo(464 / 30, 10);
    expect(resumo.media?.alerta).not.toBeNull();
    expect(resumo.media?.alerta?.mensagem).toBe(
      'A média de hoje ficou alta. Quer esticar o prazo ou diminuir o alvo? Nada do que você guardou muda.',
    );
    expect(resumo.media?.alerta?.saidas).toHaveLength(3);
  });

  it('não mostra o alerta quando a média fica abaixo do limite', () => {
    const estado = criarEstado({
      riscos: [{ valor: 30, data: '2026-03-02' }],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        recordeAnterior: 1,
      },
    });
    const resumo = montarResumo(estado, '2026-03-02');
    expect(resumo.media?.mediaRestante).toBeCloseTo(435 / 30, 10);
    expect(resumo.media?.alerta).toBeNull();
  });

  it('no nível máximo não inventa próximo nível e a grade completa zera a média', () => {
    const riscos = Array.from({ length: 30 }, (_, indice) => ({
      valor: indice + 1,
      data: '2026-03-02',
    }));
    const estado = criarEstado({
      riscos,
      gamificacao: {
        idsConquistasDesbloqueadas: [
          'primeiro-risco',
          'trinta-valores',
          'primeiro-cem-reais',
          'metade-da-grade',
          'missao-cumprida',
        ],
        missoesCumpridas: 1,
        idsMissoesCumpridas: ['missao-2026-03-02-cinco-valores'],
        recordeAnterior: 1,
      },
    });
    const resumo = montarResumo(estado, '2026-03-02');
    expect(resumo.guardado).toBe(465);
    expect(resumo.percentual).toBe(100);
    expect(resumo.quantidadeRiscada).toBe(30);
    expect(resumo.nivel.nivel).toBe(10);
    expect(resumo.nivel.proximoNivel).toBeNull();
    expect(resumo.nivel.valoresParaProximoNivel).toBeNull();
    expect(resumo.media?.situacao).toBe('grade-completa');
    expect(resumo.media?.mediaRestante).toBe(0);
    expect(resumo.sugestao).toBeNull();
    expect(resumo.sugestaoIndisponivel).toBe(false);
    expect(resumo.missao?.situacao).toBe('cumprida');
    expect(resumo.missao?.falta).toBe(0);
  });
});

describe('números do resumo batem com as lógicas aprovadas das issues #3 a #8', () => {
  it('Desafio 30 com dois riscos usa exatamente progresso, sugestão, média, sequência, nível, missão e conquista do domínio', () => {
    const estado = ESTADO_30_COM_DOIS_RISCOS;
    const hoje = '2026-03-04';
    const resumo = montarResumo(estado, hoje);

    const progresso = calcularProgresso(estado);
    const sugestao = sugerirValorHoje({
      estado,
      hoje,
      diasDePagamento: estado.diasDePagamento,
      sinal: 'normal',
    });
    const media = calcularMediaRestante(estado, hoje, estado.dataFinalDesafio);
    const sequencia = calcularSequencia(estado, hoje);
    const nivel = calcularNivel(estado);
    const missao = avaliarMissaoSemanal({
      estado,
      hoje,
      dataInicio: estado.gamificacao.dataInicioMissaoAtual ?? hoje,
      diasDePagamento: estado.diasDePagamento,
      mediaRestante: media.ok ? (media.media.mediaRestante ?? 0) : 0,
      missoesEncerradas: estado.gamificacao.missoesEncerradas,
      missoesCumpridas: estado.gamificacao.missoesCumpridas,
      idsMissoesCumpridas: estado.gamificacao.idsMissoesCumpridas,
    });
    const conquistas = avaliarConquistas({
      estado,
      hoje,
      missoesCumpridas: estado.gamificacao.missoesCumpridas,
      depositosSobrou: estado.gamificacao.depositosSobrou,
      recordeAnterior: estado.gamificacao.recordeAnterior ?? undefined,
      idsDesbloqueados: estado.gamificacao.idsConquistasDesbloqueadas,
    });

    expect(progresso).toBeDefined();
    expect(sugestao.ok && media.ok && sequencia.ok && missao.ok && conquistas.ok).toBe(true);
    if (!sugestao.ok || !media.ok || !sequencia.ok || !missao.ok || !conquistas.ok) return;

    expect(resumo.guardado).toBe(progresso.guardado);
    expect(resumo.percentual).toBe(progresso.percentual);
    expect(resumo.quantidadeRiscada).toBe(progresso.quantidadeRiscada);
    expect(resumo.quantidadeTotal).toBe(progresso.quantidadeTotal);
    expect(resumo.sugestao).toEqual(sugestao.sugestao);
    expect(resumo.media).toEqual(media.media);
    expect(resumo.sequencia).toEqual(sequencia.sequencia);
    expect(resumo.nivel).toEqual(nivel);
    expect(resumo.missao).toMatchObject(missao.avaliacao.missao ?? {});
    expect(resumo.missao?.mensagem).toBe(missao.avaliacao.mensagem);
    expect(resumo.conquista).toMatchObject({
      tipo: 'recente',
      id: 'primeiro-risco',
      nome: conquistas.avaliacao.conquistas[0]?.nome ?? '',
      progressoAtual: conquistas.avaliacao.conquistas[0]?.progressoAtual ?? -1,
      meta: conquistas.avaliacao.conquistas[0]?.meta ?? -1,
      falta: conquistas.avaliacao.conquistas[0]?.falta ?? -1,
    });
  });
});

describe('sincronização mínima ao abrir a tela', () => {
  it('sem data de início de missão, começa a missão hoje e grava só na primeira vez', () => {
    const estado = criarEstado({
      gamificacao: { dataInicioMissaoAtual: null, recordeAnterior: 0 },
    });
    const primeira = sincronizarEresumir(estado, '2026-03-02');
    expect(primeira.mudou).toBe(true);
    expect(primeira.estado.gamificacao.dataInicioMissaoAtual).toBe('2026-03-02');
    expect(primeira.resumo.missao?.dataInicio).toBe('2026-03-02');

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-02');
    expect(segunda.mudou).toBe(false);
    expect(segunda.estado).toEqual(primeira.estado);
  });

  it('missão cumprida registra "Missão cumprida" uma única vez, sem repetir na reabertura', () => {
    const estado = criarEstado({
      diasDePagamento: [20],
      riscos: [
        { valor: 1, data: '2026-03-02' },
        { valor: 2, data: '2026-03-02' },
        { valor: 3, data: '2026-03-03' },
        { valor: 4, data: '2026-03-04' },
        { valor: 5, data: '2026-03-04' },
      ],
      gamificacao: {
        idsConquistasDesbloqueadas: [],
        recordeAnterior: 3,
      },
    });

    const primeira = sincronizarEresumir(estado, '2026-03-04');
    expect(primeira.mudou).toBe(true);
    expect(primeira.estado.gamificacao.missoesCumpridas).toBe(1);
    expect(primeira.estado.gamificacao.missoesEncerradas).toBe(0);
    expect(primeira.estado.gamificacao.idsMissoesCumpridas).toEqual([
      'missao-2026-03-02-cinco-valores',
    ]);
    expect(primeira.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
      'tres-dias',
      'missao-cumprida',
    ]);
    expect(primeira.resumo.missao?.situacao).toBe('cumprida');
    expect(primeira.resumo.missao?.mensagem).toBe(MENSAGEM_MISSAO_CUMPRIDA);
    expect(primeira.resumo.conquista?.nome).toBe('Missão cumprida');
    expect(primeira.resumo.conquista?.tipo).toBe('recente');

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-04');
    expect(segunda.mudou).toBe(false);
    expect(segunda.estado.gamificacao.missoesCumpridas).toBe(1);
    expect(segunda.estado.gamificacao.missoesEncerradas).toBe(0);
    expect(segunda.estado.gamificacao.idsMissoesCumpridas).toEqual([
      'missao-2026-03-02-cinco-valores',
    ]);
    expect(
      segunda.estado.gamificacao.idsConquistasDesbloqueadas.filter(
        (id) => id === 'missao-cumprida',
      ),
    ).toHaveLength(1);
    expect(segunda.resumo.missao?.situacao).toBe('cumprida');
  });

  it('missão já anotada na lista sem contador ainda registra a conquista uma única vez', () => {
    const estado = criarEstado({
      diasDePagamento: [20],
      riscos: [
        { valor: 1, data: '2026-03-02' },
        { valor: 2, data: '2026-03-02' },
        { valor: 3, data: '2026-03-03' },
        { valor: 4, data: '2026-03-04' },
        { valor: 5, data: '2026-03-04' },
      ],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco', 'tres-dias'],
        missoesCumpridas: 0,
        idsMissoesCumpridas: ['missao-2026-03-02-cinco-valores'],
        recordeAnterior: 3,
      },
    });
    const primeira = sincronizarEresumir(estado, '2026-03-04');
    expect(primeira.mudou).toBe(true);
    expect(primeira.estado.gamificacao.missoesCumpridas).toBe(1);
    expect(primeira.estado.gamificacao.idsMissoesCumpridas).toEqual([
      'missao-2026-03-02-cinco-valores',
    ]);
    expect(primeira.estado.gamificacao.idsConquistasDesbloqueadas).toEqual([
      'primeiro-risco',
      'tres-dias',
      'missao-cumprida',
    ]);
    expect(primeira.resumo.conquista?.nome).toBe('Missão cumprida');

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-04');
    expect(segunda.mudou).toBe(false);
    expect(segunda.estado.gamificacao.missoesCumpridas).toBe(1);
    expect(
      segunda.estado.gamificacao.idsConquistasDesbloqueadas.filter(
        (id) => id === 'missao-cumprida',
      ),
    ).toHaveLength(1);
  });

  it('missão expirada fecha uma vez, incrementa encerradas e começa uma nova sem reduzir nada', () => {
    const estado = criarEstado({
      diasDePagamento: [20],
      riscos: [{ valor: 7, data: '2026-03-10' }],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        dataInicioMissaoAtual: '2026-03-02',
        missoesEncerradas: 0,
        recordeAnterior: 1,
      },
    });
    const guardadoAntes = calcularProgresso(estado).guardado;

    const primeira = sincronizarEresumir(estado, '2026-03-10');
    expect(primeira.mudou).toBe(true);
    expect(primeira.estado.gamificacao.missoesEncerradas).toBe(1);
    expect(primeira.estado.gamificacao.dataInicioMissaoAtual).toBe('2026-03-10');
    expect(primeira.resumo.missao).toMatchObject({
      id: 'missao-2026-03-10-quatro-dias',
      tipo: 'quatro-dias',
      dataInicio: '2026-03-10',
      dataFinal: '2026-03-16',
      meta: 4,
      progresso: 1,
      falta: 3,
      situacao: 'em-andamento',
    });
    expect(resultadoPreservado(primeira.estado, guardadoAntes)).toBe(true);

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-10');
    expect(segunda.mudou).toBe(false);
    expect(segunda.estado.gamificacao.missoesEncerradas).toBe(1);
    expect(segunda.estado.gamificacao.dataInicioMissaoAtual).toBe('2026-03-10');
    expect(resultadoPreservado(segunda.estado, guardadoAntes)).toBe(true);
  });

  it('conquista nova entra uma vez e conquista já desbloqueada nunca religa', () => {
    const estadoNovo = criarEstado({
      diasDePagamento: [20],
      riscos: [{ valor: 1, data: '2026-03-02' }],
      gamificacao: { idsConquistasDesbloqueadas: [], recordeAnterior: 1 },
    });
    const primeira = sincronizarEresumir(estadoNovo, '2026-03-02');
    expect(primeira.mudou).toBe(true);
    expect(primeira.estado.gamificacao.idsConquistasDesbloqueadas).toEqual(['primeiro-risco']);
    expect(primeira.resumo.conquista?.nome).toBe('Primeiro risco');

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-02');
    expect(segunda.mudou).toBe(false);
    expect(segunda.estado.gamificacao.idsConquistasDesbloqueadas).toEqual(['primeiro-risco']);

    // Sem o risco que rendeu a medalha, ela continua desbloqueada e não volta a "nova".
    const semRisco = criarEstado({
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        recordeAnterior: 0,
      },
    });
    const reaberta = sincronizarEresumir(semRisco, '2026-03-02');
    expect(reaberta.mudou).toBe(false);
    expect(reaberta.estado.gamificacao.idsConquistasDesbloqueadas).toEqual(['primeiro-risco']);
    expect(reaberta.resumo.conquista).toMatchObject({
      tipo: 'recente',
      nome: 'Primeiro risco',
    });
  });

  it('aviso de congelamento aparece uma única vez e o registro evita repetir', () => {
    const estado = criarEstado({
      riscos: [
        { valor: 3, data: '2026-03-02' },
        { valor: 14, data: '2026-03-04' },
      ],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        recordeAnterior: 2,
      },
    });
    const avisoEsperado =
      'O dia 03/03 ficou em branco. Usamos seu congelamento e sua sequência continua.';

    const primeira = sincronizarEresumir(estado, '2026-03-05');
    expect(primeira.mudou).toBe(true);
    expect(primeira.resumo.avisoCongelamento).toBe(avisoEsperado);
    expect(primeira.estado.gamificacao.ultimoAvisoCongelamento).toEqual({
      data: '2026-03-05',
      mensagem: avisoEsperado,
    });
    expect(primeira.resumo.sequencia).toMatchObject({
      sequenciaAtual: 2,
      recorde: 2,
      congelamentosDisponiveis: 0,
      congelamentoConsumido: true,
    });

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-05');
    expect(segunda.mudou).toBe(false);
    expect(segunda.resumo.avisoCongelamento).toBeNull();
    expect(segunda.resumo.sequencia).toMatchObject({
      sequenciaAtual: 2,
      recorde: 2,
      congelamentosDisponiveis: 0,
    });
  });

  it('aviso de congelamento não se repete no dia seguinte enquanto for o mesmo fato', () => {
    const estado = criarEstado({
      riscos: [
        { valor: 3, data: '2026-03-02' },
        { valor: 14, data: '2026-03-04' },
        { valor: 5, data: '2026-03-05' },
        { valor: 6, data: '2026-03-06' },
      ],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco', 'tres-dias'],
        recordeAnterior: 4,
      },
    });
    const avisoEsperado =
      'O dia 03/03 ficou em branco. Usamos seu congelamento e sua sequência continua.';

    const primeira = sincronizarEresumir(estado, '2026-03-05');
    expect(primeira.resumo.avisoCongelamento).toBe(avisoEsperado);
    expect(primeira.estado.gamificacao.ultimoAvisoCongelamento).toEqual({
      data: '2026-03-05',
      mensagem: avisoEsperado,
    });

    const segunda = sincronizarEresumir(primeira.estado, '2026-03-06');
    expect(segunda.mudou).toBe(false);
    expect(segunda.resumo.avisoCongelamento).toBeNull();
    expect(segunda.estado.gamificacao.ultimoAvisoCongelamento).toEqual({
      data: '2026-03-05',
      mensagem: avisoEsperado,
    });
  });

  it('só grava quando algo mudou e reabrir sem mudanças não reescreve nem altera o progresso', () => {
    const estado = criarEstado({
      diasDePagamento: [20],
      riscos: [{ valor: 7, data: '2026-03-10' }],
      gamificacao: {
        idsConquistasDesbloqueadas: ['primeiro-risco'],
        dataInicioMissaoAtual: '2026-03-02',
        recordeAnterior: 1,
      },
    });
    const brutoInicial = JSON.stringify(estado);
    const { armazenamento, dados, contagem } = criarArmazenamento({
      [CHAVE_ESTADO]: brutoInicial,
    });

    const primeira = aplicarSincronizacao(armazenamento, estado, '2026-03-10');
    expect(primeira.gravacao).not.toBeNull();
    expect(primeira.gravacao?.ok).toBe(true);
    expect(contagem.gravacoes).toBe(1);
    expect(contagem.remocoes).toBe(0);
    const brutoDepois = dados.get(CHAVE_ESTADO);
    expect(brutoDepois).not.toBe(brutoInicial);

    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao !== 'ok') return;

    const segunda = aplicarSincronizacao(armazenamento, leitura.estado, '2026-03-10');
    expect(segunda.gravacao).toBeNull();
    expect(contagem.gravacoes).toBe(1);
    expect(contagem.remocoes).toBe(0);
    expect(dados.get(CHAVE_ESTADO)).toBe(brutoDepois);
    expect(segunda.estado.riscos).toEqual(estado.riscos);
    expect(calcularProgresso(segunda.estado).guardado).toBe(7);
    const sequencia = calcularSequencia(segunda.estado, '2026-03-10');
    expect(sequencia.ok && sequencia.sequencia).toMatchObject({
      sequenciaAtual: 1,
      recorde: 1,
    });
  });
});

function resultadoPreservado(estado: EstadoPersistido, guardadoAntes: number): boolean {
  const progresso = calcularProgresso(estado);
  const sequencia = calcularSequencia(estado, '2026-03-10');
  return (
    progresso.guardado === guardadoAntes &&
    progresso.quantidadeRiscada === 1 &&
    sequencia.ok &&
    sequencia.sequencia.recorde >= 1
  );
}
