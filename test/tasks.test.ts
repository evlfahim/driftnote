import { describe, it, expect } from 'vitest';
import { parseNoteContent, buildTaskView, taskUrgency } from '../src/core/index.js';

const now = new Date('2026-11-30T12:00:00');

function note(content: string) {
  return parseNoteContent(content, 'n.md', now);
}

describe('taskUrgency', () => {
  it('classifies overdue/today/soon/later/no-due', () => {
    expect(taskUrgency('2026-11-25', now).urgency).toBe('overdue');
    expect(taskUrgency('2026-11-30', now).urgency).toBe('today');
    expect(taskUrgency('2026-12-03', now).urgency).toBe('soon');
    expect(taskUrgency('2026-12-25', now).urgency).toBe('later');
    expect(taskUrgency(undefined, now).urgency).toBe('no-due');
  });
});

describe('buildTaskView', () => {
  it('groups open tasks by urgency, skips checked and archived', () => {
    const a = note('---\nstatus: active\n---\n- [ ] overdue task due 2026-11-01\n- [ ] today task due 2026-11-30\n- [x] done task due 2026-11-01\n- [ ] no-date task\n');
    const b = note('---\nstatus: archived\n---\n- [ ] archived task due 2026-11-01\n');
    const view = buildTaskView([a, b], now);
    expect(view.total).toBe(3);
    const labels = view.groups.map(g => g.label);
    expect(labels).toContain('Overdue');
    expect(labels).toContain('Due today');
    expect(labels).toContain('No due date');
    const overdue = view.groups.find(g => g.urgency === 'overdue')!;
    expect(overdue.tasks[0].text).toContain('overdue task');
    expect(overdue.tasks[0].daysOverdue).toBeGreaterThan(0);
  });
});
