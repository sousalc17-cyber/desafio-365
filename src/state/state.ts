import type { IdConquista } from '../domain/achievements';
import type { DataCivil, ModoDesafio, Risco } from '../domain/types';

/** Identificador do aplicativo usado na chave local e no marcador do backup. */
export const APLICATIVO = 'desafio-365';

/** Versão do formato persistido; começa em 1. */
export const VERSAO_FORMATO = 1;

/** Tamanho máximo aceito para o nome opcional do perfil. */
export const TAMANHO_MAXIMO_NOME = 40;

/** Tamanho máximo aceito para o apelido opcional do card e do perfil. */
export const TAMANHO_MAXIMO_APELIDO = 30;

/** Tamanho máximo aceito para a arroba opcional do perfil, sem o @. */
export const TAMANHO_MAXIMO_ARROBA = 20;

/** Formato aceito para a arroba, já sem o @: letras, números, ponto, hífen ou sublinhado. */
export const FORMATO_ARROBA = /^[\p{L}\p{N}._-]+$/u;

/**
 * Remove espaços das pontas e o @ inicial digitado pela pessoa. Pura e usada
 * tanto na configuração inicial quanto na validação do estado salvo.
 */
export function normalizarArroba(texto: string): string {
  return texto.trim().replace(/^@+/, '');
}

/** Tamanho máximo aceito para o texto do último aviso de congelamento mostrado. */
export const TAMANHO_MAXIMO_MENSAGEM_AVISO = 300;

/** Registro do último aviso de congelamento já mostrado, para a tela não repetir todo dia. */
export interface AvisoCongelamentoRegistrado {
  /** Data civil em que o aviso foi mostrado. */
  readonly data: DataCivil;
  /** Texto exato do aviso mostrado. */
  readonly mensagem: string;
}

/**
 * Parte da gamificação que não dá para recalcular só dos riscos.
 * Sequência, recorde atual, congelamentos, nível e progresso continuam derivados
 * das lógicas das issues #3, #6 e #7 e não são duplicados aqui.
 */
export interface GamificacaoPersistida {
  readonly idsConquistasDesbloqueadas: readonly IdConquista[];
  readonly missoesCumpridas: number;
  readonly idsMissoesCumpridas: readonly string[];
  readonly missoesEncerradas: number;
  readonly dataInicioMissaoAtual: DataCivil | null;
  readonly depositosSobrou: number;
  readonly recordeAnterior: number | null;
  readonly ultimoAvisoCongelamento: AvisoCongelamentoRegistrado | null;
}

/** Estado completo do protótipo, versionado, salvo localmente e exportado em backup. */
export interface EstadoPersistido {
  readonly versao: typeof VERSAO_FORMATO;
  readonly modo: ModoDesafio;
  readonly riscos: readonly Risco[];
  readonly dataInicioDesafio: DataCivil;
  readonly dataFinalDesafio: DataCivil;
  readonly diasDePagamento: readonly number[];
  readonly tetoDiario: number | null;
  readonly nome: string;
  readonly apelido: string;
  readonly arroba: string;
  readonly gamificacao: GamificacaoPersistida;
}

/** Dados mínimos para começar um desafio novo; os opcionais têm padrão vazio. */
export interface ConfiguracaoInicialEstado {
  readonly modo: ModoDesafio;
  readonly dataInicioDesafio: DataCivil;
  readonly dataFinalDesafio: DataCivil;
  readonly diasDePagamento: readonly number[];
  readonly tetoDiario?: number | null;
  readonly nome?: string;
  readonly apelido?: string;
  readonly arroba?: string;
}

/** Gamificação zerada de um desafio novo. */
export function criarGamificacaoInicial(): GamificacaoPersistida {
  return {
    idsConquistasDesbloqueadas: [],
    missoesCumpridas: 0,
    idsMissoesCumpridas: [],
    missoesEncerradas: 0,
    dataInicioMissaoAtual: null,
    depositosSobrou: 0,
    recordeAnterior: null,
    ultimoAvisoCongelamento: null,
  };
}

/** Estado persistido de um desafio novo, sem riscos e com a gamificação zerada. */
export function criarEstadoInicialPersistido(config: ConfiguracaoInicialEstado): EstadoPersistido {
  return {
    versao: VERSAO_FORMATO,
    modo: config.modo,
    riscos: [],
    dataInicioDesafio: config.dataInicioDesafio,
    dataFinalDesafio: config.dataFinalDesafio,
    diasDePagamento: [...config.diasDePagamento],
    tetoDiario: config.tetoDiario ?? null,
    nome: config.nome ?? '',
    apelido: config.apelido ?? '',
    arroba: config.arroba ?? '',
    gamificacao: criarGamificacaoInicial(),
  };
}

/**
 * Converte o estado para um objeto simples, com campos em ordem fixa e cópias das listas.
 * Pura: não altera o estado recebido.
 */
export function estadoParaJson(estado: EstadoPersistido): Record<string, unknown> {
  const aviso = estado.gamificacao.ultimoAvisoCongelamento;
  return {
    versao: estado.versao,
    modo: estado.modo,
    riscos: estado.riscos.map((risco) => ({ valor: risco.valor, data: risco.data })),
    dataInicioDesafio: estado.dataInicioDesafio,
    dataFinalDesafio: estado.dataFinalDesafio,
    diasDePagamento: [...estado.diasDePagamento],
    tetoDiario: estado.tetoDiario,
    nome: estado.nome,
    apelido: estado.apelido,
    arroba: estado.arroba,
    gamificacao: {
      idsConquistasDesbloqueadas: [...estado.gamificacao.idsConquistasDesbloqueadas],
      missoesCumpridas: estado.gamificacao.missoesCumpridas,
      idsMissoesCumpridas: [...estado.gamificacao.idsMissoesCumpridas],
      missoesEncerradas: estado.gamificacao.missoesEncerradas,
      dataInicioMissaoAtual: estado.gamificacao.dataInicioMissaoAtual,
      depositosSobrou: estado.gamificacao.depositosSobrou,
      recordeAnterior: estado.gamificacao.recordeAnterior,
      ultimoAvisoCongelamento:
        aviso === null ? null : { data: aviso.data, mensagem: aviso.mensagem },
    },
  };
}
