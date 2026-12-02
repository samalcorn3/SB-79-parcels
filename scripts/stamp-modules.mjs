// Stamps every module and the stylesheet in index.html with a hash of its content, so a browser
// never mixes files from two deployments. GitHub Pages lets browsers cache each file for 10
// minutes; without this, a reload soon after a push can run a new compare.js with an old
// routes.js. The import map sends each module URL to the same URL plus ?v=<hash>, so only files
// that changed are fetched again, and a stale index.html still names one consistent old set.
//
//   node scripts/stamp-modules.mjs          rewrite index.html
//   node scripts/stamp-modules.mjs --check  fail if index.html is out of date (run by npm test)
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const hash = async (p) => createHash('sha256').update(await readFile(join(root, p))).digest('hex').slice(0, 10);

async function files(dir) {
  const out = [];
  for (const e of await readdir(join(root, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...(await files(p)));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out.sort();
}

const html = await readFile(join(root, 'index.html'), 'utf8');
const imports = { '@turf/turf': 'https://cdn.jsdelivr.net/npm/@turf/turf@7.2.0/+esm' };
for (const p of await files('src')) imports[`./${p}`] = `./${p}?v=${await hash(p)}`;
const map = `<script type="importmap">\n    ${JSON.stringify({ imports }, null, 2).replace(/\n/g, '\n    ')}\n  </script>`;

let next = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, map);
next = next.replace(/<script type="module" src="src\/ui\/app\.js(\?v=[0-9a-f]+)?"><\/script>/, `<script type="module" src="src/ui/app.js?v=${await hash('src/ui/app.js')}"></script>`);
next = next.replace(/href="assets\/app\.css(\?v=[0-9a-f]+)?"/, `href="assets/app.css?v=${await hash('assets/app.css')}"`);

if (process.argv.includes('--check')) {
  if (next !== html) {
    console.error('index.html: module stamps are out of date; run `node scripts/stamp-modules.mjs`');
    process.exit(1);
  }
  console.log('index.html: module stamps up to date');
} else if (next !== html) {
  await writeFile(join(root, 'index.html'), next);
  console.log('index.html: module stamps updated');
} else console.log('index.html: module stamps already up to date');
