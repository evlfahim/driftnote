# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-30

Initial release.

### Added

- Markdown parser: frontmatter (gray-matter), task list extraction, file metadata (mtime, tags)
- Staleness engine: configurable stale-note threshold and overdue-task detection
- Review queue: local web UI listing stale notes with age, tags, and linked tasks
- One-click archive: move a note to `archive/` or set `status: archived` in frontmatter (idempotent)
- Task view: open tasks across notes, grouped by urgency (overdue / today / soon / later / no due date)
- CLI (`driftnote scan` / `list` / `archive`) with `--vault`, `--json`, `--stale-days`, `--overdue-days`, `--mode`, `--archive-dir` flags
- `.driftnote.json` config file (vault path, thresholds, archive folder/mode)
- Web server readiness: `GET /api/health`, listen-then-serve startup, frontend health polling
- Obsidian plugin skeleton: sidebar review queue + Review Queue / Archive Note commands, importing the shared core
- Integration tests and a plugin smoke test (mocked obsidian runtime)
