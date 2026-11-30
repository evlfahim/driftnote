# DriftNote

**Local-first note/task bridge that turns stale notes into a review queue with one-click archive.**

DriftNote scans a folder of Markdown notes, parses frontmatter, tasks (`- [ ]`) and last-modified dates, and surfaces what needs attention — stale notes and overdue tasks — in a review queue you can clear with one click. It works as a CLI, a local web UI, and an Obsidian plugin, all sharing the same framework-agnostic core. No accounts, no network, no paid services. Plain Markdown on disk.

## Why DriftNote?

Plain note apps store notes but never tell you what needs attention. DriftNote closes the loop.

| | Plain note apps (ZenNotes, Beaver-Notes, Quiet-MD) | NoteGen | massCode | **DriftNote** |
| --- | --- | --- | --- | --- |
| Stores Markdown notes | ✅ | ✅ | ✅ | ✅ |
| Surfaces stale / unreviewed notes | ❌ | ❌ | ❌ | ✅ |
| Tracks overdue tasks | ❌ | ❌ | ❌ | ✅ |
| Review queue with one-click archive | ❌ | ❌ | ❌ | ✅ |
| Local-first, no accounts | ✅ | ❌ | ✅ | ✅ |
| CLI for scripting | ❌ | ❌ | ✅ | ✅ |
| Obsidian plugin | ❌ | ❌ | ❌ | ✅ |

## Features

- **Scan** a vault of Markdown files: frontmatter, task list extraction, file metadata (mtime, tags)
- **Staleness engine**: flag notes untouched past a configurable threshold and tasks past due
- **Review queue**: local web UI listing stale notes with age, tags, and linked tasks
- **One-click archive**: move a note to `archive/` or set `status: archived` in frontmatter (idempotent)
- **Task view**: open tasks across notes, grouped by urgency (overdue / today / soon / later / no due date)
- **Local-first**: plain Markdown on disk, no accounts, no network
- **CLI** for scripting: `driftnote scan` / `list` / `archive`
- **Obsidian plugin**: same core logic as a plugin (sidebar review queue + commands)

## Install

Requires Node.js >= 18.

```bash
npm install
npm run build
```

The CLI is exposed as the `driftnote` binary (`dist/cli/index.js`). To use it globally:

```bash
npm link
```

## Usage

### CLI

```bash
# Scan a vault and print the review queue
driftnote scan [path/to/vault]

# JSON output (includes status and mtime per note)
driftnote scan [path/to/vault] --json

# Override thresholds
driftnote scan [path/to/vault] --stale-days 14 --overdue-days 3

# Use --vault to override the positional arg / .driftnote.json
driftnote scan --vault /path/to/vault
driftnote list --vault /path/to/vault --json

# List open tasks grouped by urgency
driftnote list [path/to/vault]
driftnote list [path/to/vault] --json

# Archive a note (move to archive/ or set status: archived)
driftnote archive <file>
driftnote archive <file> --vault /path/to/vault
driftnote archive <file> --mode frontmatter
driftnote archive <file> --mode move --archive-dir <dir>
```

If no vault path is given, DriftNote looks for a `.driftnote.json` in the current directory (or the vault directory) and uses its `vault` setting.

### Web UI

```bash
npm run build
npm run start:web -- [path/to/vault]
# or
DRIFTNOTE_VAULT=/path/to/vault npm run start:web
```

Then open http://127.0.0.1:3847 (set `PORT` to change the port). The UI shows the review queue (age, tags, open/overdue tasks) with one-click archive buttons, plus a grouped task view.

The server only logs "ready" after it is actually listening, and exposes `GET /api/health` (returns `{ status: 'ok', vault, uptime, timestamp }`) so clients and tests can wait for readiness before hitting `/api/queue` or `/api/tasks`. The frontend also polls `/api/health` before loading data.

For development with hot reload:

```bash
npm run dev:web
```

### Configuration

Create a `.driftnote.json` in the vault (or the directory you run commands from):

```json
{
  "vault": ".",
  "staleDays": 30,
  "overdueDays": 0,
  "archiveFolder": "archive",
  "archiveMode": "move"
}
```

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `vault` | string | `.` | Vault path (relative to the config file's directory, or absolute) |
| `staleDays` | number | `30` | Days a note can go untouched before it is flagged stale |
| `overdueDays` | number | `0` | Days past due before a task is flagged overdue |
| `archiveFolder` | string | `archive` | Archive folder (relative to vault root) for move mode |
| `archiveMode` | `"move"` \| `"frontmatter"` | `"move"` | `move`: move the file into the archive folder; `frontmatter`: set `status: archived` in frontmatter |

CLI flags (`--stale-days`, `--overdue-days`, `--mode`, `--archive-dir`) override config values.

## Tests

```bash
npm test          # run the full vitest suite
npm run typecheck # typecheck
```

The suite covers the parser, staleness engine, archive action, config, vault resolution, tasks, CLI/web integration, and a runtime smoke test of the Obsidian plugin entry point (with a mocked `obsidian` runtime — no Obsidian instance required).

## Obsidian plugin

The plugin lives in `obsidian-plugin/` and imports the same framework-agnostic core (`src/core/`) — no DOM/UI dependencies in the core.

### Build

```bash
npm run build:plugin
```

This typechecks `main.ts` and bundles it with esbuild into `obsidian-plugin/dist/main.js` (plus `manifest.json` and `styles.css`).

### Install

1. Copy `obsidian-plugin/dist/main.js`, `obsidian-plugin/dist/manifest.json` and `obsidian-plugin/dist/styles.css` into your vault's `.obsidian/plugins/driftnote/` folder.
2. Reload Obsidian (or toggle the plugin off and on in Settings → Community plugins).
3. Open the DriftNote sidebar via the ribbon icon, or run the command **DriftNote: Review Queue**.

### Commands

- **DriftNote: Review Queue** — opens the sidebar review queue (stale notes with age, tags, overdue counts, and one-click Archive buttons)
- **DriftNote: Archive Note** — archives the currently active note

The plugin reads the same `.driftnote.json` config as the CLI/web UI.

## Development

```bash
npm test          # run the test suite (vitest)
npm run typecheck # typecheck
npm run build     # build CLI/web (tsc + vite)
npm run build:plugin
```

### Layout

```
src/core/    framework-agnostic core: parser, staleness, archive, tasks, config, vault
src/cli/     commander-based CLI (driftnote)
src/web/     Express server + Vite frontend (local web UI)
obsidian-plugin/  Obsidian plugin wrapper (sidebar + commands)
test/        vitest unit + integration tests
```

## License

MIT
