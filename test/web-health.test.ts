import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { startServer } from '../src/web/server.js';

describe('web server readiness', () => {
  let vault: string; let server: Server; let port: number;
  beforeAll(async () => {
    vault = mkdtempSync(join(tmpdir(), 'driftnote-health-'));
    writeFileSync(join(vault, 'a.md'), '# A\n\n- [ ] task\n');
    server = await startServer(vault, 0);
    const addr = server.address();
    port = typeof addr === 'object' && addr ? addr.port : 0;
  });
  afterAll(() => { server?.close(); rmSync(vault, { recursive: true, force: true }); });

  it('health endpoint reports ok once listening', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    expect(res.ok).toBe(true);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.vault).toBe(vault);
  });

  it('queue endpoint answers immediately after listen', async () => {
    const res = await fetch(`http://127.0.0.1:${port}/api/queue`);
    expect(res.ok).toBe(true);
    const body = await res.json();
    expect(Array.isArray(body.items)).toBe(true);
  });
});
