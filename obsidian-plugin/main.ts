import { Plugin, ItemView, WorkspaceLeaf, Notice, TFile } from 'obsidian';
import {
  scanVault,
  buildReviewQueue,
  archiveNote,
  loadConfig,
  resolveVault,
  archiveDirFor,
  type ReviewItem,
} from '../src/core/index.js';

const VIEW_TYPE = 'driftnote-review-queue';

export default class DriftNotePlugin extends Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new DriftNoteQueueView(leaf, this));
    this.addRibbonIcon('inbox', 'DriftNote Review Queue', () => this.activateView());
    this.addCommand({
      id: 'review-queue',
      name: 'Review Queue',
      callback: () => this.activateView(),
    });
    this.addCommand({
      id: 'archive-note',
      name: 'Archive Note',
      callback: () => this.archiveActiveNote(),
    });
  }

  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  async archiveActiveNote() {
    const file = this.app.workspace.getActiveFile();
    if (!file) {
      new Notice('DriftNote: no active note');
      return;
    }
    await this.archiveFile(file);
  }

  async archiveFile(file: TFile) {
    try {
      const vaultPath = (this.app.vault.adapter as any).getBasePath();
      const loaded = loadConfig(vaultPath);
      const archiveDir = archiveDirFor(vaultPath, loaded.config);
      const absPath = vaultPath + '/' + file.path;
      const result = archiveNote(absPath, {
        mode: loaded.config.archiveMode,
        archiveDir,
      });
      if (result.alreadyArchived) {
        new Notice('DriftNote: note already archived');
      } else {
        new Notice(`DriftNote: archived ${file.basename}`);
      }
      this.refreshViews();
    } catch (err) {
      new Notice(`DriftNote: archive failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  refreshViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (view instanceof DriftNoteQueueView) view.refresh();
    }
  }
}

class DriftNoteQueueView extends ItemView {
  plugin: DriftNotePlugin;

  constructor(leaf: WorkspaceLeaf, plugin: DriftNotePlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'DriftNote'; }
  getIcon() { return 'inbox'; }

  async onOpen() { await this.refresh(); }

  async refresh() {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass('driftnote-view');

    const vaultPath = (this.app.vault.adapter as any).getBasePath();
    const loaded = loadConfig(vaultPath);
    const vault = resolveVault(loaded);
    const notes = scanVault(vault);
    const queue = buildReviewQueue(notes, loaded.config);

    const header = container.createDiv({ cls: 'driftnote-header' });
    header.createEl('h3', { text: `Review Queue (${queue.length})` });

    if (queue.length === 0) {
      container.createDiv({ cls: 'driftnote-empty', text: 'All caught up — nothing needs review.' });
      return;
    }

    for (const item of queue) {
      container.appendChild(this.renderItem(item, vaultPath));
    }
  }

  renderItem(item: ReviewItem, vaultPath: string): HTMLElement {
    const el = document.createElement('div');
    el.className = 'driftnote-queue-item';

    const title = el.createDiv({ cls: 'driftnote-title', text: item.note.title });
    title.addEventListener('click', () => {
      const file = this.app.vault.getAbstractFileByPath(item.note.path.startsWith(vaultPath) ? item.note.path.slice(vaultPath.length + 1) : item.note.path);
      if (file instanceof TFile) this.app.workspace.getLeaf(false).openFile(file);
    });

    const meta = el.createDiv({ cls: 'driftnote-meta' });
    meta.setText(`${item.ageDays}d old`);
    if (item.overdueTasks.length > 0) meta.setText(`${item.ageDays}d old · ${item.overdueTasks.length} overdue`);

    if (item.note.tags.length > 0) {
      el.createDiv({ cls: 'driftnote-tags', text: item.note.tags.map(t => `#${t}`).join(' ') });
    }

    const btn = el.createEl('button', { cls: 'driftnote-archive-btn', text: 'Archive' });
    btn.addEventListener('click', async () => {
      const rel = item.note.path.startsWith(vaultPath) ? item.note.path.slice(vaultPath.length + 1) : item.note.path;
      const file = this.app.vault.getAbstractFileByPath(rel);
      if (file instanceof TFile) await this.plugin.archiveFile(file);
    });

    return el;
  }
}
