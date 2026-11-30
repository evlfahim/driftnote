import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseNote, parseNoteContent } from '../src/core/parser.js';

describe('parseNoteContent', () => {
  it('parses frontmatter, title, tags, tasks', () => {
    const note = parseNoteContent(`---
title: My Note
tags: [alpha, beta]
status: active
---
# Heading
Some text #gamma
- [ ] Task one due: 2026-12-01
- [x] Done task
`);
    expect(note.frontmatter.title).toBe('My Note');
    expect(note.title).toBe('My Note');
    expect(note.tags).toContain('alpha');
    expect(note.tags).toContain('beta');
    expect(note.tags).toContain('gamma');
    expect(note.tasks).toHaveLength(2);
    expect(note.tasks[0]).toMatchObject({ checked: false, dueDate: '2026-12-01' });
    expect(note.tasks[1].checked).toBe(true);
  });

  it('falls back to heading and filename', () => {
    const note = parseNoteContent('# Heading Title\nbody', 'fallback.md');
    expect(note.title).toBe('Heading Title');
    const note2 = parseNoteContent('no heading', 'fallback.md');
    expect(note2.title).toBe('fallback');
  });

  it('handles string tags and inline tags', () => {
    const note = parseNoteContent(`---\ntags: one, two\n---\n# T\n- [ ] t #inline\n`);
    expect(note.tags).toEqual(expect.arrayContaining(['one', 'two', 'inline']));
  });
});

describe('parseNote', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'driftnote-'));
    writeFileSync(join(dir, 'a.md'), '---\ntitle: A\n---\n# A\n- [ ] x\n');
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('reads file metadata', () => {
    const note = parseNote(join(dir, 'a.md'));
    expect(note.filename).toBe('a.md');
    expect(note.title).toBe('A');
    expect(note.mtime).toBeInstanceOf(Date);
    expect(note.size).toBeGreaterThan(0);
  });
});
