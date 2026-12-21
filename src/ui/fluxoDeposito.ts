import { avaliarConquistas } from '../domain/achievements';
import type { IdConquista } from '../domain/achievements';
import { valorPertenceAoModo } from '../domain/grid';
import { calcularNivel } from '../domain/level';
import { formatarReais } from '../domain/money';
import { calcularProgresso } from '../domain/progress';
import type { Progresso } from '../domain/progress';
import { calcularMediaRestante } from '../domain/resilience';
import type { MediaRestante } from '../domain/resilience';
import { sugerirValorHoje } from '../domain/suggestion';
import type { SinalValor, SugestaoDoDia } from '../domain/suggestion';
import type { DataCivil, ModoDesafio } from '../domain/types';
import { salvarEstado } from '../state/persistence';
import type { ArmazenamentoLocal, ResultadoGravacao } from '../state/persistence';
import type { EstadoPersistido } from '../state/state';
import { confirmarRisco } from './gradeValores';
import { sincronizarEresumir } from './resumoProgresso';

/** Botões de sinal do dia, na ordem aprovada do README. */
export interface OpcaoSinalDeposito {
  readonly id: SinalValor;
  readonly rotulo: string;
}

export const SINAIS_DEPOSITO: readonly OpcaoSinalDeposito[] = Object.freeze([
  Object.freeze({ id: 'pouco', rotulo: 'Pouco' }),
  Object.freeze({ id: 'normal', rotulo: 'Normal' }),
  Object.freeze({ id: 'sobrou', rotulo: 'Sobrou' }),
]);

/** Saída honesta ao adiar o depósito de hoje, sem culpa nem dívida. */
export const MENSAGEM_ADIADO_DEPOSITO =
  'Tudo bem. Nada foi riscado hoje. Amanhã você retoma no seu ritmo.';

export const MENSAGEM_ESCOLHA_VALOR = 'Escolha um valor livre para depositar.';

export const MENSAGEM_GRADE_COMPLETA_DEPOSITO =
  'Você já riscou todos os valores deste desafio.';

export const MENSAGEM_SUGESTAO_INDISPONIVEL =
  'Não conseguimos calcular a sugestão de hoje agora. Tente de novo em outro momento.';

export type OrigemSelecao = 'sugestao' | 'manual';

export interface SelecaoDeposito {
  readonly valor: number;
  readonly origem: OrigemSelecao;
}

export interface MedalhaCelebracao {
  readonly id: IdConquista;
  readonly nome: string;
  /** Mensagem aprovada no README: "Medalha nova: ...". */
  readonly mensagem: string;
}

export interface NivelCelebracao {
  readonly anterior: number;
  readonly novo: number;
  readonly mensagem: string;
}

export type TipoCelebracao = 'leve' | 'conquista' | 'nivel' | 'conquista-e-nivel';

/** O que mudou ao confirmar o depósito, pronto para a celebração curta. */
export interface CelebracaoDeposito {
  readonly tipo: TipoCelebracao;
  /** Valor efetivamente riscado hoje. */
  readonly valor: number;
  /** Ex.: "R$ 12 guardados." */
  readonly destaque: string;
  /** Ex.: "2 de 30 valores. R$ 17 guardados. 3,7% da grade." */
  readonly resumo: string;
  readonly guardado: number;
  readonly percentual: number;
  readonly quantidadeRiscada: number;
  readonly quantidadeTotal: number;
  readonly medalhas: readonly MedalhaCelebracao[];
  readonly nivel: NivelCelebracao | null;
  readonly avisoCongelamento: string | null;
}

export interface AvisoDeposito {
  readonly tipo: 'atencao';
  readonly texto: string;
}

/** Estado testável do fluxo "Depositar hoje", sem DOM. */
export interface CenaDeposito {
  readonly estado: EstadoPersistido;
  readonly sinal: SinalValor;
  readonly selecao: SelecaoDeposito | null;
  readonly celebracao: CelebracaoDeposito | null;
  readonly aviso: AvisoDeposito | null;
}

/** Retrato do que a tela precisa exibir no momento do depósito. */
export interface ResumoDeposito {
  readonly modo: ModoDesafio;
  readonly nomeModo: string;
  readonly progresso: Progresso;
  readonly sugestao: SugestaoDoDia | null;
  readonly sugestaoIndisponivel: boolean;
  readonly selecao: SelecaoDeposito | null;
  readonly valoresLivres: readonly number[];
  readonly media: MediaRestante | null;
  readonly alertaAntiDesistencia: string | null;
}

export type AcaoDeposito =
  | { readonly tipo: 'sinal'; readonly sinal: SinalValor; readonly hoje: DataCivil }
  | { readonly tipo: 'selecionar'; readonly valor: number }
  | { readonly tipo: 'confirmar'; readonly hoje: DataCivil }
  | { readonly tipo: 'adiar' };

export interface ResultadoAcaoDeposito {
  readonly cena: CenaDeposito;
  /** Verdadeiro só quando o estado mudou e precisa ser persistido. */
  readonly gravacaoNecessaria: boolean;
  readonly depositou: boolean;
  readonly adiado: boolean;
  readonly mensagem: string | null;
}

export interface ResultadoDespachoDeposito extends ResultadoAcaoDeposito {
  /** Null quando nada precisou ser gravado (inclusive ao adiar ou trocar o sinal). */
  readonly gravacao: ResultadoGravacao | null;
}

function formatarPercentual(valor: number): string {
  return `${String(valor).replace('.', ',')}%`;
}

function selecaoDaSugestao(
  estado: EstadoPersistido,
  hoje: DataCivil,
  sinal: SinalValor,
): SelecaoDeposito | null {
  const resultado = sugerirValorHoje({
    estado,
    hoje,
    diasDePagamento: estado.diasDePagamento,
    sinal,
  });
  if (!resultado.ok || resultado.sugestao === null) {
    return null;
  }
  return { valor: resultado.sugestao.valor, origem: 'sugestao' };
}

/**
 * Cena inicial do fluxo: sinal Normal e a sugestão de hoje já selecionada.
 * Não grava e não marca nada.
 */
export function cenaDepositoInicial(estado: EstadoPersistido, hoje: DataCivil): CenaDeposito {
  const sinal: SinalValor = 'normal';
  return {
    estado,
    sinal,
    selecao: selecaoDaSugestao(estado, hoje, sinal),
    celebracao: null,
    aviso: null,
  };
}

/** Monta o retrato testável da tela sem alterar o estado nem gravar nada. */
export function montarResumoDeposito(cena: CenaDeposito, hoje: DataCivil): ResumoDeposito {
  const progresso = calcularProgresso(cena.estado);
  const resultadoSugestao = sugerirValorHoje({
    estado: cena.estado,
    hoje,
    diasDePagamento: cena.estado.diasDePagamento,
    sinal: cena.sinal,
  });
  const resultadoMedia = calcularMediaRestante(cena.estado, hoje, cena.estado.dataFinalDesafio);
  const media = resultadoMedia.ok ? resultadoMedia.media : null;
  return {
    modo: cena.estado.modo,
    nomeModo: cena.estado.modo === '30' ? 'Desafio 30' : 'Desafio 365',
    progresso,
    sugestao: resultadoSugestao.ok ? resultadoSugestao.sugestao : null,
    sugestaoIndisponivel: !resultadoSugestao.ok,
    selecao: cena.selecao,
    valoresLivres: progresso.livres,
    media,
    alertaAntiDesistencia: media?.alerta?.mensagem ?? null,
  };
}

/** O depósito só conta para "Sobrou!" quando o maior valor livre do sinal Sobrou foi o escolhido. */
function contaComoSobrou(
  estado: EstadoPersistido,
  sinal: SinalValor,
  valor: number,
  hoje: DataCivil,
): boolean {
  if (sinal !== 'sobrou') {
    return false;
  }
  const resultado = sugerirValorHoje({
    estado,
    hoje,
    diasDePagamento: estado.diasDePagamento,
    sinal: 'sobrou',
  });
  return resultado.ok && resultado.sugestao?.valor === valor;
}

function montarCelebracao(entrada: {
  readonly estadoAntes: EstadoPersistido;
  readonly estadoDepois: EstadoPersistido;
  readonly valor: number;
  readonly hoje: DataCivil;
  readonly avisoCongelamento: string | null;
}): CelebracaoDeposito {
  const { estadoAntes, estadoDepois, valor, hoje } = entrada;
  const progresso = calcularProgresso(estadoDepois);
  const destaque = `${formatarReais(valor)} ${valor === 1 ? 'guardado' : 'guardados'}.`;
  const guardadoTexto = `${formatarReais(progresso.guardado)} ${
    progresso.guardado === 1 ? 'guardado' : 'guardados'
  }.`;
  const resumo = `${progresso.quantidadeRiscada} de ${progresso.quantidadeTotal} valores. ${guardadoTexto} ${formatarPercentual(progresso.percentual)} da grade.`;

  const conquistas = avaliarConquistas({
    estado: estadoDepois,
    hoje,
    missoesCumpridas: estadoDepois.gamificacao.missoesCumpridas,
    depositosSobrou: estadoDepois.gamificacao.depositosSobrou,
    recordeAnterior: estadoDepois.gamificacao.recordeAnterior ?? undefined,
    idsDesbloqueados: estadoAntes.gamificacao.idsConquistasDesbloqueadas,
  });
  const medalhas: MedalhaCelebracao[] = conquistas.ok
    ? conquistas.avaliacao.novas.map((item) => ({
        id: item.id,
        nome: item.nome,
        mensagem: item.mensagem,
      }))
    : [];

  const nivelAntes = calcularNivel(estadoAntes);
  const nivelDepois = calcularNivel(estadoDepois);
  const nivel: NivelCelebracao | null =
    nivelDepois.nivel > nivelAntes.nivel
      ? {
          anterior: nivelAntes.nivel,
          novo: nivelDepois.nivel,
          mensagem: `Nível novo: ${nivelDepois.nivel}.`,
        }
      : null;

  let tipo: TipoCelebracao = 'leve';
  if (medalhas.length > 0 && nivel !== null) {
    tipo = 'conquista-e-nivel';
  } else if (medalhas.length > 0) {
    tipo = 'conquista';
  } else if (nivel !== null) {
    tipo = 'nivel';
  }

  return {
    tipo,
    valor,
    destaque,
    resumo,
    guardado: progresso.guardado,
    percentual: progresso.percentual,
    quantidadeRiscada: progresso.quantidadeRiscada,
    quantidadeTotal: progresso.quantidadeTotal,
    medalhas,
    nivel,
    avisoCongelamento: entrada.avisoCongelamento,
  };
}

/**
 * Redutor puro do fluxo "Depositar hoje":
 * - sinal apenas recalcula a sugestão e a seleção, sem riscar nem gravar;
 * - seleção manual aceita somente valor livre do modo, sem riscar nem gravar;
 * - confirmar risca pela lógica aprovada da issue #3, registra "sobrou" quando
 *   couber, sincroniza a gamificação pela lógica da issue #11 e monta a celebração;
 * - adiar não altera estado, progresso, sequência nem medalha;
 * - depois de celebrado, novas ações de sinal/seleção/confirmação não repetem nada.
 */
export function aplicarAcaoNaCenaDeposito(
  cena: CenaDeposito,
  acao: AcaoDeposito,
): ResultadoAcaoDeposito {
  const neutro = (novaCena: CenaDeposito = cena): ResultadoAcaoDeposito => ({
    cena: novaCena,
    gravacaoNecessaria: false,
    depositou: false,
    adiado: false,
    mensagem: null,
  });

  if (acao.tipo === 'adiar') {
    return {
      cena,
      gravacaoNecessaria: false,
      depositou: false,
      adiado: true,
      mensagem: MENSAGEM_ADIADO_DEPOSITO,
    };
  }

  if (cena.celebracao !== null) {
    return neutro();
  }

  switch (acao.tipo) {
    case 'sinal': {
      const selecao = selecaoDaSugestao(cena.estado, acao.hoje, acao.sinal);
      return neutro({
        ...cena,
        sinal: acao.sinal,
        selecao,
        aviso: null,
      });
    }

    case 'selecionar': {
      const livres = calcularProgresso(cena.estado).livres;
      if (!valorPertenceAoModo(cena.estado.modo, acao.valor) || !livres.includes(acao.valor)) {
        return neutro({
          ...cena,
          aviso: { tipo: 'atencao', texto: MENSAGEM_ESCOLHA_VALOR },
        });
      }
      return neutro({
        ...cena,
        selecao: { valor: acao.valor, origem: 'manual' },
        aviso: null,
      });
    }

    case 'confirmar': {
      const selecao = cena.selecao;
      if (selecao === null) {
        return neutro({
          ...cena,
          aviso: { tipo: 'atencao', texto: MENSAGEM_ESCOLHA_VALOR },
        });
      }

      const confirmacao = confirmarRisco(cena.estado, selecao.valor, acao.hoje);
      if (!confirmacao.ok) {
        return neutro({
          ...cena,
          aviso: { tipo: 'atencao', texto: confirmacao.mensagem },
        });
      }

      let estadoMarcado = confirmacao.estado;
      if (contaComoSobrou(cena.estado, cena.sinal, selecao.valor, acao.hoje)) {
        estadoMarcado = {
          ...estadoMarcado,
          gamificacao: {
            ...estadoMarcado.gamificacao,
            depositosSobrou: estadoMarcado.gamificacao.depositosSobrou + 1,
          },
        };
      }

      const sincronizacao = sincronizarEresumir(estadoMarcado, acao.hoje);
      const estadoDepois = sincronizacao.estado;
      const celebracao = montarCelebracao({
        estadoAntes: cena.estado,
        estadoDepois,
        valor: selecao.valor,
        hoje: acao.hoje,
        avisoCongelamento: sincronizacao.resumo.avisoCongelamento,
      });

      return {
        cena: {
          estado: estadoDepois,
          sinal: cena.sinal,
          selecao: null,
          celebracao,
          aviso: null,
        },
        gravacaoNecessaria: true,
        depositou: true,
        adiado: false,
        mensagem: null,
      };
    }
  }
}

/**
 * Aplica a ação e só grava quando o estado mudou de fato.
 * Se a gravação recusar, os dados em tela continuam como estavam e aparece um aviso gentil.
 */
export function despacharAcaoNoDeposito(
  armazenamento: ArmazenamentoLocal,
  cena: CenaDeposito,
  acao: AcaoDeposito,
): ResultadoDespachoDeposito {
  const resultado = aplicarAcaoNaCenaDeposito(cena, acao);
  if (!resultado.gravacaoNecessaria) {
    return { ...resultado, gravacao: null };
  }

  const gravacao = salvarEstado(armazenamento, resultado.cena.estado);
  if (!gravacao.ok) {
    return {
      cena: {
        ...cena,
        aviso: { tipo: 'atencao', texto: gravacao.mensagem },
      },
      gravacaoNecessaria: false,
      depositou: false,
      adiado: false,
      mensagem: null,
      gravacao,
    };
  }

  return { ...resultado, gravacao };
}
