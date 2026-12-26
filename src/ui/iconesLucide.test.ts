import { describe, expect, it } from 'vitest';
import { ICONES_LUCIDE } from './iconesLucide';
import type { NomeIcone } from './iconesLucide';

const ICONES_PEDIDOS: readonly NomeIcone[] = [
  'inicio',
  'grade',
  'medalhas',
  'compartilhar',
  'backup',
  'seta',
  'menu',
  'fechar',
  'moeda',
  'chama',
  'trofeu',
  'alvo',
  'calendario',
  'check',
  'check-duplo',
  'cadeado',
  'mao-moeda',
  'tendencia',
];

describe('ícones Lucide inline', () => {
  it('traz todos os ícones usados pelo app, incluindo moeda, chama, troféu, alvo, calendário e check', () => {
    for (const nome of ICONES_PEDIDOS) {
      expect(ICONES_LUCIDE[nome], `ícone ${nome}`).toBeDefined();
    }
  });

  it('tem pelo menos um elemento geométrico em cada ícone, sem atributos vazios', () => {
    for (const [nome, elementos] of Object.entries(ICONES_LUCIDE)) {
      expect(elementos.length, `ícone ${nome}`).toBeGreaterThan(0);
      for (const elemento of elementos) {
        expect(['path', 'circle', 'rect']).toContain(elemento.tag);
        const atributos = Object.entries(elemento.atributos);
        expect(atributos.length, `${nome} (${elemento.tag})`).toBeGreaterThan(0);
        for (const [chave, valor] of atributos) {
          expect(chave.length).toBeGreaterThan(0);
          expect(valor.trim().length, `${nome}.${chave}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('mantém os desenhos principais do Lucide (moeda, chama, troféu, alvo, calendário e check)', () => {
    expect(ICONES_LUCIDE.moeda.some((elemento) => elemento.atributos.cx === '16')).toBe(true);
    expect(ICONES_LUCIDE.chama[0]?.atributos.d).toContain('M12 3');
    expect(ICONES_LUCIDE.trofeu.some((elemento) => elemento.atributos.d?.startsWith('M6 9'))).toBe(true);
    expect(ICONES_LUCIDE.alvo).toHaveLength(3);
    expect(ICONES_LUCIDE.calendario.some((elemento) => elemento.tag === 'rect')).toBe(true);
    expect(ICONES_LUCIDE.check[0]?.atributos.d).toBe('M20 6 9 17l-5-5');
  });
});
