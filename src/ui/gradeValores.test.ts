import { describe, expect, it } from 'vitest';
import { criarGamificacaoInicial } from '../state/state';
import type { EstadoPersistido, GamificacaoPersistida } from '../state/state';
import { CHAVE_ESTADO, carregarEstado } from '../state/persistence';
import type { ArmazenamentoLocal } from '../state/persistence';
import { calcularProgresso } from '../domain/progress';
import { sugerirValorHoje } from '../domain/suggestion';
import {
  FILTROS_GRADE,
  abrirFolha,
  aplicarAcaoNaCena,
  cenaGradeInicial,
  confirmarRisco,
  despacharAcaoNaGrade,
  desfazerRisco,
  montarGrade,
  rotuloCelula,
} from './gradeValores';

const PALAVRAS_PROIBIDAS =
  /\bfalh|\berr|\batras|\bperd|\bzer(?!o\b)|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

interface ArmazenamentoFake {
  readonly armazenamento: ArmazenamentoLocal;
  readonly dados: Map<string, string>;
  readonly contagem: { readonly gravacoes: number };
}

function criarArmazenamento(inicial: Record<string, string> = {}): ArmazenamentoFake {
  const dados = new Map(Object.entries(inicial));
  const contagem = { gravacoes: 0 };
  const armazenamento: ArmazenamentoLocal = {
    getItem(chave) {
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
    dataInicioDesafio: '2026-03-02',
    dataFinalDesafio: '2026-03-31',
    diasDePagamento: [10],
    tetoDiario: null,
    apelido: '',
    ...resto,
    gamificacao: { ...criarGamificacaoInicial(), ...gamificacao },
  };
}

const HOJE = '2026-03-10';
const ONTEM = '2026-03-09';
const ANTES = '2026-03-08';

describe('montagem da grade nos dois modos', () => {
  it('Desafio 30: todas as 30 células, livre, riscada e sugerida, sem duplicar valor', () => {
    const estado = criarEstado({
      riscos: [
        { valor: 5, data: ONTEM },
        { valor: 12, data: HOJE },
      ],
    });
    const grade = montarGrade(estado, HOJE);

    expect(grade.modo).toBe('30');
    expect(grade.quantidadeTotal).toBe(30);
    expect(grade.celulas).toHaveLength(30);
    expect(grade.celulas.map((celula) => celula.valor)).toEqual(
      Array.from({ length: 30 }, (_, indice) => indice + 1),
    );
    expect(new Set(grade.celulas.map((celula) => celula.valor)).size).toBe(30);

    const riscadas = grade.celulas.filter((celula) => celula.estado === 'riscado');
    const sugeridas = grade.celulas.filter((celula) => celula.estado === 'sugerido');
    const livres = grade.celulas.filter((celula) => celula.estado === 'livre');

    expect(riscadas.map((celula) => celula.valor)).toEqual([5, 12]);
    expect(riscadas[0]).toMatchObject({ dataRisco: ONTEM, podeDesmarcar: false });
    expect(riscadas[1]).toMatchObject({ dataRisco: HOJE, podeDesmarcar: true });
    expect(sugeridas.map((celula) => celula.valor)).toEqual([30]);
    expect(sugeridas[0]).toMatchObject({ dataRisco: null, podeDesmarcar: false });
    expect(livres).toHaveLength(27);
    expect(livres.every((celula) => celula.dataRisco === null && !celula.podeDesmarcar)).toBe(true);
    expect(grade.sugestao?.valor).toBe(30);
    expect(grade.sugestaoIndisponivel).toBe(false);
  });

  it('Desafio 365: todas as 365 células e a sugestão do dia com sinal normal', () => {
    const estado = criarEstado({
      modo: '365',
      dataFinalDesafio: '2027-03-01',
    });
    const grade = montarGrade(estado, HOJE);

    expect(grade.modo).toBe('365');
    expect(grade.quantidadeTotal).toBe(365);
    expect(grade.celulas).toHaveLength(365);
    expect(grade.celulas[0]?.valor).toBe(1);
    expect(grade.celulas.at(-1)?.valor).toBe(365);
    expect(grade.celulas.filter((celula) => celula.estado === 'sugerido')).toEqual([
      { valor: 365, estado: 'sugerido', dataRisco: null, podeDesmarcar: false },
    ]);
    expect(grade.celulas.filter((celula) => celula.estado === 'riscado')).toHaveLength(0);
    expect(grade.celulas.filter((celula) => celula.estado === 'livre')).toHaveLength(364);
    expect(grade.sugestao).toEqual(
      sugerirValorHoje({ estado, hoje: HOJE, diasDePagamento: estado.diasDePagamento, sinal: 'normal' })
        .ok
        ? sugerirValorHoje({
            estado,
            hoje: HOJE,
            diasDePagamento: estado.diasDePagamento,
            sinal: 'normal',
          }).sugestao
        : null,
    );
  });

  it('a sugestão nunca duplica um valor já riscado: ela passa para o próximo livre', () => {
    const estado = criarEstado({
      riscos: [{ valor: 30, data: HOJE }],
    });
    const grade = montarGrade(estado, HOJE);

    expect(grade.celulas).toHaveLength(30);
    expect(grade.celulas.find((celula) => celula.valor === 30)).toMatchObject({
      estado: 'riscado',
      dataRisco: HOJE,
      podeDesmarcar: true,
    });
    expect(grade.celulas.filter((celula) => celula.estado === 'sugerido')).toEqual([
      { valor: 29, estado: 'sugerido', dataRisco: null, podeDesmarcar: false },
    ]);
    expect(grade.celulas.filter((celula) => celula.valor === 29)).toHaveLength(1);
  });

  it('grade completa fica sem sugestão e sem células livres', () => {
    const riscos = Array.from({ length: 30 }, (_, indice) => ({
      valor: indice + 1,
      data: HOJE,
    }));
    const grade = montarGrade(criarEstado({ riscos }), HOJE);

    expect(grade.celulas).toHaveLength(30);
    expect(grade.sugestao).toBeNull();
    expect(grade.sugestaoIndisponivel).toBe(false);
    expect(grade.celulas.every((celula) => celula.estado === 'riscado')).toBe(true);
    expect(grade.quantidadeLivres).toBe(0);
  });

  it('rótulo acessível descreve valor e estado sem depender de cor', () => {
    const estado = criarEstado({
      riscos: [{ valor: 5, data: ONTEM }],
    });
    const grade = montarGrade(estado, HOJE);
    const livre = grade.celulas.find((celula) => celula.valor === 2);
    const riscada = grade.celulas.find((celula) => celula.valor === 5);
    const sugerida = grade.celulas.find((celula) => celula.estado === 'sugerido');

    expect(livre && rotuloCelula(livre)).toBe('R$ 2, livre');
    expect(riscada && rotuloCelula(riscada)).toBe('R$ 5, riscado em 09/03/2026');
    expect(sugerida && rotuloCelula(sugerida)).toContain('sugestão de hoje');
  });
});

describe('filtros rápidos da grade', () => {
  const estado = criarEstado({
    riscos: [
      { valor: 2, data: ONTEM },
      { valor: 10, data: HOJE },
      { valor: 29, data: ANTES },
    ],
  });

  it('oferece todos, menores livres e maiores livres com estado visível', () => {
    expect(FILTROS_GRADE).toEqual([
      { id: 'todos', rotulo: 'Todos' },
      { id: 'menores-livres', rotulo: 'Menores livres' },
      { id: 'maiores-livres', rotulo: 'Maiores livres' },
    ]);

    const todos = montarGrade(estado, HOJE, 'todos');
    const menores = montarGrade(estado, HOJE, 'menores-livres');
    const maiores = montarGrade(estado, HOJE, 'maiores-livres');

    expect(todos.filtro).toBe('todos');
    expect(todos.celulas).toHaveLength(30);
    expect(todos.descricaoFiltro).toBe('Mostrando todos os 30 valores.');

    expect(menores.filtro).toBe('menores-livres');
    expect(menores.celulas.map((celula) => celula.valor)).toEqual(
      [1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15],
    );
    expect(menores.celulas.every((celula) => celula.estado === 'livre')).toBe(true);
    expect(menores.descricaoFiltro).toBe(
      'Mostrando 13 valores livres menores, de R$ 1 a R$ 15.',
    );

    expect(maiores.filtro).toBe('maiores-livres');
    expect(maiores.celulas.map((celula) => celula.valor)).toEqual([
      16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 30,
    ]);
    expect(maiores.celulas.some((celula) => celula.estado === 'riscado')).toBe(false);
    expect(maiores.celulas.find((celula) => celula.estado === 'sugerido')?.valor).toBe(30);
    expect(maiores.descricaoFiltro).toBe(
      'Mostrando 14 valores livres maiores, de R$ 16 a R$ 30.',
    );
  });

  it('filtrar não altera o estado nem o progresso', () => {
    const copia = structuredClone(estado);
    const progressoAntes = calcularProgresso(estado);

    montarGrade(estado, HOJE, 'menores-livres');
    montarGrade(estado, HOJE, 'maiores-livres');
    montarGrade(estado, HOJE, 'todos');

    expect(estado).toEqual(copia);
    expect(calcularProgresso(estado)).toEqual(progressoAntes);
    expect(estado.riscos).toEqual(copia.riscos);
  });

  it('filtro sem valores livres explica o fato com gentileza e sem culpa', () => {
    const riscosMenores = Array.from({ length: 15 }, (_, indice) => ({
      valor: indice + 1,
      data: HOJE,
    }));
    const grade = montarGrade(criarEstado({ riscos: riscosMenores }), HOJE, 'menores-livres');

    expect(grade.celulas).toEqual([]);
    expect(grade.descricaoFiltro).toBe(
      'Os valores menores deste filtro, de R$ 1 a R$ 15, já estão riscados.',
    );
    expect(grade.descricaoFiltro).not.toMatch(PALAVRAS_PROIBIDAS);
  });
});

describe('bottom sheet: confirmação, cancelamento e desmarcação', () => {
  it('tocar em valor livre mostra valor e o que acontece, sem alterar nada ainda', () => {
    const estado = criarEstado({ riscos: [{ valor: 5, data: ONTEM }] });
    const cena = cenaGradeInicial(estado);
    const resultado = aplicarAcaoNaCena(cena, { tipo: 'abrir', valor: 12, hoje: HOJE });

    expect(resultado.gravacaoNecessaria).toBe(false);
    expect(resultado.cena.estado).toBe(estado);
    expect(resultado.cena.folha).toEqual({
      valor: 12,
      tipo: 'confirmar-risco',
      titulo: 'Riscar este valor?',
      mensagem:
        'Isso registra R$ 12 no seu progresso de hoje. Você pode desfazer no mesmo dia.',
      nota: 'O depósito você faz na sua conta ou cofrinho.',
      dataRisco: null,
      rotuloConfirmar: 'Riscar R$ 12',
      rotuloCancelar: 'Cancelar',
    });

    expect(abrirFolha(estado, HOJE, 31)).toBeNull();
  });

  it('cancelar fecha a folha sem mudar riscos, progresso nem armazenamento', () => {
    const estado = criarEstado({ riscos: [{ valor: 5, data: ONTEM }] });
    const copia = structuredClone(estado);
    const { armazenamento, contagem } = criarArmazenamento();
    const cena = cenaGradeInicial(estado);

    const aberta = despacharAcaoNaGrade(armazenamento, cena, {
      tipo: 'abrir',
      valor: 12,
      hoje: HOJE,
    });
    expect(aberta.cena.folha?.tipo).toBe('confirmar-risco');
    expect(aberta.gravacao).toBeNull();

    const cancelada = despacharAcaoNaGrade(armazenamento, aberta.cena, { tipo: 'cancelar' });
    expect(cancelada.cena.folha).toBeNull();
    expect(cancelada.cena.estado).toBe(estado);
    expect(cancelada.gravacao).toBeNull();
    expect(contagem.gravacoes).toBe(0);
    expect(cancelada.cena.estado).toEqual(copia);
    expect(calcularProgresso(cancelada.cena.estado)).toEqual(calcularProgresso(copia));
  });

  it('confirmar risca pela lógica aprovada, persiste e atualiza o progresso sem recarregar', () => {
    const estado = criarEstado({ riscos: [{ valor: 5, data: ONTEM }] });
    const { armazenamento, contagem } = criarArmazenamento();
    const cena = cenaGradeInicial(estado);
    const aberta = aplicarAcaoNaCena(cena, { tipo: 'abrir', valor: 12, hoje: HOJE });
    const confirmada = despacharAcaoNaGrade(armazenamento, aberta.cena, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(confirmada.cena.folha).toBeNull();
    expect(confirmada.gravacao?.ok).toBe(true);
    expect(confirmada.cena.aviso).toEqual({
      tipo: 'sucesso',
      texto: 'R$ 12 guardados. 2 de 30.',
    });
    expect(confirmada.cena.estado.riscos).toEqual([
      { valor: 5, data: ONTEM },
      { valor: 12, data: HOJE },
    ]);
    expect(calcularProgresso(confirmada.cena.estado)).toMatchObject({
      guardado: 17,
      quantidadeRiscada: 2,
      percentual: 3.7,
    });
    expect(contagem.gravacoes).toBe(1);

    const lido = carregarEstado(armazenamento);
    expect(lido.situacao).toBe('ok');
    if (lido.situacao === 'ok') {
      expect(lido.estado.riscos).toEqual(confirmada.cena.estado.riscos);
    }

    const gradeAtualizada = montarGrade(confirmada.cena.estado, HOJE);
    expect(gradeAtualizada.celulas.find((celula) => celula.valor === 12)).toMatchObject({
      estado: 'riscado',
      dataRisco: HOJE,
      podeDesmarcar: true,
    });
    expect(gradeAtualizada.quantidadeLivres).toBe(28);
  });

  it('tocar em valor riscado hoje mostra a data e oferece desfazer', () => {
    const estado = criarEstado({ riscos: [{ valor: 12, data: HOJE }] });
    const folha = abrirFolha(estado, HOJE, 12);

    expect(folha).toMatchObject({
      valor: 12,
      tipo: 'riscado-hoje',
      dataRisco: HOJE,
      rotuloConfirmar: 'Desfazer esse risco',
      rotuloCancelar: 'Manter guardado',
    });
    expect(folha?.mensagem).toContain('10/03/2026');
  });

  it('desfazer só funciona para valor riscado hoje e persiste a volta para livre', () => {
    const estado = criarEstado({ riscos: [{ valor: 12, data: HOJE }] });
    const { armazenamento, contagem } = criarArmazenamento();
    const cena = cenaGradeInicial(estado);
    const aberta = aplicarAcaoNaCena(cena, { tipo: 'abrir', valor: 12, hoje: HOJE });
    const desfeita = despacharAcaoNaGrade(armazenamento, aberta.cena, {
      tipo: 'desfazer',
      hoje: HOJE,
    });

    expect(desfeita.gravacao?.ok).toBe(true);
    expect(desfeita.cena.estado.riscos).toEqual([]);
    expect(desfeita.cena.aviso).toEqual({
      tipo: 'sucesso',
      texto: 'R$ 12 voltou a ficar livre. 0 de 30.',
    });
    expect(calcularProgresso(desfeita.cena.estado)).toMatchObject({
      guardado: 0,
      quantidadeRiscada: 0,
    });
    expect(contagem.gravacoes).toBe(1);
  });

  it('valor riscado em dia anterior explica com gentileza e recusa desfazer', () => {
    const estado = criarEstado({ riscos: [{ valor: 5, data: ONTEM }] });
    const folha = abrirFolha(estado, HOJE, 5);

    expect(folha).toEqual({
      valor: 5,
      tipo: 'riscado-antes',
      titulo: 'Valor guardado',
      mensagem:
        'Riscado em 09/03/2026. Só dá para desfazer um risco no mesmo dia. Este continua guardado.',
      nota: null,
      dataRisco: ONTEM,
      rotuloConfirmar: null,
      rotuloCancelar: 'Fechar',
    });
    expect(folha?.mensagem).not.toMatch(PALAVRAS_PROIBIDAS);

    const tentativa = desfazerRisco(estado, 5, HOJE);
    expect(tentativa).toEqual({
      ok: false,
      estado,
      motivo: 'desmarcacao-dia-anterior',
      mensagem: 'Só dá para desfazer um risco no mesmo dia. Este continua guardado.',
    });
    expect(tentativa.estado).toBe(estado);
    expect(tentativa.estado.riscos).toEqual([{ valor: 5, data: ONTEM }]);

    const cena = cenaGradeInicial(estado);
    const aberta = aplicarAcaoNaCena(cena, { tipo: 'abrir', valor: 5, hoje: HOJE });
    const tentativaPelaCena = aplicarAcaoNaCena(aberta.cena, { tipo: 'desfazer', hoje: HOJE });
    expect(tentativaPelaCena.gravacaoNecessaria).toBe(false);
    expect(tentativaPelaCena.cena.estado).toBe(estado);
    expect(tentativaPelaCena.cena.estado.riscos).toEqual([{ valor: 5, data: ONTEM }]);
  });

  it('confirmar valor já riscado é recusado pela lógica da issue #3', () => {
    const estado = criarEstado({ riscos: [{ valor: 12, data: ONTEM }] });
    const resultado = confirmarRisco(estado, 12, HOJE);
    expect(resultado).toMatchObject({
      ok: false,
      motivo: 'valor-ja-riscado',
      mensagem: 'Esse valor já está riscado na grade.',
    });
    expect(resultado.estado).toBe(estado);
  });

  it('se a gravação recusar, os dados em tela continuam como estavam e aparece aviso gentil', () => {
    const estado = criarEstado({ riscos: [{ valor: 5, data: ONTEM }] });
    const copia = structuredClone(estado);
    const armazenamento = armazenamentoQueRecusa();
    const cena = cenaGradeInicial(estado);
    const aberta = aplicarAcaoNaCena(cena, { tipo: 'abrir', valor: 12, hoje: HOJE });
    const resultado = despacharAcaoNaGrade(armazenamento, aberta.cena, {
      tipo: 'confirmar',
      hoje: HOJE,
    });

    expect(resultado.gravacao?.ok).toBe(false);
    expect(resultado.cena.folha).toBeNull();
    expect(resultado.cena.estado).toBe(estado);
    expect(resultado.cena.estado.riscos).toEqual([{ valor: 5, data: ONTEM }]);
    expect(resultado.cena.estado).toEqual(copia);
    expect(resultado.cena.aviso?.tipo).toBe('atencao');
    expect(resultado.cena.aviso?.texto).toBe(
      'Não conseguimos salvar neste navegador. Seus dados continuam como estavam.',
    );
  });

  it('salvar a confirmação usa a chave e o formato validado da issue #9', () => {
    const estado = criarEstado();
    const { armazenamento, dados } = criarArmazenamento({
      [CHAVE_ESTADO]: JSON.stringify(estado),
    });
    const confirmada = despacharAcaoNaGrade(
      armazenamento,
      aplicarAcaoNaCena(cenaGradeInicial(estado), {
        tipo: 'abrir',
        valor: 7,
        hoje: HOJE,
      }).cena,
      { tipo: 'confirmar', hoje: HOJE },
    );

    expect(confirmada.gravacao).toEqual({ ok: true });
    const salvo = JSON.parse(dados.get(CHAVE_ESTADO) ?? '') as {
      riscos: Array<{ valor: number; data: string }>;
    };
    expect(salvo.riscos).toEqual([{ valor: 7, data: HOJE }]);
  });
});

describe('textos da grade no tom do README', () => {
  it('nenhuma mensagem ou descrição usa palavra do glossário proibido', () => {
    const estado = criarEstado({
      riscos: [
        { valor: 5, data: ONTEM },
        { valor: 12, data: HOJE },
        { valor: 20, data: HOJE },
      ],
    });
    const estadoCompleto = criarEstado({
      riscos: Array.from({ length: 30 }, (_, indice) => ({
        valor: indice + 1,
        data: HOJE,
      })),
    });

    const textos = [
      ...FILTROS_GRADE.map((opcao) => opcao.rotulo),
      montarGrade(estado, HOJE, 'todos').descricaoFiltro,
      montarGrade(estado, HOJE, 'menores-livres').descricaoFiltro,
      montarGrade(estado, HOJE, 'maiores-livres').descricaoFiltro,
      montarGrade(estadoCompleto, HOJE, 'menores-livres').descricaoFiltro,
      abrirFolha(estado, HOJE, 3)?.titulo ?? '',
      abrirFolha(estado, HOJE, 3)?.mensagem ?? '',
      abrirFolha(estado, HOJE, 3)?.nota ?? '',
      abrirFolha(estado, HOJE, 3)?.rotuloConfirmar ?? '',
      abrirFolha(estado, HOJE, 3)?.rotuloCancelar ?? '',
      abrirFolha(estado, HOJE, 12)?.titulo ?? '',
      abrirFolha(estado, HOJE, 12)?.mensagem ?? '',
      abrirFolha(estado, HOJE, 5)?.titulo ?? '',
      abrirFolha(estado, HOJE, 5)?.mensagem ?? '',
      abrirFolha(estado, HOJE, 5)?.rotuloCancelar ?? '',
      confirmarRisco(estado, 8, HOJE).ok ? confirmarRisco(estado, 8, HOJE).mensagem : '',
      desfazerRisco(estado, 12, HOJE).ok ? desfazerRisco(estado, 12, HOJE).mensagem : '',
      desfazerRisco(estado, 5, HOJE).ok ? '' : desfazerRisco(estado, 5, HOJE).mensagem,
    ];

    for (const texto of textos) {
      expect(texto.length).toBeGreaterThan(0);
      expect(texto).not.toMatch(PALAVRAS_PROIBIDAS);
    }
  });
});
