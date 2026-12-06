// Empaqueta un .ts de esta carpeta con esbuild (el de vite) y lo corre en Node. node correr.mjs <archivo.ts> [args…]
import { build } from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const [archivo, ...args] = process.argv.slice(2);
const outdir = path.join(os.homedir(), '.cache/claude-tmp/s50p1/build'); fs.mkdirSync(outdir, { recursive: true });
const outfile = path.join(outdir, path.basename(archivo).replace(/\.ts$/, '.mjs'));
await build({ entryPoints: [path.join(aqui, archivo)], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile, logLevel: 'warning' });
process.argv = [process.argv[0], outfile, ...args];
await import(pathToFileURL(outfile).href);
