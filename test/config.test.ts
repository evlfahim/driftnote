import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, resolveVault, archiveDirFor, DEFAULT_CONFIG } from '../src/core/index.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'driftnote-cfg-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('loadConfig', () => {
  it('returns defaults when no config file exists', () => {
    const { config, path } = loadConfig(dir);
    expect(path).toBeUndefined();
    expect(config).toEqual(DEFAULT_CONFIG);
  });

  it('loads a valid .driftnote.json', () => {
    writeFileSync(join(dir, '.driftnote.json'), JSON.stringify({ vault: 'notes', staleDays: 14, overdueDays: 2, archiveFolder: 'old', archiveMode: 'frontmatter' }));
    const { config, path } = loadConfig(dir);
    expect(path).toBe(join(dir, '.driftnote.json'));
    expect(config.vault).toBe('notes');
    expect(config.staleDays).toBe(14);
    expect(config.overdueDays).toBe(2);
    expect(config.archiveFolder).toBe('old');
    expect(config.archiveMode).toBe('frontmatter');
  });

  it('throws on invalid JSON', () => {
    writeFileSync(join(dir, '.driftnote.json'), '{not json');
    expect(() => loadConfig(dir)).toThrow(/Invalid/);
  });

  it('falls back to defaults for invalid values', () => {
    writeFileSync(join(dir, '.driftnote.json'), JSON.stringify({ staleDays: 'nope', archiveMode: 'weird' }));
    const { config } = loadConfig(dir);
    expect(config.staleDays).toBe(DEFAULT_CONFIG.staleDays);
    expect(config.archiveMode).toBe('move');
  });
});

describe('resolveVault / archiveDirFor', () => {
  it('resolves relative vault against config dir', () => {
    writeFileSync(join(dir, '.driftnote.json'), JSON.stringify({ vault: 'notes' }));
    const loaded = loadConfig(dir);
    expect(resolveVault(loaded)).toBe(join(dir, 'notes'));
  });

  it('defaults vault to config dir', () => {
    const loaded = loadConfig(dir);
    expect(resolveVault(loaded)).toBe(dir);
  });

  it('resolves archive folder relative to vault', () => {
    const loaded = loadConfig(dir);
    expect(archiveDirFor('/vault', loaded.config)).toBe(join('/vault', 'archive'));
  });
});
