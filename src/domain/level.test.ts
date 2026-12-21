import { describe, expect, it } from 'vitest';
import { MARCOS_DE_NIVEL, calcularNivel } from './level';
import { criarEstadoInicial, gerarValores } from './grid';
import { marcarValor } from './progress';
import type { EstadoDesafio, ModoDesafio } from './types';

function congelar(estado: EstadoDesafio): EstadoDesafio {
  for (const risco of estado.riscos) Object.freeze(risco);
  Object.freeze(estado.riscos);
  return Object.freeze(estado);
}

function estadoComQuantidade(modo: ModoDesafio, quantidade: number): EstadoDesafio {
  let estado = criarEstadoInicial(modo);
  const valores = gerarValores(modo).slice(0, quantidade);
  for (const valor of valores) {
    const resultado = marcarValor(estado, valor, '2026-03-01');
    if (!resultado.ok) throw new Error(`Falha ao preparar o estado: ${resultado.erro}`);
    estado = resultado.dados;
  }
  return estado;
}

describe('marcos de nível', () => {
  it('lista aprovada: 1 a partir de 0%, 2 a 5%, 3 a 10%, 4 a 20%, 5 a 35%, 6 a 50%, 7 a 65%, 8 a 80%, 9 a 90% e 10 a 100%', () => {
    expect(MARCOS_DE_NIVEL).toEqual([
      { nivel: 1, percentual: 0 },
      { nivel: 2, percentual: 5 },
      { nivel: 3, percentual: 10 },
      { nivel: 4, percentual: 20 },
      { nivel: 5, percentual: 35 },
      { nivel: 6, percentual: 50 },
      { nivel: 7, percentual: 65 },
      { nivel: 8, percentual: 80 },
      { nivel: 9, percentual: 90 },
      { nivel: 10, percentual: 100 },
    ]);
  });
});

describe('nível no Desafio 30', () => {
  it('0 valores: nível 1, 0%, próximo nível 2 com 2 valores e 5 pontos percentuais', () => {
    expect(calcularNivel(criarEstadoInicial('30'))).toEqual({
      nivel: 1,
      percentual: 0,
      valoresRiscados: 0,
      valoresTotais: 30,
      proximoNivel: 2,
      proximoNivelPercentual: 5,
      valoresParaProximoNivel: 2,
      pontosPercentuaisParaProximoNivel: 5,
    });
  });

  it('borda de 5%: 1 valor (3,3%) fica no nível 1; 2 valores (6,7%) chegam ao nível 2', () => {
    const um = calcularNivel(estadoComQuantidade('30', 1));
    expect(um.nivel).toBe(1);
    expect(um.percentual).toBe(3.3);
    expect(um.proximoNivel).toBe(2);
    expect(um.proximoNivelPercentual).toBe(5);
    expect(um.valoresParaProximoNivel).toBe(1);
    expect(um.pontosPercentuaisParaProximoNivel).toBe(1.7);

    const dois = calcularNivel(estadoComQuantidade('30', 2));
    expect(dois.nivel).toBe(2);
    expect(dois.percentual).toBe(6.7);
    expect(dois.proximoNivel).toBe(3);
    expect(dois.proximoNivelPercentual).toBe(10);
    expect(dois.valoresParaProximoNivel).toBe(1);
    expect(dois.pontosPercentuaisParaProximoNivel).toBe(3.3);
  });

  it('borda de 10%: 2 valores ficam abaixo; 3 valores (exatamente 10%) chegam ao nível 3', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 2));
    expect(abaixo.nivel).toBe(2);
    expect(abaixo.percentual).toBe(6.7);

    const exato = calcularNivel(estadoComQuantidade('30', 3));
    expect(exato.nivel).toBe(3);
    expect(exato.percentual).toBe(10);
    expect(exato.proximoNivel).toBe(4);
    expect(exato.proximoNivelPercentual).toBe(20);
    expect(exato.valoresParaProximoNivel).toBe(3);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(10);
  });

  it('borda de 20%: 5 valores ficam abaixo; 6 valores (exatamente 20%) chegam ao nível 4', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 5));
    expect(abaixo.nivel).toBe(3);
    expect(abaixo.percentual).toBe(16.7);
    expect(abaixo.proximoNivel).toBe(4);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(3.3);

    const exato = calcularNivel(estadoComQuantidade('30', 6));
    expect(exato.nivel).toBe(4);
    expect(exato.percentual).toBe(20);
    expect(exato.proximoNivel).toBe(5);
    expect(exato.proximoNivelPercentual).toBe(35);
    expect(exato.valoresParaProximoNivel).toBe(5);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(15);
  });

  it('borda de 35%: 10 valores ficam abaixo (precisa de 11, que é o teto de 10,5)', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 10));
    expect(abaixo.nivel).toBe(4);
    expect(abaixo.percentual).toBe(33.3);
    expect(abaixo.proximoNivel).toBe(5);
    expect(abaixo.proximoNivelPercentual).toBe(35);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(1.7);

    const alcanca = calcularNivel(estadoComQuantidade('30', 11));
    expect(alcanca.nivel).toBe(5);
    expect(alcanca.percentual).toBe(36.7);
    expect(alcanca.proximoNivel).toBe(6);
    expect(alcanca.proximoNivelPercentual).toBe(50);
    expect(alcanca.valoresParaProximoNivel).toBe(4);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(13.3);
  });

  it('borda de 50%: 14 valores ficam abaixo; 15 valores (exatamente 50%) chegam ao nível 6', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 14));
    expect(abaixo.nivel).toBe(5);
    expect(abaixo.percentual).toBe(46.7);
    expect(abaixo.proximoNivel).toBe(6);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(3.3);

    const exato = calcularNivel(estadoComQuantidade('30', 15));
    expect(exato.nivel).toBe(6);
    expect(exato.percentual).toBe(50);
    expect(exato.proximoNivel).toBe(7);
    expect(exato.proximoNivelPercentual).toBe(65);
    expect(exato.valoresParaProximoNivel).toBe(5);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(15);
  });

  it('borda de 65%: 19 valores ficam abaixo; 20 valores (exatamente 66,7%) chegam ao nível 7', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 19));
    expect(abaixo.nivel).toBe(6);
    expect(abaixo.percentual).toBe(63.3);
    expect(abaixo.proximoNivel).toBe(7);
    expect(abaixo.proximoNivelPercentual).toBe(65);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(1.7);

    const alcanca = calcularNivel(estadoComQuantidade('30', 20));
    expect(alcanca.nivel).toBe(7);
    expect(alcanca.percentual).toBe(66.7);
    expect(alcanca.proximoNivel).toBe(8);
    expect(alcanca.proximoNivelPercentual).toBe(80);
    expect(alcanca.valoresParaProximoNivel).toBe(4);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(13.3);
  });

  it('borda de 80%: 23 valores ficam abaixo; 24 valores (exatamente 80%) chegam ao nível 8', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 23));
    expect(abaixo.nivel).toBe(7);
    expect(abaixo.percentual).toBe(76.7);
    expect(abaixo.proximoNivel).toBe(8);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(3.3);

    const exato = calcularNivel(estadoComQuantidade('30', 24));
    expect(exato.nivel).toBe(8);
    expect(exato.percentual).toBe(80);
    expect(exato.proximoNivel).toBe(9);
    expect(exato.proximoNivelPercentual).toBe(90);
    expect(exato.valoresParaProximoNivel).toBe(3);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(10);
  });

  it('borda de 90%: 26 valores ficam abaixo; 27 valores (exatamente 90%) chegam ao nível 9', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 26));
    expect(abaixo.nivel).toBe(8);
    expect(abaixo.percentual).toBe(86.7);
    expect(abaixo.proximoNivel).toBe(9);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(3.3);

    const exato = calcularNivel(estadoComQuantidade('30', 27));
    expect(exato.nivel).toBe(9);
    expect(exato.percentual).toBe(90);
    expect(exato.proximoNivel).toBe(10);
    expect(exato.proximoNivelPercentual).toBe(100);
    expect(exato.valoresParaProximoNivel).toBe(3);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(10);
  });

  it('borda de 100%: 29 valores ficam no nível 9; 30 valores chegam ao nível máximo, sem próximo', () => {
    const abaixo = calcularNivel(estadoComQuantidade('30', 29));
    expect(abaixo.nivel).toBe(9);
    expect(abaixo.percentual).toBe(96.7);
    expect(abaixo.proximoNivel).toBe(10);
    expect(abaixo.proximoNivelPercentual).toBe(100);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(3.3);

    const maximo = calcularNivel(estadoComQuantidade('30', 30));
    expect(maximo).toEqual({
      nivel: 10,
      percentual: 100,
      valoresRiscados: 30,
      valoresTotais: 30,
      proximoNivel: null,
      proximoNivelPercentual: null,
      valoresParaProximoNivel: null,
      pontosPercentuaisParaProximoNivel: null,
    });
  });
});

describe('nível no modo 365', () => {
  it('borda de 5%: 18 valores (4,9%) ficam no nível 1; 19 valores (5,2%) chegam ao nível 2', () => {
    const dezoito = calcularNivel(estadoComQuantidade('365', 18));
    expect(dezoito.nivel).toBe(1);
    expect(dezoito.percentual).toBe(4.9);
    expect(dezoito.proximoNivel).toBe(2);
    expect(dezoito.proximoNivelPercentual).toBe(5);
    expect(dezoito.valoresParaProximoNivel).toBe(1);
    expect(dezoito.pontosPercentuaisParaProximoNivel).toBe(0.1);

    const dezenove = calcularNivel(estadoComQuantidade('365', 19));
    expect(dezenove.nivel).toBe(2);
    expect(dezenove.percentual).toBe(5.2);
    expect(dezenove.proximoNivel).toBe(3);
    expect(dezenove.proximoNivelPercentual).toBe(10);
    expect(dezenove.valoresParaProximoNivel).toBe(18);
    expect(dezenove.pontosPercentuaisParaProximoNivel).toBe(4.8);
  });

  it('borda de 10%: 36 valores ficam abaixo; 37 valores chegam ao nível 3', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 36));
    expect(abaixo.nivel).toBe(2);
    expect(abaixo.percentual).toBe(9.9);
    expect(abaixo.proximoNivel).toBe(3);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.1);

    const alcanca = calcularNivel(estadoComQuantidade('365', 37));
    expect(alcanca.nivel).toBe(3);
    expect(alcanca.percentual).toBe(10.1);
    expect(alcanca.proximoNivel).toBe(4);
    expect(alcanca.proximoNivelPercentual).toBe(20);
    expect(alcanca.valoresParaProximoNivel).toBe(36);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(9.9);
  });

  it('borda de 20%: 72 valores ficam abaixo; 73 valores (exatamente 20%) chegam ao nível 4', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 72));
    expect(abaixo.nivel).toBe(3);
    expect(abaixo.percentual).toBe(19.7);
    expect(abaixo.proximoNivel).toBe(4);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.3);

    const exato = calcularNivel(estadoComQuantidade('365', 73));
    expect(exato.nivel).toBe(4);
    expect(exato.percentual).toBe(20);
    expect(exato.proximoNivel).toBe(5);
    expect(exato.proximoNivelPercentual).toBe(35);
    expect(exato.valoresParaProximoNivel).toBe(55);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(15);
  });

  it('borda de 35%: 127 valores ficam abaixo; 128 valores chegam ao nível 5', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 127));
    expect(abaixo.nivel).toBe(4);
    expect(abaixo.percentual).toBe(34.8);
    expect(abaixo.proximoNivel).toBe(5);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.2);

    const alcanca = calcularNivel(estadoComQuantidade('365', 128));
    expect(alcanca.nivel).toBe(5);
    expect(alcanca.percentual).toBe(35.1);
    expect(alcanca.proximoNivel).toBe(6);
    expect(alcanca.proximoNivelPercentual).toBe(50);
    expect(alcanca.valoresParaProximoNivel).toBe(55);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(14.9);
  });

  it('borda de 50%: 182 valores ficam abaixo; 183 valores chegam ao nível 6', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 182));
    expect(abaixo.nivel).toBe(5);
    expect(abaixo.percentual).toBe(49.9);
    expect(abaixo.proximoNivel).toBe(6);
    expect(abaixo.proximoNivelPercentual).toBe(50);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.1);

    const alcanca = calcularNivel(estadoComQuantidade('365', 183));
    expect(alcanca.nivel).toBe(6);
    expect(alcanca.percentual).toBe(50.1);
    expect(alcanca.proximoNivel).toBe(7);
    expect(alcanca.proximoNivelPercentual).toBe(65);
    expect(alcanca.valoresParaProximoNivel).toBe(55);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(14.9);
  });

  it('borda de 65%: 237 valores ficam abaixo; 238 valores chegam ao nível 7', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 237));
    expect(abaixo.nivel).toBe(6);
    expect(abaixo.percentual).toBe(64.9);
    expect(abaixo.proximoNivel).toBe(7);
    expect(abaixo.proximoNivelPercentual).toBe(65);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.1);

    const alcanca = calcularNivel(estadoComQuantidade('365', 238));
    expect(alcanca.nivel).toBe(7);
    expect(alcanca.percentual).toBe(65.2);
    expect(alcanca.proximoNivel).toBe(8);
    expect(alcanca.proximoNivelPercentual).toBe(80);
    expect(alcanca.valoresParaProximoNivel).toBe(54);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(14.8);
  });

  it('borda de 80%: 291 valores ficam abaixo; 292 valores (exatamente 80%) chegam ao nível 8', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 291));
    expect(abaixo.nivel).toBe(7);
    expect(abaixo.percentual).toBe(79.7);
    expect(abaixo.proximoNivel).toBe(8);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.3);

    const exato = calcularNivel(estadoComQuantidade('365', 292));
    expect(exato.nivel).toBe(8);
    expect(exato.percentual).toBe(80);
    expect(exato.proximoNivel).toBe(9);
    expect(exato.proximoNivelPercentual).toBe(90);
    expect(exato.valoresParaProximoNivel).toBe(37);
    expect(exato.pontosPercentuaisParaProximoNivel).toBe(10);
  });

  it('borda de 90%: 328 valores ficam abaixo; 329 valores chegam ao nível 9', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 328));
    expect(abaixo.nivel).toBe(8);
    expect(abaixo.percentual).toBe(89.9);
    expect(abaixo.proximoNivel).toBe(9);
    expect(abaixo.proximoNivelPercentual).toBe(90);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.1);

    const alcanca = calcularNivel(estadoComQuantidade('365', 329));
    expect(alcanca.nivel).toBe(9);
    expect(alcanca.percentual).toBe(90.1);
    expect(alcanca.proximoNivel).toBe(10);
    expect(alcanca.proximoNivelPercentual).toBe(100);
    expect(alcanca.valoresParaProximoNivel).toBe(36);
    expect(alcanca.pontosPercentuaisParaProximoNivel).toBe(9.9);
  });

  it('borda de 100%: 364 valores ficam no nível 9; 365 valores chegam ao nível máximo, sem próximo', () => {
    const abaixo = calcularNivel(estadoComQuantidade('365', 364));
    expect(abaixo.nivel).toBe(9);
    expect(abaixo.percentual).toBe(99.7);
    expect(abaixo.proximoNivel).toBe(10);
    expect(abaixo.proximoNivelPercentual).toBe(100);
    expect(abaixo.valoresParaProximoNivel).toBe(1);
    expect(abaixo.pontosPercentuaisParaProximoNivel).toBe(0.3);

    const maximo = calcularNivel(estadoComQuantidade('365', 365));
    expect(maximo).toEqual({
      nivel: 10,
      percentual: 100,
      valoresRiscados: 365,
      valoresTotais: 365,
      proximoNivel: null,
      proximoNivelPercentual: null,
      valoresParaProximoNivel: null,
      pontosPercentuaisParaProximoNivel: null,
    });
  });
});

describe('pureza do cálculo de nível', () => {
  it('não altera o estado recebido e não depende de ordem de chamadas', () => {
    const estado = congelar(estadoComQuantidade('365', 183));
    const copia = structuredClone(estado);

    const primeira = calcularNivel(estado);
    const segunda = calcularNivel(estado);

    expect(estado).toEqual(copia);
    expect(primeira).toEqual(segunda);
    expect(primeira).not.toBe(segunda);
  });
});
