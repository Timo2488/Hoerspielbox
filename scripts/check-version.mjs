import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { TEXTS } from '../texts.js';

const root = resolve(import.meta.dirname, '..');
const read = name => readFileSync(resolve(root, name), 'utf8');

const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

// Versionsnummern überprüfen
const versions = {
  'package.json': pkg.version,
  'package-lock.json': lock.version,
  'package-lock.json packages[""]': lock.packages?.['']?.version
};

for (const [file, version] of Object.entries(versions)) {
  if (!version || version !== pkg.version) {
    throw Error(
      `Versionsnummer inkonsistent!\n` +
      `package.json: ${pkg.version}\n` +
      `${file}: ${version ?? 'FEHLT'}`
    );
  }
}

// Semantic Versioning überprüfen
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(pkg.version)) {
  throw Error('Ungültige SemVer-Version in package.json');
}

// Keine statische VERSION.txt erlauben
if (existsSync(resolve(root, 'VERSION.txt'))) {
  throw Error(
    'VERSION.txt darf nicht statisch gespeichert werden. ' +
    '/VERSION.txt wird zur Laufzeit bereitgestellt.'
  );
}

// Frontend-Versionsplatzhalter überprüfen
if (!read('public/index.html').includes('__APP_VERSION__')) {
  throw Error('Versionsplatzhalter im Frontend fehlt');
}

// Audiobookshelf Clientversion überprüfen
if (!read('server.js').includes('clientVersion:APP_VERSION')) {
  throw Error('Audiobookshelf nutzt nicht APP_VERSION');
}

if (/clientVersion:\s*['"]/.test(read('server.js'))) {
  throw Error('Statische Audiobookshelf-Version gefunden');
}

// Cache-Buster überprüfen
if (/\/app\.js\?v=(?!__APP_VERSION__)/.test(read('public/index.html'))) {
  throw Error('Statischer Cache-Buster gefunden');
}

// Beide Sprachen müssen dieselben Texte enthalten
const textKeys = texts => JSON.stringify(Object.entries(texts).flatMap(([group, value]) =>
  typeof value === 'object' ? Object.keys(value).map(key => `${group}.${key}`) : [group]).sort());
for (const [language, texts] of Object.entries(TEXTS)) {
  if (textKeys(texts) !== textKeys(TEXTS.de)) throw Error(`Texte unvollständig: ${language}`);
}

console.log(`Version konsistent: ${pkg.version}`);