import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import matter from 'gray-matter';
import { archiveNote, isArchived } from '../src/core/archive.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'driftnote-archive-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function writeNote(name: string, content: string): string {
  const p = join(dir, name);
  writeFileSync(p, content, 'utf8');
  return p;
}

describe('archiveNote move mode', () => {
  it('moves file into archive/ and sets status archived', () => {
    const p = writeNote('note.md', '# Hello\n\n- [ ] task\n');
    const r = archiveNote(p);
    expect(r.archived).toBe(true);
    expect(r.alreadyArchived).toBe(false);
    expect(existsSync(p)).toBe(false);
    expect(existsSync(r.path)).toBe(true);
    expect(r.path).toContain('archive');
    const fm = matter(readFileSync(r.path, 'utf8')).data;
    expect(fm.status).toBe('archived');
  });

  it('is idempotent: second archive reports alreadyArchived', () => {
    const p = writeNote('note.md', '# Hello\n');
    const r1 = archiveNote(p);
    const r2 = archiveNote(r1.path);
    expect(r2.archived).toBe(false);
    expect(r2.alreadyArchived).toBe(true);
  });

  it('avoids filename collisions in archive dir', () => {
    const p1 = writeNote('a.md', '# A\n');
    const r1 = archiveNote(p1);
    const p2 = writeNote('a.md', '# A2\n');
    const r2 = archiveNote(p2);
    expect(r2.path).not.toBe(r1.path);
    expect(existsSync(r1.path)).toBe(true);
    expect(existsSync(r2.path)).toBe(true);
  });
});

describe('archiveNote frontmatter mode', () => {
  it('sets status archived in place', () => {
    const p = writeNote('note.md', '# Hello\n');
    const r = archiveNote(p, { mode: 'frontmatter' });
    expect(r.archived).toBe(true);
    expect(r.path).toBe(p);
    const fm = matter(readFileSync(p, 'utf8')).data;
    expect(fm.status).toBe('archived');
  });

  it('is idempotent', () => {
    const p = writeNote('note.md', '---\nstatus: archived\n---\n# Hello\n');
    const r = archiveNote(p, { mode: 'frontmatter' });
    expect(r.alreadyArchived).toBe(true);
  });
});

describe('isArchived', () => {
  it('detects archived status', () => {
    const p = writeNote('n.md', '---\nstatus: archived\n---\n# N\n');
    expect(isArchived(p)).toBe(true);
    const q = writeNote('m.md', '# M\n');
    expect(isArchived(q)).toBe(false);
  });
});
