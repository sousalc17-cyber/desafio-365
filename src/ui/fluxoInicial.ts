import type { ResultadoLeitura } from '../state/persistence';

/** Tela que deve aparecer ao abrir o protótipo, decidida a partir da leitura da issue #9. */
export type TelaInicial = 'configuracao' | 'inicio' | 'dado-corrompido' | 'armazenamento-indisponivel';

/**
 * Decide a tela inicial sem tocar no armazenamento:
 * - sem dados: configuração inicial;
 * - ok: confirmação mínima com a sugestão de hoje (a configuração não reaparece);
 * - corrompido: mensagem gentil com saída explícita para começar do zero;
 * - indisponível: mensagem gentil, sem apagar nada e sem fingir que salvou.
 */
export function decidirTelaInicial(leitura: ResultadoLeitura): TelaInicial {
  switch (leitura.situacao) {
    case 'sem-dados':
      return 'configuracao';
    case 'ok':
      return 'inicio';
    case 'corrompido':
      return 'dado-corrompido';
    case 'indisponivel':
      return 'armazenamento-indisponivel';
  }
}

/** Converte AAAA-MM-DD em DD/MM/AAAA para mostrar na tela. */
export function formatarDataParaTela(data: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!partes) {
    return data;
  }
  return `${partes[3]}/${partes[2]}/${partes[1]}`;
}
