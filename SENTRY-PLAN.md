# DriftNote

> A local-first CLI/web tool that scans your Markdown notes, detects stale or unreviewed notes and tasks, and surfaces them in a review queue with one-click archive.

Task: DriftNote: local-first note/task bridge that turns stale notes into a review queue with one-click archive; better than plain notes by surfacing what needs attention and later an Obsidian plugin #productivity #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Plain note apps (ZenNotes, Beaver-Notes, Quiet-MD) that store notes but never tell you what needs attention
- NoteGen's AI-capture focus, which organizes but doesn't close the loop on stale items
- massCode's dev-tool breadth, which lacks a dedicated staleness/review workflow

## Features
- Scan a folder of Markdown files and parse frontmatter, tasks (- [ ]), and last-modified dates
- Staleness engine: flag notes untouched past a configurable threshold and tasks past due
- Review queue UI (local web app) listing stale notes with age, tags, and linked tasks
- One-click archive: move note to archive/ folder or set status: archived in frontmatter
- Task extraction: open tasks across notes with due dates, grouped by urgency
- Local-first: plain Markdown on disk, no accounts, no network
- CLI for scripting (driftnote scan / archive / list)
- Obsidian plugin wrapper: same core logic exposed as an Obsidian plugin (commands + sidebar queue)

## Stack
TypeScript/Node (CLI + local web UI via a small Express/Vite server), plain Markdown files on disk, no paid services

## Becoming a plugin
Core logic lives in a framework-agnostic TypeScript package (parser, staleness engine, archive action) with no DOM/UI dependencies; the Obsidian plugin is a thin wrapper that imports the same core and adds a sidebar review queue plus commands (DriftNote: Review Queue, DriftNote: Archive Note).

## Steps
- [x] 1. Set up npm project with TypeScript, vitest, and a src/core + src/cli + src/web layout
- [x] 2. Implement Markdown parser: frontmatter (gray-matter), task list extraction, file metadata (mtime, tags)
- [x] 3. Implement staleness engine: configurable thresholds, stale-note and overdue-task detection, unit tests
- [x] 4. Implement archive action: move file to archive/ or set status: archived, idempotent, unit tests
- [x] 5. Build CLI (driftnote scan/list/archive) with commander and wire to core
- [x] 6. Build local web UI (Vite + small server) showing review queue with age, tags, tasks and one-click archive button
- [x] 7. Add task view: open tasks grouped by due date/urgency across scanned notes
- [x] 8. Add config file (.driftnote.json) for vault path, thresholds, archive folder
- [x] 9. Write integration test: fixture vault -> scan -> queue -> archive -> verify file moved
- [x] 10. Add Obsidian plugin skeleton (manifest, main.ts) importing the core package, with Review Queue sidebar and archive command
- [x] 11. Write README: install, run CLI/web, configure, and how to build/install the Obsidian plugin
- [x] 12. Resolve vault from the note file's location (or a --vault flag) in `driftnote archive` and handle cross-device moves with copy+unlink fallback plus a clean error message
- [x] 13. Add --vault flag to CLI commands and include status/mtime in JSON scan output
- [ ] 14. Make web server readiness explicit (e.g. listen-then-serve or a health endpoint) so first requests don't 404
- [ ] 15. Runtime-test the Obsidian plugin skeleton in a real vault or add a smoke test for the plugin entry point
