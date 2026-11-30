import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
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
