import { describe, expect, it } from 'vitest';
import type { EstadoPersistido, GamificacaoPersistida } from '../state/state';
import {
  MENSAGENS_COMPARTILHAMENTO,
  RODAPE_COMPARTILHAMENTO,
  montarDadosCompartilhamento,
  quebrarTexto,
  textosDoCompartilhamento,
} from './compartilhar';
import {
  ALTURA_IMAGEM_COMPARTILHAMENTO,
  LARGURA_IMAGEM_COMPARTILHAMENTO,
  PALETA_COMPARTILHAMENTO,
} from './compartilharImagem';

const HOJE = '2026-03-10';

const PALAVRAS_PROIBIDAS =
  /\bfalh|\berr|\batras|\bperd|\bzer(?!o\b)|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

function criarGamificacao(
  sobrescritas: Partial<GamificacaoPersistida> = {},
): GamificacaoPersistida {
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

function estado30ComProgresso(): EstadoPersistido {
  return criarEstado({
    modo: '30',
    apelido: 'Ana',
    riscos: [
      { valor: 2, data: '2026-03-08' },
      { valor: 5, data: '2026-03-09' },
      { valor: 20, data: '2026-03-10' },
      { valor: 30, data: '2026-03-10' },
    ],
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco', 'tres-dias'],
      recordeAnterior: 3,
    },
  });
}

function estado365ComMedalhaEmReais(): EstadoPersistido {
  return criarEstado({
    modo: '365',
    apelido: 'Lê',
    dataInicioDesafio: '2026-01-01',
    dataFinalDesafio: '2026-12-31',
    diasDePagamento: [20],
    riscos: [
      { valor: 1, data: '2026-03-09' },
      { valor: 10, data: '2026-03-09' },
      { valor: 100, data: '2026-03-10' },
      { valor: 365, data: '2026-03-10' },
    ],
    gamificacao: {
      idsConquistasDesbloqueadas: ['primeiro-risco', 'primeiro-cem-reais'],
      recordeAnterior: 2,
    },
  });
}

describe('dados da imagem de compartilhar — Desafio 30', () => {
  const estado = estado30ComProgresso();
  const dados = montarDadosCompartilhamento(estado, HOJE);

  it('resume porcentagem, contagem, valor guardado, sequência, nível e medalha reais', () => {
    expect(dados.modo).toBe('30');
    expect(dados.nomeModo).toBe('Desafio 30');
    expect(dados.percentual).toBe(12.3);
    expect(dados.percentualTexto).toBe('12,3%');
    expect(dados.contagemTexto).toBe('4 de 30 valores');
    expect(dados.valorGuardado).toBe('R$ 57 guardados');
    expect(dados.sequencia).toEqual({
      rotulo: 'Sequência',
      valor: '3',
      unidade: 'dias seguidos',
      detalhe: 'Recorde: 3 dias',
    });
    expect(dados.nivel).toEqual({
      rotulo: 'Nível',
      valor: '3',
      unidade: 'de 10',
      detalhe: 'Faltam 2 valores para o nível 4.',
    });
    expect(dados.medalha).toEqual({
      rotulo: 'Medalha mais recente',
      nome: 'Três dias',
      detalhe: 'Três dias seguidos com um risco. A sequência ganhou corpo.',
    });
    expect(dados.rodape).toBe(RODAPE_COMPARTILHAMENTO);
  });

  it('mostra a grade completa do modo com as células riscadas e os números', () => {
    expect(dados.grade.colunas).toBe(10);
    expect(dados.grade.linhas).toBe(3);
    expect(dados.grade.mostrarNumeros).toBe(true);
    expect(dados.grade.celulas).toHaveLength(30);
    expect(dados.grade.celulas.filter((celula) => celula.riscado).map((celula) => celula.valor))
      .toEqual([2, 5, 20, 30]);
    expect(dados.grade.celulas[0]).toEqual({ valor: 1, riscado: false });
  });

  it('mostra o apelido só quando informado; vazio ou só espaços não impede gerar', () => {
    expect(dados.apelido).toBe('Ana');
    expect(dados.sobretitulo).toBe('Progresso de');
    expect(dados.titulo).toBe('Ana');

    const semApelido = montarDadosCompartilhamento(criarEstado({ apelido: '' }), HOJE);
    expect(semApelido.apelido).toBeNull();
    expect(semApelido.sobretitulo).toBeNull();
    expect(semApelido.titulo).toBe('Meu progresso');
    expect(textosDoCompartilhamento(semApelido).join(' ')).not.toContain('Progresso de');

    const soEspacos = montarDadosCompartilhamento(criarEstado({ apelido: '   ' }), HOJE);
    expect(soEspacos.apelido).toBeNull();
    expect(soEspacos.titulo).toBe('Meu progresso');

    const comEspacos = montarDadosCompartilhamento(criarEstado({ apelido: '  Bia  ' }), HOJE);
    expect(comEspacos.apelido).toBe('Bia');
    expect(comEspacos.titulo).toBe('Bia');
  });

  it('esconder reais tira o valor guardado e os números da grade sem tirar o resto', () => {
    const oculto = montarDadosCompartilhamento(estado, HOJE, {
      esconderValorGuardado: true,
    });
    expect(oculto.valorGuardado).toBeNull();
    expect(oculto.grade.mostrarNumeros).toBe(false);
    expect(oculto.grade.celulas).toEqual(dados.grade.celulas);
    expect(oculto.percentualTexto).toBe(dados.percentualTexto);
    expect(oculto.contagemTexto).toBe(dados.contagemTexto);
    expect(oculto.sequencia).toEqual(dados.sequencia);
    expect(oculto.nivel).toEqual(dados.nivel);
    expect(oculto.medalha).toEqual(dados.medalha);
    expect(oculto.apelido).toBe('Ana');

    const textos = textosDoCompartilhamento(oculto).join(' \n ');
    expect(textos).not.toMatch(/R\$/);
    expect(textos).not.toMatch(/\breais?\b/i);
    expect(textos).not.toContain('57');
  });

  it('sem medalha ainda, mostra a próxima conquista sem cobrança', () => {
    const vazio = montarDadosCompartilhamento(criarEstado({ apelido: '' }), HOJE);
    expect(vazio.percentualTexto).toBe('0%');
    expect(vazio.valorGuardado).toBe('R$ 0 guardados');
    expect(vazio.grade.celulas.every((celula) => !celula.riscado)).toBe(true);
    expect(vazio.sequencia).toEqual({
      rotulo: 'Sequência',
      valor: '0',
      unidade: 'dias seguidos',
      detalhe: 'Recorde: 0 dias',
    });
    expect(vazio.nivel.detalhe).toBe('Faltam 2 valores para o nível 2.');
    expect(vazio.medalha).toEqual({
      rotulo: 'Próxima medalha',
      nome: 'Primeiro risco',
      detalhe: '0 de 1 valor · Falta 1 valor.',
    });
    expect(vazio.medalha.detalhe).not.toMatch(PALAVRAS_PROIBIDAS);
  });
});

describe('dados da imagem de compartilhar — Desafio 365', () => {
  const estado = estado365ComMedalhaEmReais();

  it('usa os números do modo 365 e a grade compacta de 31 colunas', () => {
    const dados = montarDadosCompartilhamento(estado, HOJE);
    expect(dados.modo).toBe('365');
    expect(dados.nomeModo).toBe('Desafio 365');
    expect(dados.apelido).toBe('Lê');
    expect(dados.sobretitulo).toBe('Progresso de');
    expect(dados.titulo).toBe('Lê');
    expect(dados.percentual).toBe(0.7);
    expect(dados.percentualTexto).toBe('0,7%');
    expect(dados.contagemTexto).toBe('4 de 365 valores');
    expect(dados.valorGuardado).toBe('R$ 476 guardados');
    expect(dados.sequencia).toEqual({
      rotulo: 'Sequência',
      valor: '2',
      unidade: 'dias seguidos',
      detalhe: 'Recorde: 2 dias',
    });
    expect(dados.nivel).toEqual({
      rotulo: 'Nível',
      valor: '1',
      unidade: 'de 10',
      detalhe: 'Faltam 15 valores para o nível 2.',
    });
    expect(dados.medalha).toEqual({
      rotulo: 'Medalha mais recente',
      nome: 'Primeiro R$ 100',
      detalhe: 'R$ 100 guardados. O primeiro marco em dinheiro chegou.',
    });
    expect(dados.grade.colunas).toBe(31);
    expect(dados.grade.linhas).toBe(12);
    expect(dados.grade.mostrarNumeros).toBe(false);
    expect(dados.grade.celulas).toHaveLength(365);
    expect(dados.grade.celulas.filter((celula) => celula.riscado).map((celula) => celula.valor))
      .toEqual([1, 10, 100, 365]);
  });

  it('aceita apelido vazio no modo 365 sem impedir a geração', () => {
    const dados = montarDadosCompartilhamento({ ...estado, apelido: '' }, HOJE);
    expect(dados.apelido).toBeNull();
    expect(dados.sobretitulo).toBeNull();
    expect(dados.titulo).toBe('Meu progresso');
    expect(dados.percentualTexto).toBe('0,7%');
    expect(dados.medalha.nome).toBe('Primeiro R$ 100');
  });

  it('esconder reais troca a medalha em reais por texto neutro e não vaza R$', () => {
    const dados = montarDadosCompartilhamento(estado, HOJE);
    const oculto = montarDadosCompartilhamento(estado, HOJE, {
      esconderValorGuardado: true,
    });
    expect(oculto.valorGuardado).toBeNull();
    expect(oculto.percentualTexto).toBe(dados.percentualTexto);
    expect(oculto.contagemTexto).toBe(dados.contagemTexto);
    expect(oculto.sequencia).toEqual(dados.sequencia);
    expect(oculto.nivel).toEqual(dados.nivel);
    expect(oculto.medalha).toEqual({
      rotulo: 'Medalha mais recente',
      nome: 'Primeiro marco em dinheiro',
      detalhe: 'O primeiro marco em dinheiro chegou.',
    });
    expect(oculto.grade.celulas).toEqual(dados.grade.celulas);

    const textos = textosDoCompartilhamento(oculto).join(' \n ');
    expect(textos).not.toMatch(/R\$/);
    expect(textos).not.toMatch(/\breais?\b/i);
    expect(textos).not.toContain('100');
    expect(textos).not.toContain('476');
  });
});

describe('tom, glossário e imagem vertical', () => {
  it('todos os textos da tela e da imagem evitam o glossário proibido', () => {
    const estados = [
      criarEstado({}),
      estado30ComProgresso(),
      estado365ComMedalhaEmReais(),
      criarEstado({ apelido: 'Bia', riscos: [{ valor: 1, data: HOJE }] }),
    ];
    const textos = [
      ...Object.values(MENSAGENS_COMPARTILHAMENTO),
      RODAPE_COMPARTILHAMENTO,
      ...estados.flatMap((estado) =>
        [false, true].flatMap((esconder) =>
          textosDoCompartilhamento(
            montarDadosCompartilhamento(estado, HOJE, { esconderValorGuardado: esconder }),
          ),
        ),
      ),
    ];
    for (const texto of textos) {
      expect(texto).not.toMatch(PALAVRAS_PROIBIDAS);
    }
  });

  it('quebrarTexto respeita a largura, preserva as palavras e não corta texto', () => {
    const medir = (linha: string): number => linha.length;
    expect(quebrarTexto('', 10, medir)).toEqual([]);
    expect(quebrarTexto('  oi  ', 10, medir)).toEqual(['oi']);
    expect(quebrarTexto('Três dias seguidos com um risco', 12, medir)).toEqual([
      'Três dias',
      'seguidos com',
      'um risco',
    ]);
    expect(quebrarTexto('palavraenorme', 5, medir)).toEqual(['palavraenorme']);

    const texto =
      'Um depósito feito em dia de sobrou. O maior valor livre foi para a grade.';
    const linhas = quebrarTexto(texto, 22, medir);
    expect(linhas.join(' ')).toBe(texto);
    for (const linha of linhas) {
      expect(linha.length).toBeLessThanOrEqual(22);
    }
  });

  it('define imagem vertical 9:16 e mantém a paleta calma do projeto', () => {
    expect(LARGURA_IMAGEM_COMPARTILHAMENTO).toBe(1080);
    expect(ALTURA_IMAGEM_COMPARTILHAMENTO).toBe(1920);
    expect(ALTURA_IMAGEM_COMPARTILHAMENTO / LARGURA_IMAGEM_COMPARTILHAMENTO).toBeCloseTo(
      16 / 9,
      5,
    );
    expect(PALETA_COMPARTILHAMENTO).toMatchObject({
      fundo: '#f7f5ef',
      superficie: '#ffffff',
      menta: '#edf6f1',
      areia: '#f4efe3',
      texto: '#1c1b18',
      textoSuave: '#5b574e',
      marca: '#0e7c5a',
      marcaEscura: '#0a5c43',
      ouro: '#e8a317',
    });
  });
});
