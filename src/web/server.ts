import express from 'express';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanVault, buildTaskView, buildReviewQueue, archiveNote, loadConfig, resolveVault, archiveDirFor, DEFAULT_STALENESS } from '../core/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createApp(vaultDir: string, configOverride?: import('../core/index.js').DriftNoteConfig) {
  const loaded = loadConfig(vaultDir);
  const config = configOverride ?? loaded.config;
  const app = express();
  app.use(express.json());

  app.get('/api/queue', (req, res) => {
    const staleDays = Number(req.query.staleDays) || config.staleDays;
    const overdueDays = Number(req.query.overdueDays) || config.overdueDays;
    const notes = scanVault(vaultDir);
    const queue = buildReviewQueue(notes, { staleDays, overdueDays });
    res.json({
      vault: vaultDir,
      generatedAt: new Date().toISOString(),
      items: queue.map(q => ({
        path: q.note.path,
        title: q.note.title,
        filename: q.note.filename,
        ageDays: q.ageDays,
        stale: q.stale,
        tags: q.note.tags,
        openTasks: q.openTasks.map(t => ({ text: t.text, dueDate: t.dueDate, line: t.line })),
        overdueTasks: q.overdueTasks.map(t => ({ text: t.task.text, dueDate: t.dueDate, daysOverdue: t.daysOverdue })),
      })),
    });
  });

  app.get('/api/tasks', (req, res) => {
    const notes = scanVault(vaultDir);
    const view = buildTaskView(notes);
    res.json(view);
  });

  app.post('/api/archive', (req, res) => {
    const { path, mode } = req.body ?? {};
    if (!path || typeof path !== 'string') return res.status(400).json({ error: 'path required' });
    try {
      const m = mode === 'frontmatter' ? 'frontmatter' : config.archiveMode;
      const result = archiveNote(path, { mode: m, archiveDir: m === 'move' ? archiveDirFor(vaultDir, config) : undefined });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  const distWeb = join(__dirname, 'client');
  const srcWeb = join(__dirname);
  const staticDir = existsSync(join(distWeb, 'index.html')) ? distWeb : srcWeb;
  app.use(express.static(staticDir));
  app.get('/*splat', (_req, res) => res.sendFile(join(staticDir, 'index.html')));

  return app;
}

// Run directly
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  const vaultArg = process.env.DRIFTNOTE_VAULT || process.argv[2];
  const loaded = loadConfig(vaultArg ?? process.cwd());
  const vault = vaultArg ? resolve(vaultArg) : resolveVault(loaded);
  const port = Number(process.env.PORT || 3847);
  createApp(vault).listen(port, () => {
    console.log(`DriftNote web UI on http://127.0.0.1:${port} (vault: ${vault})`);
  });
}
