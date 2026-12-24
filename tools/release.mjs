// Run this before every release: node tools/release.mjs
// It writes the list of app files and a new VERSION into sw.js. The version is
// worked out from the contents of the files, so it changes whenever they do.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const APP_FOLDERS = ['assets', 'css', 'js', 'vendor'];
const APP_FILES = ['index.html', 'manifest.webmanifest'];

export function stampedWorker() {
  const files = [
    ...APP_FILES,
    ...APP_FOLDERS.flatMap((folder) => readdirSync(new URL(folder, ROOT), { recursive: true, withFileTypes: true })
      .filter((one) => one.isFile() && !one.name.endsWith('.txt'))
      .map((one) => `${one.parentPath}/${one.name}`.replaceAll('\\', '/').slice(fileURLToPath(ROOT).length))),
  ].sort();
  const worker = readFileSync(new URL('sw.js', ROOT), 'utf8').replaceAll('\r\n', '\n');
  const rest = worker.replace(/^const VERSION = .*$/m, '').replace(/^const FILES = \[[\s\S]*?\];$/m, '');
  const hash = createHash('sha256').update(rest);
  for (const file of files) {
    const bytes = readFileSync(new URL(file, ROOT));
    // Windows and GitHub may end lines differently. That is not a new version.
    hash.update(file).update(/\.(png|woff2)$/.test(file) ? bytes : bytes.toString('utf8').replaceAll('\r\n', '\n'));
  }
  return worker
    .replace(/^const VERSION = .*$/m, `const VERSION = '${hash.digest('hex').slice(0, 12)}';`)
    .replace(/^const FILES = \[[\s\S]*?\];$/m, `const FILES = [\n  './',\n${files.map((file) => `  '${file}',\n`).join('')}];`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('sw.js', ROOT), stampedWorker());
  console.log(/^const VERSION = .*$/m.exec(stampedWorker())[0]);
}
