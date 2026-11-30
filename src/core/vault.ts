import { readdirSync, statSync } from 'node:fs';
import { relative } from 'node:path';
import { parseNote, type ParsedNote } from './parser.js';

export interface ScanOptions {
  /** Skip the archive/ subfolder (default true) */
  skipArchive?: boolean;
  /** Max depth to recurse (default Infinity) */
  maxDepth?: number;
}

export function findMarkdownFiles(dir: string, maxDepth = Infinity, depth = 0): string[] {
  if (depth > maxDepth) return [];
  const out: string[] = [];
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'archive') continue;
      out.push(...findMarkdownFiles(p, maxDepth, depth + 1));
    } else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) {
      out.push(p);
    }
  }
  return out;
}

export function scanVault(dir: string, options: ScanOptions = {}): ParsedNote[] {
  const files = findMarkdownFiles(dir, options.maxDepth ?? Infinity);
  const notes: ParsedNote[] = [];
  for (const f of files) {
    try { notes.push(parseNote(f)); } catch { /* skip unreadable */ }
  }
  return notes;
}

export function relativeToVault(vaultDir: string, filePath: string): string {
  return relative(vaultDir, filePath);
}

import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadConfig, resolveVault, DEFAULT_CONFIG, CONFIG_FILENAME, type DriftNoteConfig, type LoadedConfig } from './config.js';

/**
 * Resolve the vault for a note file: walk up from the file's directory looking
 * for a .driftnote.json; if found, use its vault (or config dir). Otherwise
 * fall back to the file's parent directory as the vault root.
 */
export function findVaultForFile(filePath: string): { vault: string; config: DriftNoteConfig; loaded?: LoadedConfig } {
  const abs = resolve(filePath);
  let dir = dirname(abs);
  for (;;) {
    if (existsSync(join(dir, CONFIG_FILENAME))) {
      const loaded = loadConfig(dir);
      return { vault: resolveVault(loaded), config: loaded.config, loaded };
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  const parent = dirname(abs);
  return { vault: parent, config: { ...DEFAULT_CONFIG } };
}
