// Writes public/licenses.txt: the licence notice of every library and font the website ships (MIT and the SIL Open
// Font License ask for their notices to travel with the files). Runs before every build, so it never goes stale.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const seen = new Set();
const parts = [];

function add(name) {
  if (seen.has(name)) return;
  seen.add(name);
  const dir = join(root, 'node_modules', name);
  const info = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
  const text = file ? readFileSync(join(dir, file), 'utf8').trim() : `Licence: ${info.license ?? 'see the package'}`;
  parts.push(`${'='.repeat(78)}\n${name} ${info.version} (${typeof info.license === 'string' ? info.license : 'see below'})\n${'='.repeat(78)}\n${text}\n`);
  for (const dep of Object.keys(info.dependencies ?? {})) add(dep);
}

for (const name of Object.keys(pkg.dependencies)) add(name);
const reactBits = join(root, 'src/components/REACT-BITS-LICENSE.md');
if (existsSync(reactBits)) parts.push(`${'='.repeat(78)}\nReact Bits components (Threads, SpotlightCard)\n${'='.repeat(78)}\n${readFileSync(reactBits, 'utf8').trim()}\n`);

writeFileSync(
  join(root, 'public/licenses.txt'),
  `Open-source notices for futurexoman.com\nThe website by FutureX Technical Solutions LLC uses the following libraries and fonts. We thank their authors.\n\n${parts.join('\n')}`,
);
console.log(`licenses.txt: ${parts.length} notices`);
