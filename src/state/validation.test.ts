import { describe, expect, it } from 'vitest';
import type { EstadoPersistido } from './state';
import { VERSAO_FORMATO, estadoParaJson } from './state';
import { validarEstadoPersistido } from './validation';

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

function comAlteracao(
  base: EstadoPersistido,
  alterar: (copia: Record<string, unknown>) => void,
): unknown {
  const copia = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  alterar(copia);
  return copia;
}

function gamificacaoDe(copia: Record<string, unknown>): Record<string, unknown> {
  return copia.gamificacao as Record<string, unknown>;
}

function codigoDe(valor: unknown): string {
  const resultado = validarEstadoPersistido(valor);
  expect(resultado.ok).toBe(false);
  if (resultado.ok) throw new Error('Esperava estado inválido');
  expect(resultado.motivo.length).toBeGreaterThan(0);
  expect(resultado.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
  return resultado.codigo;
}

describe('estado persistido válido', () => {
  it('aceita os estados completos nos modos 30 e 365 e devolve cópia idêntica', () => {
    for (const estado of [estado30(), estado365()]) {
      const congelado = congelar(estado);
      const copia = structuredClone(estado);
      const resultado = validarEstadoPersistido(congelado);
      expect(resultado.ok).toBe(true);
      if (!resultado.ok) return;
      expect(resultado.estado).toEqual(estado);
      expect(resultado.estado).not.toBe(estado);
      expect(resultado.estado.riscos).not.toBe(estado.riscos);
      expect(resultado.estado.diasDePagamento).not.toBe(estado.diasDePagamento);
      expect(resultado.estado.gamificacao).not.toBe(estado.gamificacao);
      expect(resultado.estado.gamificacao.idsConquistasDesbloqueadas).not.toBe(
        estado.gamificacao.idsConquistasDesbloqueadas,
      );
      expect(estado).toEqual(copia);
      expect(resultado.estado.versao).toBe(VERSAO_FORMATO);
    }
  });

  it('aceita estado novo vazio: sem riscos, sem teto, apelido vazio e gamificação zerada', () => {
    const novo = comAlteracao(estado30(), (copia) => {
      copia.riscos = [];
      copia.tetoDiario = null;
      copia.apelido = '';
      copia.diasDePagamento = [1];
      copia.gamificacao = {
        idsConquistasDesbloqueadas: [],
        missoesCumpridas: 0,
        idsMissoesCumpridas: [],
        missoesEncerradas: 0,
        dataInicioMissaoAtual: null,
        depositosSobrou: 0,
        recordeAnterior: null,
        ultimoAvisoCongelamento: null,
      };
    });
    const resultado = validarEstadoPersistido(novo);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.estado.riscos).toEqual([]);
      expect(resultado.estado.tetoDiario).toBeNull();
      expect(resultado.estado.apelido).toBe('');
    }
  });

  it('aceita os limites válidos: valor mínimo e máximo, apelido com 30 caracteres, teto 1', () => {
    const noLimite = comAlteracao(estado30(), (copia) => {
      copia.riscos = [
        { valor: 1, data: '2026-03-02' },
        { valor: 30, data: '2026-03-02' },
      ];
      copia.tetoDiario = 1;
      copia.apelido = 'a'.repeat(30);
      gamificacaoDe(copia).recordeAnterior = 0;
    });
    expect(validarEstadoPersistido(noLimite).ok).toBe(true);

    const noLimite365 = comAlteracao(estado365(), (copia) => {
      copia.riscos = [
        { valor: 1, data: '2026-01-01' },
        { valor: 365, data: '2026-01-02' },
      ];
    });
    expect(validarEstadoPersistido(noLimite365).ok).toBe(true);
  });

  it('aceita todas as 10 medalhas conhecidas e o recorde anterior 0', () => {
    const todas = comAlteracao(estado30(), (copia) => {
      const gam = gamificacaoDe(copia);
      gam.idsConquistasDesbloqueadas = [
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
      gam.recordeAnterior = 0;
    });
    const resultado = validarEstadoPersistido(todas);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.estado.gamificacao.idsConquistasDesbloqueadas).toHaveLength(10);
    }
  });
});

describe('estrutura, versão e campos desconhecidos', () => {
  it('recusa raiz que não é objeto', () => {
    for (const invalido of [null, undefined, [], 'texto', 42, true]) {
      expect(codigoDe(invalido)).toBe('estrutura-invalida');
    }
  });

  it('recusa versão ausente, inválida ou futura', () => {
    expect(codigoDe(comAlteracao(estado30(), (c) => delete c.versao))).toBe('versao-invalida');
    for (const versao of [0, -1, 1.5, '1', null, Number.NaN]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.versao = versao)))).toBe(
        'versao-invalida',
      );
    }
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.versao = 2)))).toBe('versao-futura');
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.versao = 99)))).toBe('versao-futura');
  });

  it('recusa campo desconhecido no estado, no risco e na gamificação', () => {
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.extra = 1)))).toBe('campo-desconhecido');
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.aplicativo = 'desafio-365')))).toBe(
      'campo-desconhecido',
    );
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          const riscos = c.riscos as Array<Record<string, unknown>>;
          riscos[0]!.extra = true;
        }),
      ),
    ).toBe('risco-invalido');
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          gamificacaoDe(c).extra = 'x';
        }),
      ),
    ).toBe('campo-desconhecido');
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          const aviso = gamificacaoDe(c).ultimoAvisoCongelamento as Record<string, unknown>;
          aviso.extra = 1;
        }),
      ),
    ).toBe('aviso-congelamento-invalido');
  });

  it('recusa campo obrigatório ausente', () => {
    for (const campo of [
      'modo',
      'riscos',
      'dataInicioDesafio',
      'dataFinalDesafio',
      'diasDePagamento',
      'tetoDiario',
      'apelido',
      'gamificacao',
    ]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => delete c[campo]))).not.toBe('');
    }
    expect(codigoDe(comAlteracao(estado30(), (c) => delete c.modo))).toBe('modo-invalido');
    expect(codigoDe(comAlteracao(estado30(), (c) => delete c.riscos))).toBe('riscos-invalidos');
    expect(codigoDe(comAlteracao(estado30(), (c) => delete c.gamificacao))).toBe(
      'gamificacao-invalida',
    );
    for (const campo of [
      'idsConquistasDesbloqueadas',
      'missoesCumpridas',
      'idsMissoesCumpridas',
      'missoesEncerradas',
      'dataInicioMissaoAtual',
      'depositosSobrou',
      'recordeAnterior',
      'ultimoAvisoCongelamento',
    ]) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            delete gamificacaoDe(c)[campo];
          }),
        ),
      ).toBe('gamificacao-invalida');
    }
  });
});

describe('modo, riscos e datas', () => {
  it('recusa modo inválido', () => {
    for (const modo of ['100', 30, 365, '365 ', '', null, undefined]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.modo = modo)))).toBe('modo-invalido');
    }
  });

  it('recusa lista de riscos inválida e item de risco malformado', () => {
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.riscos = 'x')))).toBe('riscos-invalidos');
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.riscos = {})))).toBe('riscos-invalidos');
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.riscos = [1])))).toBe('risco-invalido');
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.riscos = [null])))).toBe('risco-invalido');
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          c.riscos = [{ valor: 5 }];
        }),
      ),
    ).toBe('risco-invalido');
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          c.riscos = [{ data: '2026-03-02' }];
        }),
      ),
    ).toBe('risco-invalido');
  });

  it('recusa valor fora do modo, não inteiro ou de outro tipo', () => {
    for (const valor of [31, 0, -1, 1.5, '5', null, 365]) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            c.riscos = [{ valor, data: '2026-03-02' }];
          }),
        ),
      ).toBe('valor-fora-do-modo');
    }
    for (const valor of [366, 0, 1000]) {
      expect(
        codigoDe(
          comAlteracao(estado365(), (c) => {
            c.riscos = [{ valor, data: '2026-01-01' }];
          }),
        ),
      ).toBe('valor-fora-do-modo');
    }
    // Valor 30 é válido no modo 30 e valor 31 é válido no modo 365.
    expect(
      validarEstadoPersistido(
        comAlteracao(estado30(), (c) => {
          c.riscos = [{ valor: 30, data: '2026-03-02' }];
        }),
      ).ok,
    ).toBe(true);
    expect(
      validarEstadoPersistido(
        comAlteracao(estado365(), (c) => {
          c.riscos = [{ valor: 31, data: '2026-01-01' }];
        }),
      ).ok,
    ).toBe(true);
  });

  it('recusa risco duplicado', () => {
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          c.riscos = [
            { valor: 7, data: '2026-03-02' },
            { valor: 7, data: '2026-03-03' },
          ];
        }),
      ),
    ).toBe('valor-repetido');
  });

  it('recusa data de risco inválida', () => {
    for (const data of ['2026-02-30', '2026-13-01', '02/03/2026', '2026-3-2', '', 20260302, null]) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            c.riscos = [{ valor: 5, data }];
          }),
        ),
      ).toBe('data-invalida');
    }
  });

  it('recusa datas de início e final inválidas e data final antes do início', () => {
    for (const data of ['2026-02-30', '2026-13-01', '01/01/2026', '', null, 20260101]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.dataInicioDesafio = data)))).toBe(
        'data-invalida',
      );
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.dataFinalDesafio = data)))).toBe(
        'data-invalida',
      );
    }
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          c.dataInicioDesafio = '2026-03-02';
          c.dataFinalDesafio = '2026-03-01';
        }),
      ),
    ).toBe('data-final-antes-do-inicio');
    // Mesma data é permitida.
    expect(
      validarEstadoPersistido(
        comAlteracao(estado30(), (c) => {
          c.dataInicioDesafio = '2026-03-02';
          c.dataFinalDesafio = '2026-03-02';
        }),
      ).ok,
    ).toBe(true);
  });

  it('recusa dias de pagamento vazios, em excesso, fora de 1 a 31 ou repetidos', () => {
    for (const dias of [[], [1, 2, 3], '5', 5, null]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.diasDePagamento = dias)))).toBe(
        'dias-de-pagamento-invalidos',
      );
    }
    for (const dias of [[0], [32], [-1], [1.5], ['5'], [1, 0]]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.diasDePagamento = dias)))).toBe(
        'dia-de-pagamento-fora-do-intervalo',
      );
    }
    expect(codigoDe(comAlteracao(estado30(), (c) => (c.diasDePagamento = [5, 5])))).toBe(
      'dia-de-pagamento-repetido',
    );
    for (const dias of [[1], [31], [1, 31], [5, 20]]) {
      expect(validarEstadoPersistido(comAlteracao(estado30(), (c) => (c.diasDePagamento = dias))).ok).toBe(
        true,
      );
    }
  });
});

describe('teto diário, apelido e gamificação', () => {
  it('recusa teto diário inválido e aceita null ou inteiro a partir de 1', () => {
    for (const teto of [0, -1, 1.5, '10', undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.tetoDiario = teto)))).toBe(
        'teto-diario-invalido',
      );
    }
    for (const teto of [null, 1, 20, 365]) {
      expect(validarEstadoPersistido(comAlteracao(estado30(), (c) => (c.tetoDiario = teto))).ok).toBe(
        true,
      );
    }
  });

  it('recusa apelido que não é texto ou passa de 30 caracteres', () => {
    for (const apelido of [null, 123, {}, 'a'.repeat(31), undefined]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.apelido = apelido)))).toBe(
        'apelido-invalido',
      );
    }
    expect(validarEstadoPersistido(comAlteracao(estado30(), (c) => (c.apelido = ''))).ok).toBe(
      true,
    );
    expect(
      validarEstadoPersistido(comAlteracao(estado30(), (c) => (c.apelido = 'a'.repeat(30)))).ok,
    ).toBe(true);
  });

  it('recusa gamificação que não é objeto', () => {
    for (const gam of [null, [], 'x', 1]) {
      expect(codigoDe(comAlteracao(estado30(), (c) => (c.gamificacao = gam)))).toBe(
        'gamificacao-invalida',
      );
    }
  });

  it('recusa medalhas desconhecidas, repetidas ou lista inválida', () => {
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          gamificacaoDe(c).idsConquistasDesbloqueadas = 'primeiro-risco';
        }),
      ),
    ).toBe('conquistas-invalidas');
    for (const item of ['desconhecida', '', 1, null]) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            gamificacaoDe(c).idsConquistasDesbloqueadas = [item];
          }),
        ),
      ).toBe('conquista-desconhecida');
    }
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          gamificacaoDe(c).idsConquistasDesbloqueadas = ['sobrou', 'primeiro-risco', 'sobrou'];
        }),
      ),
    ).toBe('conquista-repetida');
  });

  it('recusa contadores negativos, fracionários ou de outro tipo', () => {
    for (const campo of ['missoesCumpridas', 'missoesEncerradas', 'depositosSobrou', 'recordeAnterior']) {
      for (const valor of [-1, 1.5, '2', null, Number.NaN, Number.POSITIVE_INFINITY]) {
        if (campo === 'recordeAnterior' && valor === null) continue;
        expect(
          codigoDe(
            comAlteracao(estado30(), (c) => {
              gamificacaoDe(c)[campo] = valor;
            }),
          ),
        ).toBe('contador-invalido');
      }
    }
  });

  it('recusa ids de missão inválidos, desconhecidos ou repetidos', () => {
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          gamificacaoDe(c).idsMissoesCumpridas = 'missao-2026-03-02-cinco-valores';
        }),
      ),
    ).toBe('missoes-invalidas');
    for (const id of [
      '',
      'qualquer-coisa',
      'missao-2026-03-02-outro-tipo',
      'missao-2026-02-30-cinco-valores',
      'missao-2026-3-2-cinco-valores',
      'missao-2026-03-02-quatro-dias-extra',
      123,
      null,
    ]) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            gamificacaoDe(c).idsMissoesCumpridas = [id];
          }),
        ),
      ).toBe('missao-id-invalido');
    }
    expect(
      codigoDe(
        comAlteracao(estado30(), (c) => {
          gamificacaoDe(c).idsMissoesCumpridas = [
            'missao-2026-03-02-cinco-valores',
            'missao-2026-03-02-cinco-valores',
          ];
        }),
      ),
    ).toBe('missao-id-repetido');
    // Os três tipos conhecidos são aceitos.
    const resultado = validarEstadoPersistido(
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsMissoesCumpridas = [
          'missao-2026-03-02-cinco-valores',
          'missao-2026-03-09-quatro-dias',
          'missao-2026-03-16-dia-de-pagamento',
        ];
      }),
    );
    expect(resultado.ok).toBe(true);
  });

  it('recusa data de início da missão atual inválida', () => {
    for (const data of ['2026-02-30', '16/03/2026', '', 20260316, undefined]) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            gamificacaoDe(c).dataInicioMissaoAtual = data;
          }),
        ),
      ).toBe('data-invalida');
    }
    expect(
      validarEstadoPersistido(
        comAlteracao(estado30(), (c) => {
          gamificacaoDe(c).dataInicioMissaoAtual = null;
        }),
      ).ok,
    ).toBe(true);
  });

  it('recusa último aviso de congelamento malformado', () => {
    const invalidos: unknown[] = [
      'ontem',
      123,
      {},
      { data: '2026-03-10' },
      { mensagem: 'aviso' },
      { data: '2026-02-30', mensagem: 'aviso' },
      { data: '2026-03-10', mensagem: '' },
      { data: '2026-03-10', mensagem: 123 },
      { data: '2026-03-10', mensagem: 'a'.repeat(301) },
      { data: '2026-03-10', mensagem: 'aviso', extra: 1 },
    ];
    for (const aviso of invalidos) {
      expect(
        codigoDe(
          comAlteracao(estado30(), (c) => {
            gamificacaoDe(c).ultimoAvisoCongelamento = aviso;
          }),
        ),
      ).toBe('aviso-congelamento-invalido');
    }
  });
});

describe('migração segura de nome e arroba', () => {
  it('estado antigo sem nome nem arroba continua válido e entra com os padrões vazios', () => {
    const antigo = comAlteracao(estado30(), (copia) => {
      delete copia.nome;
      delete copia.arroba;
    });
    const resultado = validarEstadoPersistido(antigo);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.estado.nome).toBe('');
    expect(resultado.estado.arroba).toBe('');
    expect(resultado.estado).toEqual({ ...estado30(), nome: '', arroba: '' });
    expect(resultado.estado.riscos).toEqual(estado30().riscos);
    expect(resultado.estado.gamificacao).toEqual(estado30().gamificacao);
  });

  it('aceita nome e arroba nos limites e formatos válidos', () => {
    const valido = comAlteracao(estado30(), (copia) => {
      copia.nome = 'n'.repeat(40);
      copia.arroba = 'joão.silva_1-2';
    });
    const resultado = validarEstadoPersistido(valido);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.estado.arroba).toBe('joão.silva_1-2');

    for (const arroba of ['', 'ana', 'a'.repeat(20), 'ana_1', 'ana-souza', 'ana.souza']) {
      expect(
        validarEstadoPersistido(comAlteracao(estado30(), (copia) => (copia.arroba = arroba)))
          .ok,
      ).toBe(true);
    }
    expect(
      validarEstadoPersistido(comAlteracao(estado30(), (copia) => (copia.nome = ''))).ok,
    ).toBe(true);
  });

  it('recusa nome e arroba com tipo ou formato inválido', () => {
    for (const nome of [null, 123, {}, [], 'n'.repeat(41)]) {
      expect(codigoDe(comAlteracao(estado30(), (copia) => (copia.nome = nome)))).toBe(
        'nome-invalido',
      );
    }
    for (const arroba of [
      null,
      123,
      {},
      [],
      'a'.repeat(21),
      '@ana',
      'ana souza',
      'ana!',
      'ana@casa',
      'ana/souza',
    ]) {
      expect(codigoDe(comAlteracao(estado30(), (copia) => (copia.arroba = arroba)))).toBe(
        'arroba-invalida',
      );
    }
  });
});

describe('pureza e textos de validação', () => {
  it('validar não altera o estado recebido e devolve estruturas independentes', () => {
    const original = congelar(estado30());
    const copia = structuredClone(original);
    const resultado = validarEstadoPersistido(original);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(original).toEqual(copia);
    expect(resultado.estado).toEqual(original);
    expect(resultado.estado).not.toBe(original);
    expect(resultado.estado.gamificacao.ultimoAvisoCongelamento).not.toBe(
      original.gamificacao.ultimoAvisoCongelamento,
    );
    expect(estadoParaJson(resultado.estado)).toEqual(estadoParaJson(original));
  });

  it('todos os motivos de recusa evitam o glossário proibido', () => {
    const invalidos: unknown[] = [
      null,
      comAlteracao(estado30(), (c) => (c.versao = 2)),
      comAlteracao(estado30(), (c) => (c.extra = 1)),
      comAlteracao(estado30(), (c) => (c.modo = '100')),
      comAlteracao(estado30(), (c) => (c.riscos = 'x')),
      comAlteracao(estado30(), (c) => (c.riscos = [1])),
      comAlteracao(estado30(), (c) => (c.riscos = [{ valor: 99, data: '2026-03-02' }])),
      comAlteracao(estado30(), (c) => {
        c.riscos = [
          { valor: 1, data: '2026-03-02' },
          { valor: 1, data: '2026-03-03' },
        ];
      }),
      comAlteracao(estado30(), (c) => (c.riscos = [{ valor: 1, data: '2026-02-30' }])),
      comAlteracao(estado30(), (c) => (c.dataFinalDesafio = '2020-01-01')),
      comAlteracao(estado30(), (c) => (c.diasDePagamento = [])),
      comAlteracao(estado30(), (c) => (c.diasDePagamento = [32])),
      comAlteracao(estado30(), (c) => (c.diasDePagamento = [5, 5])),
      comAlteracao(estado30(), (c) => (c.tetoDiario = 0)),
      comAlteracao(estado30(), (c) => (c.apelido = 1)),
      comAlteracao(estado30(), (c) => (c.gamificacao = null)),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsConquistasDesbloqueadas = 'x';
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsConquistasDesbloqueadas = ['outra'];
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsConquistasDesbloqueadas = ['sobrou', 'sobrou'];
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).missoesCumpridas = -1;
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsMissoesCumpridas = 'x';
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsMissoesCumpridas = ['x'];
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).idsMissoesCumpridas = [
          'missao-2026-03-02-cinco-valores',
          'missao-2026-03-02-cinco-valores',
        ];
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).dataInicioMissaoAtual = 'x';
      }),
      comAlteracao(estado30(), (c) => {
        gamificacaoDe(c).ultimoAvisoCongelamento = 'x';
      }),
    ];
    const motivos = new Set<string>();
    for (const invalido of invalidos) {
      const resultado = validarEstadoPersistido(invalido);
      expect(resultado.ok).toBe(false);
      if (!resultado.ok) {
        expect(resultado.motivo.length).toBeGreaterThan(0);
        expect(resultado.motivo).not.toMatch(PALAVRAS_PROIBIDAS);
        motivos.add(resultado.codigo);
      }
    }
    expect(motivos.size).toBeGreaterThanOrEqual(20);
  });
});
