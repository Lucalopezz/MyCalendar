import fs from 'node:fs';
import path from 'node:path';
import type { Db } from './connection.js';

export interface BackupManagerOptions {
  minIntervalMs?: number;
  maxBackups?: number;
}

/**
 * Gerencia snapshots consistentes do SQLite via `VACUUM INTO` com janela mínima
 * entre gravações e rotação automática dos backups mais antigos.
 */
export class BackupManager {
  private lastBackupAt = 0;
  private readonly minIntervalMs: number;
  private readonly maxBackups: number;

  constructor(
    private readonly db: Db,
    private readonly dbPath: string,
    private readonly backupDir: string,
    options?: BackupManagerOptions
  ) {
    this.minIntervalMs = options?.minIntervalMs ?? 5 * 60 * 1000;
    this.maxBackups = options?.maxBackups ?? 20;
  }

  /**
   * Cria um backup consistente caso o intervalo mínimo tenha sido atingido
   * e remove arquivos excedentes além de `maxBackups`. Erros de disco não abortam a requisição.
   */
  maybeBackup(): void {
    if (this.dbPath === ':memory:') return;
    const now = Date.now();
    if (now - this.lastBackupAt < this.minIntervalMs) return;
    this.lastBackupAt = now;

    try {
      fs.mkdirSync(this.backupDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const target = path.join(this.backupDir, `meu-espaco-${stamp}.db`);
      const escaped = target.replace(/'/g, "''");
      this.db.exec(`VACUUM INTO '${escaped}'`);

      const files = fs
        .readdirSync(this.backupDir)
        .filter((f) => f.startsWith('meu-espaco-') && f.endsWith('.db'))
        .sort();
      while (files.length > this.maxBackups) {
        const oldest = files.shift();
        if (oldest) fs.unlinkSync(path.join(this.backupDir, oldest));
      }
    } catch (err) {
      console.warn('[backup] non-fatal backup error:', err);
    }
  }
}
