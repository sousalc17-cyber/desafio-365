import { describe, expect, it } from 'vitest';
import { formatarReais } from './money';

describe('formatação em reais', () => {
  it('usa espaço depois do R$ e ponto a cada milhar', () => {
    expect(formatarReais(0)).toBe('R$ 0');
    expect(formatarReais(1)).toBe('R$ 1');
    expect(formatarReais(12)).toBe('R$ 12');
    expect(formatarReais(365)).toBe('R$ 365');
    expect(formatarReais(1240)).toBe('R$ 1.240');
    expect(formatarReais(66795)).toBe('R$ 66.795');
  });

  it('recusa valor que não é número finito', () => {
    expect(() => formatarReais(Number.NaN)).toThrow();
    expect(() => formatarReais(Number.POSITIVE_INFINITY)).toThrow();
  });
});
