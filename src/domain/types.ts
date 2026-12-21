/** Modos do desafio: 365 valores (R$ 1 a R$ 365) e Desafio 30 (R$ 1 a R$ 30). */
export type ModoDesafio = '365' | '30';

/** Data civil no formato AAAA-MM-DD, sem horário e sem fuso. */
export type DataCivil = string;

/** Um valor riscado (guardado) e a data civil em que foi riscado. */
export interface Risco {
  readonly valor: number;
  readonly data: DataCivil;
}

/** Estado mínimo do desafio: o modo escolhido e a lista de riscos. */
export interface EstadoDesafio {
  readonly modo: ModoDesafio;
  readonly riscos: readonly Risco[];
}

/** Motivos de recusa das operações do núcleo. */
export type CodigoErro =
  | 'valor-fora-do-modo'
  | 'data-invalida'
  | 'valor-ja-riscado'
  | 'valor-nao-riscado'
  | 'desmarcacao-dia-anterior';

/** Resultado de uma operação que pode ser recusada sem lançar exceção. */
export type Resultado<T> =
  | { readonly ok: true; readonly dados: T }
  | { readonly ok: false; readonly erro: CodigoErro };
