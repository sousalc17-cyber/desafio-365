import { ehDataCivilValida } from './dates';
import { calcularProgresso } from './progress';
import { calcularSequencia } from './streak';
import type { DataCivil, EstadoDesafio } from './types';

/** Identificadores estáveis das 10 conquistas do protótipo. */
export type IdConquista =
  | 'primeiro-risco'
  | 'tres-dias'
  | 'sete-dias'
  | 'trinta-valores'
  | 'primeiro-cem-reais'
  | 'primeiro-quinhentos-reais'
  | 'metade-da-grade'
  | 'missao-cumprida'
  | 'sobrou'
  | 'novo-recorde';

/** Medalha correspondente a uma conquista; o desenho é responsabilidade da tela. */
export interface Medalha {
  readonly id: string;
  readonly nome: string;
}

/** Definição fixa de uma conquista (não muda com o estado). */
export interface DefinicaoConquista {
  readonly id: IdConquista;
  readonly nome: string;
  readonly descricao: string;
  readonly medalha: Medalha;
}

export type SituacaoConquista = 'desbloqueada' | 'futura';

/** Unidade do progresso, para a tela formatar sem adivinhar. */
export type UnidadeProgresso = 'valores' | 'dias' | 'reais' | 'missoes' | 'depositos';

/** Conquista avaliada no momento, com o caminho percorrido até a meta. */
export interface ConquistaAvaliada extends DefinicaoConquista {
  readonly situacao: SituacaoConquista;
  /** Progresso atual, limitado à meta (desbloqueada aparece com a meta completa). */
  readonly progressoAtual: number;
  readonly meta: number;
  /** Quanto falta para a meta; 0 quando já está desbloqueada. */
  readonly falta: number;
  readonly unidade: UnidadeProgresso;
}

/** Conquista desbloqueada nesta avaliação, com a mensagem aprovada no README. */
export interface ConquistaNova {
  readonly id: IdConquista;
  readonly nome: string;
  readonly medalha: Medalha;
  readonly mensagem: string;
}

export interface AvaliacaoConquistas {
  /** Todas as 10 conquistas, na ordem do README, como desbloqueada ou futura. */
  readonly conquistas: readonly ConquistaAvaliada[];
  /** Somente as desbloqueadas nesta avaliação, sem repetir as já desbloqueadas antes. */
  readonly novas: readonly ConquistaNova[];
  /** Uma mensagem por conquista nova, na mesma ordem de `novas`. */
  readonly mensagens: readonly string[];
  /** Conjunto final de ids desbloqueados, sem repetição e na ordem do catálogo. */
  readonly idsDesbloqueados: readonly IdConquista[];
}

export interface EntradaConquistas {
  readonly estado: EstadoDesafio;
  readonly hoje: DataCivil;
  /** Missões semanais já cumpridas; padrão 0 (a missão em si é a issue #8). */
  readonly missoesCumpridas?: number;
  /** Depósitos feitos em dia sinalizado como "sobrou"; padrão 0. */
  readonly depositosSobrou?: number;
  /** Recorde anterior guardado; sem ele, "Novo recorde" fica futura visível. */
  readonly recordeAnterior?: number;
  /** Ids já desbloqueados em avaliações anteriores; desconhecidos ou repetidos são ignorados. */
  readonly idsDesbloqueados?: readonly string[];
}

export type CodigoErroConquistas =
  | 'hoje-invalido'
  | 'missoes-cumpridas-invalidas'
  | 'depositos-sobrou-invalidos'
  | 'recorde-anterior-invalido'
  | 'ids-desbloqueados-invalidos';

export type ResultadoConquistas =
  | { readonly ok: true; readonly avaliacao: AvaliacaoConquistas }
  | { readonly ok: false; readonly erro: CodigoErroConquistas };

function definir(id: IdConquista, nome: string, descricao: string): DefinicaoConquista {
  return Object.freeze({
    id,
    nome,
    descricao,
    medalha: Object.freeze({ id: `medalha-${id}`, nome }),
  });
}

/** As 10 conquistas do protótipo, na ordem do README, com nomes aprovados. */
export const CONQUISTAS: readonly DefinicaoConquista[] = Object.freeze([
  definir('primeiro-risco', 'Primeiro risco', 'Você riscou seu primeiro valor. O jogo começou.'),
  definir('tres-dias', 'Três dias', 'Três dias seguidos com um risco. A sequência ganhou corpo.'),
  definir('sete-dias', 'Sete dias', 'Sete dias seguidos com um risco. Uma semana inteira no ritmo.'),
  definir('trinta-valores', 'Trinta valores', 'Trinta valores riscados. A grade já mostra o caminho.'),
  definir(
    'primeiro-cem-reais',
    'Primeiro R$ 100',
    'R$ 100 guardados. O primeiro marco em dinheiro chegou.',
  ),
  definir(
    'primeiro-quinhentos-reais',
    'Primeiro R$ 500',
    'R$ 500 guardados. Um marco para celebrar com calma.',
  ),
  definir('metade-da-grade', 'Metade da grade', 'Metade da grade riscada. O caminho está aberto.'),
  definir(
    'missao-cumprida',
    'Missão cumprida',
    'Você concluiu uma missão da semana. Uma a mais no seu ritmo.',
  ),
  definir(
    'sobrou',
    'Sobrou!',
    "Um depósito feito em dia de 'sobrou'. O maior valor livre foi para a grade.",
  ),
  definir(
    'novo-recorde',
    'Novo recorde',
    'Sua sequência passou do recorde anterior. O novo recorde é seu.',
  ),
]);

const IDS_CONHECIDOS: ReadonlySet<string> = new Set(CONQUISTAS.map((conquista) => conquista.id));

/** Mensagem aprovada no README para conquista nova: "Medalha nova: Primeiro risco." */
function montarMensagemDesbloqueio(nome: string): string {
  const terminacao = nome.endsWith('!') || nome.endsWith('?') ? '' : '.';
  return `Medalha nova: ${nome}${terminacao}`;
}

function ehContadorValido(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0;
}

interface DadosConquista {
  readonly meta: number;
  readonly atual: number;
  readonly unidade: UnidadeProgresso;
  readonly condicao: boolean;
}

/**
 * Avalia as 10 conquistas sobre o estado atual do desafio.
 *
 * - Conquista já desbloqueada nunca religa e não volta como nova, mesmo que a condição caia
 *   (por exemplo, desmarcar no mesmo dia o valor que rendeu a medalha).
 * - Conquista futura mostra progresso atual, meta e quanto falta, sem cobrança.
 * - "Novo recorde" só é avaliável com `recordeAnterior`; sem ele fica futura visível.
 * - Ids desconhecidos ou repetidos em `idsDesbloqueados` são ignorados sem erro.
 * - Entrada inválida devolve `{ ok: false, erro }`, sem lançar exceção.
 *
 * Pura: não altera o estado nem as entradas recebidas.
 */
export function avaliarConquistas(entrada: EntradaConquistas): ResultadoConquistas {
  if (typeof entrada.hoje !== 'string' || !ehDataCivilValida(entrada.hoje)) {
    return { ok: false, erro: 'hoje-invalido' };
  }

  const missoes = entrada.missoesCumpridas === undefined ? 0 : entrada.missoesCumpridas;
  if (!ehContadorValido(missoes)) {
    return { ok: false, erro: 'missoes-cumpridas-invalidas' };
  }

  const depositos = entrada.depositosSobrou === undefined ? 0 : entrada.depositosSobrou;
  if (!ehContadorValido(depositos)) {
    return { ok: false, erro: 'depositos-sobrou-invalidos' };
  }

  const recordeAnterior = entrada.recordeAnterior;
  if (recordeAnterior !== undefined && !ehContadorValido(recordeAnterior)) {
    return { ok: false, erro: 'recorde-anterior-invalido' };
  }

  const idsEntrada: unknown =
    entrada.idsDesbloqueados === undefined ? [] : entrada.idsDesbloqueados;
  if (!Array.isArray(idsEntrada)) {
    return { ok: false, erro: 'ids-desbloqueados-invalidos' };
  }

  const idsAnteriores = new Set<IdConquista>();
  for (const item of idsEntrada) {
    if (typeof item === 'string' && IDS_CONHECIDOS.has(item)) {
      idsAnteriores.add(item as IdConquista);
    }
  }

  const progresso = calcularProgresso(entrada.estado);
  const sequencia = calcularSequencia(entrada.estado, entrada.hoje);
  if (!sequencia.ok) {
    return { ok: false, erro: 'hoje-invalido' };
  }
  const recorde = sequencia.sequencia.recorde;

  const dados: Record<IdConquista, DadosConquista> = {
    'primeiro-risco': {
      meta: 1,
      atual: progresso.quantidadeRiscada,
      unidade: 'valores',
      condicao: progresso.quantidadeRiscada >= 1,
    },
    'tres-dias': {
      meta: 3,
      atual: recorde,
      unidade: 'dias',
      condicao: recorde >= 3,
    },
    'sete-dias': {
      meta: 7,
      atual: recorde,
      unidade: 'dias',
      condicao: recorde >= 7,
    },
    'trinta-valores': {
      meta: 30,
      atual: progresso.quantidadeRiscada,
      unidade: 'valores',
      condicao: progresso.quantidadeRiscada >= 30,
    },
    'primeiro-cem-reais': {
      meta: 100,
      atual: progresso.guardado,
      unidade: 'reais',
      condicao: progresso.guardado >= 100,
    },
    'primeiro-quinhentos-reais': {
      meta: 500,
      atual: progresso.guardado,
      unidade: 'reais',
      condicao: progresso.guardado >= 500,
    },
    'metade-da-grade': {
      meta: Math.ceil(progresso.quantidadeTotal / 2),
      atual: progresso.quantidadeRiscada,
      unidade: 'valores',
      condicao: progresso.quantidadeRiscada * 2 >= progresso.quantidadeTotal,
    },
    'missao-cumprida': {
      meta: 1,
      atual: missoes,
      unidade: 'missoes',
      condicao: missoes >= 1,
    },
    sobrou: {
      meta: 1,
      atual: depositos,
      unidade: 'depositos',
      condicao: depositos >= 1,
    },
    'novo-recorde': {
      meta: (recordeAnterior === undefined ? recorde : recordeAnterior) + 1,
      atual: recorde,
      unidade: 'dias',
      condicao: recordeAnterior !== undefined && recorde > recordeAnterior,
    },
  };

  const conquistas: ConquistaAvaliada[] = [];
  const novas: ConquistaNova[] = [];
  const mensagens: string[] = [];
  const idsDesbloqueados: IdConquista[] = [];

  for (const definicao of CONQUISTAS) {
    const item = dados[definicao.id];
    const jaDesbloqueada = idsAnteriores.has(definicao.id);
    const desbloqueada = jaDesbloqueada || item.condicao;
    const progressoAtual = desbloqueada ? item.meta : Math.min(item.atual, item.meta);
    const falta = item.meta - progressoAtual;

    conquistas.push({
      ...definicao,
      situacao: desbloqueada ? 'desbloqueada' : 'futura',
      progressoAtual,
      meta: item.meta,
      falta,
      unidade: item.unidade,
    });

    if (desbloqueada) {
      idsDesbloqueados.push(definicao.id);
    }

    if (item.condicao && !jaDesbloqueada) {
      const mensagem = montarMensagemDesbloqueio(definicao.nome);
      novas.push({
        id: definicao.id,
        nome: definicao.nome,
        medalha: definicao.medalha,
        mensagem,
      });
      mensagens.push(mensagem);
    }
  }

  return {
    ok: true,
    avaliacao: {
      conquistas,
      novas,
      mensagens,
      idsDesbloqueados,
    },
  };
}
