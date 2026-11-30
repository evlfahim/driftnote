import { describe, it, expect } from 'vitest';
import { parseNoteContent } from '../src/core/parser.js';
import {
  daysSince, isStale, findOverdueTasks, buildReviewItem, buildReviewQueue,
  DEFAULT_STALENESS,
} from '../src/core/staleness.js';

const NOW = new Date('2026-12-01T12:00:00');

function note(content: string, mtime: Date) {
  return parseNoteContent(content, 'n.md', mtime);
}

describe('daysSince', () => {
  it('computes whole days', () => {
    expect(daysSince(new Date('2026-11-01'), NOW)).toBe(30);
  });
});

describe('isStale', () => {
  it('flags notes older than threshold', () => {
    const n = note('# T\n', new Date('2026-10-01'));
    expect(isStale(n, { staleDays: 30, overdueDays: 0 }, NOW)).toBe(true);
    expect(isStale(n, { staleDays: 90, overdueDays: 0 }, NOW)).toBe(false);
  });
  it('ignores archived notes', () => {
    const n = note('---\nstatus: archived\n---\n# T\n', new Date('2026-01-01'));
    expect(isStale(n, DEFAULT_STALENESS, NOW)).toBe(false);
  });
});

describe('findOverdueTasks', () => {
  it('flags open tasks past due date', () => {
    const n = note('- [ ] old due: 2026-11-01\n- [ ] future due: 2026-12-20\n- [x] done due: 2026-10-01\n', new Date('2026-11-30'));
    const overdue = findOverdueTasks(n, { staleDays: 30, overdueDays: 0 }, NOW);
    expect(overdue).toHaveLength(1);
    expect(overdue[0].task.text).toContain('old');
    expect(overdue[0].daysOverdue).toBeGreaterThan(0);
  });
  it('respects overdueDays grace', () => {
    const n = note('- [ ] t due: 2026-11-25\n', new Date('2026-11-30'));
    expect(findOverdueTasks(n, { staleDays: 30, overdueDays: 10 }, NOW)).toHaveLength(0);
    expect(findOverdueTasks(n, { staleDays: 30, overdueDays: 0 }, NOW)).toHaveLength(1);
  });
});

describe('buildReviewQueue', () => {
  it('returns stale/overdue notes sorted by age, excluding archived', () => {
    const old = note('# Old\n', new Date('2026-09-01'));
    const fresh = note('# Fresh\n', new Date('2026-11-30'));
    const archived = note('---\nstatus: archived\ntitle: ArchivedNote\n---\n# Old\n', new Date('2026-01-01'));
    const overdue = note('# OverdueNote\n- [ ] t due: 2026-10-01\n', new Date('2026-11-30'));
    const q = buildReviewQueue([old, fresh, archived, overdue], { staleDays: 30, overdueDays: 0 }, NOW);
    expect(q.map(r => r.note.title)).toContain('Old');
    expect(q.map(r => r.note.title)).toContain('OverdueNote');
    expect(q.map(r => r.note.title)).not.toContain('ArchivedNote');
    expect(q[0].ageDays).toBeGreaterThanOrEqual(q[q.length - 1].ageDays);
  });
});
