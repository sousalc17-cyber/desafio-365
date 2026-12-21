import type { DataCivil } from './types';

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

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

/** Converte um instante para a data civil do fuso local da pessoa (AAAA-MM-DD). */
export function dataCivilDe(instante: Date): DataCivil {
  const ano = String(instante.getFullYear()).padStart(4, '0');
  const mes = String(instante.getMonth() + 1).padStart(2, '0');
  const dia = String(instante.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/** Data civil de hoje no fuso local; recebe o relógio por parâmetro para ser testável. */
export function hojeCivil(agora: Date = new Date()): DataCivil {
  return dataCivilDe(agora);
}
