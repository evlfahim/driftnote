import matter from 'gray-matter';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';

export interface TaskItem {
  text: string;
  checked: boolean;
  line: number;
  dueDate?: string;
}

export interface ParsedNote {
  path: string;
  filename: string;
  title: string;
  frontmatter: Record<string, unknown>;
  tags: string[];
  tasks: TaskItem[];
  body: string;
  mtime: Date;
  ctime: Date;
  size: number;
}

const TASK_RE = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/;
const DUE_RE = /(?:due|due:|\bdue)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i;
const TAG_RE = /(?:^|\s)#([A-Za-z0-9_\-/]+)/g;

function extractTags(frontmatter: Record<string, unknown>, body: string): string[] {
  const tags = new Set<string>();
  const fm = frontmatter.tags ?? frontmatter.tag;
  if (Array.isArray(fm)) fm.forEach(t => tags.add(String(t).replace(/^#/, '')));
  else if (typeof fm === 'string') fm.split(/[,\s]+/).filter(Boolean).forEach(t => tags.add(t.replace(/^#/, '')));
  for (const m of body.matchAll(TAG_RE)) tags.add(m[1]);
  return [...tags];
}

export function parseNote(filePath: string): ParsedNote {
  const raw = readFileSync(filePath, 'utf8');
  const stat = statSync(filePath);
  const parsed = matter(raw);
  const frontmatter = (parsed.data ?? {}) as Record<string, unknown>;
  const body = parsed.content;

  const tasks: TaskItem[] = [];
  const lines = body.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const m = line.match(TASK_RE);
    if (!m) return;
    const checked = m[1].toLowerCase() === 'x';
    const text = m[2].trim();
    const due = text.match(DUE_RE);
    tasks.push({ text, checked, line: idx + 1, dueDate: due ? due[1] : undefined });
  });

  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    body.match(/^#\s+(.+)$/m)?.[1]?.trim() ||
    basename(filePath, '.md');

  return {
    path: filePath,
    filename: basename(filePath),
    title,
    frontmatter,
    tags: extractTags(frontmatter, body),
    tasks,
    body,
    mtime: stat.mtime,
    ctime: stat.ctime,
    size: stat.size,
  };
}

export function parseNoteContent(content: string, filePath = 'note.md', mtime?: Date): ParsedNote {
  const parsed = matter(content);
  const frontmatter = (parsed.data ?? {}) as Record<string, unknown>;
  const body = parsed.content;
  const tasks: TaskItem[] = [];
  body.split(/\r?\n/).forEach((line, idx) => {
    const m = line.match(TASK_RE);
    if (!m) return;
    const checked = m[1].toLowerCase() === 'x';
    const text = m[2].trim();
    const due = text.match(DUE_RE);
    tasks.push({ text, checked, line: idx + 1, dueDate: due ? due[1] : undefined });
  });
  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    body.match(/^#\s+(.+)$/m)?.[1]?.trim() ||
    basename(filePath, '.md');
  return {
    path: filePath,
    filename: basename(filePath),
    title,
    frontmatter,
    tags: extractTags(frontmatter, body),
    tasks,
    body,
    mtime: mtime ?? new Date(),
    ctime: mtime ?? new Date(),
    size: Buffer.byteLength(content, 'utf8'),
  };
}
