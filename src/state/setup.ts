import { ehDataCivilValida, somarDias } from '../domain/dates';
import { MODOS } from '../domain/grid';
import type { DataCivil, ModoDesafio } from '../domain/types';
import {
  FORMATO_ARROBA,
  TAMANHO_MAXIMO_APELIDO,
  TAMANHO_MAXIMO_ARROBA,
  TAMANHO_MAXIMO_NOME,
  criarEstadoInicialPersistido,
  normalizarArroba,
} from './state';
import type { EstadoPersistido } from './state';

/** Textos curtos e gentis da configuração inicial, no tom do README. */
export const MENSAGENS_CONFIGURACAO = Object.freeze({
  modoInvalido: 'Escolha o Desafio 30 ou o Desafio 365.',
  diaObrigatorio: 'Informe pelo menos um dia de pagamento, de 1 a 31.',
  diaForaDoIntervalo: 'O dia de pagamento precisa ser um número inteiro de 1 a 31.',
  diaRepetido: 'Os dois dias de pagamento precisam ser diferentes.',
  tetoInvalido: 'O teto diário precisa ser um valor inteiro em reais, a partir de R$ 1, ou ficar vazio.',
  nomeLongo: 'O nome pode ter até 40 caracteres. Pode ficar vazio.',
  apelidoLongo: 'O apelido pode ter até 30 caracteres. Pode ficar vazio.',
  arrobaLonga: 'A arroba pode ter até 20 caracteres. Pode ficar vazia.',
  arrobaInvalida: 'Use letras, números, ponto, hífen ou sublinhado na arroba, sem espaços.',
  dataHojeInvalida: 'Não conseguimos identificar a data de hoje. Tente de novo em outro momento.',
});

/** Dados digitados na tela de configuração inicial (textos como a pessoa digitou). */
export interface EntradaConfiguracao {
  readonly modo: ModoDesafio;
  readonly hoje: DataCivil;
  readonly primeiroDiaPagamento: string;
  readonly segundoDiaPagamento?: string;
  readonly tetoDiario?: string;
  readonly nome?: string;
  readonly apelido?: string;
  readonly arroba?: string;
}

/** Orientações curtas junto de cada campo; ausente quando o campo está válido. */
export interface ErrosConfiguracao {
  readonly modo?: string;
  readonly geral?: string;
  readonly primeiroDiaPagamento?: string;
  readonly segundoDiaPagamento?: string;
  readonly tetoDiario?: string;
  readonly nome?: string;
  readonly apelido?: string;
  readonly arroba?: string;
}

export type ResultadoConfiguracao =
  | { readonly ok: true; readonly estado: EstadoPersistido }
  | { readonly ok: false; readonly erros: ErrosConfiguracao };

export interface DatasDoDesafio {
  readonly dataInicio: DataCivil;
  readonly dataFinal: DataCivil;
  /** Total de dias contando o dia de início. */
  readonly quantidadeDias: number;
}

const SOMENTE_DIGITOS = /^\d+$/;

function lerDia(texto: string): number | null {
  const limpo = texto.trim();
  if (!SOMENTE_DIGITOS.test(limpo)) {
    return null;
  }
  const dia = Number(limpo);
  return Number.isSafeInteger(dia) && dia >= 1 && dia <= 31 ? dia : null;
}

/**
 * Calcula início e data final do desafio contando o dia de início:
 * Desafio 30 termina 29 dias depois; modo 365 termina 364 dias depois.
 * Pura; devolve null se o modo ou a data de início forem inválidos.
 */
export function calcularDatasDoDesafio(
  modo: ModoDesafio,
  dataInicio: DataCivil,
): DatasDoDesafio | null {
  if (modo !== '30' && modo !== '365') {
    return null;
  }
  if (typeof dataInicio !== 'string' || !ehDataCivilValida(dataInicio)) {
    return null;
  }
  const quantidadeDias = MODOS[modo].quantidadeValores;
  return {
    dataInicio,
    dataFinal: somarDias(dataInicio, quantidadeDias - 1),
    quantidadeDias,
  };
}

/**
 * Valida os dados da configuração inicial e monta o estado persistido completo:
 * riscos vazios, gamificação zerada, datas calculadas a partir de hoje.
 *
 * Pura: não grava nada e não altera a entrada. Campo inválido vira orientação
 * curta no próprio campo; apelido e teto vazios são aceitos.
 */
export function montarEstadoInicial(entrada: EntradaConfiguracao): ResultadoConfiguracao {
  const erros: {
    modo?: string;
    geral?: string;
    primeiroDiaPagamento?: string;
    segundoDiaPagamento?: string;
    tetoDiario?: string;
    nome?: string;
    apelido?: string;
    arroba?: string;
  } = {};

  const modo: ModoDesafio | null =
    entrada.modo === '30' || entrada.modo === '365' ? entrada.modo : null;
  if (modo === null) {
    erros.modo = MENSAGENS_CONFIGURACAO.modoInvalido;
  }

  const hoje = entrada.hoje;
  let datas: DatasDoDesafio | null = null;
  if (typeof hoje !== 'string' || !ehDataCivilValida(hoje)) {
    erros.geral = MENSAGENS_CONFIGURACAO.dataHojeInvalida;
  } else if (modo !== null) {
    datas = calcularDatasDoDesafio(modo, hoje);
  }

  const diasDePagamento: number[] = [];
  const primeiroTexto =
    typeof entrada.primeiroDiaPagamento === 'string' ? entrada.primeiroDiaPagamento.trim() : '';
  if (primeiroTexto.length === 0) {
    erros.primeiroDiaPagamento = MENSAGENS_CONFIGURACAO.diaObrigatorio;
  } else {
    const primeiroDia = lerDia(primeiroTexto);
    if (primeiroDia === null) {
      erros.primeiroDiaPagamento = MENSAGENS_CONFIGURACAO.diaForaDoIntervalo;
    } else {
      diasDePagamento.push(primeiroDia);
    }
  }

  const segundoTexto =
    typeof entrada.segundoDiaPagamento === 'string' ? entrada.segundoDiaPagamento.trim() : '';
  if (segundoTexto.length > 0) {
    const segundoDia = lerDia(segundoTexto);
    if (segundoDia === null) {
      erros.segundoDiaPagamento = MENSAGENS_CONFIGURACAO.diaForaDoIntervalo;
    } else if (diasDePagamento.includes(segundoDia)) {
      erros.segundoDiaPagamento = MENSAGENS_CONFIGURACAO.diaRepetido;
    } else {
      diasDePagamento.push(segundoDia);
    }
  }

  const tetoTexto = typeof entrada.tetoDiario === 'string' ? entrada.tetoDiario.trim() : '';
  let tetoDiario: number | null = null;
  if (tetoTexto.length > 0) {
    const valor = SOMENTE_DIGITOS.test(tetoTexto) ? Number(tetoTexto) : Number.NaN;
    if (!Number.isSafeInteger(valor) || valor < 1) {
      erros.tetoDiario = MENSAGENS_CONFIGURACAO.tetoInvalido;
    } else {
      tetoDiario = valor;
    }
  }

  const nomeTexto = typeof entrada.nome === 'string' ? entrada.nome.trim() : '';
  let nome = '';
  if (nomeTexto.length > TAMANHO_MAXIMO_NOME) {
    erros.nome = MENSAGENS_CONFIGURACAO.nomeLongo;
  } else {
    nome = nomeTexto;
  }

  const apelidoTexto = typeof entrada.apelido === 'string' ? entrada.apelido.trim() : '';
  let apelido = '';
  if (apelidoTexto.length > TAMANHO_MAXIMO_APELIDO) {
    erros.apelido = MENSAGENS_CONFIGURACAO.apelidoLongo;
  } else {
    apelido = apelidoTexto;
  }

  const arrobaSemArrobas = normalizarArroba(
    typeof entrada.arroba === 'string' ? entrada.arroba : '',
  );
  let arroba = '';
  if (arrobaSemArrobas.length > TAMANHO_MAXIMO_ARROBA) {
    erros.arroba = MENSAGENS_CONFIGURACAO.arrobaLonga;
  } else if (arrobaSemArrobas.length > 0 && !FORMATO_ARROBA.test(arrobaSemArrobas)) {
    erros.arroba = MENSAGENS_CONFIGURACAO.arrobaInvalida;
  } else {
    arroba = arrobaSemArrobas;
  }

  if (Object.keys(erros).length > 0 || modo === null || datas === null) {
    return { ok: false, erros };
  }

  return {
    ok: true,
    estado: criarEstadoInicialPersistido({
      modo,
      dataInicioDesafio: datas.dataInicio,
      dataFinalDesafio: datas.dataFinal,
      diasDePagamento,
      tetoDiario,
      nome,
      apelido,
      arroba,
    }),
  };
}
