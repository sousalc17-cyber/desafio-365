import { ehDataCivilValida, somarDias } from './dates';
import type { DataCivil, EstadoDesafio } from './types';

/** Congelamentos que a pessoa tem ao começar o desafio. */
export const CONGELAMENTOS_INICIAIS = 1;

/** Máximo de congelamentos guardados ao mesmo tempo. */
export const TETO_CONGELAMENTOS = 3;

/** Marcos de sequência que dão +1 congelamento, cada um uma única vez. */
export const MARCOS_DE_CONGELAMENTO: readonly number[] = Object.freeze([7, 30, 100]);

/** Retrato da sequência de dias, do recorde e dos congelamentos em uma data. */
export interface ResumoSequencia {
  /** Dias consecutivos com depósito (ou segurados por congelamento) até hoje. */
  readonly sequenciaAtual: number;
  /** Maior sequência já alcançada; nunca diminui. */
  readonly recorde: number;
  /** Congelamentos ainda disponíveis (0 a 3). */
  readonly congelamentosDisponiveis: number;
  /** Se algum congelamento foi consumido automaticamente em dia em branco. */
  readonly congelamentoConsumido: boolean;
  /** Datas civis em que houve consumo, em ordem crescente. */
  readonly datasDeCongelamentoConsumido: readonly DataCivil[];
  /** Aviso gentil quando houve consumo; null caso contrário. */
  readonly aviso: string | null;
  /** Marcos já alcançados (7, 30, 100), cada um uma única vez. */
  readonly marcosAlcancados: readonly number[];
}

export type ResultadoSequencia =
  | { readonly ok: true; readonly sequencia: ResumoSequencia }
  | { readonly ok: false; readonly erro: 'hoje-invalido' };

function diaMes(data: DataCivil): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`;
}

function montarAviso(
  consumos: readonly DataCivil[],
  sequenciaAtual: number,
  recorde: number,
  hoje: DataCivil,
  pausouDepoisDoUltimoConsumo: boolean,
): string {
  const quantidade = consumos.length;
  const continua = sequenciaAtual > 0 && !pausouDepoisDoUltimoConsumo;
  const recordeTexto = recorde === 1 ? '1 dia' : `${recorde} dias`;

  if (continua) {
    if (quantidade === 1) {
      const unico = consumos[0] as DataCivil;
      if (unico === somarDias(hoje, -1)) {
        return 'Ontem foi dia em branco. Usamos seu congelamento e sua sequência continua.';
      }
      return `O dia ${diaMes(unico)} ficou em branco. Usamos seu congelamento e sua sequência continua.`;
    }
    return `Foram ${quantidade} dias em branco. Usamos ${quantidade} congelamentos e sua sequência continua.`;
  }

  if (quantidade === 1) {
    return `Usamos seu congelamento em um dia em branco. A sequência pausou, e seu recorde de ${recordeTexto} continua salvo.`;
  }
  return `Usamos seus ${quantidade} congelamentos em dias em branco. A sequência pausou, e seu recorde de ${recordeTexto} continua salvo.`;
}

/**
 * Calcula sequência atual, recorde, congelamentos e avisos a partir das datas dos riscos.
 *
 * Regras:
 * - Vários riscos no mesmo dia contam como um dia só.
 * - Hoje ainda sem depósito não quebra nada: a sequência que terminou ontem segue viva.
 * - Cada dia inteiro em branco (anterior a hoje) com sequência ativa consome 1 congelamento;
 *   sem congelamento, a sequência zera, mas recorde e progresso ficam intactos.
 * - Começa com 1 congelamento e ganha +1 ao alcançar 7, 30 e 100 dias de sequência, uma vez
 *   cada, com teto de 3 guardados.
 * - Datas de risco no futuro (depois de hoje) são ignoradas.
 *
 * Pura: não altera o estado nem as datas recebidas.
 */
export function calcularSequencia(estado: EstadoDesafio, hoje: DataCivil): ResultadoSequencia {
  if (typeof hoje !== 'string' || !ehDataCivilValida(hoje)) {
    return { ok: false, erro: 'hoje-invalido' };
  }

  // Datas civis AAAA-MM-DD comparam em ordem cronológica como texto.
  const diasComRisco = new Set<DataCivil>();
  for (const risco of estado.riscos) {
    if (risco.data <= hoje) {
      diasComRisco.add(risco.data);
    }
  }

  if (diasComRisco.size === 0) {
    return {
      ok: true,
      sequencia: {
        sequenciaAtual: 0,
        recorde: 0,
        congelamentosDisponiveis: CONGELAMENTOS_INICIAIS,
        congelamentoConsumido: false,
        datasDeCongelamentoConsumido: [],
        aviso: null,
        marcosAlcancados: [],
      },
    };
  }

  let primeiroDia = hoje;
  for (const dia of diasComRisco) {
    if (dia < primeiroDia) {
      primeiroDia = dia;
    }
  }

  let sequenciaAtual = 0;
  let recorde = 0;
  let congelamentos = CONGELAMENTOS_INICIAIS;
  const consumos: DataCivil[] = [];
  const marcosAlcancados: number[] = [];
  let pausouDepoisDoUltimoConsumo = false;

  let dia = primeiroDia;
  while (dia <= hoje) {
    if (diasComRisco.has(dia)) {
      sequenciaAtual += 1;
      if (sequenciaAtual > recorde) {
        recorde = sequenciaAtual;
      }
      for (const marco of MARCOS_DE_CONGELAMENTO) {
        if (recorde >= marco && !marcosAlcancados.includes(marco)) {
          marcosAlcancados.push(marco);
          congelamentos = Math.min(TETO_CONGELAMENTOS, congelamentos + 1);
        }
      }
    } else if (dia < hoje && sequenciaAtual > 0) {
      // Dia inteiro em branco com sequência ativa: o congelamento segura, se houver.
      if (congelamentos > 0) {
        congelamentos -= 1;
        consumos.push(dia);
        pausouDepoisDoUltimoConsumo = false;
      } else {
        sequenciaAtual = 0;
        pausouDepoisDoUltimoConsumo = true;
      }
    }
    // Hoje sem depósito: o dia ainda não acabou, nada é consumido nem quebrado.
    dia = somarDias(dia, 1);
  }

  const congelamentoConsumido = consumos.length > 0;
  return {
    ok: true,
    sequencia: {
      sequenciaAtual,
      recorde,
      congelamentosDisponiveis: congelamentos,
      congelamentoConsumido,
      datasDeCongelamentoConsumido: consumos,
      aviso: congelamentoConsumido
        ? montarAviso(consumos, sequenciaAtual, recorde, hoje, pausouDepoisDoUltimoConsumo)
        : null,
      marcosAlcancados,
    },
  };
}
