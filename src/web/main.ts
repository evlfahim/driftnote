interface QueueItem {
  path: string; title: string; filename: string; ageDays: number; stale: boolean;
  tags: string[];
  openTasks: { text: string; dueDate?: string; line: number }[];
  overdueTasks: { text: string; dueDate: string; daysOverdue: number }[];
}
interface TaskRow { path: string; title: string; text: string; dueDate?: string; line: number; urgency: string; daysUntilDue?: number; daysOverdue?: number }
interface TaskGroup { urgency: string; label: string; tasks: TaskRow[] }

const queueEl = document.getElementById('queue')!;
const tasksEl = document.getElementById('tasks')!;
const staleDaysInput = document.getElementById('staleDays') as HTMLInputElement;
const refreshBtn = document.getElementById('refresh')!;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

async function load() {
  const staleDays = staleDaysInput.value || '30';
  queueEl.innerHTML = '<h2>Review queue</h2><div class="empty">Loading…</div>';
  tasksEl.innerHTML = '<h2>Open tasks</h2>';
  try {
    const [qRes, tRes] = await Promise.all([
      fetch(`/api/queue?staleDays=${encodeURIComponent(staleDays)}`),
      fetch('/api/tasks'),
    ]);
    const q = await qRes.json();
    const t = await tRes.json();
    renderQueue(q.items ?? []);
    renderTasks(t);
  } catch (err) {
    queueEl.innerHTML = `<h2>Review queue</h2><div class="error">Failed to load: ${esc(String(err))}</div>`;
  }
}

function renderQueue(items: QueueItem[]) {
  if (!items.length) {
    queueEl.innerHTML = '<h2>Review queue</h2><div class="empty">Nothing needs attention. 🎉</div>';
    return;
  }
  const cards = items.map(i => {
    const tags = i.tags.map(t => `<span class="tag">#${esc(t)}</span>`).join(' ');
    const overdue = i.overdueTasks.map(t => `<div class="task overdue">⚠ ${esc(t.text)} — due ${esc(t.dueDate)} (${t.daysOverdue}d overdue)</div>`).join('');
    const open = i.openTasks.filter(t => !i.overdueTasks.some(o => o.text === t.text)).map(t => `<div class="task">☐ ${esc(t.text)}${t.dueDate ? ` — due ${esc(t.dueDate)}` : ''}</div>`).join('');
    return `<div class="card" data-path="${esc(i.path)}">
      <h3>${esc(i.title)}</h3>
      <div class="meta"><span>${i.ageDays}d old</span>${i.stale ? '<span>STALE</span>' : ''}<span>${esc(i.filename)}</span></div>
      <div>${tags}</div>
      ${overdue}${open}
      <div class="actions"><button class="archive" data-path="${esc(i.path)}">Archive</button></div>
    </div>`;
  }).join('');
  queueEl.innerHTML = `<h2>Review queue (${items.length})</h2>${cards}`;
  queueEl.querySelectorAll<HTMLButtonElement>('button.archive').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.disabled = true; btn.textContent = 'Archiving…';
      try {
        await fetch('/api/archive', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: btn.dataset.path, mode: 'move' }) });
        await load();
      } catch { btn.disabled = false; btn.textContent = 'Archive'; }
    });
  });
}

function renderTasks(view: { groups: TaskGroup[]; total: number }) {
  const groups = view.groups ?? [];
  if (!groups.length) { tasksEl.innerHTML = '<h2>Open tasks</h2><div class="empty">No open tasks.</div>'; return; }
  const html = groups.map(g => {
    const rows = g.tasks.map(t => {
      const tag = t.urgency === 'overdue' ? `<span class="badge overdue">${t.daysOverdue}d overdue</span>` : (t.dueDate ? `<span class="badge">due ${esc(t.dueDate)}</span>` : '<span class="badge">no due date</span>');
      return `<div class="task ${t.urgency === 'overdue' ? 'overdue' : ''}">☐ ${esc(t.text)} <span class="meta">— ${esc(t.title)}</span> ${tag}</div>`;
    }).join('');
    return `<h3 class="group">${esc(g.label)} <span class="count">${g.tasks.length}</span></h3>${rows}`;
  }).join('');
  tasksEl.innerHTML = `<h2>Open tasks (${view.total})</h2>${html}`;
}

refreshBtn.addEventListener('click', load);
staleDaysInput.addEventListener('change', load);

// Wait for the server to report ready before loading data, so first paint
// doesn't race a still-starting server.
async function waitForReady(timeoutMs = 10000): Promise<void> {
  const start = Date.now();
  for (;;) {
    try {
      const res = await fetch('/api/health');
      if (res.ok) return;
    } catch { /* not up yet */ }
    if (Date.now() - start > timeoutMs) throw new Error('server did not become ready');
    await new Promise(r => setTimeout(r, 150));
  }
}
waitForReady().then(load).catch(err => {
  queueEl.innerHTML = `<h2>Review queue</h2><div class="error">Server not ready: ${esc(String(err))}</div>`;
});
