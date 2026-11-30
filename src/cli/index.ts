#!/usr/bin/env node
import { Command } from 'commander';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import {
  CORE_VERSION,
  scanVault,
  buildReviewQueue,
  archiveNote,
  buildTaskView,
  loadConfig,
  resolveVault,
  archiveDirFor,
  findVaultForFile,
  type DriftNoteConfig,
  type LoadedConfig,
  DEFAULT_CONFIG,
} from '../core/index.js';

const program = new Command();

program
  .name('driftnote')
  .description('Local-first note/task bridge: surface stale notes and tasks')
  .version(CORE_VERSION);

function loadContext(vaultArg?: string, vaultFlag?: string): { config: DriftNoteConfig; vault: string; loaded: LoadedConfig } {
  const vaultOverride = vaultFlag ?? vaultArg;
  const loaded = loadConfig(vaultOverride ?? process.cwd());
  const vault = vaultOverride ? resolve(vaultOverride) : resolveVault(loaded);
  // If vault arg given, also try config inside the vault
  const vaultConfig = loadConfig(vault);
  const config = vaultConfig.path ? vaultConfig.config : loaded.config;
  return { config, vault, loaded: vaultConfig };
}

function stalenessFrom(opts: { staleDays?: string; overdueDays?: string }, config: DriftNoteConfig) {
  return {
    staleDays: opts.staleDays !== undefined ? Number(opts.staleDays) : config.staleDays,
    overdueDays: opts.overdueDays !== undefined ? Number(opts.overdueDays) : config.overdueDays,
  };
}

program
  .command('scan')
  .description('Scan a vault and print the review queue')
  .argument('[vault]', 'path to vault folder (or use .driftnote.json)')
  .option('--vault <path>', 'vault folder (overrides positional arg and .driftnote.json)')
  .option('--stale-days <n>', 'days before a note is stale')
  .option('--overdue-days <n>', 'days past due before a task is overdue')
  .option('--json', 'output JSON')
  .action((vaultArg: string | undefined, opts: { vault?: string; staleDays?: string; overdueDays?: string; json?: boolean }) => {
    const { config, vault } = loadContext(vaultArg, opts.vault);
    const notes = scanVault(vault);
    const queue = buildReviewQueue(notes, stalenessFrom(opts, config));
    if (opts.json) {
      console.log(JSON.stringify(queue.map(r => ({
        path: r.note.path,
        title: r.note.title,
        status: r.note.frontmatter.status ?? null,
        mtime: r.note.mtime.toISOString(),
        ageDays: r.ageDays,
        stale: r.stale,
        tags: r.note.tags,
        openTasks: r.openTasks.length,
        overdueTasks: r.overdueTasks.map(t => ({ text: t.task.text, dueDate: t.dueDate, daysOverdue: t.daysOverdue })),
      })), null, 2));
      return;
    }
    if (queue.length === 0) { console.log('No items need review.'); return; }
    for (const r of queue) {
      const tags = r.note.tags.length ? ` [${r.note.tags.join(', ')}]` : '';
      console.log(`- ${r.note.title} (${r.ageDays}d)${tags}`);
      for (const t of r.overdueTasks) console.log(`    overdue: ${t.task.text} (due ${t.dueDate}, ${t.daysOverdue}d late)`);
      for (const t of r.openTasks.filter(t => !r.overdueTasks.some(o => o.task === t))) console.log(`    open: ${t.text}${t.dueDate ? ` (due ${t.dueDate})` : ''}`);
    }
    console.log(`\n${queue.length} item(s) need review.`);
  });

program
  .command('list')
  .description('List open tasks across the vault, grouped by urgency')
  .argument('[vault]', 'path to vault folder (or use .driftnote.json)')
  .option('--vault <path>', 'vault folder (overrides positional arg and .driftnote.json)')
  .option('--json', 'output JSON')
  .action((vaultArg: string | undefined, opts: { vault?: string; json?: boolean }) => {
    const { vault } = loadContext(vaultArg, opts.vault);
    const notes = scanVault(vault);
    const view = buildTaskView(notes);
    if (opts.json) { console.log(JSON.stringify(view, null, 2)); return; }
    if (view.total === 0) { console.log('No open tasks.'); return; }
    for (const g of view.groups) {
      console.log(`\n${g.label} (${g.tasks.length})`);
      for (const t of g.tasks) {
        const tag = t.urgency === 'overdue' ? `OVERDUE ${t.daysOverdue}d` : (t.dueDate ? `due ${t.dueDate}` : 'no due date');
        console.log(`  [${tag}] ${t.text}  (${t.title})`);
      }
    }
    console.log(`\n${view.total} open task(s).`);
  });

program
  .command('archive')
  .description('Archive a note (move to archive/ or set status: archived)')
  .argument('<file>', 'path to note file')
  .option('--mode <mode>', 'move | frontmatter')
  .option('--archive-dir <dir>', 'target archive folder (move mode)')
  .option('--vault <path>', 'vault folder (default: resolved from the note file location)')
  .action((file: string, opts: { mode?: string; archiveDir?: string; vault?: string }) => {
    try {
      const abs = resolve(file);
      if (!existsSync(abs)) {
        console.error(`Error: note file not found: ${file}`);
        process.exit(1);
      }
      let vault: string;
      let config: DriftNoteConfig;
      if (opts.vault) {
        vault = resolve(opts.vault);
        const vc = loadConfig(vault);
        config = vc.path ? vc.config : { ...DEFAULT_CONFIG };
      } else {
        const found = findVaultForFile(abs);
        vault = found.vault;
        config = found.config;
      }
      const mode = (opts.mode ?? config.archiveMode) === 'frontmatter' ? 'frontmatter' : 'move';
      const archiveDir = opts.archiveDir ?? archiveDirFor(vault, config);
      const result = archiveNote(abs, { mode, archiveDir: mode === 'move' ? archiveDir : undefined });
      if (result.alreadyArchived) {
        console.log(`Already archived: ${file}`);
        return;
      }
      console.log(`Archived: ${file} -> ${result.path}`);
    } catch (err) {
      console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }
  });

program.parseAsync(process.argv).catch(err => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
