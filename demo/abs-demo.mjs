// Beispielbibliothek zum Ausprobieren der Hörspielbox ohne Audiobookshelf.
// Bildet nur die von server.js genutzten Audiobookshelf-Routen nach.
// Titel und Cover sind frei erfunden, der Ton ist eine erzeugte Spieluhrmelodie.
import http from 'node:http';
import { readFileSync } from 'node:fs';

const PORT = Number(process.env.PORT || 13378);
const RATE = 8000, SECONDS = 78 * 60, HEADER = 44;
const START_AT = Math.round(SECONDS * 0.38); // Fortschrittsring ist sofort sichtbar.

const titles = {
  'baerenbaeckerei': 'Die Bärenbäckerei',
  'ballonfahrt': 'Ballonfahrt ins Wolkenland',
  'fuchs-im-herbstwald': 'Fuchs im Herbstwald',
  'gluehwuermchen': 'Nacht der Glühwürmchen',
  'igel-im-schnee': 'Igel im Schnee',
  'kleine-bergbahn': 'Die kleine Bergbahn',
  'leuchtturm-raetsel': 'Das Leuchtturm-Rätsel',
  'mondwal': 'Der Mondwal',
  'papageieninsel': 'Die Papageieninsel',
  'rakete-rosalie': 'Rakete Rosalie',
  'u-boot': 'Unterwegs im U-Boot',
  'zirkus-am-see': 'Zirkus am See'
};
// Erfundene Autoren, damit sich auch GROUP_BY=author ausprobieren lässt.
const authors = {
  'mondwal': 'Frida Funkel', 'gluehwuermchen': 'Frida Funkel', 'igel-im-schnee': 'Frida Funkel',
  'rakete-rosalie': 'Onkel Knister', 'u-boot': 'Onkel Knister', 'kleine-bergbahn': 'Onkel Knister',
  'leuchtturm-raetsel': 'Lotte Laterne', 'papageieninsel': 'Lotte Laterne', 'ballonfahrt': 'Lotte Laterne',
  'baerenbaeckerei': 'Benno Brezel', 'fuchs-im-herbstwald': 'Wanda Wald', 'zirkus-am-see': 'Toni Tusch'
};
const items = Object.entries(titles)
  .map(([id, title]) => ({ id, mediaType: 'book', updatedAt: 1, media: { metadata: { title, authorName: authors[id] }, coverPath: id } }))
  .sort((a, b) => a.media.metadata.title.localeCompare(b.media.metadata.title, 'de'));
const covers = new Map(items.map(({ id }) => [id, readFileSync(new URL(`./covers/${id}.webp`, import.meta.url))]));

// WAV, 8 kHz, 8 Bit, mono. Jedes Byte ist direkt berechenbar, daher sind
// Range-Anfragen ohne gespeicherte Audiodatei möglich.
const size = HEADER + RATE * SECONDS;
const header = Buffer.alloc(HEADER);
header.write('RIFF', 0); header.writeUInt32LE(size - 8, 4); header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE, 28);
header.writeUInt16LE(1, 32); header.writeUInt16LE(8, 34);
header.write('data', 36); header.writeUInt32LE(size - HEADER, 40);
const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46, 523.25, 783.99, 659.25, 587.33];
const NOTE = 0.6;
const byteAt = index => {
  if (index < HEADER) return header[index];
  const time = (index - HEADER) / RATE, t = time % NOTE;
  const envelope = Math.min(1, t * 100) * Math.exp(-5 * t);
  return Math.round(128 + 40 * envelope * Math.sin(2 * Math.PI * notes[Math.floor(time / NOTE) % notes.length] * t));
};

const sendJson = (res, data) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
const sendAudio = (req, res) => {
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); }
  res.writeHead(range ? 206 : 200, {
    'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'content-length': end - start + 1,
    ...(range && { 'content-range': `bytes ${start}-${end}/${size}` })
  });
  let position = start;
  const write = () => {
    while (position <= end && !res.destroyed) {
      const chunk = Buffer.alloc(Math.min(65536, end - position + 1));
      for (let i = 0; i < chunk.length; i++) chunk[i] = byteAt(position + i);
      position += chunk.length;
      if (!res.write(chunk)) { res.once('drain', write); return; }
    }
    res.end();
  };
  write();
};

http.createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/api/libraries') return sendJson(res, { libraries: [{ id: 'demo', mediaType: 'book' }] });
  if (path === '/api/libraries/demo/items') return sendJson(res, { results: items, total: items.length });
  if (path === '/demo.wav') return sendAudio(req, res);
  if (/^\/api\/session\/[^/]+\/sync$/.test(path)) return sendJson(res, {});
  const [, id, action] = /^\/api\/items\/([^/]+)(?:\/(cover|play))?$/.exec(path) || [];
  if (covers.has(id)) {
    if (action === 'cover') { res.writeHead(200, { 'content-type': 'image/webp' }); return res.end(covers.get(id)); }
    if (action === 'play') {
      return sendJson(res, {
        id: `demo-${id}`, libraryItemId: id, currentTime: START_AT, duration: SECONDS,
        audioTracks: [{ startOffset: 0, duration: SECONDS, contentUrl: '/demo.wav' }]
      });
    }
    return sendJson(res, items.find(item => item.id === id));
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log(`Beispielbibliothek auf Port ${PORT}`));

for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => process.exit(0));
