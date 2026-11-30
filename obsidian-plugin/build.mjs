import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['main.ts'],
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2022',
  external: ['obsidian', 'electron', '@codemirror/*', 'node:fs', 'node:path', 'node:os', 'node:url'],
  outfile: 'dist/main.js',
  sourcemap: true,
});
copyFileSync('manifest.json', 'dist/manifest.json');
copyFileSync('styles.css', 'dist/styles.css');
console.log('Built obsidian-plugin/dist/main.js');
