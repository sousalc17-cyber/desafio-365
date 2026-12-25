import { CONQUISTAS } from '../domain/achievements';
import type { IdConquista } from '../domain/achievements';
import { ehDataCivilValida } from '../domain/dates';
import { valorPertenceAoModo } from '../domain/grid';
import type { DataCivil, ModoDesafio, Risco } from '../domain/types';
import {
  FORMATO_ARROBA,
  TAMANHO_MAXIMO_APELIDO,
  TAMANHO_MAXIMO_ARROBA,
  TAMANHO_MAXIMO_MENSAGEM_AVISO,
  TAMANHO_MAXIMO_NOME,
  VERSAO_FORMATO,
} from './state';
import type {
  AvisoCongelamentoRegistrado,
  EstadoPersistido,
  GamificacaoPersistida,
} from './state';

/** Motivos estruturados pelos quais um estado persistido é considerado inválido. */
export type CodigoProblema =
  | 'estrutura-invalida'
  | 'versao-invalida'
  | 'versao-futura'
  | 'campo-desconhecido'
  | 'modo-invalido'
  | 'riscos-invalidos'
  | 'risco-invalido'
  | 'valor-fora-do-modo'
  | 'valor-repetido'
  | 'data-invalida'
  | 'data-final-antes-do-inicio'
  | 'dias-de-pagamento-invalidos'
  | 'dia-de-pagamento-fora-do-intervalo'
  | 'dia-de-pagamento-repetido'
  | 'teto-diario-invalido'
  | 'nome-invalido'
  | 'apelido-invalido'
  | 'arroba-invalida'
  | 'gamificacao-invalida'
  | 'conquistas-invalidas'
  | 'conquista-desconhecida'
  | 'conquista-repetida'
  | 'contador-invalido'
  | 'missoes-invalidas'
  | 'missao-id-invalido'
  | 'missao-id-repetido'
  | 'aviso-congelamento-invalido';

export type ResultadoValidacao =
  | { readonly ok: true; readonly estado: EstadoPersistido }
  | { readonly ok: false; readonly codigo: CodigoProblema; readonly motivo: string };

const CAMPOS_ESTADO: ReadonlySet<string> = new Set([
  'versao',
  'modo',
  'riscos',
  'dataInicioDesafio',
  'dataFinalDesafio',
  'diasDePagamento',
  'tetoDiario',
  'nome',
  'apelido',
  'arroba',
  'gamificacao',
]);

const CAMPOS_GAMIFICACAO: readonly string[] = Object.freeze([
  'idsConquistasDesbloqueadas',
  'missoesCumpridas',
  'idsMissoesCumpridas',
  'missoesEncerradas',
  'dataInicioMissaoAtual',
  'depositosSobrou',
  'recordeAnterior',
  'ultimoAvisoCongelamento',
]);

const CAMPOS_GAMIFICACAO_CONHECIDOS: ReadonlySet<string> = new Set(CAMPOS_GAMIFICACAO);

const IDS_CONQUISTAS_CONHECIDOS: ReadonlySet<string> = new Set(
  CONQUISTAS.map((conquista) => conquista.id),
);

/** Formato dos ids estáveis de missão da issue #8: missao-AAAA-MM-DD-<tipo>. */
const FORMATO_ID_MISSAO =
  /^missao-(\d{4}-\d{2}-\d{2})-(?:cinco-valores|quatro-dias|dia-de-pagamento)$/;

function ehObjetoSimples(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function ehInteiroNaoNegativo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0;
}

function ehIdMissaoConhecido(valor: unknown): valor is string {
  if (typeof valor !== 'string') {
    return false;
  }
  const partes = FORMATO_ID_MISSAO.exec(valor);
  if (!partes) {
    return false;
  }
  const data = partes[1];
  return data !== undefined && ehDataCivilValida(data);
}

function falha(codigo: CodigoProblema, motivo: string): ResultadoValidacao {
  return { ok: false, codigo, motivo };
}

/**
 * Valida por completo um estado persistido, sem corrigir nem descartar nada.
 * Qualquer campo desconhecido ou inválido torna o estado inválido. Nome e arroba
 * podem faltar em estados antigos e entram com padrão vazio (migração segura).
 * Reaproveita as regras do domínio: modo/valores (`grid`), datas civis (`dates`),
 * medalhas conhecidas (`achievements`) e formato dos ids de missão (`mission`).
 *
 * Pura: não altera o valor recebido e devolve estruturas novas.
 */
export function validarEstadoPersistido(valor: unknown): ResultadoValidacao {
  if (!ehObjetoSimples(valor)) {
    return falha('estrutura-invalida', 'O conteúdo precisa ser um objeto.');
  }

  const versao = valor.versao;
  if (typeof versao !== 'number' || !Number.isInteger(versao) || versao < 1) {
    return falha('versao-invalida', 'A versão do formato precisa ser um número inteiro maior ou igual a 1.');
  }
  if (versao > VERSAO_FORMATO) {
    return falha(
      'versao-futura',
      `A versão ${versao} do formato é mais nova do que a conhecida (${VERSAO_FORMATO}).`,
    );
  }
  if (versao !== VERSAO_FORMATO) {
    return falha('versao-invalida', `A versão ${versao} do formato não é conhecida.`);
  }

  for (const chave of Object.keys(valor)) {
    if (!CAMPOS_ESTADO.has(chave)) {
      return falha('campo-desconhecido', `O campo "${chave}" não faz parte do formato.`);
    }
  }

  const modoBruto = valor.modo;
  if (modoBruto !== '365' && modoBruto !== '30') {
    return falha('modo-invalido', 'O modo precisa ser "365" ou "30".');
  }
  const modo: ModoDesafio = modoBruto;

  const riscosBrutos = valor.riscos;
  if (!Array.isArray(riscosBrutos)) {
    return falha('riscos-invalidos', 'A lista de riscos precisa ser uma lista.');
  }
  const riscos: Risco[] = [];
  const valoresRiscados = new Set<number>();
  for (const item of riscosBrutos) {
    if (!ehObjetoSimples(item)) {
      return falha('risco-invalido', 'Cada risco precisa ter valor e data.');
    }
    for (const chave of Object.keys(item)) {
      if (chave !== 'valor' && chave !== 'data') {
        return falha('risco-invalido', `O risco tem um campo desconhecido: "${chave}".`);
      }
    }
    if (!('valor' in item) || !('data' in item)) {
      return falha('risco-invalido', 'Cada risco precisa ter valor e data.');
    }
    const valorRisco = item.valor;
    if (
      typeof valorRisco !== 'number' ||
      !Number.isInteger(valorRisco) ||
      !valorPertenceAoModo(modo, valorRisco)
    ) {
      return falha(
        'valor-fora-do-modo',
        `O valor ${String(valorRisco)} não existe no modo ${modo}.`,
      );
    }
    if (valoresRiscados.has(valorRisco)) {
      return falha('valor-repetido', `O valor ${valorRisco} aparece mais de uma vez.`);
    }
    const dataRisco = item.data;
    if (typeof dataRisco !== 'string' || !ehDataCivilValida(dataRisco)) {
      return falha('data-invalida', 'Há um risco com data inválida.');
    }
    valoresRiscados.add(valorRisco);
    riscos.push({ valor: valorRisco, data: dataRisco });
  }

  const dataInicio = valor.dataInicioDesafio;
  if (typeof dataInicio !== 'string' || !ehDataCivilValida(dataInicio)) {
    return falha('data-invalida', 'A data de início do desafio é inválida.');
  }
  const dataFinal = valor.dataFinalDesafio;
  if (typeof dataFinal !== 'string' || !ehDataCivilValida(dataFinal)) {
    return falha('data-invalida', 'A data final do desafio é inválida.');
  }
  if (dataFinal < dataInicio) {
    return falha('data-final-antes-do-inicio', 'A data final do desafio é anterior à data de início.');
  }

  const diasBrutos = valor.diasDePagamento;
  if (!Array.isArray(diasBrutos) || diasBrutos.length < 1 || diasBrutos.length > 2) {
    return falha('dias-de-pagamento-invalidos', 'Informe um ou dois dias de pagamento.');
  }
  const diasDePagamento: number[] = [];
  for (const dia of diasBrutos) {
    if (typeof dia !== 'number' || !Number.isInteger(dia) || dia < 1 || dia > 31) {
      return falha(
        'dia-de-pagamento-fora-do-intervalo',
        'Cada dia de pagamento precisa ser um número inteiro de 1 a 31.',
      );
    }
    if (diasDePagamento.includes(dia)) {
      return falha('dia-de-pagamento-repetido', `O dia de pagamento ${dia} aparece mais de uma vez.`);
    }
    diasDePagamento.push(dia);
  }

  const tetoBruto = valor.tetoDiario;
  let tetoDiario: number | null;
  if (tetoBruto === null) {
    tetoDiario = null;
  } else if (
    typeof tetoBruto === 'number' &&
    Number.isInteger(tetoBruto) &&
    tetoBruto >= 1
  ) {
    tetoDiario = tetoBruto;
  } else {
    return falha(
      'teto-diario-invalido',
      'O teto diário precisa ser um número inteiro maior ou igual a 1, ou ficar vazio.',
    );
  }

  // O nome e a arroba podem faltar em estados salvos antes da issue #17.
  // Nesse caso entram com padrão vazio, sem descartar nem alterar o resto do estado.
  const nomeBruto = valor.nome;
  let nome = '';
  if (nomeBruto !== undefined) {
    if (typeof nomeBruto !== 'string' || nomeBruto.length > TAMANHO_MAXIMO_NOME) {
      return falha(
        'nome-invalido',
        `O nome precisa ser um texto de até ${TAMANHO_MAXIMO_NOME} caracteres.`,
      );
    }
    nome = nomeBruto;
  }

  const apelido = valor.apelido;
  if (typeof apelido !== 'string' || apelido.length > TAMANHO_MAXIMO_APELIDO) {
    return falha(
      'apelido-invalido',
      `O apelido precisa ser um texto de até ${TAMANHO_MAXIMO_APELIDO} caracteres.`,
    );
  }

  const arrobaBruta = valor.arroba;
  let arroba = '';
  if (arrobaBruta !== undefined) {
    if (
      typeof arrobaBruta !== 'string' ||
      arrobaBruta.length > TAMANHO_MAXIMO_ARROBA ||
      (arrobaBruta.length > 0 && !FORMATO_ARROBA.test(arrobaBruta))
    ) {
      return falha(
        'arroba-invalida',
        `A arroba precisa ser um texto de até ${TAMANHO_MAXIMO_ARROBA} caracteres, sem @ e sem espaços.`,
      );
    }
    arroba = arrobaBruta;
  }

  const gamificacaoBruta = valor.gamificacao;
  if (!ehObjetoSimples(gamificacaoBruta)) {
    return falha('gamificacao-invalida', 'Os dados de gamificação precisam ser um objeto.');
  }
  for (const chave of Object.keys(gamificacaoBruta)) {
    if (!CAMPOS_GAMIFICACAO_CONHECIDOS.has(chave)) {
      return falha('campo-desconhecido', `O campo "${chave}" não faz parte da gamificação.`);
    }
  }
  for (const campo of CAMPOS_GAMIFICACAO) {
    if (!(campo in gamificacaoBruta)) {
      return falha('gamificacao-invalida', `Falta o campo "${campo}" na gamificação.`);
    }
  }

  const conquistasBrutas = gamificacaoBruta.idsConquistasDesbloqueadas;
  if (!Array.isArray(conquistasBrutas)) {
    return falha('conquistas-invalidas', 'A lista de medalhas desbloqueadas precisa ser uma lista.');
  }
  const idsConquistasDesbloqueadas: IdConquista[] = [];
  for (const item of conquistasBrutas) {
    if (typeof item !== 'string' || !IDS_CONQUISTAS_CONHECIDOS.has(item)) {
      return falha('conquista-desconhecida', `A medalha "${String(item)}" não é conhecida.`);
    }
    if (idsConquistasDesbloqueadas.includes(item as IdConquista)) {
      return falha('conquista-repetida', `A medalha "${item}" aparece mais de uma vez.`);
    }
    idsConquistasDesbloqueadas.push(item as IdConquista);
  }

  const contadores: ReadonlyArray<readonly [string, unknown]> = [
    ['missoesCumpridas', gamificacaoBruta.missoesCumpridas],
    ['missoesEncerradas', gamificacaoBruta.missoesEncerradas],
    ['depositosSobrou', gamificacaoBruta.depositosSobrou],
  ];
  for (const [nome, contador] of contadores) {
    if (!ehInteiroNaoNegativo(contador)) {
      return falha(
        'contador-invalido',
        `O contador "${nome}" precisa ser um número inteiro maior ou igual a 0.`,
      );
    }
  }
  const missoesCumpridas = gamificacaoBruta.missoesCumpridas as number;
  const missoesEncerradas = gamificacaoBruta.missoesEncerradas as number;
  const depositosSobrou = gamificacaoBruta.depositosSobrou as number;

  const idsMissoesBrutas = gamificacaoBruta.idsMissoesCumpridas;
  if (!Array.isArray(idsMissoesBrutas)) {
    return falha('missoes-invalidas', 'A lista de missões cumpridas precisa ser uma lista.');
  }
  const idsMissoesCumpridas: string[] = [];
  for (const item of idsMissoesBrutas) {
    if (!ehIdMissaoConhecido(item)) {
      return falha(
        'missao-id-invalido',
        `A missão "${String(item)}" não segue o formato conhecido.`,
      );
    }
    if (idsMissoesCumpridas.includes(item)) {
      return falha('missao-id-repetido', `A missão "${item}" aparece mais de uma vez.`);
    }
    idsMissoesCumpridas.push(item);
  }

  const inicioMissaoBruto = gamificacaoBruta.dataInicioMissaoAtual;
  let dataInicioMissaoAtual: DataCivil | null;
  if (inicioMissaoBruto === null) {
    dataInicioMissaoAtual = null;
  } else if (typeof inicioMissaoBruto === 'string' && ehDataCivilValida(inicioMissaoBruto)) {
    dataInicioMissaoAtual = inicioMissaoBruto;
  } else {
    return falha('data-invalida', 'A data de início da missão atual é inválida.');
  }

  const recordeBruto = gamificacaoBruta.recordeAnterior;
  let recordeAnterior: number | null;
  if (recordeBruto === null) {
    recordeAnterior = null;
  } else if (ehInteiroNaoNegativo(recordeBruto)) {
    recordeAnterior = recordeBruto;
  } else {
    return falha(
      'contador-invalido',
      'O recorde anterior precisa ser um número inteiro maior ou igual a 0.',
    );
  }

  const avisoBruto = gamificacaoBruta.ultimoAvisoCongelamento;
  let ultimoAvisoCongelamento: AvisoCongelamentoRegistrado | null;
  if (avisoBruto === null) {
    ultimoAvisoCongelamento = null;
  } else if (!ehObjetoSimples(avisoBruto)) {
    return falha(
      'aviso-congelamento-invalido',
      'O último aviso de congelamento precisa ter data e mensagem.',
    );
  } else {
    for (const chave of Object.keys(avisoBruto)) {
      if (chave !== 'data' && chave !== 'mensagem') {
        return falha(
          'aviso-congelamento-invalido',
          `O aviso de congelamento tem um campo desconhecido: "${chave}".`,
        );
      }
    }
    if (!('data' in avisoBruto) || !('mensagem' in avisoBruto)) {
      return falha(
        'aviso-congelamento-invalido',
        'O último aviso de congelamento precisa ter data e mensagem.',
      );
    }
    const dataAviso = avisoBruto.data;
    if (typeof dataAviso !== 'string' || !ehDataCivilValida(dataAviso)) {
      return falha('aviso-congelamento-invalido', 'A data do último aviso de congelamento é inválida.');
    }
    const mensagemAviso = avisoBruto.mensagem;
    if (
      typeof mensagemAviso !== 'string' ||
      mensagemAviso.length === 0 ||
      mensagemAviso.length > TAMANHO_MAXIMO_MENSAGEM_AVISO
    ) {
      return falha(
        'aviso-congelamento-invalido',
        'A mensagem do último aviso de congelamento é inválida.',
      );
    }
    ultimoAvisoCongelamento = { data: dataAviso, mensagem: mensagemAviso };
  }

  const gamificacao: GamificacaoPersistida = {
    idsConquistasDesbloqueadas,
    missoesCumpridas,
    idsMissoesCumpridas,
    missoesEncerradas,
    dataInicioMissaoAtual,
    depositosSobrou,
    recordeAnterior,
    ultimoAvisoCongelamento,
  };

  return {
    ok: true,
    estado: {
      versao: VERSAO_FORMATO,
      modo,
      riscos,
      dataInicioDesafio: dataInicio,
      dataFinalDesafio: dataFinal,
      diasDePagamento,
      tetoDiario,
      nome,
      apelido,
      arroba,
      gamificacao,
    },
  };
}
