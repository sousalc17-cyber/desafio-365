import { APLICATIVO, estadoParaJson } from './state';
import type { EstadoPersistido } from './state';
import { validarEstadoPersistido } from './validation';
import type { CodigoProblema } from './validation';

/** Marcador que identifica um arquivo como backup do Desafio 365. */
export const TIPO_BACKUP = 'backup';

export type CodigoErroImportacao =
  | 'texto-vazio'
  | 'json-invalido'
  | 'nao-e-backup-do-desafio-365'
  | CodigoProblema;

export type ResultadoImportacao =
  | { readonly ok: true; readonly estado: EstadoPersistido }
  | {
      readonly ok: false;
      readonly codigo: CodigoErroImportacao;
      readonly motivo: string;
      readonly mensagem: string;
    };

export const MENSAGENS_IMPORTACAO: Readonly<Record<CodigoErroImportacao, string>> = Object.freeze({
  'texto-vazio':
    'Escolha um arquivo de backup do Desafio 365 em JSON. Nada foi alterado.',
  'json-invalido':
    'Não conseguimos ler esse arquivo como JSON. Escolha um backup do Desafio 365. Nada foi alterado.',
  'nao-e-backup-do-desafio-365':
    'Esse arquivo não é um backup do Desafio 365. Escolha um arquivo exportado aqui. Nada foi alterado.',
  'estrutura-invalida':
    'Esse backup não tem o formato esperado. Escolha outro arquivo. Nada foi alterado.',
  'versao-invalida':
    'Esse backup está com uma versão de formato desconhecida. Escolha outro arquivo. Nada foi alterado.',
  'versao-futura':
    'Esse backup foi feito em uma versão mais nova do Desafio 365. Atualize o app para importar. Nada foi alterado.',
  'campo-desconhecido':
    'Esse backup tem um campo desconhecido. Escolha outro arquivo. Nada foi alterado.',
  'modo-invalido':
    'Esse backup tem um modo de desafio desconhecido. Escolha outro arquivo. Nada foi alterado.',
  'riscos-invalidos':
    'Esse backup tem uma lista de valores riscados inválida. Escolha outro arquivo. Nada foi alterado.',
  'risco-invalido':
    'Esse backup tem um risco com formato inválido. Escolha outro arquivo. Nada foi alterado.',
  'valor-fora-do-modo':
    'Esse backup tem um valor que não existe no modo do desafio. Escolha outro arquivo. Nada foi alterado.',
  'valor-repetido':
    'Esse backup repete um valor já riscado. Escolha outro arquivo. Nada foi alterado.',
  'data-invalida':
    'Esse backup tem uma data inválida. Escolha outro arquivo. Nada foi alterado.',
  'data-final-antes-do-inicio':
    'Esse backup tem a data final antes da data de início. Escolha outro arquivo. Nada foi alterado.',
  'dias-de-pagamento-invalidos':
    'Esse backup precisa ter um ou dois dias de pagamento. Escolha outro arquivo. Nada foi alterado.',
  'dia-de-pagamento-fora-do-intervalo':
    'Esse backup tem um dia de pagamento fora de 1 a 31. Escolha outro arquivo. Nada foi alterado.',
  'dia-de-pagamento-repetido':
    'Esse backup repete um dia de pagamento. Escolha outro arquivo. Nada foi alterado.',
  'teto-diario-invalido':
    'Esse backup tem um teto diário inválido. Escolha outro arquivo. Nada foi alterado.',
  'nome-invalido':
    'Esse backup tem um nome inválido. Escolha outro arquivo. Nada foi alterado.',
  'apelido-invalido':
    'Esse backup tem um apelido inválido. Escolha outro arquivo. Nada foi alterado.',
  'arroba-invalida':
    'Esse backup tem uma arroba inválida. Escolha outro arquivo. Nada foi alterado.',
  'gamificacao-invalida':
    'Esse backup tem dados de gamificação incompletos. Escolha outro arquivo. Nada foi alterado.',
  'conquistas-invalidas':
    'Esse backup tem uma lista de medalhas inválida. Escolha outro arquivo. Nada foi alterado.',
  'conquista-desconhecida':
    'Esse backup tem uma medalha desconhecida. Escolha outro arquivo. Nada foi alterado.',
  'conquista-repetida':
    'Esse backup repete uma medalha. Escolha outro arquivo. Nada foi alterado.',
  'contador-invalido':
    'Esse backup tem um contador inválido. Escolha outro arquivo. Nada foi alterado.',
  'missoes-invalidas':
    'Esse backup tem uma lista de missões inválida. Escolha outro arquivo. Nada foi alterado.',
  'missao-id-invalido':
    'Esse backup tem uma missão com identificador inválido. Escolha outro arquivo. Nada foi alterado.',
  'missao-id-repetido':
    'Esse backup repete uma missão. Escolha outro arquivo. Nada foi alterado.',
  'aviso-congelamento-invalido':
    'Esse backup tem um aviso de congelamento inválido. Escolha outro arquivo. Nada foi alterado.',
});

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function falhaImportacao(
  codigo: CodigoErroImportacao,
  motivo: string,
): ResultadoImportacao {
  return { ok: false, codigo, motivo, mensagem: MENSAGENS_IMPORTACAO[codigo] };
}

/**
 * Exporta o estado como texto JSON legível, com o mesmo formato versionado e o
 * marcador de backup do Desafio 365. Pura: não altera o estado recebido.
 */
export function exportarBackup(estado: EstadoPersistido): string {
  return JSON.stringify(
    { aplicativo: APLICATIVO, tipo: TIPO_BACKUP, ...estadoParaJson(estado) },
    null,
    2,
  );
}

/**
 * Importa um backup em JSON: aceita somente o formato com marcador do Desafio 365,
 * valida tudo antes de devolver o estado e recusa qualquer outra coisa com código,
 * motivo e mensagem clara. Não grava nem altera nada; quem decide substituir o
 * progresso atual é a pessoa, na tela. Nunca lança exceção.
 */
export function importarBackup(texto: string): ResultadoImportacao {
  if (typeof texto !== 'string' || texto.trim().length === 0) {
    return falhaImportacao('texto-vazio', 'O texto do backup está vazio.');
  }

  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return falhaImportacao('json-invalido', 'O texto não é um JSON válido.');
  }

  if (!ehRegistro(bruto)) {
    return falhaImportacao(
      'nao-e-backup-do-desafio-365',
      'O conteúdo não tem o marcador de backup do Desafio 365.',
    );
  }
  if (bruto.aplicativo !== APLICATIVO || bruto.tipo !== TIPO_BACKUP) {
    return falhaImportacao(
      'nao-e-backup-do-desafio-365',
      'O arquivo não tem o marcador de backup do Desafio 365.',
    );
  }

  const conteudo: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(bruto)) {
    if (chave !== 'aplicativo' && chave !== 'tipo') {
      conteudo[chave] = valor;
    }
  }

  const validacao = validarEstadoPersistido(conteudo);
  if (!validacao.ok) {
    return falhaImportacao(validacao.codigo, validacao.motivo);
  }
  return { ok: true, estado: validacao.estado };
}
