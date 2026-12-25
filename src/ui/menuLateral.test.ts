import { describe, expect, it } from 'vitest';
import type { EstadoPersistido, GamificacaoPersistida } from '../state/state';
import {
  INICIAIS_PERFIL_PADRAO,
  NOME_PERFIL_PADRAO,
  ROTULOS_MENU,
  montarMenuLateral,
  montarPerfil,
} from './menuLateral';
import { montarResumo } from './resumoProgresso';
import type { ResumoProgresso } from './resumoProgresso';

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
    nome: '',
    apelido: '',
    arroba: '',
    ...resto,
    gamificacao: {
      idsConquistasDesbloqueadas: [],
      missoesCumpridas: 0,
      idsMissoesCumpridas: [],
      missoesEncerradas: 0,
      dataInicioMissaoAtual: '2026-03-02',
      depositosSobrou: 0,
      recordeAnterior: 2,
      ultimoAvisoCongelamento: null,
      ...gamificacao,
    },
  };
}

const HOJE = '2026-03-04';

const ESTADO_COM_PROGRESSO = criarEstado({
  nome: 'Ana Souza',
  apelido: 'Aninha',
  arroba: 'ana.souza',
  riscos: [
    { valor: 3, data: '2026-03-02' },
    { valor: 14, data: '2026-03-03' },
  ],
  gamificacao: {
    idsConquistasDesbloqueadas: ['primeiro-risco'],
  },
});

describe('perfil exibido no topo da sidebar', () => {
  it('mostra nome, nickname e arroba com @ e usa as iniciais do nome', () => {
    expect(montarPerfil(ESTADO_COM_PROGRESSO)).toEqual({
      nome: 'Ana Souza',
      apelido: 'Aninha',
      arroba: '@ana.souza',
      iniciais: 'AS',
    });
  });

  it('sem nome usa o apelido como nome e não repete o nickname', () => {
    const perfil = montarPerfil({ nome: '   ', apelido: '  Bia  ', arroba: '' });
    expect(perfil).toEqual({
      nome: 'Bia',
      apelido: null,
      arroba: null,
      iniciais: 'B',
    });
  });

  it('sem nome nem apelido nem arroba usa os padrões gentis', () => {
    expect(montarPerfil({ nome: '', apelido: '', arroba: '' })).toEqual({
      nome: NOME_PERFIL_PADRAO,
      apelido: null,
      arroba: null,
      iniciais: INICIAIS_PERFIL_PADRAO,
    });
    expect(NOME_PERFIL_PADRAO).toBe('Meu desafio');
    expect(INICIAIS_PERFIL_PADRAO).toBe('D3');
  });

  it('não repete o apelido quando ele é igual ao nome', () => {
    const perfil = montarPerfil({ nome: 'Ana', apelido: 'Ana', arroba: 'ana' });
    expect(perfil.nome).toBe('Ana');
    expect(perfil.apelido).toBeNull();
    expect(perfil.arroba).toBe('@ana');
  });

  it('usa a primeira e a última palavra nas iniciais, inclusive com acento', () => {
    expect(montarPerfil({ nome: 'Érica de Ávila', apelido: '', arroba: '' }).iniciais).toBe(
      'ÉÁ',
    );
    expect(montarPerfil({ nome: 'ana', apelido: '', arroba: '' }).iniciais).toBe('A');
  });

  it('tolera arroba já digitada com @ ou só com @, sem duplicar o símbolo', () => {
    expect(montarPerfil({ nome: '', apelido: '', arroba: '@ana' }).arroba).toBe('@ana');
    expect(montarPerfil({ nome: '', apelido: '', arroba: '  @@@bia ' }).arroba).toBe('@bia');
    expect(montarPerfil({ nome: '', apelido: '', arroba: '   ' }).arroba).toBeNull();
    expect(montarPerfil({ nome: '', apelido: '', arroba: '@' }).arroba).toBeNull();
  });
});

describe('menu lateral com os cinco itens', () => {
  const resumo = montarResumo(ESTADO_COM_PROGRESSO, HOJE);

  it('traz os cinco itens na ordem fixa e com os rótulos aprovados', () => {
    const menu = montarMenuLateral(ESTADO_COM_PROGRESSO, resumo, 'inicio');
    expect(menu.itens.map((item) => item.id)).toEqual([
      'inicio',
      'grade',
      'medalhas',
      'compartilhar',
      'backup',
    ]);
    expect(menu.itens.map((item) => item.rotulo)).toEqual([
      ROTULOS_MENU.inicio,
      ROTULOS_MENU.grade,
      ROTULOS_MENU.medalhas,
      ROTULOS_MENU.compartilhar,
      ROTULOS_MENU.backup,
    ]);
    expect(menu.itens.map((item) => item.rotulo)).toEqual([
      'Início',
      'Grade de valores',
      'Medalhas',
      'Compartilhar progresso',
      'Backup',
    ]);
  });

  it('mostra contadores onde ajudam e deixa nulo em compartilhar e backup', () => {
    const menu = montarMenuLateral(ESTADO_COM_PROGRESSO, resumo, 'inicio');
    const contadores = Object.fromEntries(
      menu.itens.map((item) => [item.id, item.contador]),
    );
    expect(contadores).toEqual({
      inicio: '3,7%',
      grade: '2 de 30',
      medalhas: '1 de 10',
      compartilhar: null,
      backup: null,
    });
  });

  it('marca como ativo apenas o item da tela atual', () => {
    for (const tela of ['inicio', 'grade', 'medalhas', 'compartilhar', 'backup'] as const) {
      const menu = montarMenuLateral(ESTADO_COM_PROGRESSO, resumo, tela);
      expect(menu.itens.filter((item) => item.ativo).map((item) => item.id)).toEqual([tela]);
    }
  });

  it('mostra badge discreto de missão aberta só em Início, sem cobrança', () => {
    const menu = montarMenuLateral(ESTADO_COM_PROGRESSO, resumo, 'grade');
    const comBadge = menu.itens.filter((item) => item.badge !== null);
    expect(comBadge.map((item) => item.id)).toEqual(['inicio']);
    expect(comBadge[0]?.badge).toBe('Missão aberta');
  });

  it('não mostra badge quando não há missão aberta ou ela já terminou', () => {
    const semMissao: ResumoProgresso = { ...resumo, missao: null };
    expect(
      montarMenuLateral(ESTADO_COM_PROGRESSO, semMissao, 'inicio').itens.every(
        (item) => item.badge === null,
      ),
    ).toBe(true);

    const missao = resumo.missao;
    expect(missao).not.toBeNull();
    if (missao === null) return;
    for (const variacao of [
      { ...missao, falta: 0 },
      { ...missao, situacao: 'cumprida' as const },
      { ...missao, situacao: 'expirada' as const },
    ]) {
      const menu = montarMenuLateral(
        ESTADO_COM_PROGRESSO,
        { ...resumo, missao: variacao },
        'inicio',
      );
      expect(menu.itens.every((item) => item.badge === null)).toBe(true);
    }
  });

  it('reflete o estado sincronizado ao atualizar o menu', () => {
    const vazio = criarEstado({ nome: 'Ana Souza' });
    const menuVazio = montarMenuLateral(vazio, montarResumo(vazio, HOJE), 'inicio');
    expect(menuVazio.itens.find((item) => item.id === 'grade')?.contador).toBe('0 de 30');
    expect(menuVazio.perfil.arroba).toBeNull();
  });
});
