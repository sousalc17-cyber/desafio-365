import { describe, expect, it } from 'vitest';
import {
  MENSAGENS_CONFIGURACAO,
  calcularDatasDoDesafio,
  montarEstadoInicial,
} from './setup';
import type { EntradaConfiguracao, ResultadoConfiguracao } from './setup';
import { VERSAO_FORMATO, criarGamificacaoInicial } from './state';
import type { EstadoPersistido } from './state';
import type { ModoDesafio } from '../domain/types';

const PALAVRAS_PROIBIDAS =
  /\bfalh|\berr|\batras|\bperd|\bzer(?!o\b)|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

function entradaBase(alteracao: Partial<EntradaConfiguracao> = {}): EntradaConfiguracao {
  return {
    modo: '30',
    hoje: '2026-03-02',
    primeiroDiaPagamento: '5',
    segundoDiaPagamento: '',
    tetoDiario: '',
    apelido: '',
    ...alteracao,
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

function estadoDe(resultado: ResultadoConfiguracao): EstadoPersistido {
  expect(resultado.ok).toBe(true);
  if (!resultado.ok) {
    throw new Error('Esperava configuração válida');
  }
  return resultado.estado;
}

function errosDe(resultado: ResultadoConfiguracao): Readonly<Record<string, string>> {
  expect(resultado.ok).toBe(false);
  if (resultado.ok) {
    throw new Error('Esperava configuração inválida');
  }
  expect('estado' in resultado).toBe(false);
  return resultado.erros as Readonly<Record<string, string>>;
}

describe('datas do desafio a partir de hoje', () => {
  it('conta o dia de início: 30 dias no Desafio 30 e 365 dias no modo 365', () => {
    expect(calcularDatasDoDesafio('30', '2026-03-02')).toEqual({
      dataInicio: '2026-03-02',
      dataFinal: '2026-03-31',
      quantidadeDias: 30,
    });
    expect(calcularDatasDoDesafio('365', '2026-03-02')).toEqual({
      dataInicio: '2026-03-02',
      dataFinal: '2027-03-01',
      quantidadeDias: 365,
    });
  });

  it('atravessa virada de mês, de ano e ano bissexto sem exigir 1º de janeiro', () => {
    expect(calcularDatasDoDesafio('30', '2026-12-31')?.dataFinal).toBe('2027-01-29');
    expect(calcularDatasDoDesafio('365', '2026-12-31')?.dataFinal).toBe('2027-12-30');
    expect(calcularDatasDoDesafio('30', '2028-01-01')?.dataFinal).toBe('2028-01-30');
    expect(calcularDatasDoDesafio('365', '2028-01-01')?.dataFinal).toBe('2028-12-30');
    expect(calcularDatasDoDesafio('30', '2026-02-28')?.dataFinal).toBe('2026-03-29');
  });

  it('devolve null para modo ou data de início inválidos', () => {
    expect(calcularDatasDoDesafio('100' as ModoDesafio, '2026-03-02')).toBeNull();
    expect(calcularDatasDoDesafio('30', '2026-02-30')).toBeNull();
    expect(calcularDatasDoDesafio('365', '02/03/2026')).toBeNull();
  });
});

describe('montar estado inicial nos dois modos', () => {
  it('modo 30: riscos vazios, gamificação zerada, datas contando hoje e versão 1', () => {
    const estado = estadoDe(montarEstadoInicial(entradaBase()));
    expect(estado).toEqual({
      versao: VERSAO_FORMATO,
      modo: '30',
      riscos: [],
      dataInicioDesafio: '2026-03-02',
      dataFinalDesafio: '2026-03-31',
      diasDePagamento: [5],
      tetoDiario: null,
      nome: '',
      apelido: '',
      arroba: '',
      gamificacao: criarGamificacaoInicial(),
    });
    expect(estado.gamificacao).toEqual({
      idsConquistasDesbloqueadas: [],
      missoesCumpridas: 0,
      idsMissoesCumpridas: [],
      missoesEncerradas: 0,
      dataInicioMissaoAtual: null,
      depositosSobrou: 0,
      recordeAnterior: null,
      ultimoAvisoCongelamento: null,
    });
  });

  it('modo 365: começa hoje e termina 364 dias depois', () => {
    const estado = estadoDe(montarEstadoInicial(entradaBase({ modo: '365', hoje: '2026-12-31' })));
    expect(estado.modo).toBe('365');
    expect(estado.dataInicioDesafio).toBe('2026-12-31');
    expect(estado.dataFinalDesafio).toBe('2027-12-30');
    expect(estado.riscos).toEqual([]);
    expect(estado.gamificacao).toEqual(criarGamificacaoInicial());
  });

  it('aceita um dia de pagamento e dois dias de pagamento', () => {
    expect(estadoDe(montarEstadoInicial(entradaBase({ primeiroDiaPagamento: '1' }))).diasDePagamento).toEqual([
      1,
    ]);
    expect(estadoDe(montarEstadoInicial(entradaBase({ primeiroDiaPagamento: '31' }))).diasDePagamento).toEqual([
      31,
    ]);
    expect(
      estadoDe(
        montarEstadoInicial(
          entradaBase({ primeiroDiaPagamento: '5', segundoDiaPagamento: '20' }),
        ),
      ).diasDePagamento,
    ).toEqual([5, 20]);
    expect(
      estadoDe(
        montarEstadoInicial(
          entradaBase({ primeiroDiaPagamento: ' 20 ', segundoDiaPagamento: ' 5 ' }),
        ),
      ).diasDePagamento,
    ).toEqual([20, 5]);
  });

  it('aceita teto e apelido preenchidos (com espaços nas pontas removidos)', () => {
    const estado = estadoDe(
      montarEstadoInicial(
        entradaBase({ tetoDiario: ' 25 ', apelido: '  Ana  ', segundoDiaPagamento: '20' }),
      ),
    );
    expect(estado.tetoDiario).toBe(25);
    expect(estado.apelido).toBe('Ana');
    expect(estado.diasDePagamento).toEqual([5, 20]);

    const noLimite = estadoDe(
      montarEstadoInicial(entradaBase({ apelido: 'a'.repeat(30), tetoDiario: '1' })),
    );
    expect(noLimite.apelido).toBe('a'.repeat(30));
    expect(noLimite.tetoDiario).toBe(1);
  });

  it('aceita teto e apelido vazios ou só com espaços, e apelido ausente', () => {
    for (const vazio of ['', '   ', '\t\n']) {
      const estado = estadoDe(
        montarEstadoInicial(
          entradaBase({ tetoDiario: vazio, apelido: vazio, segundoDiaPagamento: vazio }),
        ),
      );
      expect(estado.tetoDiario).toBeNull();
      expect(estado.apelido).toBe('');
      expect(estado.diasDePagamento).toEqual([5]);
    }
    const semOpcionais = estadoDe(
      montarEstadoInicial({
        modo: '30',
        hoje: '2026-03-02',
        primeiroDiaPagamento: '5',
      }),
    );
    expect(semOpcionais.tetoDiario).toBeNull();
    expect(semOpcionais.apelido).toBe('');
  });

  it('perfil: aceita nome, apelido e arroba com espaços removidos e @ inicial opcional', () => {
    const estado = estadoDe(
      montarEstadoInicial(
        entradaBase({
          nome: '  Ana Souza  ',
          apelido: '  Aninha  ',
          arroba: '  @ana.souza_1  ',
        }),
      ),
    );
    expect(estado.nome).toBe('Ana Souza');
    expect(estado.apelido).toBe('Aninha');
    expect(estado.arroba).toBe('ana.souza_1');

    const semArroba = estadoDe(montarEstadoInicial(entradaBase({ arroba: '@@@' })));
    expect(semArroba.arroba).toBe('');

    const noLimite = estadoDe(
      montarEstadoInicial(
        entradaBase({
          nome: 'n'.repeat(40),
          apelido: 'a'.repeat(30),
          arroba: 'r'.repeat(20),
        }),
      ),
    );
    expect(noLimite.nome).toHaveLength(40);
    expect(noLimite.apelido).toHaveLength(30);
    expect(noLimite.arroba).toHaveLength(20);

    const soEspacos = estadoDe(
      montarEstadoInicial(entradaBase({ nome: '   ', apelido: '  ', arroba: '   ' })),
    );
    expect(soEspacos.nome).toBe('');
    expect(soEspacos.apelido).toBe('');
    expect(soEspacos.arroba).toBe('');
    const ausentes = estadoDe(
      montarEstadoInicial({
        modo: '30',
        hoje: '2026-03-02',
        primeiroDiaPagamento: '5',
      }),
    );
    expect(ausentes.nome).toBe('');
    expect(ausentes.arroba).toBe('');
  });
});

describe('recusas amigáveis sem gerar estado', () => {
  it('exige pelo menos um dia de pagamento', () => {
    for (const primeiro of ['', '   ']) {
      const erros = errosDe(montarEstadoInicial(entradaBase({ primeiroDiaPagamento: primeiro })));
      expect(erros).toEqual({ primeiroDiaPagamento: MENSAGENS_CONFIGURACAO.diaObrigatorio });
    }
    // O segundo dia sozinho não substitui o campo principal.
    const erros = errosDe(
      montarEstadoInicial(entradaBase({ primeiroDiaPagamento: '', segundoDiaPagamento: '20' })),
    );
    expect(erros).toEqual({ primeiroDiaPagamento: MENSAGENS_CONFIGURACAO.diaObrigatorio });
  });

  it('recusa dia de pagamento fora de 1 a 31 ou não inteiro nos dois campos', () => {
    for (const invalido of ['0', '32', '-1', '1.5', 'abc', '5a', '5,0', '1e1']) {
      expect(
        errosDe(montarEstadoInicial(entradaBase({ primeiroDiaPagamento: invalido }))),
      ).toEqual({ primeiroDiaPagamento: MENSAGENS_CONFIGURACAO.diaForaDoIntervalo });
    }
    for (const invalido of ['0', '32', '-5', '2.5', 'abc', '20 x']) {
      expect(
        errosDe(montarEstadoInicial(entradaBase({ segundoDiaPagamento: invalido }))),
      ).toEqual({ segundoDiaPagamento: MENSAGENS_CONFIGURACAO.diaForaDoIntervalo });
    }
  });

  it('recusa dias de pagamento repetidos', () => {
    for (const par of [
      ['5', '5'],
      ['31', '31'],
      [' 20 ', '20'],
      ['05', '5'],
    ] as const) {
      expect(
        errosDe(
          montarEstadoInicial(
            entradaBase({ primeiroDiaPagamento: par[0], segundoDiaPagamento: par[1] }),
          ),
        ),
      ).toEqual({ segundoDiaPagamento: MENSAGENS_CONFIGURACAO.diaRepetido });
    }
  });

  it('recusa teto zero, negativo, fracionário ou não numérico', () => {
    for (const invalido of ['0', '00', '-1', '-25', '12.5', '1,5', 'abc', 'R$ 20', '20a', '1e2']) {
      expect(
        errosDe(montarEstadoInicial(entradaBase({ tetoDiario: invalido }))),
      ).toEqual({ tetoDiario: MENSAGENS_CONFIGURACAO.tetoInvalido });
    }
  });

  it('recusa apelido com mais de 30 caracteres', () => {
    expect(
      errosDe(montarEstadoInicial(entradaBase({ apelido: 'a'.repeat(31) }))),
    ).toEqual({ apelido: MENSAGENS_CONFIGURACAO.apelidoLongo });
    expect(
      errosDe(montarEstadoInicial(entradaBase({ apelido: `${'a'.repeat(31)} ` }))).apelido,
    ).toBe(MENSAGENS_CONFIGURACAO.apelidoLongo);
  });

  it('recusa nome com mais de 40 caracteres, arroba longa ou com caracteres inválidos', () => {
    expect(
      errosDe(montarEstadoInicial(entradaBase({ nome: 'n'.repeat(41) }))),
    ).toEqual({ nome: MENSAGENS_CONFIGURACAO.nomeLongo });
    expect(
      errosDe(montarEstadoInicial(entradaBase({ arroba: 'r'.repeat(21) }))),
    ).toEqual({ arroba: MENSAGENS_CONFIGURACAO.arrobaLonga });
    for (const arroba of ['ana souza', 'ana!', 'ana@casa', 'ana/souza', 'ana,1']) {
      expect(errosDe(montarEstadoInicial(entradaBase({ arroba })))).toEqual({
        arroba: MENSAGENS_CONFIGURACAO.arrobaInvalida,
      });
    }
  });

  it('recusa data de hoje e modo inválidos', () => {
    for (const hoje of ['2026-02-30', '02/03/2026', '', '2026-13-01']) {
      expect(errosDe(montarEstadoInicial(entradaBase({ hoje })))).toEqual({
        geral: MENSAGENS_CONFIGURACAO.dataHojeInvalida,
      });
    }
    expect(
      errosDe(montarEstadoInicial(entradaBase({ modo: '100' as ModoDesafio }))),
    ).toEqual({ modo: MENSAGENS_CONFIGURACAO.modoInvalido });
  });

  it('junta todas as orientações de uma vez, sem apagar os outros campos válidos', () => {
    const erros = errosDe(
      montarEstadoInicial({
        modo: '30',
        hoje: '2026-03-02',
        primeiroDiaPagamento: '0',
        segundoDiaPagamento: '05',
        tetoDiario: '-3',
        apelido: 'x'.repeat(31),
      }),
    );
    expect(erros).toEqual({
      primeiroDiaPagamento: MENSAGENS_CONFIGURACAO.diaForaDoIntervalo,
      tetoDiario: MENSAGENS_CONFIGURACAO.tetoInvalido,
      apelido: MENSAGENS_CONFIGURACAO.apelidoLongo,
    });

    const varios = errosDe(
      montarEstadoInicial(
        entradaBase({
          primeiroDiaPagamento: 'x',
          segundoDiaPagamento: 'y',
          tetoDiario: '0',
          nome: 'n'.repeat(41),
          apelido: 'x'.repeat(31),
          arroba: 'ana souza',
        }),
      ),
    );
    expect(Object.keys(varios).sort()).toEqual([
      'apelido',
      'arroba',
      'nome',
      'primeiroDiaPagamento',
      'segundoDiaPagamento',
      'tetoDiario',
    ]);
  });
});

describe('pureza e textos da configuração', () => {
  it('não altera a entrada recebida e devolve estado independente', () => {
    const entrada = congelar(
      entradaBase({ segundoDiaPagamento: '20', tetoDiario: '25', apelido: 'Ana' }),
    );
    const copia = structuredClone(entrada);
    const estado = estadoDe(montarEstadoInicial(entrada));
    expect(entrada).toEqual(copia);
    expect(estado.riscos).not.toBe(entrada);
    expect(estado.diasDePagamento).not.toBe(entrada.diasDePagamento);
    expect(estado.gamificacao.idsConquistasDesbloqueadas).not.toBe(
      estado.gamificacao.idsMissoesCumpridas,
    );

    // Duas chamadas com a mesma entrada geram estados iguais e independentes.
    const outro = estadoDe(montarEstadoInicial(entrada));
    expect(outro).toEqual(estado);
    expect(outro).not.toBe(estado);
    expect(outro.riscos).not.toBe(estado.riscos);
    expect(outro.diasDePagamento).not.toBe(estado.diasDePagamento);
    expect(outro.gamificacao).not.toBe(estado.gamificacao);
  });

  it('todas as orientações são curtas, gentis e evitam o glossário proibido', () => {
    const mensagens = Object.values(MENSAGENS_CONFIGURACAO);
    expect(Object.values(MENSAGENS_CONFIGURACAO)).toHaveLength(10);
    expect(Object.isFrozen(MENSAGENS_CONFIGURACAO)).toBe(true);
    for (const mensagem of mensagens) {
      expect(mensagem.length).toBeGreaterThan(0);
      expect(mensagem.length).toBeLessThanOrEqual(100);
      expect(mensagem.endsWith('.')).toBe(true);
      expect(mensagem).not.toMatch(PALAVRAS_PROIBIDAS);
      expect((mensagem.match(/!/g) ?? []).length).toBe(0);
    }
  });
});
