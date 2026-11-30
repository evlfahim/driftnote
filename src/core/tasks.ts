import type { ParsedNote, TaskItem } from './parser.js';

export type TaskUrgency = 'overdue' | 'today' | 'soon' | 'later' | 'no-due';

export interface TaskRow {
  path: string;
  title: string;
  text: string;
  dueDate?: string;
  line: number;
  daysUntilDue?: number;
  daysOverdue?: number;
  urgency: TaskUrgency;
}

export interface TaskGroup {
  urgency: TaskUrgency;
  label: string;
  tasks: TaskRow[];
}

export interface TaskView {
  groups: TaskGroup[];
  total: number;
}

const URGENCY_ORDER: TaskUrgency[] = ['overdue', 'today', 'soon', 'later', 'no-due'];
const URGENCY_LABELS: Record<TaskUrgency, string> = {
  overdue: 'Overdue',
  today: 'Due today',
  soon: 'Due within 7 days',
  later: 'Later',
  'no-due': 'No due date',
};

function todayStr(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function taskUrgency(dueDate: string | undefined, now: Date = new Date()): { urgency: TaskUrgency; daysUntilDue?: number; daysOverdue?: number } {
  if (!dueDate) return { urgency: 'no-due' };
  const due = new Date(dueDate + 'T00:00:00');
  if (isNaN(due.getTime())) return { urgency: 'no-due' };
  const today = new Date(todayStr(now) + 'T00:00:00');
  const diff = Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { urgency: 'overdue', daysUntilDue: diff, daysOverdue: -diff };
  if (diff === 0) return { urgency: 'today', daysUntilDue: 0 };
  if (diff <= 7) return { urgency: 'soon', daysUntilDue: diff };
  return { urgency: 'later', daysUntilDue: diff };
}

export function buildTaskView(notes: ParsedNote[], now: Date = new Date()): TaskView {
  const rows: TaskRow[] = [];
  for (const n of notes) {
    if (n.frontmatter.status === 'archived') continue;
    for (const t of n.tasks) {
      if (t.checked) continue;
      const { urgency, daysUntilDue, daysOverdue } = taskUrgency(t.dueDate, now);
      rows.push({ path: n.path, title: n.title, text: t.text, dueDate: t.dueDate, line: t.line, daysUntilDue, daysOverdue, urgency });
    }
  }
  const groups: TaskGroup[] = [];
  for (const u of URGENCY_ORDER) {
    const tasks = rows.filter(r => r.urgency === u).sort((a, b) => {
      if (a.urgency === 'overdue') return (b.daysOverdue ?? 0) - (a.daysOverdue ?? 0);
      if (a.dueDate && b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      return 0;
    });
    if (tasks.length) groups.push({ urgency: u, label: URGENCY_LABELS[u], tasks });
  }
  return { groups, total: rows.length };
}
