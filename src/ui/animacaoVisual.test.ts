import { describe, expect, it } from 'vitest';
import {
  CORES_FESTA,
  animarNumero,
  criarParticulasFesta,
  interpolarNumero,
  prefereMovimentoReduzido,
} from './animacaoVisual';

function criarAleatorio(semente: number): () => number {
  let estado = semente >>> 0;
  return () => {
    estado = (estado * 1664525 + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

describe('animação do saldo', () => {
  it('interpola do início ao fim com desaceleração e sem passar dos limites', () => {
    expect(interpolarNumero(0, 30, 0)).toBe(0);
    expect(interpolarNumero(0, 30, 1)).toBe(30);
    expect(interpolarNumero(0, 30, 0.5)).toBeGreaterThan(15);
    expect(interpolarNumero(0, 30, 0.5)).toBeLessThan(30);
    expect(interpolarNumero(0, 30, -1)).toBe(0);
    expect(interpolarNumero(0, 30, 2)).toBe(30);
  });

  it('trata avanço inválido como início, sem devolver NaN', () => {
    expect(interpolarNumero(10, 20, Number.NaN)).toBe(10);
  });

  it('escreve o valor final direto com movimento reduzido, sem esperar quadros', () => {
    const elemento = { textContent: '', isConnected: true } as unknown as HTMLElement;
    animarNumero(elemento, 30, { reduzirMovimento: true });
    expect(elemento.textContent).toBe('R$ 30');
    animarNumero(elemento, 0, { reduzirMovimento: true });
    expect(elemento.textContent).toBe('R$ 0');
  });

  it('fora do navegador (sem requestAnimationFrame) também escreve o valor final', () => {
    const elemento = { textContent: '', isConnected: true } as unknown as HTMLElement;
    animarNumero(elemento, 17, { formatar: (valor) => `${valor} reais` });
    expect(elemento.textContent).toBe('17 reais');
  });
});

describe('preferência de movimento reduzido', () => {
  it('respeita a consulta de mídia injetada', () => {
    expect(prefereMovimentoReduzido(() => ({ matches: true }))).toBe(true);
    expect(prefereMovimentoReduzido(() => ({ matches: false }))).toBe(false);
  });

  it('consulta a mídia correta de acessibilidade', () => {
    let consultaRecebida = '';
    prefereMovimentoReduzido((media) => {
      consultaRecebida = media;
      return { matches: false };
    });
    expect(consultaRecebida).toBe('(prefers-reduced-motion: reduce)');
  });
});

describe('partículas da celebração', () => {
  it('solta confetes e moedas em quantidade curta no depósito e maior ao desbloquear medalha', () => {
    const leve = criarParticulasFesta({
      largura: 360,
      altura: 800,
      origemX: 180,
      origemY: 220,
      intensidade: 'leve',
      aleatorio: criarAleatorio(7),
    });
    const medalha = criarParticulasFesta({
      largura: 360,
      altura: 800,
      origemX: 180,
      origemY: 220,
      intensidade: 'medalha',
      aleatorio: criarAleatorio(7),
    });

    expect(leve.filter((item) => item.tipo === 'confete')).toHaveLength(30);
    expect(leve.filter((item) => item.tipo === 'moeda')).toHaveLength(8);
    expect(medalha.filter((item) => item.tipo === 'confete')).toHaveLength(68);
    expect(medalha.filter((item) => item.tipo === 'moeda')).toHaveLength(16);
  });

  it('mantém partículas visíveis por pouco tempo, com atraso curto e saída para cima', () => {
    const particulas = criarParticulasFesta({
      largura: 1280,
      altura: 900,
      origemX: 640,
      origemY: 260,
      intensidade: 'medalha',
      aleatorio: criarAleatorio(42),
    });

    for (const particula of particulas) {
      expect(particula.vida).toBeGreaterThanOrEqual(1.15);
      expect(particula.vida).toBeLessThanOrEqual(1.85);
      expect(particula.atraso).toBeGreaterThanOrEqual(0);
      expect(particula.atraso).toBeLessThanOrEqual(0.16);
      expect(particula.vy).toBeLessThan(0);
      expect(particula.largura).toBeGreaterThan(0);
      expect(particula.altura).toBeGreaterThan(0);
    }
  });

  it('usa só a paleta quente aprovada nos confetes e dourado nas moedas', () => {
    const particulas = criarParticulasFesta({
      largura: 360,
      altura: 800,
      origemX: 180,
      origemY: 220,
      intensidade: 'leve',
      aleatorio: criarAleatorio(99),
    });

    for (const particula of particulas) {
      if (particula.tipo === 'moeda') {
        expect(particula.cor).toBe('#f0b429');
        expect(particula.largura).toBe(particula.altura);
      } else {
        expect(CORES_FESTA).toContain(particula.cor);
        expect(particula.largura).not.toBe(particula.altura);
      }
    }
  });

  it('é determinística com a mesma sequência aleatória', () => {
    const entrada = {
      largura: 360,
      altura: 800,
      origemX: 180,
      origemY: 220,
      intensidade: 'leve' as const,
    };
    expect(criarParticulasFesta({ ...entrada, aleatorio: criarAleatorio(3) })).toEqual(
      criarParticulasFesta({ ...entrada, aleatorio: criarAleatorio(3) }),
    );
  });
});
