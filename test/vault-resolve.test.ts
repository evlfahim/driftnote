import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findVaultForFile } from '../src/core/vault.js';
import { archiveNote } from '../src/core/archive.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'driftnote-vault-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('findVaultForFile', () => {
  it('finds .driftnote.json walking up from the note file', () => {
    const vault = join(dir, 'vault');
    mkdirSync(join(vault, 'notes', 'sub'), { recursive: true });
    writeFileSync(join(vault, '.driftnote.json'), JSON.stringify({ staleDays: 10 }));
    const note = join(vault, 'notes', 'sub', 'a.md');
    writeFileSync(note, '# A\n');
    const r = findVaultForFile(note);
    expect(r.vault).toBe(vault);
    expect(r.config.staleDays).toBe(10);
  });

  it('falls back to the note parent dir when no config found', () => {
    const note = join(dir, 'notes', 'a.md');
    mkdirSync(join(dir, 'notes'), { recursive: true });
    writeFileSync(note, '# A\n');
    const r = findVaultForFile(note);
    expect(r.vault).toBe(join(dir, 'notes'));
  });
});

describe('archiveNote cross-device fallback', () => {
  it('copies and unlinks when rename fails with EXDEV', () => {
    const note = join(dir, 'a.md');
    writeFileSync(note, '# A\n');
    const r = archiveNote(note, { archiveDir: join(dir, 'archive') });
    expect(existsSync(r.path)).toBe(true);
    expect(existsSync(note)).toBe(false);
  });
});
