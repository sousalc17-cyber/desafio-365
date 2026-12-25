import { describe, expect, it } from 'vitest';
import { sugerirValorHoje } from '../domain/suggestion';
import {
  CHAVE_ESTADO,
  MENSAGEM_DADO_CORROMPIDO,
  carregarEstado,
  comecarDoZero,
  salvarEstado,
} from '../state/persistence';
import type { ArmazenamentoLocal } from '../state/persistence';
import { montarEstadoInicial } from '../state/setup';
import type { EstadoPersistido } from '../state/state';
import { decidirTelaInicial, formatarDataParaTela } from './fluxoInicial';

interface ArmazenamentoFake {
  readonly armazenamento: ArmazenamentoLocal;
  readonly dados: Map<string, string>;
  readonly contagem: { leituras: number; gravacoes: number; remocoes: number };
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

function configurar(
  armazenamento: ArmazenamentoLocal,
  modo: '30' | '365',
  hoje: string,
  diaPagamento: string,
  segundoDia = '',
): EstadoPersistido {
  const montagem = montarEstadoInicial({
    modo,
    hoje,
    primeiroDiaPagamento: diaPagamento,
    segundoDiaPagamento: segundoDia,
    tetoDiario: '',
    apelido: '',
  });
  if (!montagem.ok) {
    throw new Error('Configuração de teste inválida');
  }
  const salvamento = salvarEstado(armazenamento, montagem.estado);
  if (!salvamento.ok) {
    throw new Error('Gravação de teste recusada');
  }
  return montagem.estado;
}

function estadoComProgresso(): EstadoPersistido {
  return {
    versao: 1,
    modo: '30',
    riscos: [
      { valor: 3, data: '2026-03-02' },
      { valor: 14, data: '2026-03-03' },
    ],
    dataInicioDesafio: '2026-03-02',
    dataFinalDesafio: '2026-03-31',
    diasDePagamento: [5, 20],
    tetoDiario: 25,
    nome: 'Ana Souza',
    apelido: 'Ana',
    arroba: 'anasouza',
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco'],
      missoesCumpridas: 1,
      idsMissoesCumpridas: ['missao-2026-03-02-cinco-valores'],
      missoesEncerradas: 2,
      dataInicioMissaoAtual: '2026-03-09',
      depositosSobrou: 0,
      recordeAnterior: null,
      ultimoAvisoCongelamento: null,
    },
  };
}

describe('qual tela aparece ao abrir o protótipo', () => {
  it('primeiro uso, sem dados salvos, mostra a configuração inicial', () => {
    const { armazenamento, dados, contagem } = criarArmazenamento();
    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('sem-dados');
    expect(decidirTelaInicial(leitura)).toBe('configuracao');
    expect(dados.size).toBe(0);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);
  });

  it('estado "ok" já salvo mostra a confirmação com sugestão, não a configuração', () => {
    const salvo = estadoComProgresso();
    const bruto = JSON.stringify(salvo);
    const { armazenamento, dados, contagem } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });

    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('ok');
    expect(decidirTelaInicial(leitura)).toBe('inicio');
    expect(leitura.situacao === 'ok' ? leitura.estado : null).toEqual(salvo);

    // Abrir de novo não regrava nem sobrescreve o progresso existente.
    const segundaLeitura = carregarEstado(armazenamento);
    expect(decidirTelaInicial(segundaLeitura)).toBe('inicio');
    expect(dados.get(CHAVE_ESTADO)).toBe(bruto);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);
    expect(dados.size).toBe(1);
  });

  it('dado corrompido mostra a saída e não apaga nada até a pessoa confirmar começar do zero', () => {
    const bruto = '{"versao": 1, "modo": "30"';
    const { armazenamento, dados, contagem } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });

    // Abrir, ver a mensagem e até tentar de novo não remove nem regrava o conteúdo bruto.
    for (let tentativa = 0; tentativa < 3; tentativa += 1) {
      const leitura = carregarEstado(armazenamento);
      expect(leitura.situacao).toBe('corrompido');
      expect(decidirTelaInicial(leitura)).toBe('dado-corrompido');
      if (leitura.situacao === 'corrompido') {
        expect(leitura.bruto).toBe(bruto);
        expect(leitura.mensagem).toBe(MENSAGEM_DADO_CORROMPIDO);
      }
      expect(dados.get(CHAVE_ESTADO)).toBe(bruto);
    }
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);

    // Só a função explícita de começar do zero, chamada após a confirmação, limpa a chave.
    expect(comecarDoZero(armazenamento)).toEqual({ ok: true });
    expect(contagem.remocoes).toBe(1);
    expect(dados.has(CHAVE_ESTADO)).toBe(false);

    const depois = carregarEstado(armazenamento);
    expect(decidirTelaInicial(depois)).toBe('configuracao');
  });

  it('se começar do zero for recusado, o dado corrompido continua preservado', () => {
    const bruto = 'isto não é json';
    const { armazenamento, dados } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });
    const quebrado: ArmazenamentoLocal = {
      getItem: (chave) => armazenamento.getItem(chave),
      setItem: (chave, valor) => armazenamento.setItem(chave, valor),
      removeItem() {
        throw new Error('remoção recusada');
      },
    };

    expect(comecarDoZero(quebrado).ok).toBe(false);
    expect(dados.get(CHAVE_ESTADO)).toBe(bruto);
    expect(decidirTelaInicial(carregarEstado(quebrado))).toBe('dado-corrompido');
  });

  it('armazenamento indisponível aparece sem apagar nada nem fingir que salvou', () => {
    const leitura = carregarEstado(armazenamentoQueRecusa());
    expect(leitura.situacao).toBe('indisponivel');
    expect(decidirTelaInicial(leitura)).toBe('armazenamento-indisponivel');
  });
});

describe('sugestão de hoje com os dados recém-salvos', () => {
  it('modo 30, hoje é dia de pagamento: sugere o maior valor com o motivo certo', () => {
    const { armazenamento, dados } = criarArmazenamento();
    const salvo = configurar(armazenamento, '30', '2026-03-20', '20', '5');
    expect(dados.has(CHAVE_ESTADO)).toBe(true);

    const leitura = carregarEstado(armazenamento);
    expect(decidirTelaInicial(leitura)).toBe('inicio');
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao !== 'ok') return;
    expect(leitura.estado).toEqual(salvo);

    const resultado = sugerirValorHoje({
      estado: leitura.estado,
      hoje: '2026-03-20',
      diasDePagamento: leitura.estado.diasDePagamento,
      sinal: 'normal',
    });
    expect(resultado).toEqual({
      ok: true,
      sugestao: {
        valor: 30,
        origem: 'pagamento',
        motivo: 'Dia de pagamento: hoje dá R$ 30.',
      },
    });
  });

  it('modo 365, hoje é dia de pagamento: sugere R$ 365 com o motivo do pagamento', () => {
    const { armazenamento } = criarArmazenamento();
    configurar(armazenamento, '365', '2026-03-20', '20');

    const leitura = carregarEstado(armazenamento);
    expect(decidirTelaInicial(leitura)).toBe('inicio');
    if (leitura.situacao !== 'ok') return;

    const resultado = sugerirValorHoje({
      estado: leitura.estado,
      hoje: '2026-03-20',
      diasDePagamento: leitura.estado.diasDePagamento,
      sinal: 'normal',
    });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.sugestao).toEqual({
      valor: 365,
      origem: 'pagamento',
      motivo: 'Dia de pagamento: hoje dá R$ 365.',
    });
  });

  it('um dia depois do pagamento sugere os maiores valores; na véspera, os menores', () => {
    const { armazenamento } = criarArmazenamento();
    configurar(armazenamento, '30', '2026-03-20', '20');
    const leitura = carregarEstado(armazenamento);
    if (leitura.situacao !== 'ok') throw new Error('Esperava estado salvo');

    const depois = sugerirValorHoje({
      estado: leitura.estado,
      hoje: '2026-03-21',
      diasDePagamento: leitura.estado.diasDePagamento,
      sinal: 'normal',
    });
    expect(depois.ok && depois.sugestao).toEqual({
      valor: 30,
      origem: 'pagamento',
      motivo: 'Um dia depois do pagamento: hoje dá R$ 30.',
    });

    const vespera = sugerirValorHoje({
      estado: leitura.estado,
      hoje: '2026-03-19',
      diasDePagamento: leitura.estado.diasDePagamento,
      sinal: 'normal',
    });
    expect(vespera.ok && vespera.sugestao).toEqual({
      valor: 1,
      origem: 'vespera',
      motivo: 'Falta 1 dia pro seu pagamento, então hoje dá R$ 1.',
    });
  });
});

describe('formatação de data para a tela', () => {
  it('converte AAAA-MM-DD em DD/MM/AAAA e preserva texto inesperado', () => {
    expect(formatarDataParaTela('2026-03-02')).toBe('02/03/2026');
    expect(formatarDataParaTela('2026-12-31')).toBe('31/12/2026');
    expect(formatarDataParaTela('texto')).toBe('texto');
  });
});
