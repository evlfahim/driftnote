#!/usr/bin/env node
import { Command } from 'commander';
import {
  CORE_VERSION,
  scanVault,
  buildReviewQueue,
  archiveNote,
  findOverdueTasks,
  daysSince,
  buildTaskView,
  type StalenessConfig,
} from '../core/index.js';

const program = new Command();

program
  .name('driftnote')
  .description('Local-first note/task bridge: surface stale notes and tasks')
  .version(CORE_VERSION);

function stalenessFrom(opts: { staleDays?: string; overdueDays?: string }): StalenessConfig {
  return {
    staleDays: opts.staleDays !== undefined ? Number(opts.staleDays) : 30,
    overdueDays: opts.overdueDays !== undefined ? Number(opts.overdueDays) : 0,
  };
}

program
  .command('scan')
  .description('Scan a vault and print the review queue')
  .argument('<vault>', 'path to vault folder')
  .option('--stale-days <n>', 'days before a note is stale', '30')
  .option('--overdue-days <n>', 'days past due before a task is overdue', '0')
  .option('--json', 'output JSON')
  .action((vault: string, opts: { staleDays: string; overdueDays: string; json?: boolean }) => {
    const notes = scanVault(vault);
    const queue = buildReviewQueue(notes, stalenessFrom(opts));
    if (opts.json) {
      console.log(JSON.stringify(queue.map(r => ({
        path: r.note.path,
        title: r.note.title,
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
  .argument('<vault>', 'path to vault folder')
  .option('--json', 'output JSON')
  .action((vault: string, opts: { json?: boolean }) => {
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
  .option('--mode <mode>', 'move | frontmatter', 'move')
  .option('--archive-dir <dir>', 'target archive folder (move mode)')
  .action((file: string, opts: { mode: string; archiveDir?: string }) => {
    const mode = opts.mode === 'frontmatter' ? 'frontmatter' : 'move';
    const result = archiveNote(file, { mode, archiveDir: opts.archiveDir });
    if (result.alreadyArchived) {
      console.log(`Already archived: ${file}`);
      return;
    }
    console.log(`Archived: ${file} -> ${result.path}`);
  });

program.parseAsync(process.argv).catch(err => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
