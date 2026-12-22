/** Nome do arquivo JSON gerado pelo backup local. */
export const NOME_ARQUIVO_BACKUP = 'desafio-365-backup.json';

/** Mensagem aprovada no README quando o backup é salvo. */
export const MENSAGEM_BACKUP_EXPORTADO = 'Backup salvo. Guarde o arquivo.';

/** Textos da seção de backup, no tom do README. */
export const MENSAGENS_BACKUP = Object.freeze({
  titulo: 'Backup',
  descricao:
    'Guarde seu progresso em um arquivo JSON. A importação substitui o progresso deste navegador.',
  botaoExportar: 'Exportar backup',
  botaoImportar: 'Importar backup',
  confirmacao: 'Substituir seu progresso atual pelo backup?',
  confirmacaoDetalhe: 'Nada muda até você confirmar.',
  botaoConfirmar: 'Importar e substituir',
  botaoCancelar: 'Cancelar',
  exportacaoIndisponivel:
    'Não conseguimos salvar o backup agora. Tente de novo em outro momento.',
  leituraFalhou:
    'Não conseguimos ler esse arquivo agora. Escolha outro arquivo. Nada foi alterado.',
  orientacaoCorrompido:
    'Escolha um backup em JSON exportado aqui. A importação substitui o conteúdo atual.',
});

/** Mensagem aprovada no README para backup restaurado, com singular e plural. */
export function mensagemBackupImportado(quantidadeRiscada: number): string {
  return `Progresso restaurado: ${quantidadeRiscada} ${quantidadeRiscada === 1 ? 'valor' : 'valores'}.`;
}

/** Resumo curto do backup escolhido antes de confirmar a substituição. */
export function resumoBackupParaConfirmar(quantidadeRiscada: number): string {
  return `Backup com ${quantidadeRiscada} ${quantidadeRiscada === 1 ? 'valor riscado' : 'valores riscados'}.`;
}
