import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  cpSync,
  rmSync
} from 'node:fs';

import { resolve, join, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const next = process.argv[2];

if (!next || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(next)) {
  console.error('Aufruf: npm run release -- 1.10.0-beta.3.10');
  process.exit(1);
}

const pkgFile = join(root, 'package.json');
const lockFile = join(root, 'package-lock.json');

const originalPkg = readFileSync(pkgFile, 'utf8');
const originalLock = readFileSync(lockFile, 'utf8');

const pkg = JSON.parse(originalPkg);
const lock = JSON.parse(originalLock);

// Versionsnummern synchronisieren
pkg.version = next;
lock.version = next;

if (!lock.packages?.['']) {
  throw new Error('Root-Paket fehlt in package-lock.json');
}

lock.packages[''].version = next;

let staging;

try {
  // Beide Dateien aktualisieren
  writeFileSync(
    pkgFile,
    JSON.stringify(pkg, null, 2) + '\n'
  );

  writeFileSync(
    lockFile,
    JSON.stringify(lock, null, 2) + '\n'
  );

  // Versionsprüfung ausführen
  execFileSync(
    process.execPath,
    [join(root, 'scripts/check-version.mjs')],
    { stdio: 'inherit' }
  );

  // Temporäres Release-Verzeichnis
  staging = mkdtempSync(
    join(tmpdir(), 'hoerspielbox-release-')
  );

  const target = join(staging, 'hoerspielbox');

  cpSync(root, target, {
    recursive: true,
    filter: src => {
      const name = basename(src);

      return ![
        'node_modules',
        '.git',
        '.env',
        '.DS_Store',
        'data'
      ].includes(name) && !src.endsWith('.zip');
    }
  });

  const zip = join(root, `hoerspielbox-v${next}.zip`);

  execFileSync(
    'zip',
    ['-qr', zip, 'hoerspielbox'],
    { cwd: staging }
  );

  console.log(`Release erstellt: ${zip}`);

} catch (error) {
  // Ursprüngliche Versionsdateien wiederherstellen
  writeFileSync(pkgFile, originalPkg);
  writeFileSync(lockFile, originalLock);

  console.error('Release fehlgeschlagen. Versionsdateien wiederhergestellt.');

  throw error;

} finally {
  if (staging) {
    rmSync(staging, {
      recursive: true,
      force: true
    });
  }
}