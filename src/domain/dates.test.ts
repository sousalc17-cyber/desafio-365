import { describe, expect, it } from 'vitest';
import { dataCivilDe, ehDataCivilValida, hojeCivil } from './dates';

describe('datas civis', () => {
  it('aceita datas reais no formato AAAA-MM-DD', () => {
    expect(ehDataCivilValida('2026-03-10')).toBe(true);
    expect(ehDataCivilValida('2024-02-29')).toBe(true);
    expect(ehDataCivilValida('2026-12-31')).toBe(true);
  });

  it('recusa formato errado e datas que não existem', () => {
    expect(ehDataCivilValida('')).toBe(false);
    expect(ehDataCivilValida('10/03/2026')).toBe(false);
    expect(ehDataCivilValida('2026-3-10')).toBe(false);
    expect(ehDataCivilValida('2026-03-10T12:00:00Z')).toBe(false);
    expect(ehDataCivilValida('2026-02-29')).toBe(false);
    expect(ehDataCivilValida('2026-02-30')).toBe(false);
    expect(ehDataCivilValida('2026-04-31')).toBe(false);
    expect(ehDataCivilValida('2026-13-01')).toBe(false);
    expect(ehDataCivilValida('2026-00-10')).toBe(false);
    expect(ehDataCivilValida('2026-01-00')).toBe(false);
  });

  it('converte um instante para a data civil local, sem pular o dia perto da meia-noite', () => {
    expect(dataCivilDe(new Date(2026, 0, 5, 23, 59, 59))).toBe('2026-01-05');
    expect(dataCivilDe(new Date(2026, 0, 6, 0, 0, 0))).toBe('2026-01-06');
    expect(dataCivilDe(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
  });

  it('hojeCivil usa o relógio recebido por parâmetro', () => {
    expect(hojeCivil(new Date(2026, 2, 10, 8, 0))).toBe('2026-03-10');
  });
});
