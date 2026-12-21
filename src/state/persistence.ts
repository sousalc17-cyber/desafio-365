import { APLICATIVO, estadoParaJson } from './state';
import type { EstadoPersistido } from './state';
import { validarEstadoPersistido } from './validation';
import type { CodigoProblema } from './validation';

/** Chave única e identificável do estado do aplicativo no armazenamento local. */
export const CHAVE_ESTADO = `${APLICATIVO}:estado`;

/** Armazenamento mínimo compatível com localStorage, injetável para testes. */
export interface ArmazenamentoLocal {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

/** Orientação única para dado corrompido, no tom do README. */
export const MENSAGEM_DADO_CORROMPIDO =
  'Não conseguimos ler seu progresso salvo. Você pode importar um backup ou começar do zero. Nada foi apagado.';

export const MENSAGEM_ARMAZENAMENTO_INDISPONIVEL =
  'Não conseguimos acessar o progresso salvo neste navegador. Tente de novo em outro momento.';

export const MENSAGEM_ESTADO_INVALIDO_AO_SALVAR =
  'Não conseguimos salvar agora. Confira os dados do desafio e tente de novo.';

export const MENSAGEM_GRAVACAO_INDISPONIVEL =
  'Não conseguimos salvar neste navegador. Seus dados continuam como estavam.';

export const MENSAGEM_RESET_INDISPONIVEL =
  'Não conseguimos começar do zero neste navegador. Seus dados continuam como estavam.';

export type CodigoLeituraCorrompida = CodigoProblema | 'json-invalido';

export type ResultadoLeitura =
  | { readonly situacao: 'sem-dados' }
  | { readonly situacao: 'ok'; readonly estado: EstadoPersistido }
  | {
      readonly situacao: 'corrompido';
      readonly codigo: CodigoLeituraCorrompida;
      readonly motivo: string;
      /** Conteúdo bruto exatamente como estava salvo, preservado para a tela oferecer saída. */
      readonly bruto: string;
      readonly mensagem: string;
    }
  | {
      readonly situacao: 'indisponivel';
      readonly motivo: string;
      readonly mensagem: string;
    };

export type CodigoErroGravacao = 'estado-invalido' | 'armazenamento-indisponivel';

export type ResultadoGravacao =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly codigo: CodigoErroGravacao;
      readonly motivo: string;
      readonly mensagem: string;
    };

/**
 * Serializa o estado em texto JSON legível, com campos em ordem fixa.
 * Pura: não altera o estado recebido.
 */
export function serializarEstado(estado: EstadoPersistido): string {
  return JSON.stringify(estadoParaJson(estado), null, 2);
}

/**
 * Valida e grava o estado serializado na chave única do aplicativo.
 * Estado inválido não é gravado. Nunca lança exceção.
 */
export function salvarEstado(
  armazenamento: ArmazenamentoLocal,
  estado: EstadoPersistido,
): ResultadoGravacao {
  const validacao = validarEstadoPersistido(estado);
  if (!validacao.ok) {
    return {
      ok: false,
      codigo: 'estado-invalido',
      motivo: validacao.motivo,
      mensagem: MENSAGEM_ESTADO_INVALIDO_AO_SALVAR,
    };
  }

  const texto = serializarEstado(validacao.estado);
  try {
    armazenamento.setItem(CHAVE_ESTADO, texto);
  } catch {
    return {
      ok: false,
      codigo: 'armazenamento-indisponivel',
      motivo: 'O armazenamento recusou a gravação.',
      mensagem: MENSAGEM_GRAVACAO_INDISPONIVEL,
    };
  }
  return { ok: true };
}

/**
 * Lê o estado salvo e devolve resultado estruturado: primeiro uso (`sem-dados`),
 * estado restaurado (`ok`) ou dado corrompido com motivo e conteúdo bruto preservado.
 * Nunca lança exceção e nunca apaga nem sobrescreve a chave.
 */
export function carregarEstado(armazenamento: ArmazenamentoLocal): ResultadoLeitura {
  let bruto: string | null;
  try {
    bruto = armazenamento.getItem(CHAVE_ESTADO);
  } catch {
    return {
      situacao: 'indisponivel',
      motivo: 'O armazenamento não permitiu a leitura.',
      mensagem: MENSAGEM_ARMAZENAMENTO_INDISPONIVEL,
    };
  }

  if (bruto === null) {
    return { situacao: 'sem-dados' };
  }
  if (typeof bruto !== 'string') {
    return {
      situacao: 'corrompido',
      codigo: 'json-invalido',
      motivo: 'O conteúdo salvo não é um texto.',
      bruto: String(bruto),
      mensagem: MENSAGEM_DADO_CORROMPIDO,
    };
  }

  let valor: unknown;
  try {
    valor = JSON.parse(bruto);
  } catch {
    return {
      situacao: 'corrompido',
      codigo: 'json-invalido',
      motivo: 'O texto salvo não é um JSON válido.',
      bruto,
      mensagem: MENSAGEM_DADO_CORROMPIDO,
    };
  }

  const validacao = validarEstadoPersistido(valor);
  if (!validacao.ok) {
    return {
      situacao: 'corrompido',
      codigo: validacao.codigo,
      motivo: validacao.motivo,
      bruto,
      mensagem: MENSAGEM_DADO_CORROMPIDO,
    };
  }

  return { situacao: 'ok', estado: validacao.estado };
}

/**
 * Começa do zero: remove o estado salvo. Função explícita e separada, chamada somente
 * pela escolha da pessoa (por exemplo, na tela de dado corrompido). Nunca lança exceção.
 */
export function comecarDoZero(armazenamento: ArmazenamentoLocal): ResultadoGravacao {
  try {
    armazenamento.removeItem(CHAVE_ESTADO);
  } catch {
    return {
      ok: false,
      codigo: 'armazenamento-indisponivel',
      motivo: 'O armazenamento recusou a remoção.',
      mensagem: MENSAGEM_RESET_INDISPONIVEL,
    };
  }
  return { ok: true };
}
