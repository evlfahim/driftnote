import type { ParsedNote, TaskItem } from './parser.js';

export interface StalenessConfig {
  /** Notes untouched longer than this many days are stale */
  staleDays: number;
  /** Tasks due before this many days ago are overdue (0 = due today counts as overdue? no: strictly past due) */
  overdueDays: number;
}

export const DEFAULT_STALENESS: StalenessConfig = {
  staleDays: 30,
  overdueDays: 0,
};

export interface StaleNote {
  note: ParsedNote;
  ageDays: number;
  reason: 'stale';
}

export interface OverdueTask {
  note: ParsedNote;
  task: TaskItem;
  dueDate: string;
  daysOverdue: number;
}

export interface ReviewItem {
  note: ParsedNote;
  ageDays: number;
  stale: boolean;
  overdueTasks: OverdueTask[];
  openTasks: TaskItem[];
}

export function daysSince(date: Date, now: Date = new Date()): number {
  const ms = now.getTime() - date.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

export function isStale(note: ParsedNote, config: StalenessConfig = DEFAULT_STALENESS, now: Date = new Date()): boolean {
  if (note.frontmatter.status === 'archived') return false;
  return daysSince(note.mtime, now) >= config.staleDays;
}

export function findOverdueTasks(note: ParsedNote, config: StalenessConfig = DEFAULT_STALENESS, now: Date = new Date()): OverdueTask[] {
  const out: OverdueTask[] = [];
  for (const task of note.tasks) {
    if (task.checked || !task.dueDate) continue;
    const due = new Date(task.dueDate + 'T00:00:00');
    if (isNaN(due.getTime())) continue;
    const days = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    if (days > config.overdueDays) {
      out.push({ note, task, dueDate: task.dueDate, daysOverdue: days });
    }
  }
  return out;
}

export function buildReviewItem(note: ParsedNote, config: StalenessConfig = DEFAULT_STALENESS, now: Date = new Date()): ReviewItem {
  const ageDays = daysSince(note.mtime, now);
  const overdueTasks = findOverdueTasks(note, config, now);
  const openTasks = note.tasks.filter(t => !t.checked);
  const stale = isStale(note, config, now);
  return { note, ageDays, stale: stale || overdueTasks.length > 0, overdueTasks, openTasks };
}

export function buildReviewQueue(notes: ParsedNote[], config: StalenessConfig = DEFAULT_STALENESS, now: Date = new Date()): ReviewItem[] {
  return notes
    .filter(n => n.frontmatter.status !== 'archived')
    .map(n => buildReviewItem(n, config, now))
    .filter(r => r.stale || r.overdueTasks.length > 0 || r.openTasks.length > 0)
    .sort((a, b) => b.ageDays - a.ageDays);
}
