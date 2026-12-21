import { gerarValores, MODOS, valorPertenceAoModo } from '../domain/grid';
import { formatarReais } from '../domain/money';
import { calcularProgresso, desmarcarValor, marcarValor } from '../domain/progress';
import type { Progresso } from '../domain/progress';
import { sugerirValorHoje } from '../domain/suggestion';
import type { SugestaoDoDia } from '../domain/suggestion';
import type { CodigoErro, DataCivil, ModoDesafio } from '../domain/types';
import { salvarEstado } from '../state/persistence';
import type { ArmazenamentoLocal, ResultadoGravacao } from '../state/persistence';
import type { EstadoPersistido } from '../state/state';
import { formatarDataParaTela } from './fluxoInicial';

/** Filtros rápidos da grade: todos os valores ou apenas os livres de cada metade. */
export type FiltroGrade = 'todos' | 'menores-livres' | 'maiores-livres';

/** Estado visual de uma célula; a sugestão é sempre um valor livre. */
export type EstadoCelula = 'livre' | 'riscado' | 'sugerido';

export interface OpcaoFiltro {
  readonly id: FiltroGrade;
  readonly rotulo: string;
}

export const FILTROS_GRADE: readonly OpcaoFiltro[] = Object.freeze([
  { id: 'todos', rotulo: 'Todos' },
  { id: 'menores-livres', rotulo: 'Menores livres' },
  { id: 'maiores-livres', rotulo: 'Maiores livres' },
]);

export interface CelulaGrade {
  readonly valor: number;
  readonly estado: EstadoCelula;
  /** Data do risco quando a célula está riscada; null quando livre. */
  readonly dataRisco: DataCivil | null;
  /** Só é verdadeiro para valor riscado no dia de hoje. */
  readonly podeDesmarcar: boolean;
}

/** Retrato testável da grade: células visíveis, filtro ativo e progresso atual. */
export interface GradeValores {
  readonly modo: ModoDesafio;
  readonly filtro: FiltroGrade;
  readonly celulas: readonly CelulaGrade[];
  readonly quantidadeTotal: number;
  readonly quantidadeExibida: number;
  readonly quantidadeLivres: number;
  readonly limiteMetade: number;
  readonly sugestao: SugestaoDoDia | null;
  readonly sugestaoIndisponivel: boolean;
  readonly progresso: Progresso;
  readonly descricaoFiltro: string;
}

function pluralizar(quantidade: number, singular: string, plural: string): string {
  return quantidade === 1 ? singular : plural;
}

function faixaDoFiltro(
  modo: ModoDesafio,
  filtro: FiltroGrade,
): { readonly minimo: number; readonly maximo: number; readonly limiteMetade: number } {
  const config = MODOS[modo];
  const limiteMetade = Math.ceil(config.quantidadeValores / 2);
  if (filtro === 'menores-livres') {
    return { minimo: config.valorMinimo, maximo: limiteMetade, limiteMetade };
  }
  if (filtro === 'maiores-livres') {
    return { minimo: limiteMetade + 1, maximo: config.valorMaximo, limiteMetade };
  }
  return {
    minimo: config.valorMinimo,
    maximo: config.valorMaximo,
    limiteMetade,
  };
}

function descreverFiltro(
  modo: ModoDesafio,
  filtro: FiltroGrade,
  quantidadeExibida: number,
): string {
  const total = MODOS[modo].quantidadeValores;
  if (filtro === 'todos') {
    return `Mostrando todos os ${total} valores.`;
  }
  const faixa = faixaDoFiltro(modo, filtro);
  if (quantidadeExibida === 0) {
    return `Os valores ${filtro === 'menores-livres' ? 'menores' : 'maiores'} deste filtro, de ${formatarReais(faixa.minimo)} a ${formatarReais(faixa.maximo)}, já estão riscados.`;
  }
  const nome = pluralizar(
    quantidadeExibida,
    filtro === 'menores-livres' ? 'valor livre menor' : 'valor livre maior',
    filtro === 'menores-livres' ? 'valores livres menores' : 'valores livres maiores',
  );
  return `Mostrando ${quantidadeExibida} ${nome}, de ${formatarReais(faixa.minimo)} a ${formatarReais(faixa.maximo)}.`;
}

/**
 * Monta a grade do modo escolhido com os estados livre, riscado e sugerido.
 * Reaproveita progresso (#3) e sugestão (#4) sem alterar o estado recebido.
 * Os filtros de menores/maiores mostram apenas valores livres de cada metade da grade.
 */
export function montarGrade(
  estado: EstadoPersistido,
  hoje: DataCivil,
  filtro: FiltroGrade = 'todos',
): GradeValores {
  const progresso = calcularProgresso(estado);
  const resultadoSugestao = sugerirValorHoje({
    estado,
    hoje,
    diasDePagamento: estado.diasDePagamento,
    sinal: 'normal',
  });
  const sugestao = resultadoSugestao.ok ? resultadoSugestao.sugestao : null;
  const valorSugerido = sugestao?.valor ?? null;
  const faixa = faixaDoFiltro(estado.modo, filtro);
  const riscoPorValor = new Map(estado.riscos.map((risco) => [risco.valor, risco] as const));

  const celulas: CelulaGrade[] = [];
  for (const valor of gerarValores(estado.modo)) {
    const risco = riscoPorValor.get(valor);
    if (filtro === 'menores-livres' && (valor > faixa.limiteMetade || risco !== undefined)) {
      continue;
    }
    if (filtro === 'maiores-livres' && (valor <= faixa.limiteMetade || risco !== undefined)) {
      continue;
    }
    const estadoCelula: EstadoCelula = risco
      ? 'riscado'
      : valor === valorSugerido
        ? 'sugerido'
        : 'livre';
    celulas.push({
      valor,
      estado: estadoCelula,
      dataRisco: risco?.data ?? null,
      podeDesmarcar: risco?.data === hoje,
    });
  }

  return {
    modo: estado.modo,
    filtro,
    celulas,
    quantidadeTotal: progresso.quantidadeTotal,
    quantidadeExibida: celulas.length,
    quantidadeLivres: progresso.livres.length,
    limiteMetade: faixa.limiteMetade,
    sugestao,
    sugestaoIndisponivel: !resultadoSugestao.ok,
    progresso,
    descricaoFiltro: descreverFiltro(estado.modo, filtro, celulas.length),
  };
}

/** Texto acessível de uma célula, com valor e estado por extenso (nunca só cor). */
export function rotuloCelula(celula: CelulaGrade): string {
  if (celula.estado === 'riscado') {
    const data = celula.dataRisco === null ? '' : formatarDataParaTela(celula.dataRisco);
    return `${formatarReais(celula.valor)}, riscado em ${data}`;
  }
  if (celula.estado === 'sugerido') {
    return `${formatarReais(celula.valor)}, sugestão de hoje`;
  }
  return `${formatarReais(celula.valor)}, livre`;
}

/** Conteúdo da bottom sheet aberta ao tocar em um valor. */
export type TipoFolha = 'confirmar-risco' | 'riscado-hoje' | 'riscado-antes';

export interface FolhaValor {
  readonly valor: number;
  readonly tipo: TipoFolha;
  readonly titulo: string;
  readonly mensagem: string;
  readonly nota: string | null;
  readonly dataRisco: DataCivil | null;
  readonly rotuloConfirmar: string | null;
  readonly rotuloCancelar: string;
}

/**
 * Monta a confirmação de risco ou os detalhes de um valor já riscado.
 * Não grava e não altera o estado. Retorna null para valor fora do modo.
 */
export function abrirFolha(
  estado: EstadoPersistido,
  hoje: DataCivil,
  valor: number,
): FolhaValor | null {
  if (!valorPertenceAoModo(estado.modo, valor)) {
    return null;
  }
  const risco = estado.riscos.find((item) => item.valor === valor);
  if (!risco) {
    const reais = formatarReais(valor);
    return {
      valor,
      tipo: 'confirmar-risco',
      titulo: 'Riscar este valor?',
      mensagem: `Isso registra ${reais} no seu progresso de hoje. Você pode desfazer no mesmo dia.`,
      nota: 'O depósito você faz na sua conta ou cofrinho.',
      dataRisco: null,
      rotuloConfirmar: `Riscar ${reais}`,
      rotuloCancelar: 'Cancelar',
    };
  }

  const data = formatarDataParaTela(risco.data);
  if (risco.data === hoje) {
    return {
      valor,
      tipo: 'riscado-hoje',
      titulo: 'Valor guardado hoje',
      mensagem: `Riscado hoje, em ${data}. Desfazer devolve o valor para a grade.`,
      nota: null,
      dataRisco: risco.data,
      rotuloConfirmar: 'Desfazer esse risco',
      rotuloCancelar: 'Manter guardado',
    };
  }

  return {
    valor,
    tipo: 'riscado-antes',
    titulo: 'Valor guardado',
    mensagem: `Riscado em ${data}. Só dá para desfazer um risco no mesmo dia. Este continua guardado.`,
    nota: null,
    dataRisco: risco.data,
    rotuloConfirmar: null,
    rotuloCancelar: 'Fechar',
  };
}

const MENSAGENS_RECUSA: Readonly<Record<CodigoErro, string>> = Object.freeze({
  'valor-fora-do-modo': 'Esse valor não faz parte deste desafio.',
  'data-invalida': 'Não conseguimos identificar a data de hoje. Tente de novo em outro momento.',
  'valor-ja-riscado': 'Esse valor já está riscado na grade.',
  'valor-nao-riscado': 'Esse valor já está livre na grade.',
  'desmarcacao-dia-anterior':
    'Só dá para desfazer um risco no mesmo dia. Este continua guardado.',
});

export type ResultadoOperacaoGrade =
  | { readonly ok: true; readonly estado: EstadoPersistido; readonly mensagem: string }
  | {
      readonly ok: false;
      readonly estado: EstadoPersistido;
      readonly motivo: CodigoErro;
      readonly mensagem: string;
    };

/** Risca um valor pela lógica aprovada da issue #3, sem gravar e sem alterar o estado recebido. */
export function confirmarRisco(
  estado: EstadoPersistido,
  valor: number,
  hoje: DataCivil,
): ResultadoOperacaoGrade {
  const resultado = marcarValor(estado, valor, hoje);
  if (!resultado.ok) {
    return {
      ok: false,
      estado,
      motivo: resultado.erro,
      mensagem: MENSAGENS_RECUSA[resultado.erro],
    };
  }
  const novo: EstadoPersistido = { ...estado, riscos: resultado.dados.riscos };
  const progresso = calcularProgresso(novo);
  const guardado = valor === 1 ? 'guardado' : 'guardados';
  return {
    ok: true,
    estado: novo,
    mensagem: `${formatarReais(valor)} ${guardado}. ${progresso.quantidadeRiscada} de ${progresso.quantidadeTotal}.`,
  };
}

/** Desmarca um valor riscado hoje pela lógica aprovada da issue #3, sem gravar. */
export function desfazerRisco(
  estado: EstadoPersistido,
  valor: number,
  hoje: DataCivil,
): ResultadoOperacaoGrade {
  const resultado = desmarcarValor(estado, valor, hoje);
  if (!resultado.ok) {
    return {
      ok: false,
      estado,
      motivo: resultado.erro,
      mensagem: MENSAGENS_RECUSA[resultado.erro],
    };
  }
  const novo: EstadoPersistido = { ...estado, riscos: resultado.dados.riscos };
  const progresso = calcularProgresso(novo);
  return {
    ok: true,
    estado: novo,
    mensagem: `${formatarReais(valor)} voltou a ficar livre. ${progresso.quantidadeRiscada} de ${progresso.quantidadeTotal}.`,
  };
}

export interface AvisoGrade {
  readonly tipo: 'sucesso' | 'atencao';
  readonly texto: string;
}

/** Estado da tela da grade, testável sem DOM: dados, filtro, folha aberta e aviso. */
export interface CenaGrade {
  readonly estado: EstadoPersistido;
  readonly filtro: FiltroGrade;
  readonly folha: FolhaValor | null;
  readonly aviso: AvisoGrade | null;
}

export type AcaoCenaGrade =
  | { readonly tipo: 'filtrar'; readonly filtro: FiltroGrade }
  | { readonly tipo: 'abrir'; readonly valor: number; readonly hoje: DataCivil }
  | { readonly tipo: 'cancelar' }
  | { readonly tipo: 'confirmar'; readonly hoje: DataCivil }
  | { readonly tipo: 'desfazer'; readonly hoje: DataCivil };

export interface ResultadoCenaGrade {
  readonly cena: CenaGrade;
  /** Verdadeiro só quando o estado de dados mudou e precisa ser persistido. */
  readonly gravacaoNecessaria: boolean;
}

export function cenaGradeInicial(estado: EstadoPersistido): CenaGrade {
  return {
    estado,
    filtro: 'todos',
    folha: null,
    aviso: null,
  };
}

/**
 * Redutor puro das interações da grade. Confirmar e desfazer usam as lógicas
 * aprovadas de riscar/desmarcar; cancelar e filtrar nunca mudam os dados.
 */
export function aplicarAcaoNaCena(cena: CenaGrade, acao: AcaoCenaGrade): ResultadoCenaGrade {
  switch (acao.tipo) {
    case 'filtrar':
      return {
        cena: { ...cena, filtro: acao.filtro, folha: null, aviso: null },
        gravacaoNecessaria: false,
      };
    case 'abrir': {
      const folha = abrirFolha(cena.estado, acao.hoje, acao.valor);
      if (!folha) {
        return { cena, gravacaoNecessaria: false };
      }
      return {
        cena: { ...cena, folha, aviso: null },
        gravacaoNecessaria: false,
      };
    }
    case 'cancelar':
      if (cena.folha === null) {
        return { cena, gravacaoNecessaria: false };
      }
      return {
        cena: { ...cena, folha: null },
        gravacaoNecessaria: false,
      };
    case 'confirmar': {
      if (cena.folha?.tipo !== 'confirmar-risco') {
        return { cena, gravacaoNecessaria: false };
      }
      const resultado = confirmarRisco(cena.estado, cena.folha.valor, acao.hoje);
      if (!resultado.ok) {
        return {
          cena: {
            ...cena,
            folha: null,
            aviso: { tipo: 'atencao', texto: resultado.mensagem },
          },
          gravacaoNecessaria: false,
        };
      }
      return {
        cena: {
          ...cena,
          estado: resultado.estado,
          folha: null,
          aviso: { tipo: 'sucesso', texto: resultado.mensagem },
        },
        gravacaoNecessaria: true,
      };
    }
    case 'desfazer': {
      if (cena.folha?.tipo !== 'riscado-hoje') {
        return { cena, gravacaoNecessaria: false };
      }
      const resultado = desfazerRisco(cena.estado, cena.folha.valor, acao.hoje);
      if (!resultado.ok) {
        return {
          cena: {
            ...cena,
            folha: null,
            aviso: { tipo: 'atencao', texto: resultado.mensagem },
          },
          gravacaoNecessaria: false,
        };
      }
      return {
        cena: {
          ...cena,
          estado: resultado.estado,
          folha: null,
          aviso: { tipo: 'sucesso', texto: resultado.mensagem },
        },
        gravacaoNecessaria: true,
      };
    }
  }
}

export interface ResultadoDespachoGrade {
  readonly cena: CenaGrade;
  /** Null quando nada precisou ser gravado; contém a resposta quando houve gravação. */
  readonly gravacao: ResultadoGravacao | null;
}

/**
 * Aplica a ação e só grava quando o estado mudou de fato.
 * Se a gravação recusar, os dados em tela continuam os anteriores e um aviso gentil aparece.
 */
export function despacharAcaoNaGrade(
  armazenamento: ArmazenamentoLocal,
  cena: CenaGrade,
  acao: AcaoCenaGrade,
): ResultadoDespachoGrade {
  const resultado = aplicarAcaoNaCena(cena, acao);
  if (!resultado.gravacaoNecessaria) {
    return { cena: resultado.cena, gravacao: null };
  }
  const gravacao = salvarEstado(armazenamento, resultado.cena.estado);
  if (!gravacao.ok) {
    return {
      cena: {
        ...cena,
        folha: null,
        aviso: { tipo: 'atencao', texto: gravacao.mensagem },
      },
      gravacao,
    };
  }
  return { cena: resultado.cena, gravacao };
}
