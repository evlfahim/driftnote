import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';

export interface DriftNoteConfig {
  /** Vault path (relative to the config file's directory, or absolute) */
  vault?: string;
  staleDays: number;
  overdueDays: number;
  /** Archive folder name/path relative to vault root (move mode) */
  archiveFolder: string;
  archiveMode: 'move' | 'frontmatter';
}

export const DEFAULT_CONFIG: DriftNoteConfig = {
  staleDays: 30,
  overdueDays: 0,
  archiveFolder: 'archive',
  archiveMode: 'move',
};

export const CONFIG_FILENAME = '.driftnote.json';

export interface LoadedConfig {
  config: DriftNoteConfig;
  /** Absolute path to the config file, or undefined if none found */
  path?: string;
  /** Directory containing the config file (or startDir if none) */
  dir: string;
}

function parseNumber(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function loadConfig(startDir: string = process.cwd()): LoadedConfig {
  const dir = resolve(startDir);
  const path = join(dir, CONFIG_FILENAME);
  if (!existsSync(path)) {
    return { config: { ...DEFAULT_CONFIG }, dir };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(`Invalid ${CONFIG_FILENAME} in ${dir}: ${err instanceof Error ? err.message : String(err)}`);
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  const config: DriftNoteConfig = {
    vault: typeof obj.vault === 'string' && obj.vault ? obj.vault : undefined,
    staleDays: parseNumber(obj.staleDays, DEFAULT_CONFIG.staleDays),
    overdueDays: parseNumber(obj.overdueDays, DEFAULT_CONFIG.overdueDays),
    archiveFolder: typeof obj.archiveFolder === 'string' && obj.archiveFolder ? obj.archiveFolder : DEFAULT_CONFIG.archiveFolder,
    archiveMode: obj.archiveMode === 'frontmatter' ? 'frontmatter' : 'move',
  };
  return { config, path, dir };
}

/** Resolve the vault path from a loaded config (config dir + relative vault). */
export function resolveVault(loaded: LoadedConfig): string {
  const v = loaded.config.vault;
  if (!v) return loaded.dir;
  return resolve(loaded.dir, v);
}

/** Absolute path to the archive folder for a vault. */
export function archiveDirFor(vaultDir: string, config: DriftNoteConfig): string {
  const folder = config.archiveFolder;
  return resolve(vaultDir, folder);
}
