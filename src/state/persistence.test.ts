import { describe, expect, it } from 'vitest';
import {
  CHAVE_ESTADO,
  MENSAGEM_ARMAZENAMENTO_INDISPONIVEL,
  MENSAGEM_DADO_CORROMPIDO,
  MENSAGEM_ESTADO_INVALIDO_AO_SALVAR,
  MENSAGEM_GRAVACAO_INDISPONIVEL,
  MENSAGEM_RESET_INDISPONIVEL,
  carregarEstado,
  comecarDoZero,
  salvarEstado,
  serializarEstado,
} from './persistence';
import type { ArmazenamentoLocal } from './persistence';
import { estadoParaJson } from './state';
import type { EstadoPersistido } from './state';

const PALAVRAS_PROIBIDAS =
  /\bfalh|\berr|\batras|\bperd|\bzer(?!o\b)|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

function estado30(): EstadoPersistido {
  return {
    versao: 1,
    modo: '30',
    riscos: [
      { valor: 1, data: '2026-03-02' },
      { valor: 12, data: '2026-03-02' },
      { valor: 30, data: '2026-03-05' },
    ],
    dataInicioDesafio: '2026-03-02',
    dataFinalDesafio: '2027-03-01',
    diasDePagamento: [5, 20],
    tetoDiario: 25,
    nome: 'Ana Souza',
    apelido: 'Ana',
    arroba: 'anasouza',
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco', 'sobrou'],
      missoesCumpridas: 2,
      idsMissoesCumpridas: [
        'missao-2026-03-02-cinco-valores',
        'missao-2026-03-09-dia-de-pagamento',
      ],
      missoesEncerradas: 4,
      dataInicioMissaoAtual: '2026-03-16',
      depositosSobrou: 1,
      recordeAnterior: 5,
      ultimoAvisoCongelamento: {
        data: '2026-03-10',
        mensagem: 'Ontem foi dia em branco. Usamos seu congelamento e sua sequência continua.',
      },
    },
  };
}

function estado365(): EstadoPersistido {
  return {
    versao: 1,
    modo: '365',
    riscos: [
      { valor: 1, data: '2026-01-01' },
      { valor: 100, data: '2026-01-02' },
      { valor: 365, data: '2026-12-31' },
    ],
    dataInicioDesafio: '2026-01-01',
    dataFinalDesafio: '2026-12-31',
    diasDePagamento: [10],
    tetoDiario: null,
    nome: '',
    apelido: '',
    arroba: '',
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco', 'tres-dias', 'novo-recorde'],
      missoesCumpridas: 1,
      idsMissoesCumpridas: ['missao-2026-01-05-quatro-dias'],
      missoesEncerradas: 1,
      dataInicioMissaoAtual: null,
      depositosSobrou: 0,
      recordeAnterior: null,
      ultimoAvisoCongelamento: null,
    },
  };
}

function congelar<T>(valor: T): T {
  if (valor !== null && typeof valor === 'object') {
    for (const filho of Object.values(valor as Record<string, unknown>)) {
      congelar(filho);
    }
    Object.freeze(valor);
  }
  return valor;
}

interface ArmazenamentoFake {
  readonly armazenamento: ArmazenamentoLocal;
  readonly dados: Map<string, string>;
  readonly contagem: { leituras: number; gravacoes: number; remocoes: number };
}

function criarArmazenamentoSobreMapa(dados: Map<string, string>): ArmazenamentoFake {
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

function criarArmazenamento(inicial: Record<string, string> = {}): ArmazenamentoFake {
  return criarArmazenamentoSobreMapa(new Map(Object.entries(inicial)));
}

/** Simula fechar e reabrir o app: nova leitura a partir do mesmo conteúdo salvo. */
function reabrir(dados: Map<string, string>): ArmazenamentoFake {
  return criarArmazenamentoSobreMapa(new Map(dados));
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

function estadoInvalido(): EstadoPersistido {
  return JSON.parse(
    JSON.stringify({
      ...estado30(),
      riscos: [
        { valor: 7, data: '2026-03-02' },
        { valor: 7, data: '2026-03-03' },
      ],
    }),
  ) as EstadoPersistido;
}

describe('salvar e carregar: ciclo completo', () => {
  it('primeiro uso: sem dados e sem escrever nada no armazenamento', () => {
    const { armazenamento, dados, contagem } = criarArmazenamento();
    const resultado = carregarEstado(armazenamento);
    expect(resultado).toEqual({ situacao: 'sem-dados' });
    expect(dados.size).toBe(0);
    expect(contagem.leituras).toBe(1);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);
  });

  it('chave única e identificável do aplicativo', () => {
    expect(CHAVE_ESTADO).toBe('desafio-365:estado');
    const { armazenamento, dados } = criarArmazenamento();
    expect(salvarEstado(armazenamento, estado30())).toEqual({ ok: true });
    expect([...dados.keys()]).toEqual([CHAVE_ESTADO]);
  });

  it.each([
    ['30', estado30],
    ['365', estado365],
  ])('modo %s: salvar, fechar, reabrir e restaurar tudo idêntico', (_nome, criar) => {
    const estado = criar();
    const original = congelar(estado);
    const copia = structuredClone(estado);

    const primeiraSessao = criarArmazenamento();
    const salvamento = salvarEstado(primeiraSessao.armazenamento, original);
    expect(salvamento).toEqual({ ok: true });
    expect(primeiraSessao.contagem.gravacoes).toBe(1);
    expect(primeiraSessao.dados.get(CHAVE_ESTADO)).toBe(serializarEstado(estado));

    // Fecha e reabre: nova leitura do mesmo armazenamento.
    const segundaSessao = reabrir(primeiraSessao.dados);
    const leitura = carregarEstado(segundaSessao.armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao !== 'ok') return;

    expect(leitura.estado).toEqual(estado);
    expect(leitura.estado.modo).toBe(estado.modo);
    expect(leitura.estado.riscos).toEqual(estado.riscos);
    expect(leitura.estado.dataInicioDesafio).toBe(estado.dataInicioDesafio);
    expect(leitura.estado.dataFinalDesafio).toBe(estado.dataFinalDesafio);
    expect(leitura.estado.diasDePagamento).toEqual(estado.diasDePagamento);
    expect(leitura.estado.tetoDiario).toBe(estado.tetoDiario);
    expect(leitura.estado.apelido).toBe(estado.apelido);
    expect(leitura.estado.gamificacao).toEqual(estado.gamificacao);
    expect(leitura.estado.versao).toBe(1);
    expect(original).toEqual(copia);
    expect(segundaSessao.contagem.gravacoes).toBe(0);
    expect(segundaSessao.contagem.remocoes).toBe(0);
  });

  it('o texto salvo é JSON legível com a versão do formato', () => {
    const { armazenamento, dados } = criarArmazenamento();
    salvarEstado(armazenamento, estado30());
    const texto = dados.get(CHAVE_ESTADO) as string;
    expect(texto).toContain('\n  "versao": 1,');
    expect(JSON.parse(texto)).toEqual(estadoParaJson(estado30()));
  });

  it('salvar de novo substitui o estado anterior pelo novo', () => {
    const { armazenamento, dados } = criarArmazenamento();
    salvarEstado(armazenamento, estado30());
    const atualizado: EstadoPersistido = {
      ...estado30(),
      riscos: [...estado30().riscos, { valor: 7, data: '2026-03-06' }],
      apelido: 'Bia',
      gamificacao: { ...estado30().gamificacao, missoesEncerradas: 5 },
    };
    expect(salvarEstado(armazenamento, atualizado)).toEqual({ ok: true });
    const leitura = carregarEstado(reabrir(dados).armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao === 'ok') {
      expect(leitura.estado).toEqual(atualizado);
    }
  });
});

describe('dado corrompido: bruto preservado e chave intacta', () => {
  const casos: ReadonlyArray<readonly [string, () => string, string]> = [
    ['JSON quebrado', () => '{"versao": 1, "modo": "30"', 'json-invalido'],
    [
      'campo inválido (modo)',
      () => JSON.stringify({ ...estadoParaJson(estado30()), modo: '100' }),
      'modo-invalido',
    ],
    [
      'valor fora do modo',
      () =>
        JSON.stringify({
          ...estadoParaJson(estado30()),
          riscos: [{ valor: 31, data: '2026-03-02' }],
        }),
      'valor-fora-do-modo',
    ],
    [
      'risco duplicado',
      () =>
        JSON.stringify({
          ...estadoParaJson(estado30()),
          riscos: [
            { valor: 7, data: '2026-03-02' },
            { valor: 7, data: '2026-03-03' },
          ],
        }),
      'valor-repetido',
    ],
    [
      'data inválida',
      () =>
        JSON.stringify({
          ...estadoParaJson(estado30()),
          riscos: [{ valor: 7, data: '2026-02-30' }],
        }),
      'data-invalida',
    ],
    [
      'contador negativo',
      () => {
        const base = estadoParaJson(estado30());
        const gam = base.gamificacao as Record<string, unknown>;
        return JSON.stringify({
          ...base,
          gamificacao: { ...gam, missoesCumpridas: -1 },
        });
      },
      'contador-invalido',
    ],
    [
      'versão futura',
      () => JSON.stringify({ ...estadoParaJson(estado30()), versao: 2 }),
      'versao-futura',
    ],
    ['JSON que não é objeto', () => '[]', 'estrutura-invalida'],
    ['texto qualquer', () => 'não é json', 'json-invalido'],
  ];

  it.each(casos)('%s: devolve corrompido com motivo, bruto e não apaga nem sobrescreve', (_nome, criarBruto, codigoEsperado) => {
    const bruto = criarBruto();
    const { armazenamento, dados, contagem } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });

    let leitura: ReturnType<typeof carregarEstado> | undefined;
    expect(() => {
      leitura = carregarEstado(armazenamento);
    }).not.toThrow();

    expect(leitura?.situacao).toBe('corrompido');
    if (leitura?.situacao !== 'corrompido') return;
    expect(leitura.codigo).toBe(codigoEsperado);
    expect(leitura.motivo.length).toBeGreaterThan(0);
    expect(leitura.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(leitura.bruto).toBe(bruto);
    expect(leitura.mensagem).toBe(MENSAGEM_DADO_CORROMPIDO);
    expect(leitura.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);

    // A chave continua exatamente com o conteúdo bruto encontrado.
    expect(dados.get(CHAVE_ESTADO)).toBe(bruto);
    expect(dados.size).toBe(1);
    expect(contagem.leituras).toBe(1);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);

    // Ler de novo continua devolvendo o mesmo dado corrompido.
    const segunda = carregarEstado(armazenamento);
    expect(segunda.situacao).toBe('corrompido');
    if (segunda.situacao === 'corrompido') {
      expect(segunda.bruto).toBe(bruto);
      expect(segunda.codigo).toBe(codigoEsperado);
    }
  });

  it('salvar estado inválido não grava e não sobrescreve o progresso existente', () => {
    const valido = estado30();
    const brutoValido = serializarEstado(valido);
    const { armazenamento, dados, contagem } = criarArmazenamento({
      [CHAVE_ESTADO]: brutoValido,
    });

    const resultado = salvarEstado(armazenamento, estadoInvalido());
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.codigo).toBe('estado-invalido');
      expect(resultado.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(resultado.mensagem).toBe(MENSAGEM_ESTADO_INVALIDO_AO_SALVAR);
      expect(resultado.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
    }
    expect(dados.get(CHAVE_ESTADO)).toBe(brutoValido);
    expect(contagem.gravacoes).toBe(0);

    // Em armazenamento vazio, estado inválido também não cria a chave.
    const vazio = criarArmazenamento();
    expect(salvarEstado(vazio.armazenamento, estadoInvalido()).ok).toBe(false);
    expect(vazio.dados.size).toBe(0);
  });

  it('começar do zero é explícito: só a função remove a chave', () => {
    const bruto = '{"versao": 1, "modo": "30"';
    const { armazenamento, dados, contagem } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });

    // Ler o dado corrompido não apaga nada.
    expect(carregarEstado(armazenamento).situacao).toBe('corrompido');
    expect(dados.get(CHAVE_ESTADO)).toBe(bruto);

    const reset = comecarDoZero(armazenamento);
    expect(reset).toEqual({ ok: true });
    expect(contagem.remocoes).toBe(1);
    expect(dados.has(CHAVE_ESTADO)).toBe(false);

    const depois = carregarEstado(armazenamento);
    expect(depois).toEqual({ situacao: 'sem-dados' });
    expect(contagem.gravacoes).toBe(0);
  });

  it('começar do zero num armazenamento vazio também é permitido', () => {
    const { armazenamento, dados } = criarArmazenamento();
    expect(comecarDoZero(armazenamento)).toEqual({ ok: true });
    expect(dados.size).toBe(0);
  });
});

describe('armazenamento indisponível: nunca lança exceção', () => {
  it('leitura que recusa acesso devolve indisponivel com orientação gentil', () => {
    let resultado: ReturnType<typeof carregarEstado> | undefined;
    expect(() => {
      resultado = carregarEstado(armazenamentoQueRecusa());
    }).not.toThrow();
    expect(resultado?.situacao).toBe('indisponivel');
    if (resultado?.situacao !== 'indisponivel') return;
    expect(resultado.motivo.length).toBeGreaterThan(0);
    expect(resultado.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(resultado.mensagem).toBe(MENSAGEM_ARMAZENAMENTO_INDISPONIVEL);
    expect(resultado.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
  });

  it('gravação que recusa acesso devolve armazenamento-indisponivel', () => {
    let resultado: ReturnType<typeof salvarEstado> | undefined;
    expect(() => {
      resultado = salvarEstado(armazenamentoQueRecusa(), estado30());
    }).not.toThrow();
    expect(resultado?.ok).toBe(false);
    if (!resultado || resultado.ok) return;
    expect(resultado.codigo).toBe('armazenamento-indisponivel');
    expect(resultado.mensagem).toBe(MENSAGEM_GRAVACAO_INDISPONIVEL);
    expect(resultado.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(resultado.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
  });

  it('começar do zero que recusa acesso devolve armazenamento-indisponivel', () => {
    let resultado: ReturnType<typeof comecarDoZero> | undefined;
    expect(() => {
      resultado = comecarDoZero(armazenamentoQueRecusa());
    }).not.toThrow();
    expect(resultado?.ok).toBe(false);
    if (!resultado || resultado.ok) return;
    expect(resultado.codigo).toBe('armazenamento-indisponivel');
    expect(resultado.mensagem).toBe(MENSAGEM_RESET_INDISPONIVEL);
    expect(resultado.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
  });
});

describe('serialização, pureza e textos', () => {
  it('serializar é pura, determinística e legível', () => {
    const estado = congelar(estado30());
    const copia = structuredClone(estado);
    const primeiro = serializarEstado(estado);
    const segundo = serializarEstado(estado);
    expect(primeiro).toBe(segundo);
    expect(primeiro).toContain('\n');
    expect(primeiro).toContain('  "versao": 1,');
    expect(JSON.parse(primeiro)).toEqual(estadoParaJson(estado));
    expect(estado).toEqual(copia);

    // Objetos diferentes com o mesmo conteúdo geram o mesmo texto.
    expect(serializarEstado(estado30())).toBe(primeiro);
  });

  it('estado antigo sem nome e arroba carrega sem perder nada nem regravar o bruto', () => {
    const antigo = estadoParaJson(estado30());
    delete antigo.nome;
    delete antigo.arroba;
    const bruto = JSON.stringify(antigo, null, 2);
    const { armazenamento, dados, contagem } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });
    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao !== 'ok') return;
    expect(leitura.estado.nome).toBe('');
    expect(leitura.estado.arroba).toBe('');
    expect(leitura.estado).toEqual({ ...estado30(), nome: '', arroba: '' });
    expect(leitura.estado.riscos).toEqual(estado30().riscos);
    expect(dados.get(CHAVE_ESTADO)).toBe(bruto);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);

    // O próximo salvamento legítimo já grava o formato novo com os campos vazios.
    expect(salvarEstado(armazenamento, leitura.estado)).toEqual({ ok: true });
    expect(contagem.gravacoes).toBe(1);
    expect(serializarEstado(leitura.estado)).toContain('"nome": ""');
    expect(serializarEstado(leitura.estado)).toContain('"arroba": ""');
  });

  it('carregar não altera o texto salvo nem grava por cima', () => {
    const valido = estado30();
    const bruto = serializarEstado(valido);
    const { armazenamento, dados, contagem } = criarArmazenamento({ [CHAVE_ESTADO]: bruto });
    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('ok');
    expect(dados.get(CHAVE_ESTADO)).toBe(bruto);
    expect(contagem.gravacoes).toBe(0);
    expect(contagem.remocoes).toBe(0);
  });

  it('outras chaves do armazenamento não interferem na leitura', () => {
    const { armazenamento, dados } = criarArmazenamento({ 'outra-chave': '{"x":1}' });
    expect(carregarEstado(armazenamento)).toEqual({ situacao: 'sem-dados' });
    expect(dados.get('outra-chave')).toBe('{"x":1}');
  });

  it('nenhuma mensagem de persistência usa palavra do glossário proibido', () => {
    const mensagens = [
      MENSAGEM_DADO_CORROMPIDO,
      MENSAGEM_ARMAZENAMENTO_INDISPONIVEL,
      MENSAGEM_ESTADO_INVALIDO_AO_SALVAR,
      MENSAGEM_GRAVACAO_INDISPONIVEL,
      MENSAGEM_RESET_INDISPONIVEL,
    ];
    expect(mensagens).toHaveLength(5);
    for (const mensagem of mensagens) {
      expect(mensagem.length).toBeGreaterThan(0);
      expect(mensagem.length).toBeLessThanOrEqual(160);
      expect(mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(mensagem.endsWith('.')).toBe(true);
    }
    expect(MENSAGEM_DADO_CORROMPIDO).toBe(
      'Não conseguimos ler seu progresso salvo. Você pode importar um backup ou começar do zero. Nada foi apagado.',
    );
    expect(MENSAGEM_DADO_CORROMPIDO).toContain('importar um backup');
    expect(MENSAGEM_DADO_CORROMPIDO).toContain('começar do zero');
    expect(MENSAGEM_DADO_CORROMPIDO).toContain('Nada foi apagado');
  });
});
