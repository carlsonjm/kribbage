// Builds Kribbage for a browser into web/dist: one folder of plain files that
// any web server can hand out, from any path.
//   npm install && npm run build      (npm run serve also serves it, on 8173)
import { build } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = dirname(fileURLToPath(import.meta.url)), root = join(web, '..'), out = join(web, 'dist');
const only = process.argv.indexOf('--serve-only');
if (only < 0) await make();

async function make() {
  mkdirSync(out, { recursive: true });
  await build({
    entryPoints: [{ in: join(web, 'src/main.jsx'), out: 'kribbage' }, { in: join(web, 'src/style.css'), out: 'kribbage' }],
    bundle: true, minify: true, format: 'esm', target: ['es2021', 'safari15'], outdir: out,
    jsxFactory: 'h', jsxFragment: 'Fragment', legalComments: 'linked', nodePaths: [join(web, 'node_modules')]
  });
  cpSync(join(web, 'index.html'), join(out, 'index.html'));
  cpSync(join(root, 'packaging/co.goodinput.Kribbage.svg'), join(out, 'icon.svg'));
  for (const name of ['cards', 'pegs']) cpSync(join(root, name), join(out, name), { recursive: true });
  cpSync(join(web, 'sounds'), join(out, 'sounds'), { recursive: true });

  const size = (dir) => readdirSync(dir).reduce((n, f) => { const s = statSync(join(dir, f)); return n + (s.isDirectory() ? size(join(dir, f)) : s.size); }, 0);
  console.log('web/dist: ' + Math.round(size(out) / 1024) + ' KB, of which the game itself ' + Math.round(statSync(join(out, 'kribbage.js')).size / 1024) + ' KB');
}

if (only >= 0 || process.argv.includes('--serve')) {
  const port = only >= 0 ? Number(process.argv[only + 1]) : 8173;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg' };
  createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      const body = await readFile(join(out, path.endsWith('/') ? path + 'index.html' : path));
      res.writeHead(200, { 'content-type': types[extname(path)] || 'text/html' }).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(port, () => console.log('http://localhost:' + port));
}
