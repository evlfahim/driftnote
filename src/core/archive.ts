import matter from 'gray-matter';
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync, statSync, copyFileSync, unlinkSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';

export type ArchiveMode = 'move' | 'frontmatter';

export interface ArchiveOptions {
  mode?: ArchiveMode;
  /** Directory to move the file into (move mode). Defaults to <noteDir>/archive */
  archiveDir?: string;
}

export interface ArchiveResult {
  archived: boolean;
  alreadyArchived: boolean;
  mode: ArchiveMode;
  path: string;
  previousPath: string;
}

function uniqueTarget(dir: string, filename: string): string {
  let target = join(dir, filename);
  let i = 1;
  while (existsSync(target)) {
    const ext = filename.endsWith('.md') ? '.md' : '';
    const stem = ext ? filename.slice(0, -3) : filename;
    target = join(dir, `${stem}-${i}${ext}`);
    i++;
  }
  return target;
}

export function archiveNote(filePath: string, options: ArchiveOptions = {}): ArchiveResult {
  const mode = options.mode ?? 'move';
  const raw = readFileSync(filePath, 'utf8');
  const parsed = matter(raw);
  const frontmatter = (parsed.data ?? {}) as Record<string, unknown>;

  if (frontmatter.status === 'archived') {
    return { archived: false, alreadyArchived: true, mode, path: filePath, previousPath: filePath };
  }

  if (mode === 'frontmatter') {
    const updated = { ...frontmatter, status: 'archived' };
    const out = matter.stringify(parsed.content, updated);
    writeFileSync(filePath, out, 'utf8');
    return { archived: true, alreadyArchived: false, mode, path: filePath, previousPath: filePath };
  }

  // move mode
  const dir = options.archiveDir ?? join(dirname(filePath), 'archive');
  mkdirSync(dir, { recursive: true });
  const filename = basename(filePath);
  const target = uniqueTarget(dir, filename);
  try {
    renameSync(filePath, target);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'EXDEV') {
      copyFileSync(filePath, target);
      unlinkSync(filePath);
    } else {
      throw err;
    }
  }
  // also mark status archived in frontmatter for consistency
  const raw2 = readFileSync(target, 'utf8');
  const p2 = matter(raw2);
  const fm2 = (p2.data ?? {}) as Record<string, unknown>;
  if (fm2.status !== 'archived') {
    writeFileSync(target, matter.stringify(p2.content, { ...fm2, status: 'archived' }), 'utf8');
  }
  return { archived: true, alreadyArchived: false, mode, path: target, previousPath: filePath };
}

export function isArchived(filePath: string): boolean {
  try {
    const parsed = matter(readFileSync(filePath, 'utf8'));
    return (parsed.data as Record<string, unknown>)?.status === 'archived';
  } catch {
    return false;
  }
}

export function archivedSize(filePath: string): number {
  return statSync(filePath).size;
}
