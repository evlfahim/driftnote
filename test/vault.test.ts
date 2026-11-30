import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanVault, findMarkdownFiles } from '../src/core/index.js';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'driftnote-vault-'));
  writeFileSync(join(dir, 'a.md'), '---\ntitle: A\n---\n# A\n- [ ] task due 2026-01-01\n');
  mkdirSync(join(dir, 'sub'));
  writeFileSync(join(dir, 'sub', 'b.md'), '# B\n');
  mkdirSync(join(dir, 'archive'));
  writeFileSync(join(dir, 'archive', 'old.md'), '# Old\n');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('scanVault', () => {
  it('finds markdown files recursively, skipping archive/', () => {
    const files = findMarkdownFiles(dir);
    expect(files.map(f => f.split('/').pop()).sort()).toEqual(['a.md', 'b.md']);
  });
  it('parses notes', () => {
    const notes = scanVault(dir);
    expect(notes).toHaveLength(2);
    const a = notes.find(n => n.filename === 'a.md')!;
    expect(a.title).toBe('A');
    expect(a.tasks).toHaveLength(1);
  });
});
