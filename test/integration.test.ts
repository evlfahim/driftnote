import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanVault, buildReviewQueue, buildTaskView, archiveNote, loadConfig, resolveVault, archiveDirFor } from '../src/core/index.js';

let vault: string;

beforeEach(() => {
  vault = mkdtempSync(join(tmpdir(), 'driftnote-it-'));
  // fixture vault
  writeFileSync(join(vault, '.driftnote.json'), JSON.stringify({ staleDays: 30, overdueDays: 0, archiveFolder: 'archive', archiveMode: 'move' }));
  writeFileSync(join(vault, 'old-note.md'), `---\ntitle: Old Note\ntags: [project]\n---\n# Old Note\n\n- [ ] Review this due: 2020-01-01\n`);
  writeFileSync(join(vault, 'fresh-note.md'), `---\ntitle: Fresh Note\n---\n# Fresh\n\n- [ ] Do something\n`);
  // age the old note
  const old = join(vault, 'old-note.md');
  const past = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  utimesSync(old, past, past);
});

afterEach(() => { rmSync(vault, { recursive: true, force: true }); });

describe('integration: fixture vault -> scan -> queue -> archive', () => {
  it('scans, builds queue, archives, verifies file moved', () => {
    const loaded = loadConfig(vault);
    const vaultDir = resolveVault(loaded);
    expect(vaultDir).toBe(vault);

    const notes = scanVault(vaultDir);
    expect(notes).toHaveLength(2);

    const queue = buildReviewQueue(notes, { staleDays: loaded.config.staleDays, overdueDays: loaded.config.overdueDays });
    expect(queue.length).toBeGreaterThan(0);
    const oldItem = queue.find(i => i.note.filename === 'old-note.md');
    expect(oldItem).toBeDefined();
    expect(oldItem!.stale).toBe(true);
    expect(oldItem!.overdueTasks.length).toBe(1);

    const taskView = buildTaskView(notes);
    expect(taskView.total).toBe(2);

    const archiveDir = archiveDirFor(vaultDir, loaded.config);
    const result = archiveNote(join(vaultDir, 'old-note.md'), { mode: 'move', archiveDir });
    expect(result.archived).toBe(true);
    expect(existsSync(join(vaultDir, 'old-note.md'))).toBe(false);
    expect(existsSync(join(archiveDir, 'old-note.md'))).toBe(true);
    const moved = readFileSync(join(archiveDir, 'old-note.md'), 'utf8');
    expect(moved).toContain('status: archived');

    // re-scan: archived note gone from queue
    const notes2 = scanVault(vaultDir);
    expect(notes2.map(n => n.filename)).not.toContain('old-note.md');
    const queue2 = buildReviewQueue(notes2, { staleDays: 30, overdueDays: 0 });
    expect(queue2.find(i => i.note.filename === 'old-note.md')).toBeUndefined();
  });

  it('archive is idempotent', () => {
    const r1 = archiveNote(join(vault, 'fresh-note.md'), { mode: 'move', archiveDir: join(vault, 'archive') });
    expect(r1.archived).toBe(true);
    const r2 = archiveNote(join(vault, 'archive', 'fresh-note.md'), { mode: 'move', archiveDir: join(vault, 'archive') });
    expect(r2.alreadyArchived).toBe(true);
  });
});
