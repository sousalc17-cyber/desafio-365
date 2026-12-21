import { diferencaEmDias, diasNoMes, ehDataCivilValida, partesDaData } from './dates';
import { formatarReais } from './money';
import { calcularProgresso } from './progress';
import type { DataCivil, EstadoDesafio } from './types';

/** Sinal escolhido pela pessoa para o valor de hoje. */
export type SinalValor = 'pouco' | 'normal' | 'sobrou';

/** De onde veio a recomendação. */
export type OrigemSugestao = 'pouco' | 'sobrou' | 'pagamento' | 'vespera' | 'dia-comum';

export interface EntradaSugestao {
  readonly estado: EstadoDesafio;
  readonly hoje: DataCivil;
  /** Um ou dois dias fixos do mês (1 a 31), sem repetir. */
  readonly diasDePagamento: readonly number[];
  readonly sinal: SinalValor;
}

export interface SugestaoDoDia {
  readonly valor: number;
  readonly origem: OrigemSugestao;
  /** Frase curta no tom do README explicando a recomendação. */
  readonly motivo: string;
}

export type CodigoErroSugestao =
  | 'data-invalida'
  | 'dias-de-pagamento-vazios'
  | 'dias-de-pagamento-demais'
  | 'dia-de-pagamento-fora-do-intervalo'
  | 'dia-de-pagamento-repetido'
  | 'sinal-invalido';

export type ResultadoSugestao =
  | { readonly ok: true; readonly sugestao: SugestaoDoDia | null }
  | { readonly ok: false; readonly erro: CodigoErroSugestao };

export type ClassificacaoDia =
  | { readonly tipo: 'pagamento'; readonly diasDepois: 0 | 1 | 2 }
  | { readonly tipo: 'vespera'; readonly diasAte: 1 | 2 }
  | { readonly tipo: 'comum' };

function validarEntrada(entrada: EntradaSugestao): CodigoErroSugestao | null {
  if (typeof entrada.hoje !== 'string' || !ehDataCivilValida(entrada.hoje)) {
    return 'data-invalida';
  }

  const dias = entrada.diasDePagamento;
  if (!Array.isArray(dias) || dias.length === 0) {
    return 'dias-de-pagamento-vazios';
  }
  if (dias.length > 2) {
    return 'dias-de-pagamento-demais';
  }

  const vistos = new Set<number>();
  for (const dia of dias) {
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) {
      return 'dia-de-pagamento-fora-do-intervalo';
    }
    if (vistos.has(dia)) {
      return 'dia-de-pagamento-repetido';
    }
    vistos.add(dia);
  }

  if (entrada.sinal !== 'pouco' && entrada.sinal !== 'normal' && entrada.sinal !== 'sobrou') {
    return 'sinal-invalido';
  }

  return null;
}

/** Data efetiva do pagamento no mês: dia 31 em mês curto cai no último dia daquele mês. */
function dataPagamentoEfetiva(ano: number, mes: number, diaPagamento: number): DataCivil {
  const dia = Math.min(diaPagamento, diasNoMes(ano, mes));
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * Classifica o dia em relação ao calendário de pagamento.
 * Considera os pagamentos do mês anterior, do mês atual e do mês seguinte, porque as
 * janelas de véspera e de pós-pagamento atravessam virada de mês e de ano.
 * A janela de pagamento (até 2 dias depois) vence a de véspera quando se cruzam.
 */
export function classificarDia(hoje: DataCivil, diasDePagamento: readonly number[]): ClassificacaoDia {
  const { ano, mes } = partesDaData(hoje);

  const pagamentos: DataCivil[] = [];
  for (const deslocamento of [-1, 0, 1]) {
    const totalMeses = ano * 12 + (mes - 1) + deslocamento;
    const anoAlvo = Math.floor(totalMeses / 12);
    const mesAlvo = (totalMeses % 12) + 1;
    for (const diaPagamento of diasDePagamento) {
      pagamentos.push(dataPagamentoEfetiva(anoAlvo, mesAlvo, diaPagamento));
    }
  }

  let menorDepois: 0 | 1 | 2 | null = null;
  for (const pagamento of pagamentos) {
    const diasDepois = diferencaEmDias(pagamento, hoje);
    if (diasDepois >= 0 && diasDepois <= 2) {
      if (menorDepois === null || diasDepois < menorDepois) {
        menorDepois = diasDepois as 0 | 1 | 2;
      }
    }
  }
  if (menorDepois !== null) {
    return { tipo: 'pagamento', diasDepois: menorDepois };
  }

  let menorAte: 1 | 2 | null = null;
  for (const pagamento of pagamentos) {
    const diasAte = diferencaEmDias(hoje, pagamento);
    if (diasAte >= 1 && diasAte <= 2) {
      if (menorAte === null || diasAte < menorAte) {
        menorAte = diasAte as 1 | 2;
      }
    }
  }
  if (menorAte !== null) {
    return { tipo: 'vespera', diasAte: menorAte };
  }

  return { tipo: 'comum' };
}

/**
 * Valor livre mais próximo da mediana dos valores livres.
 * A mediana é calculada sobre os próprios valores livres; em empate, vence o menor.
 */
function maisProximoDaMediana(livres: readonly number[]): number {
  const quantidade = livres.length;
  const meio = Math.floor(quantidade / 2);
  const medianaVezesDois =
    quantidade % 2 === 1
      ? 2 * (livres[meio] as number)
      : (livres[meio - 1] as number) + (livres[meio] as number);

  let melhor = livres[0] as number;
  let melhorDistancia = Math.abs(2 * melhor - medianaVezesDois);

  for (let indice = 1; indice < quantidade; indice += 1) {
    const valor = livres[indice] as number;
    const distancia = Math.abs(2 * valor - medianaVezesDois);
    // Como a lista está em ordem crescente, só trocamos quando a distância é estritamente menor:
    // assim o menor valor vence o empate.
    if (distancia < melhorDistancia) {
      melhor = valor;
      melhorDistancia = distancia;
    }
  }

  return melhor;
}

function comSugestao(sugestao: SugestaoDoDia): ResultadoSugestao {
  return { ok: true, sugestao };
}

/**
 * Recomenda o valor de hoje. É só uma recomendação: não marca nada e nunca trava a escolha manual.
 * Entrada inválida devolve `{ ok: false, erro }`; grade completa devolve `{ ok: true, sugestao: null }`.
 */
export function sugerirValorHoje(entrada: EntradaSugestao): ResultadoSugestao {
  const erro = validarEntrada(entrada);
  if (erro !== null) {
    return { ok: false, erro };
  }

  const livres = calcularProgresso(entrada.estado).livres;
  if (livres.length === 0) {
    return { ok: true, sugestao: null };
  }

  const menor = livres[0] as number;
  const maior = livres[livres.length - 1] as number;

  // "Pouco" e "sobrou" vencem o calendário.
  if (entrada.sinal === 'pouco') {
    return comSugestao({
      valor: menor,
      origem: 'pouco',
      motivo: `Hoje é dia de pouco: ${formatarReais(menor)}, o menor valor livre.`,
    });
  }
  if (entrada.sinal === 'sobrou') {
    return comSugestao({
      valor: maior,
      origem: 'sobrou',
      motivo: `Sobrou: ${formatarReais(maior)}, o maior valor livre.`,
    });
  }

  const dia = classificarDia(entrada.hoje, entrada.diasDePagamento);

  if (dia.tipo === 'pagamento') {
    const motivo =
      dia.diasDepois === 0
        ? `Dia de pagamento: hoje dá ${formatarReais(maior)}.`
        : dia.diasDepois === 1
          ? `Um dia depois do pagamento: hoje dá ${formatarReais(maior)}.`
          : `Dois dias depois do pagamento: hoje dá ${formatarReais(maior)}.`;
    return comSugestao({ valor: maior, origem: 'pagamento', motivo });
  }

  if (dia.tipo === 'vespera') {
    const motivo =
      dia.diasAte === 1
        ? `Falta 1 dia pro seu pagamento, então hoje dá ${formatarReais(menor)}.`
        : `Faltam 2 dias pro seu pagamento, então hoje dá ${formatarReais(menor)}.`;
    return comSugestao({ valor: menor, origem: 'vespera', motivo });
  }

  const valor = maisProximoDaMediana(livres);
  return comSugestao({
    valor,
    origem: 'dia-comum',
    motivo: `Dia comum: ${formatarReais(valor)} fica no meio dos valores livres.`,
  });
}
