import { build } from 'esbuild';
import fs from 'node:fs';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist/fonts', { recursive: true });
for (const [pkg, f] of [['uncial-antiqua', 'uncial-antiqua-latin-400-normal'], ['alegreya-sans', 'alegreya-sans-latin-400-normal'], ['alegreya-sans', 'alegreya-sans-latin-500-normal'], ['alegreya-sans', 'alegreya-sans-latin-700-normal']])
  fs.copyFileSync(`node_modules/@fontsource/${pkg}/files/${f}.woff2`, `dist/fonts/${f}.woff2`);
for (const f of ['index.html', 'style.css', 'favicon.svg']) fs.copyFileSync('client/' + f, 'dist/' + f);
fs.copyFileSync('client/models/golem.bin', 'dist/golem.bin');
const r = await build({ entryPoints: ['client/src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'dist/app.js', metafile: true, legalComments: 'none' });
console.log('built', (fs.statSync('dist/app.js').size / 1024 | 0) + ' KB', Object.keys(r.metafile.inputs).length, 'modules');
