import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// apps/server/dist (or apps/server/src) -> workspace root is 3 levels up
const SERVER_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(SERVER_ROOT, '..', '..');

export interface AppConfig {
  port: number;
  host: string;
  dataDir: string;
  dbPath: string;
  backupDir: string;
  legacyJsonPath: string;
  exampleJsonPath: string;
  tacoDataPath: string;
  webDistDir: string;
  aiReadToken: string;
}

/**
 * Carrega a configuração da aplicação combinando variáveis de ambiente,
 * caminhos padrão do workspace e eventuais sobrescritas (útil em testes).
 */
export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const dataDir = overrides.dataDir ?? path.resolve(process.env.DATA_DIR || path.join(WORKSPACE_ROOT, 'data'));
  return {
    port: overrides.port ?? Number(process.env.PORT || 8095),
    host: overrides.host ?? (process.env.HOST || '0.0.0.0'),
    dataDir,
    dbPath: overrides.dbPath ?? path.join(dataDir, 'meu-espaco.db'),
    backupDir: overrides.backupDir ?? path.join(dataDir, 'backups'),
    legacyJsonPath: overrides.legacyJsonPath ?? path.join(dataDir, 'routines.json'),
    exampleJsonPath: overrides.exampleJsonPath ?? path.join(WORKSPACE_ROOT, 'data', 'routines.example.json'),
    tacoDataPath: overrides.tacoDataPath ?? path.join(SERVER_ROOT, 'data', 'taco.json'),
    webDistDir: overrides.webDistDir ?? path.join(WORKSPACE_ROOT, 'apps', 'web', 'dist'),
    aiReadToken: overrides.aiReadToken ?? (process.env.AI_READ_TOKEN?.trim() || ''),
  };
}
