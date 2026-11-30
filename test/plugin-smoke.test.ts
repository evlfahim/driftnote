import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Mock the obsidian runtime module (types-only package, no runtime exports)
vi.mock('obsidian', () => {
  class Notice {
    constructor(public message: string) {}
  }
  class TFile {
    path = '';
    basename = '';
    constructor(path = '') {
      this.path = path;
      this.basename = path.split('/').pop()?.replace(/\.md$/, '') ?? '';
    }
  }
  class WorkspaceLeaf {}
  class ItemView {
    app: any;
    containerEl: any;
    constructor(public leaf: any) {}
    getViewType() { return ''; }
    getDisplayText() { return ''; }
    getIcon() { return ''; }
  }
  class Plugin {
    app: any;
    constructor(app?: any) { this.app = app; }
    registerView(type: string, _factory: any) { (this as any)._registered = (this as any)._registered ?? []; (this as any)._registered.push(type); }
    addRibbonIcon(_icon: string, _title: string, _cb: any) {}
    addCommand(cmd: any) { (this as any)._commands = (this as any)._commands ?? []; (this as any)._commands.push(cmd); }
  }
  return { Plugin, ItemView, WorkspaceLeaf, Notice, TFile };
});

import DriftNotePlugin from '../obsidian-plugin/main.ts';

function makeApp(vaultPath: string, activePath?: string) {
  const files = new Map<string, any>();
  return {
    vault: {
      adapter: { getBasePath: () => vaultPath },
      getAbstractFileByPath: (p: string) => files.get(p) ?? null,
      _files: files,
    },
    workspace: {
      getActiveFile: () => (activePath ? files.get(activePath) ?? null : null),
      getLeavesOfType: () => [],
      getRightLeaf: () => null,
      getLeaf: () => ({ setViewState: async () => {} }),
      revealLeaf: () => {},
    },
  };
}

describe('Obsidian plugin entry point (smoke)', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'driftnote-plugin-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('loads and registers view, ribbon icon and commands', async () => {
    const app = makeApp(dir);
    const plugin = new DriftNotePlugin(app);
    await plugin.onload();
    expect((plugin as any)._registered).toContain('driftnote-review-queue');
    const ids = (plugin as any)._commands.map((c: any) => c.id);
    expect(ids).toContain('review-queue');
    expect(ids).toContain('archive-note');
  });

  it('archives the active note via the plugin command path', async () => {
    const notePath = join(dir, 'old.md');
    writeFileSync(notePath, '# Old\n\n- [ ] task\n');
    const app = makeApp(dir, 'old.md');
    const { TFile } = await import('obsidian');
    const file = new TFile('old.md');
    app.vault._files.set('old.md', file);
    const plugin = new DriftNotePlugin(app);
    await plugin.onload();
    await plugin.archiveActiveNote();
    expect(existsSync(notePath)).toBe(false);
    expect(existsSync(join(dir, 'archive', 'old.md'))).toBe(true);
  });

  it('reports a clean notice when no note is active', async () => {
    const app = makeApp(dir);
    const plugin = new DriftNotePlugin(app);
    await plugin.onload();
    // should not throw
    await plugin.archiveActiveNote();
  });
});
