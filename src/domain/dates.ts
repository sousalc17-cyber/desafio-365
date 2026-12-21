import type { DataCivil } from './types';

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_POR_DIA = 86_400_000;

export interface PartesData {
  readonly ano: number;
  readonly mes: number;
  readonly dia: number;
}

/** Confere se o texto é uma data civil real no formato AAAA-MM-DD (ex.: recusa 2026-02-30). */
export function ehDataCivilValida(texto: string): texto is DataCivil {
  const partes = FORMATO_DATA.exec(texto);
  if (!partes) return false;

  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);

  const conferencia = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    conferencia.getUTCFullYear() === ano &&
    conferencia.getUTCMonth() === mes - 1 &&
    conferencia.getUTCDate() === dia
  );
}

function montarDataCivil(ano: number, mes: number, dia: number): DataCivil {
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Converte um instante para a data civil do fuso local da pessoa (AAAA-MM-DD). */
export function dataCivilDe(instante: Date): DataCivil {
  return montarDataCivil(instante.getFullYear(), instante.getMonth() + 1, instante.getDate());
}

/** Data civil de hoje no fuso local; recebe o relógio por parâmetro para ser testável. */
export function hojeCivil(agora: Date = new Date()): DataCivil {
  return dataCivilDe(agora);
}

/** Separa uma data civil válida em ano, mês (1–12) e dia. */
export function partesDaData(data: DataCivil): PartesData {
  const partes = FORMATO_DATA.exec(data);
  if (!partes) {
    throw new Error(`Data civil inválida: ${data}`);
  }
  return { ano: Number(partes[1]), mes: Number(partes[2]), dia: Number(partes[3]) };
}

/** Quantidade de dias do mês (mês de 1 a 12), considerando anos bissextos. */
export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function msUTC(data: DataCivil): number {
  const { ano, mes, dia } = partesDaData(data);
  return Date.UTC(ano, mes - 1, dia);
}

/** Soma (ou subtrai) dias a uma data civil, atravessando mês e ano sem usar fuso. */
export function somarDias(data: DataCivil, dias: number): DataCivil {
  const { ano, mes, dia } = partesDaData(data);
  const resultado = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return montarDataCivil(resultado.getUTCFullYear(), resultado.getUTCMonth() + 1, resultado.getUTCDate());
}

/** Dias de `de` até `ate` (positivo quando `ate` é depois de `de`). */
export function diferencaEmDias(de: DataCivil, ate: DataCivil): number {
  return Math.round((msUTC(ate) - msUTC(de)) / MS_POR_DIA);
}
