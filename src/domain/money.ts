/** Formata um valor inteiro em reais no padrão do README: "R$ 12", "R$ 1.240". */
export function formatarReais(valor: number): string {
  if (!Number.isFinite(valor)) {
    throw new Error(`Valor inválido para formatar: ${valor}`);
  }
  const inteiro = Math.round(valor);
  const digitos = String(Math.abs(inteiro)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${inteiro < 0 ? '-' : ''}R$ ${digitos}`;
}
