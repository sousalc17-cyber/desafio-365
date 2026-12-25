import { describe, expect, it } from 'vitest';
import {
  MENSAGENS_IMPORTACAO,
  TIPO_BACKUP,
  exportarBackup,
  importarBackup,
} from './backup';
import { CHAVE_ESTADO, carregarEstado, comecarDoZero, salvarEstado } from './persistence';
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

function criarArmazenamento(inicial: Record<string, string> = {}): {
  armazenamento: ArmazenamentoLocal;
  dados: Map<string, string>;
} {
  const dados = new Map(Object.entries(inicial));
  const armazenamento: ArmazenamentoLocal = {
    getItem(chave) {
      return dados.has(chave) ? (dados.get(chave) as string) : null;
    },
    setItem(chave, valor) {
      dados.set(chave, valor);
    },
    removeItem(chave) {
      dados.delete(chave);
    },
  };
  return { armazenamento, dados };
}

function backupDe(estado: EstadoPersistido): Record<string, unknown> {
  return JSON.parse(exportarBackup(estado)) as Record<string, unknown>;
}

function textoDe(objeto: Record<string, unknown>): string {
  return JSON.stringify(objeto, null, 2);
}

function gamificacaoDe(objeto: Record<string, unknown>): Record<string, unknown> {
  return objeto.gamificacao as Record<string, unknown>;
}

describe('exportar backup em JSON', () => {
  it('inclui marcador do Desafio 365, versão e todo o estado', () => {
    for (const estado of [estado30(), estado365()]) {
      const texto = exportarBackup(estado);
      const objeto = JSON.parse(texto) as Record<string, unknown>;
      expect(objeto.aplicativo).toBe('desafio-365');
      expect(objeto.tipo).toBe(TIPO_BACKUP);
      expect(objeto.tipo).toBe('backup');
      expect(objeto.versao).toBe(1);
      expect(objeto).toEqual({
        aplicativo: 'desafio-365',
        tipo: 'backup',
        ...estadoParaJson(estado),
      });
      expect(objeto.modo).toBe(estado.modo);
      expect(objeto.riscos).toEqual(estado.riscos);
      expect(objeto.dataInicioDesafio).toBe(estado.dataInicioDesafio);
      expect(objeto.dataFinalDesafio).toBe(estado.dataFinalDesafio);
      expect(objeto.diasDePagamento).toEqual(estado.diasDePagamento);
      expect(objeto.tetoDiario).toBe(estado.tetoDiario);
      expect(objeto.apelido).toBe(estado.apelido);
      expect(objeto.gamificacao).toEqual(estado.gamificacao);
    }
  });

  it('é texto JSON legível e determinístico', () => {
    const estado = estado30();
    const texto = exportarBackup(estado);
    expect(texto).toContain('\n');
    expect(texto).toContain('  "aplicativo": "desafio-365",');
    expect(texto).toContain('  "tipo": "backup",');
    expect(texto).toContain('  "versao": 1,');
    expect(exportarBackup(estado)).toBe(texto);
    expect(exportarBackup(estado30())).toBe(texto);
  });

  it('exportar é pura: não altera o estado recebido', () => {
    const estado = congelar(estado30());
    const copia = structuredClone(estado);
    exportarBackup(estado);
    expect(estado).toEqual(copia);
  });
});

describe('exportar, limpar os dados locais, importar e restaurar', () => {
  it.each([
    ['30', estado30],
    ['365', estado365],
  ])('modo %s: restaura exatamente os mesmos valores, configurações e gamificação', (_nome, criar) => {
    const estado = criar();
    const { armazenamento, dados } = criarArmazenamento();

    expect(salvarEstado(armazenamento, estado)).toEqual({ ok: true });
    expect(carregarEstado(armazenamento).situacao).toBe('ok');

    const texto = exportarBackup(estado);

    // Limpa os dados locais pela escolha explícita.
    expect(comecarDoZero(armazenamento)).toEqual({ ok: true });
    expect(dados.has(CHAVE_ESTADO)).toBe(false);
    expect(carregarEstado(armazenamento)).toEqual({ situacao: 'sem-dados' });

    // Importa o backup: devolve o estado validado sem gravar nada por conta própria.
    const importacao = importarBackup(texto);
    expect(importacao.ok).toBe(true);
    if (!importacao.ok) return;
    expect(importacao.estado).toEqual(estado);
    expect(importacao.estado.modo).toBe(estado.modo);
    expect(importacao.estado.riscos).toEqual(estado.riscos);
    expect(importacao.estado.dataInicioDesafio).toBe(estado.dataInicioDesafio);
    expect(importacao.estado.dataFinalDesafio).toBe(estado.dataFinalDesafio);
    expect(importacao.estado.diasDePagamento).toEqual(estado.diasDePagamento);
    expect(importacao.estado.tetoDiario).toBe(estado.tetoDiario);
    expect(importacao.estado.apelido).toBe(estado.apelido);
    expect(importacao.estado.gamificacao).toEqual(estado.gamificacao);
    expect(dados.has(CHAVE_ESTADO)).toBe(false);

    // Salvar o estado importado e reabrir restaura tudo de novo.
    expect(salvarEstado(armazenamento, importacao.estado)).toEqual({ ok: true });
    const leitura = carregarEstado(criarArmazenamento({ [CHAVE_ESTADO]: dados.get(CHAVE_ESTADO) as string }).armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao === 'ok') {
      expect(leitura.estado).toEqual(estado);
    }
  });

  it('aceita backup antigo sem nome e arroba, preenchendo os padrões vazios', () => {
    const objeto = backupDe(estado30());
    delete objeto.nome;
    delete objeto.arroba;
    const resultado = importarBackup(textoDe(objeto));
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.estado.nome).toBe('');
    expect(resultado.estado.arroba).toBe('');
    expect(resultado.estado).toEqual({ ...estado30(), nome: '', arroba: '' });
  });

  it('aceita backup com marcador em outra ordem de chaves', () => {
    const estado = estado30();
    const texto = textoDe({
      ...estadoParaJson(estado),
      aplicativo: 'desafio-365',
      tipo: 'backup',
    });
    const resultado = importarBackup(texto);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.estado).toEqual(estado);
    }
  });
});

describe('importação recusada com clareza e sem tocar no progresso salvo', () => {
  const estadoSalvo = estado30();
  const brutoSalvo = JSON.stringify(estadoParaJson(estadoSalvo), null, 2);

  function recusar(texto: string, codigoEsperado: string): void {
    const { armazenamento, dados } = criarArmazenamento({ [CHAVE_ESTADO]: brutoSalvo });
    const antes = dados.get(CHAVE_ESTADO);

    let resultado: ReturnType<typeof importarBackup> | undefined;
    expect(() => {
      resultado = importarBackup(texto);
    }).not.toThrow();

    expect(resultado?.ok).toBe(false);
    if (!resultado || resultado.ok) return;
    expect(resultado.codigo).toBe(codigoEsperado);
    expect(resultado.motivo.length).toBeGreaterThan(0);
    expect(resultado.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(resultado.mensagem.length).toBeGreaterThan(0);
    expect(resultado.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
    expect(resultado.mensagem).toBe(
      MENSAGENS_IMPORTACAO[resultado.codigo as keyof typeof MENSAGENS_IMPORTACAO],
    );

    // Nada foi sobrescrito: o progresso salvo continua idêntico e legível.
    expect(dados.get(CHAVE_ESTADO)).toBe(antes);
    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao === 'ok') {
      expect(leitura.estado).toEqual(estadoSalvo);
    }
  }

  it('recusa texto vazio ou que não é JSON', () => {
    recusar('', 'texto-vazio');
    recusar('   \n  ', 'texto-vazio');
    recusar(123 as unknown as string, 'texto-vazio');
    recusar('isto não é json', 'json-invalido');
    recusar('{"aplicativo": "desafio-365", ', 'json-invalido');
    recusar('{', 'json-invalido');
  });

  it('recusa JSON de outro aplicativo ou sem o marcador de backup', () => {
    const base = estadoParaJson(estado30());
    recusar(textoDe({ ...base }), 'nao-e-backup-do-desafio-365');
    recusar(
      textoDe({ aplicativo: 'outro-app', tipo: 'backup', ...base }),
      'nao-e-backup-do-desafio-365',
    );
    recusar(
      textoDe({ aplicativo: 'desafio-365', tipo: 'exportacao', ...base }),
      'nao-e-backup-do-desafio-365',
    );
    recusar(textoDe({ aplicativo: 'outro-app', tipo: 'backup', versao: 1 }), 'nao-e-backup-do-desafio-365');
    recusar('[]', 'nao-e-backup-do-desafio-365');
    recusar('null', 'nao-e-backup-do-desafio-365');
    recusar('42', 'nao-e-backup-do-desafio-365');
    recusar('"backup"', 'nao-e-backup-do-desafio-365');
  });

  it('recusa versão futura desconhecida com orientação clara', () => {
    const futuro = backupDe(estado30());
    futuro.versao = 2;
    const texto = textoDe(futuro);
    const resultado = importarBackup(texto);
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.codigo).toBe('versao-futura');
      expect(resultado.mensagem).toBe(MENSAGENS_IMPORTACAO['versao-futura']);
      expect(resultado.mensagem).toContain('versão mais nova');
      expect(resultado.mensagem).toContain('Nada foi alterado');
      expect(resultado.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
    }
    recusar(texto, 'versao-futura');

    const futuro99 = backupDe(estado30());
    futuro99.versao = 99;
    recusar(textoDe(futuro99), 'versao-futura');
  });

  it('recusa backup com versão inválida', () => {
    for (const versao of [0, -1, 1.5, '1', null, undefined]) {
      const objeto = backupDe(estado30());
      if (versao === undefined) delete objeto.versao;
      else objeto.versao = versao;
      recusar(textoDe(objeto), 'versao-invalida');
    }
  });

  it('recusa backup com campo inválido', () => {
    const casos: ReadonlyArray<readonly [string, (objeto: Record<string, unknown>) => void]> = [
      ['modo-invalido', (o) => (o.modo = '100')],
      ['valor-fora-do-modo', (o) => (o.riscos = [{ valor: 31, data: '2026-03-02' }])],
      [
        'valor-repetido',
        (o) =>
          (o.riscos = [
            { valor: 7, data: '2026-03-02' },
            { valor: 7, data: '2026-03-03' },
          ]),
      ],
      ['data-invalida', (o) => (o.riscos = [{ valor: 7, data: '2026-02-30' }])],
      ['data-invalida', (o) => (o.dataInicioDesafio = '02/03/2026')],
      ['data-invalida', (o) => (o.dataFinalDesafio = '2026-02-30')],
      ['data-final-antes-do-inicio', (o) => (o.dataFinalDesafio = '2020-01-01')],
      ['dias-de-pagamento-invalidos', (o) => (o.diasDePagamento = [])],
      ['dias-de-pagamento-invalidos', (o) => (o.diasDePagamento = [1, 2, 3])],
      ['dia-de-pagamento-fora-do-intervalo', (o) => (o.diasDePagamento = [32])],
      ['dia-de-pagamento-repetido', (o) => (o.diasDePagamento = [5, 5])],
      ['teto-diario-invalido', (o) => (o.tetoDiario = 0)],
      ['apelido-invalido', (o) => (o.apelido = 123)],
      ['apelido-invalido', (o) => delete o.apelido],
      ['nome-invalido', (o) => (o.nome = 123)],
      ['nome-invalido', (o) => (o.nome = 'n'.repeat(41))],
      ['arroba-invalida', (o) => (o.arroba = 123)],
      ['arroba-invalida', (o) => (o.arroba = '@ana')],
      ['arroba-invalida', (o) => (o.arroba = 'ana souza')],
      ['arroba-invalida', (o) => (o.arroba = 'a'.repeat(21))],
      ['campo-desconhecido', (o) => (o.extra = true)],
      ['gamificacao-invalida', (o) => delete gamificacaoDe(o).recordeAnterior],
      ['conquista-desconhecida', (o) => (gamificacaoDe(o).idsConquistasDesbloqueadas = ['outra'])],
      [
        'conquista-repetida',
        (o) => (gamificacaoDe(o).idsConquistasDesbloqueadas = ['sobrou', 'sobrou']),
      ],
      ['contador-invalido', (o) => (gamificacaoDe(o).missoesCumpridas = -1)],
      ['contador-invalido', (o) => (gamificacaoDe(o).missoesEncerradas = 1.5)],
      ['contador-invalido', (o) => (gamificacaoDe(o).depositosSobrou = -2)],
      ['contador-invalido', (o) => (gamificacaoDe(o).recordeAnterior = -1)],
      ['missoes-invalidas', (o) => (gamificacaoDe(o).idsMissoesCumpridas = 'x')],
      ['missao-id-invalido', (o) => (gamificacaoDe(o).idsMissoesCumpridas = ['missao-x'])],
      [
        'missao-id-repetido',
        (o) =>
          (gamificacaoDe(o).idsMissoesCumpridas = [
            'missao-2026-03-02-cinco-valores',
            'missao-2026-03-02-cinco-valores',
          ]),
      ],
      ['data-invalida', (o) => (gamificacaoDe(o).dataInicioMissaoAtual = '2026-02-30')],
      ['aviso-congelamento-invalido', (o) => (gamificacaoDe(o).ultimoAvisoCongelamento = 'ontem')],
    ];

    for (const [codigoEsperado, alterar] of casos) {
      const objeto = backupDe(estado30());
      alterar(objeto);
      recusar(textoDe(objeto), codigoEsperado);
    }
  });

  it('importar backup válido também não grava nem altera o progresso salvo', () => {
    const outro = estado365();
    const { armazenamento, dados } = criarArmazenamento({ [CHAVE_ESTADO]: brutoSalvo });
    const resultado = importarBackup(exportarBackup(outro));
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.estado).toEqual(outro);
    }
    expect(dados.get(CHAVE_ESTADO)).toBe(brutoSalvo);
    const leitura = carregarEstado(armazenamento);
    expect(leitura.situacao).toBe('ok');
    if (leitura.situacao === 'ok') {
      expect(leitura.estado).toEqual(estadoSalvo);
    }
  });
});

describe('pureza e textos da importação', () => {
  it('importar é pura: não altera o estado recebido e devolve estruturas independentes', () => {
    const estado = congelar(estado30());
    const copia = structuredClone(estado);
    const texto = exportarBackup(estado);

    const primeira = importarBackup(texto);
    const segunda = importarBackup(texto);
    expect(primeira.ok).toBe(true);
    expect(segunda.ok).toBe(true);
    if (!primeira.ok || !segunda.ok) return;

    expect(estado).toEqual(copia);
    expect(primeira.estado).toEqual(estado);
    expect(segunda.estado).toEqual(estado);
    expect(primeira.estado).not.toBe(segunda.estado);
    expect(primeira.estado.riscos).not.toBe(segunda.estado.riscos);
    expect(primeira.estado.gamificacao).not.toBe(segunda.estado.gamificacao);
    expect(primeira.estado.gamificacao.idsConquistasDesbloqueadas).not.toBe(
      segunda.estado.gamificacao.idsConquistasDesbloqueadas,
    );
    expect(estadoParaJson(primeira.estado)).toEqual(estadoParaJson(estado));
  });

  it('todas as mensagens de importação evitam o glossário proibido e orientam o próximo passo', () => {
    const mensagens = Object.values(MENSAGENS_IMPORTACAO);
    expect(mensagens.length).toBeGreaterThanOrEqual(25);
    expect(Object.isFrozen(MENSAGENS_IMPORTACAO)).toBe(true);
    for (const mensagem of mensagens) {
      expect(mensagem.length).toBeGreaterThan(0);
      expect(mensagem.length).toBeLessThanOrEqual(180);
      expect(mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
      expect(mensagem.endsWith('.')).toBe(true);
      expect((mensagem.match(/!/g) ?? []).length).toBe(0);
    }
    expect(MENSAGENS_IMPORTACAO['nao-e-backup-do-desafio-365']).toContain(
      'não é um backup do Desafio 365',
    );
    expect(MENSAGENS_IMPORTACAO['versao-futura']).toContain('versão mais nova');
    expect(MENSAGENS_IMPORTACAO['json-invalido']).toContain('JSON');
    for (const mensagem of mensagens) {
      expect(mensagem).toContain('Nada foi alterado');
    }
  });
});
