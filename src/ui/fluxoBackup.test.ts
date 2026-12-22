import { describe, expect, it } from 'vitest';
import { MENSAGENS_IMPORTACAO } from '../state/backup';
import {
  MENSAGEM_BACKUP_EXPORTADO,
  MENSAGENS_BACKUP,
  NOME_ARQUIVO_BACKUP,
  mensagemBackupImportado,
  resumoBackupParaConfirmar,
} from './fluxoBackup';

const PALAVRAS_PROIBIDAS =
  /\bfalh|\berr|\batras|\bperd|\bzer(?!o\b)|d[íi]vid|devend|negativ|streak|ofensiv|infelizmente|\bops\b|\beita\b|deveria|precisa correr|desista|cumpriu|fracass|culpa/i;

describe('textos e mensagens do backup', () => {
  it('usa o nome de arquivo JSON e a mensagem aprovada de backup salvo', () => {
    expect(NOME_ARQUIVO_BACKUP).toBe('desafio-365-backup.json');
    expect(MENSAGEM_BACKUP_EXPORTADO).toBe('Backup salvo. Guarde o arquivo.');
  });

  it('mostra a quantidade restaurada com singular e plural', () => {
    expect(mensagemBackupImportado(0)).toBe('Progresso restaurado: 0 valores.');
    expect(mensagemBackupImportado(1)).toBe('Progresso restaurado: 1 valor.');
    expect(mensagemBackupImportado(87)).toBe('Progresso restaurado: 87 valores.');
    expect(resumoBackupParaConfirmar(1)).toBe('Backup com 1 valor riscado.');
    expect(resumoBackupParaConfirmar(12)).toBe('Backup com 12 valores riscados.');
  });

  it('mantém tom gentil e sem glossário proibido nos textos de backup e importação', () => {
    const textos = [
      ...Object.values(MENSAGENS_BACKUP),
      MENSAGEM_BACKUP_EXPORTADO,
      mensagemBackupImportado(87),
      resumoBackupParaConfirmar(12),
      ...Object.values(MENSAGENS_IMPORTACAO),
    ];
    for (const texto of textos) {
      expect(texto).not.toMatch(PALAVRAS_PROIBIDAS);
    }
  });
});
