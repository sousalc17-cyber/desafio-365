import { describe, expect, it } from 'vitest';
import {
  dataCivilDe,
  diferencaEmDias,
  diasNoMes,
  ehDataCivilValida,
  hojeCivil,
  partesDaData,
  somarDias,
} from './dates';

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

  it('separa ano, mês e dia', () => {
    expect(partesDaData('2026-03-10')).toEqual({ ano: 2026, mes: 3, dia: 10 });
    expect(() => partesDaData('10/03/2026')).toThrow();
  });

  it('informa os dias do mês, incluindo fevereiro bissexto', () => {
    expect(diasNoMes(2026, 2)).toBe(28);
    expect(diasNoMes(2028, 2)).toBe(29);
    expect(diasNoMes(2026, 4)).toBe(30);
    expect(diasNoMes(2026, 12)).toBe(31);
  });

  it('soma e subtrai dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(somarDias('2027-01-01', -1)).toBe('2026-12-31');
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(somarDias('2028-03-01', -1)).toBe('2028-02-29');
    expect(somarDias('2026-01-31', 1)).toBe('2026-02-01');
    expect(somarDias('2026-03-10', 2)).toBe('2026-03-12');
    expect(somarDias('2026-03-10', -2)).toBe('2026-03-08');
    expect(somarDias('2026-03-10', 0)).toBe('2026-03-10');
  });

  it('calcula a diferença em dias entre duas datas civis', () => {
    expect(diferencaEmDias('2026-12-31', '2027-01-01')).toBe(1);
    expect(diferencaEmDias('2027-01-01', '2026-12-31')).toBe(-1);
    expect(diferencaEmDias('2026-03-10', '2026-03-10')).toBe(0);
    expect(diferencaEmDias('2026-02-28', '2026-03-01')).toBe(1);
    expect(diferencaEmDias('2028-02-28', '2028-03-01')).toBe(2);
    expect(diferencaEmDias('2026-01-01', '2027-01-01')).toBe(365);
  });
});
