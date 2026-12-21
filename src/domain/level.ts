import { calcularProgresso } from './progress';
import type { EstadoDesafio } from './types';

export interface MarcoNivel {
  readonly nivel: number;
  readonly percentual: number;
}

/** Marcos de nível a partir do percentual da grade riscada (valores riscados ÷ total). */
export const MARCOS_DE_NIVEL: readonly MarcoNivel[] = Object.freeze([
  Object.freeze({ nivel: 1, percentual: 0 }),
  Object.freeze({ nivel: 2, percentual: 5 }),
  Object.freeze({ nivel: 3, percentual: 10 }),
  Object.freeze({ nivel: 4, percentual: 20 }),
  Object.freeze({ nivel: 5, percentual: 35 }),
  Object.freeze({ nivel: 6, percentual: 50 }),
  Object.freeze({ nivel: 7, percentual: 65 }),
  Object.freeze({ nivel: 8, percentual: 80 }),
  Object.freeze({ nivel: 9, percentual: 90 }),
  Object.freeze({ nivel: 10, percentual: 100 }),
]);

/** Nível atual e o caminho até o próximo, sem nenhuma cobrança. */
export interface ResumoNivel {
  readonly nivel: number;
  /** Percentual da grade riscada (quantidade riscada ÷ quantidade total), com uma casa decimal. */
  readonly percentual: number;
  readonly valoresRiscados: number;
  readonly valoresTotais: number;
  /** Próximo nível, ou null no nível máximo. */
  readonly proximoNivel: number | null;
  /** Percentual do marco do próximo nível, ou null no nível máximo. */
  readonly proximoNivelPercentual: number | null;
  /** Quantos valores riscados faltam para atingir o próximo nível, ou null no nível máximo. */
  readonly valoresParaProximoNivel: number | null;
  /** Quantos pontos percentuais faltam para o próximo nível, ou null no nível máximo. */
  readonly pontosPercentuaisParaProximoNivel: number | null;
}

function arredondarUmaCasa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/**
 * Calcula o nível a partir do percentual da grade riscada.
 *
 * - O percentual considera a quantidade de valores riscados sobre o total do modo
 *   (não o valor em reais guardado).
 * - Os marcos são comparados com inteiros (riscados × 100 ≥ marco × total), então
 *   exatamente no percentual já conta para o nível, sem erro de ponto flutuante.
 * - No nível máximo, próximo nível e faltas são null.
 *
 * Pura: não altera o estado recebido.
 */
export function calcularNivel(estado: EstadoDesafio): ResumoNivel {
  const progresso = calcularProgresso(estado);
  const valoresTotais = progresso.quantidadeTotal;
  const valoresRiscados = progresso.quantidadeRiscada;
  const percentual = arredondarUmaCasa((valoresRiscados / valoresTotais) * 100);

  let indiceAtual = 0;
  for (let indice = 0; indice < MARCOS_DE_NIVEL.length; indice += 1) {
    const marco = MARCOS_DE_NIVEL[indice] as MarcoNivel;
    if (valoresRiscados * 100 >= marco.percentual * valoresTotais) {
      indiceAtual = indice;
    }
  }

  const atual = MARCOS_DE_NIVEL[indiceAtual] as MarcoNivel;
  const proximo = MARCOS_DE_NIVEL[indiceAtual + 1] ?? null;

  if (proximo === null) {
    return {
      nivel: atual.nivel,
      percentual,
      valoresRiscados,
      valoresTotais,
      proximoNivel: null,
      proximoNivelPercentual: null,
      valoresParaProximoNivel: null,
      pontosPercentuaisParaProximoNivel: null,
    };
  }

  const valoresDoMarco = Math.ceil((proximo.percentual * valoresTotais) / 100);
  const percentualExato = (valoresRiscados / valoresTotais) * 100;

  return {
    nivel: atual.nivel,
    percentual,
    valoresRiscados,
    valoresTotais,
    proximoNivel: proximo.nivel,
    proximoNivelPercentual: proximo.percentual,
    valoresParaProximoNivel: Math.max(0, valoresDoMarco - valoresRiscados),
    pontosPercentuaisParaProximoNivel: Math.max(0, arredondarUmaCasa(proximo.percentual - percentualExato)),
  };
}
