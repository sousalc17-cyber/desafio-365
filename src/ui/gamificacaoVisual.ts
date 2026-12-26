import { MARCOS_DE_NIVEL } from '../domain/level';
import type { ResumoNivel } from '../domain/level';

/** Leitura visual do nível: faixa de XP dentro do nível atual, sem criar regra nova. */
export interface ProgressoNivelVisual {
  readonly nivel: number;
  readonly nivelMaximo: number;
  /** Percentual percorrido entre o marco do nível atual e o próximo marco (0 a 100). */
  readonly xpPercentual: number;
  readonly proximoNivel: number | null;
  readonly maximo: boolean;
}

/** Medidas do anel de progresso em pixels do viewBox, prontas para o SVG. */
export interface MedidasAnelProgresso {
  readonly percentual: number;
  readonly circunferencia: number;
  readonly deslocamento: number;
}

export function limitarPercentual(percentual: number): number {
  if (!Number.isFinite(percentual)) {
    return 0;
  }
  return Math.max(0, Math.min(100, percentual));
}

/**
 * Converte o nível calculado em `domain/level.ts` para uma barra de XP.
 * O XP é só a fração percorrida entre o marco atual e o próximo, derivada dos
 * mesmos marcos aprovados; não altera nem duplica a regra de nível.
 */
export function calcularProgressoNivelVisual(nivel: ResumoNivel): ProgressoNivelVisual {
  const ultimoMarco = MARCOS_DE_NIVEL[MARCOS_DE_NIVEL.length - 1];
  const nivelMaximo = ultimoMarco?.nivel ?? nivel.nivel;
  const marcoAtual = MARCOS_DE_NIVEL.find((marco) => marco.nivel === nivel.nivel);
  const proximoMarco =
    nivel.proximoNivel === null
      ? undefined
      : MARCOS_DE_NIVEL.find((marco) => marco.nivel === nivel.proximoNivel);

  if (marcoAtual === undefined || proximoMarco === undefined) {
    return {
      nivel: nivel.nivel,
      nivelMaximo,
      xpPercentual: 100,
      proximoNivel: null,
      maximo: true,
    };
  }

  const intervalo = proximoMarco.percentual - marcoAtual.percentual;
  const fracao = intervalo > 0 ? (nivel.percentual - marcoAtual.percentual) / intervalo : 0;
  const xpPercentual = Math.round(limitarPercentual(fracao * 100));

  return {
    nivel: nivel.nivel,
    nivelMaximo,
    xpPercentual,
    proximoNivel: proximoMarco.nivel,
    maximo: false,
  };
}

/** Circunferência e deslocamento do traço para um anel de progresso de 0 a 100%. */
export function calcularAnelProgresso(percentual: number, raio = 48): MedidasAnelProgresso {
  const limitado = limitarPercentual(percentual);
  const circunferencia = 2 * Math.PI * raio;
  return {
    percentual: limitado,
    circunferencia,
    deslocamento: circunferencia * (1 - limitado / 100),
  };
}

/**
 * Percentual inteiro de progresso de uma medalha (0 a 100), só para a barra
 * visual do quadro de medalhas. Medalhas com meta zero ficam em 0%.
 */
export function calcularPercentualConquista(progressoAtual: number, meta: number): number {
  if (!Number.isFinite(progressoAtual) || !Number.isFinite(meta) || meta <= 0) {
    return 0;
  }
  return Math.round(limitarPercentual((progressoAtual / meta) * 100));
}

/** "0 dias", "1 dia", "3 dias" — para sequência e recorde. */
export function formatarDias(quantidade: number): string {
  return `${quantidade} ${quantidade === 1 ? 'dia' : 'dias'}`;
}
