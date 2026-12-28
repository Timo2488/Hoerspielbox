import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import http from 'node:http';
import os from 'node:os';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { spawn } from 'node:child_process';
import { TEXTS } from './texts.js';

// package.json ist die einzige Versionsquelle, auch für Audiobookshelf und das Frontend.
const APP_VERSION = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;
// Sprache der Oberfläche und des Docker-Logs. Nicht LANGUAGE, weil Linux-Systeme das selbst belegen.
const languageSetting = (process.env.UI_LANGUAGE || '').trim().toLowerCase();
const UI_LANGUAGE = Object.hasOwn(TEXTS, languageSetting) ? languageSetting : 'de';
const texts = TEXTS[UI_LANGUAGE];
const msg = (key, values = {}) => texts.server[key].replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
if (languageSetting && languageSetting !== UI_LANGUAGE) console.warn(msg('invalidValue', {name: 'UI_LANGUAGE', fallback: UI_LANGUAGE}));
const PORT = Number(process.env.PORT || 3080);
const BASE = (process.env.ABS_URL || '').replace(/\/$/, '');
const KEY = process.env.ABS_API_KEY || '';
const LIBRARY = process.env.LIBRARY_ID || '';
const DATA_DIR = process.env.DATA_DIR || '/data';
const starNumber = (name, fallback, min, max) => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    console.warn(msg('invalidValue', {name, fallback}));
    return fallback;
  }
  return value;
};
const starDecimal = (name, fallback, min, max) => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    console.warn(msg('invalidValue', {name, fallback}));
    return fallback;
  }
  return value;
};
const starBoolean = (name, fallback) => {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (['true', '1', 'yes', 'on'].includes(raw)) return true;
  if (['false', '0', 'no', 'off'].includes(raw)) return false;
  console.warn(msg('invalidValue', {name, fallback}));
  return fallback;
};
const DEBUG = starBoolean('DEBUG', false);
// Abstand der automatischen Bibliotheksaktualisierung im Browser, 0 schaltet sie ab.
const REFRESH_MINUTES = starNumber('REFRESH_MINUTES', 5, 0, 1440);
// Optionaler Lautstärkeausgleich: laute Hörspiele auf ein gemeinsames Niveau absenken.
const LOUDNESS = starBoolean('LOUDNESS', false);
// Übersicht: off (oder name) = einzelne Cover, series/author/folder = ab zwei Hörspielen ein Stapel.
const choice = (name, values) => {
  const value = (process.env[name] || '').trim().toLowerCase();
  if (value && !values.includes(value)) console.warn(msg('invalidValue', {name, fallback: values[0]}));
  return values.includes(value) ? value : values[0];
};
const GROUP_BY = choice('GROUP_BY', ['off', 'name', 'series', 'author', 'folder']);
// tabs = Karteireiter über den Covern, sections = eigener Abschnitt mit Linie je Buchstabe.
const ALPHABET = choice('ALPHABET', ['off', 'tabs', 'sections']);
// Namen unter den Stapeln, die Cover sind meist schon beschriftet.
const STACK_NAMES = starBoolean('STACK_NAMES', false);
// Feste Kennung, damit ein ganzer Stapel wie ein Hörspiel als Favorit gespeichert werden kann.
const stack = (name, order = '') => ({name, order, id: 'stack-' + crypto.createHash('sha256').update(name).digest('hex').slice(0, 24)});
// ABS liefert mehrere Serien („Name #Folge“) oder Autoren in einem Text, jeweils durch Komma getrennt.
// Namen können selbst ein Komma enthalten, deshalb gewinnt der längste Eintrag, den ABS als Namen kennt.
function splitNames(text, known) {
  const parts = String(text || '').split(', '), entries = [];
  for (let from = 0; from < parts.length;) {
    let entry = null, to = parts.length;
    for (; to > from && !entry; to--) {
      const part = parts.slice(from, to).join(', ').trim(), [, name, order] = /^(.+) #((?:(?!, )[^#])+)$/.exec(part) || [];
      if (known.has(part)) entry = {name: part, order: ''};
      else if (name && known.has(name.trim())) entry = {name: name.trim(), order: order.trim()};
      else if (to === from + 1) entry = name ? {name: name.trim(), order: order.trim()} : {name: part, order: ''};
    }
    if (entry.name && !entries.some(({name}) => name === entry.name)) entries.push(entry);
    from = to + 1;
  }
  return entries;
}
// Es zählt der Ordner direkt über dem Hörspiel, sortiert wird nach Ordner- oder Dateiname.
function folderOf(item) {
  const parts = String(item.relPath || '').split('/').filter(Boolean), order = parts.pop();
  return parts.length ? [{...stack(parts.join('/'), order), name: parts.at(-1), path: parts.join(' / ')}] : [];
}
// Gleichnamige Ordner an verschiedenen Orten, etwa „Staffel 1“, bekommen den ganzen Pfad als Namen.
function separateFolders(books) {
  const ids = new Map(), groups = books.flatMap(book => book.groups);
  for (const {name, id} of groups) ids.set(name, (ids.get(name) || new Set()).add(id));
  for (const group of groups) if (ids.get(group.name).size > 1) group.name = group.path;
}
// Ein Hörspiel gehört zu jedem seiner Stapel. order legt die Reihenfolge im geöffneten Stapel fest.
function groupsOf(item, known) {
  if (GROUP_BY === 'off' || GROUP_BY === 'name') return [];
  if (GROUP_BY === 'folder') return folderOf(item);
  const metadata = item.media?.metadata || {};
  const series = splitNames(metadata.seriesName, known.series);
  if (GROUP_BY === 'series') return series.map(({name, order}) => stack(name, order));
  // Folgen ohne Nummer stehen auch hier am Ende ihrer Serie.
  const order = series.length ? `${series[0].name} #${series[0].order || '999999'}` : '';
  return splitNames(metadata.authorName, known.authors).map(({name}) => stack(name, order));
}
async function knownNames(libraryId) {
  // Ohne diese Liste wird einfach an jedem Komma getrennt.
  const data = !['series', 'author'].includes(GROUP_BY) ? {} : await api(`/api/libraries/${encodeURIComponent(libraryId)}/filterdata`).catch(() => ({}));
  const names = list => new Set((Array.isArray(list) ? list : []).map(entry => String(entry?.name || '').trim()).filter(Boolean));
  return {series: names(data?.series), authors: names(data?.authors)};
}
const LOUDNESS_TARGET = starDecimal('LOUDNESS_TARGET', -23, -40, -10);
const CHILD_NAME = process.env.CHILD_NAME?.trim();
const escapeHtmlText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const pageText = {
  __BOX_TITLE__: escapeHtmlText(texts.boxTitle(CHILD_NAME)),
  __SLEEP_TITLE__: escapeHtmlText(texts.sleepTitle(CHILD_NAME)),
  __APP_VERSION__: APP_VERSION,
  __DEBUG__: String(DEBUG),
  __GROUP_BY__: GROUP_BY,
  __ALPHABET__: ALPHABET,
  __STACK_NAMES__: String(STACK_NAMES),
  __REFRESH_MINUTES__: String(REFRESH_MINUTES),
  __LANGUAGE__: UI_LANGUAGE,
  // Als JSON-Datenblock in der Seite, daher darf kein „<“ darin vorkommen.
  __CLIENT_TEXTS__: JSON.stringify(texts.client).replaceAll('<', '\\u003c'),
  ...Object.fromEntries(Object.entries(texts.page).map(([key, text]) => [`__${key}__`, escapeHtmlText(text)]))
};
const debug = (event, fields = {}) => { if (DEBUG) console.log(JSON.stringify({time: new Date().toISOString(), level: 'DEBUG', event, ...fields})); };
const clientEvents = new Set('startup online offline load-start load-ok load-error play-request play-response play-error audio-error audio-play audio-waiting audio-stalled audio-metadata audio-ended resume-error track-change sync-error sleep-start sleep-stop sleep-end stars-show stars-hide'.split(' '));
let debugWindow = 0, debugCount = 0;
const fixedStarCount = starNumber('STAR_COUNT', 0, 0, 200);
const configuredStarMin = starNumber('STAR_COUNT_MIN', 30, 0, 200);
const configuredStarMax = starNumber('STAR_COUNT_MAX', 60, 0, 200);
const shootingMin = starNumber('STAR_SHOOTING_MIN', 30, 5, 3600);
const shootingMax = starNumber('STAR_SHOOTING_MAX', 90, 5, 3600);
const starConfig = {
  min: fixedStarCount > 0 ? fixedStarCount : Math.min(configuredStarMin, configuredStarMax),
  max: fixedStarCount > 0 ? fixedStarCount : Math.max(configuredStarMin, configuredStarMax),
  brightness: starNumber('STAR_BRIGHTNESS', 7, 0, 10),
  size: starDecimal('STAR_SIZE', 1, 0, 4) || 1,
  shooting: starBoolean('STAR_SHOOTING', true),
  shootingMin: Math.min(shootingMin, shootingMax),
  shootingMax: Math.max(shootingMin, shootingMax)
};

const sleepScreenEnd = ['keep', 'off'].includes((process.env.SLEEP_SCREEN_END || '').trim().toLowerCase())
  ? process.env.SLEEP_SCREEN_END.trim().toLowerCase() : 'off';

const favoritesFile = path.join(DATA_DIR, 'favorites.json');
// Die Vorschaubilder werden im bestehenden /data Volume dauerhaft gespeichert.
const COVER_DIR = path.join(DATA_DIR, 'covers-v1');
const coverJobs = new Map();
// Aktuelle Coverversion je Hörspiel, gefüllt beim Laden der Bibliothek.
const coverVersions = new Map();
// Veraltete Cachegenerationen entfernen. Aktuelle Cover bleiben erhalten,
// auch wenn sie älter als sieben Tage sind.
let lastCoverCleanup = 0;
async function cleanOldCovers() {
  const now = Date.now();
  if (now - lastCoverCleanup < 86400000 || !coverVersions.size) return;
  lastCoverCleanup = now;
  try {
    for (const name of await fs.readdir(COVER_DIR)) {
      const match = name.match(/^([a-zA-Z0-9_-]{1,120})\.([a-f0-9]{24})\.webp$/);
      if (!match || coverVersions.get(match[1]) === match[2]) continue;
      const file = path.join(COVER_DIR, name);
      const stat = await fs.stat(file).catch(() => null);
      if (stat && now - stat.mtimeMs > 7*86400000) await fs.rm(file,{force:true});
    }
  } catch (_) { /* Cachebereinigung ist optional. */ }
}
// Versionskennung aus ABS-Metadaten. Nur wenn ABS weder updatedAt noch
// coverPath liefert, dient ein UTC-Tagesfenster als Fallback.
const coverVersion = item => {
  const updatedAt = item.updatedAt ?? null, coverPath = item.media?.coverPath ?? null;
  const fallback = updatedAt === null && coverPath === null ? Math.floor(Date.now() / 86400000) : null;
  return crypto.createHash('sha256').update(JSON.stringify([updatedAt, coverPath, fallback])).digest('hex').slice(0, 24);
};
const rememberCoverVersion = item => {
  const version = coverVersion(item);
  coverVersions.set(item.id, version);
  return version;
};
// Unbekannte Hörspiele (z. B. nach einem Serverneustart) einmal bei ABS nachschlagen.
const currentCoverVersion = async id =>
  coverVersions.get(id) ?? rememberCoverVersion({...await api(`/api/items/${encodeURIComponent(id)}`), id});
const coverCacheHeader = 'public, max-age=86400, stale-while-revalidate=604800';

async function readCachedCover(id, version) {
  try { const bytes = await fs.readFile(path.join(COVER_DIR, `${id}.${version}.webp`)); debug("cover-hit", {id}); return bytes; }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

async function getOptimizedCover(id, version) {
  const key = `${id}.${version}`;
  const destination = path.join(COVER_DIR, `${key}.webp`);
  const cached = await readCachedCover(id, version);
  if (cached) return cached;

  // Gleichzeitige Anfragen für dasselbe Cover nur einmal verarbeiten.
  if (coverJobs.has(key)) return coverJobs.get(key);
  const job = (async () => {
    debug("cover-refresh", {id});
    const response = await upstream(`/api/items/${encodeURIComponent(id)}/cover`);
    if (!response.ok) throw new Error(msg('coverUnavailable', {status: response.status}));
    const length = Number(response.headers.get('content-length') || 0);
    if (length > 12 * 1024 * 1024) throw new Error(msg('coverTooLarge'));
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 12 * 1024 * 1024) throw new Error(msg('coverTooLarge'));
    const output = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(240, 240, { fit: 'cover', position: 'centre', withoutEnlargement: false })
      .webp({ quality: 72, effort: 3 })
      .toBuffer();
    await fs.mkdir(COVER_DIR, { recursive: true });
    const temp = `${destination}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try { await fs.writeFile(temp, output); await fs.rename(temp, destination); }
    finally { await fs.rm(temp, { force: true }).catch(() => {}); }
    void cleanOldCovers();
    return output;
  })();
  coverJobs.set(key, job);
  try { return await job; }
  finally { coverJobs.delete(key); }
}

let favorites = [];
try {
  favorites = JSON.parse(await fs.readFile(favoritesFile, 'utf8'));
  if (!Array.isArray(favorites)) favorites = [];
} catch (error) {
  if (error.code !== 'ENOENT') console.error(msg('favoritesLoadFailed'), error);
}
const saveJson = async (file, data) => {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temp = `${file}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    await fs.writeFile(temp, JSON.stringify(data));
    await fs.rename(temp, file);
  } finally { await fs.rm(temp, { force: true }).catch(() => {}); }
};
const saveFavorites = () => saveJson(favoritesFile, favorites);
let favoritesQueue = Promise.resolve();
const sameOrigin = req => { const origin=req.headers.origin; if(!origin)return true; try { return new URL(origin).host===req.headers.host; }catch{return false;} };

if (!BASE || !KEY) { console.error(msg('missingConfig')); process.exit(1); }
const root = path.resolve('public');
const sessions = new Map();
const idOk = s => /^[a-zA-Z0-9_-]{1,120}$/.test(s);
const json = (res, status, data) => { res.writeHead(status, {'content-type':'application/json; charset=utf-8','cache-control':'no-store'}); res.end(JSON.stringify(data)); };
const upstream = async (url, opts={}) => {
  const u = new URL(url, BASE);
  if (u.origin !== new URL(BASE).origin) throw Error(msg('invalidUpstream'));
  const started = Date.now();
  const kind = u.pathname.includes('/cover') ? 'cover' : u.pathname.endsWith('/play') ? 'play' : u.pathname.includes('/sync') || u.pathname.includes('/progress') ? 'sync' : u.pathname.includes('/libraries') ? 'library' : 'media';
  const signal = opts.signal ?? AbortSignal.timeout(30000);
  try {
    const response = await fetch(u, { ...opts, headers: { Authorization: `Bearer ${KEY}`, ...(opts.headers || {}) }, signal });
    if (kind !== 'sync' || !response.ok) debug('abs-response', {kind, status: response.status, ms: Date.now()-started});
    return response;
  } catch (error) {
    const reason = signal.aborted ? signal.reason : error;
    const event = reason?.name === 'TimeoutError' ? 'abs-timeout' :
      reason?.name === 'ClientAbortError' ? 'media-client-abort' : 'abs-error';
    debug(event, {kind, ms: Date.now()-started});
    throw error;
  }
};
const api = async (url, opts) => {
  const r = await upstream(url, opts);
  if (!r.ok) throw Error(`Audiobookshelf HTTP ${r.status}: ${(await r.text()).slice(0,180)}`);
  return r.json();
};
const body = async req => {
  let data=''; for await (const c of req) { data+=c; if(data.length>10000) throw Error(msg('requestTooLarge')); }
  return JSON.parse(data || '{}');
};
const serveStream = async (res, url, range) => {
  // Bei Streams nur den Empfang der HTTP-Header begrenzen, nicht die Wiedergabedauer.
  const controller = new AbortController();
  const headerTimer = setTimeout(() => controller.abort(new DOMException('Header timeout', 'TimeoutError')), 30000);
  // Beim Titelwechsel oder Schließen des Players den Upstream ebenfalls beenden.
  const onClientClose = () => {
    if (!res.writableFinished && !controller.signal.aborted) {
      controller.abort(new DOMException('Client closed', 'ClientAbortError'));
      debug('media-client-close');
    }
  };
  res.once('close', onClientClose);
  try {
    const r = await upstream(url, {
      headers: range ? { Range: range } : {},
      signal: controller.signal
    });
    clearTimeout(headerTimer);
    if (!r.ok && r.status !== 206) {
      await r.body?.cancel();
      if (!res.destroyed) json(res, r.status, { error: msg('audioUnavailable') });
      return;
    }
    if (res.destroyed) {
      await r.body?.cancel();
      return;
    }
    const headers = {};
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control']) {
      const v = r.headers.get(h);
      if (v) headers[h] = v;
    }
    headers['cache-control'] = 'private, no-store';
    res.writeHead(r.status, headers);
    if (r.body) {
      try {
        await pipeline(Readable.fromWeb(r.body), res);
      } catch (error) {
        // Ein bewusst geschlossener Player ist kein Serverfehler.
        if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE' &&
            error.code !== 'ECONNRESET' &&
            !res.destroyed && !controller.signal.aborted) {
          throw error;
        }
      }
    } else {
      res.end();
    }
  } catch (error) {
    if (!controller.signal.aborted || !res.destroyed) throw error;
  } finally {
    clearTimeout(headerTimer);
    res.off('close', onClientClose);
  }
};
// Lautstärke je Hörspiel, einmalig gemessen und dauerhaft gespeichert.
const loudnessFile = path.join(DATA_DIR, 'loudness.json');
const LOUDNESS_RETRY_MS = 86400000;
let loudness = {};
if (LOUDNESS) {
  try {
    const stored = JSON.parse(await fs.readFile(loudnessFile, 'utf8'));
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) loudness = stored;
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(msg('loudnessLoadFailed'), error.message);
  }
}
const loudnessQueue = new Map();
const loudnessFailed = new Map();
let loudnessRunning = false, loudnessAvailable = true, loudnessProcess = null;
// Größe, Dauer und Dateianzahl stehen in der Bibliotheksliste. Eine Prüfsumme
// müsste die Audiodateien jedes Mal vollständig lesen und Festplatten wecken.
const loudnessKey = item => JSON.stringify([item.media?.size ?? null, item.media?.duration ?? null, item.media?.numAudioFiles ?? null]);
function queueLoudness(items) {
  if (!LOUDNESS || !loudnessAvailable) return;
  for (const item of items) {
    const key = loudnessKey(item), failed = loudnessFailed.get(item.id);
    if (!idOk(item.id) || loudness[item.id]?.key === key) continue;
    if (failed?.key === key && Date.now() - failed.at < LOUDNESS_RETRY_MS) continue;
    loudnessQueue.set(item.id, key);
  }
  void measureQueuedLoudness();
}
// Immer nur ein Hörspiel gleichzeitig messen.
async function measureQueuedLoudness() {
  if (loudnessRunning) return;
  loudnessRunning = true;
  try {
    while (loudnessQueue.size && loudnessAvailable) {
      const [id, key] = loudnessQueue.entries().next().value;
      try {
        const lufs = await measureBook(id);
        loudness[id] = { key, lufs };
        loudnessFailed.delete(id);
        await saveJson(loudnessFile, loudness);
        console.log(msg('loudnessResult', {id, lufs: lufs.toFixed(1), remaining: loudnessQueue.size - 1}));
      } catch (error) {
        if (error.code === 'ENOENT' && error.syscall?.startsWith('spawn')) {
          loudnessAvailable = false;
          console.error(msg('ffmpegMissing'));
        } else {
          // Ist Audiobookshelf selbst weg, später mit allen Hörspielen neu beginnen.
          if (!await api('/api/libraries').then(() => true, () => false)) { loudnessQueue.clear(); return; }
          loudnessFailed.set(id, { key, at: Date.now() });
          console.warn(msg('loudnessFailed', {id}), error.message);
        }
      }
      // Eine zwischenzeitlich geänderte Datei bleibt für die nächste Messung vorgemerkt.
      if (loudnessQueue.get(id) === key) loudnessQueue.delete(id);
    }
  } finally { loudnessRunning = false; }
}
async function measureBook(id) {
  const item = await api(`/api/items/${encodeURIComponent(id)}?expanded=1`);
  const tracks = item.media?.tracks?.length ? item.media.tracks :
    (item.media?.audioFiles || []).map(file => ({ duration: file.duration, contentUrl: `/api/items/${encodeURIComponent(id)}/file/${encodeURIComponent(file.ino)}` }));
  if (!tracks.length) throw Error(msg('noTracks'));
  // ffmpeg liest über die eigene Audioroute, damit der API-Schlüssel nicht in der Prozessliste steht.
  const token = `measure-${crypto.randomBytes(16).toString('hex')}`;
  sessions.set(token, { tracks, libraryItemId: id, created: Date.now() });
  try {
    let energy = 0, total = 0;
    for (let i = 0; i < tracks.length; i++) {
      const lufs = await measureTrack(`http://127.0.0.1:${PORT}/api/audio/${token}/${i}`);
      const duration = Number(tracks[i].duration) || 1;
      // Stille Spuren (unter -69 LUFS) sollen den Mittelwert nicht verfälschen.
      if (lufs <= -69) continue;
      energy += duration * 10 ** (lufs / 10);
      total += duration;
    }
    if (!total) throw Error(msg('onlySilence'));
    return Math.round(100 * Math.log10(energy / total)) / 10;
  } finally { sessions.delete(token); }
}
function measureTrack(url) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', '-threads', '1', '-i', url,
      '-map', '0:a:0', '-af', 'ebur128=framelog=verbose', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] });
    loudnessProcess = child;
    let output = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', text => { output = (output + text).slice(-8000); });
    child.once('spawn', () => { try { os.setPriority(child.pid, 19); } catch (_) { /* Priorität ist optional. */ } });
    child.once('error', reject);
    child.once('close', code => {
      loudnessProcess = null;
      const summary = output.slice(output.lastIndexOf('Integrated loudness:'));
      const match = summary.match(/^Integrated loudness:\s+I:\s+(-?(?:[\d.]+|inf)) LUFS/);
      if (code !== 0 || !match) return reject(Error(msg('ffmpegFailed', {code})));
      resolve(match[1] === '-inf' ? -70 : Number(match[1]));
    });
  });
}
// Nur absenken: Anheben könnte leise Aufnahmen verzerren. Ohne Messwert unverändert.
const loudnessGain = id => {
  const lufs = LOUDNESS ? loudness[id]?.lufs : undefined;
  return Number.isFinite(lufs) ? Math.min(1, 10 ** ((LOUDNESS_TARGET - lufs) / 20)) : 1;
};
const handler = async (req,res) => {
 try {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;
  if(req.method==='POST' && p==='/api/debug') {
    if (!DEBUG) return json(res,404,{error:msg('notFound')});
    if (!sameOrigin(req) || req.headers['content-type'] !== 'application/json') return json(res,403,{error:msg('invalidRequest')});
    const now = Date.now();
    if (now-debugWindow >= 60000) { debugWindow=now; debugCount=0; }
    if (++debugCount > 120) return json(res,429,{error:'Limit'});
    const data = await body(req);
    if (!Array.isArray(data.events) || data.events.length > 20) return json(res,400,{error:msg('invalidEvents')});
    for (const e of data.events) {
      if (!e || !clientEvents.has(e.event)) continue;
      const fields = {};
      for (const k of ['at','ms','status','code','ready','network','track','webview']) if (Number.isSafeInteger(e[k]) && e[k]>=0) fields[k]=e[k];
      debug('client-'+e.event, fields);
    }
    return json(res,200,{ok:true});
  }
  if(req.method==='GET' && p==='/api/favorites') return json(res,200,{favorites});
  // Favoriten direkt per langem Druck ändern, ohne Adminoberfläche.
  if (req.method === 'POST' && p === '/api/favorites/toggle') {
    if (!sameOrigin(req)) return json(res, 403, {error: msg('origin')});
    const data = await body(req);
    if (!idOk(data.id)) return json(res, 400, {error: msg('storyId')});
    const result = favoritesQueue.then(async () => {
      const previous = [...favorites];
      const exists = favorites.includes(data.id);
      favorites = exists ? favorites.filter(id => id !== data.id) : [...favorites, data.id];
      try { await saveFavorites(); }
      catch (error) {
        favorites = previous;
        console.error(msg('favoritesSaveFailed'), error);
        throw error;
      }
      return {favorites: [...favorites], favorite: !exists};
    });
    favoritesQueue = result.catch(() => {});
    return json(res, 200, await result);
  }
  if(req.method==='GET' && p==='/api/books') {
    const libraries = await api('/api/libraries');
    const libs = (libraries.libraries || []).filter(x => x.mediaType === 'book' && (!LIBRARY || x.id === LIBRARY));
    const books=[], measurable=[];
    for(const lib of libs) {
      const known = await knownNames(lib.id);
      let page=0,total=0;
      do {
        const data=await api(`/api/libraries/${encodeURIComponent(lib.id)}/items?limit=100&page=${page}&sort=media.metadata.title`);
        const results=data.results || [];
        measurable.push(...results.filter(x=>x.mediaType==='book'));
        books.push(...results.filter(x=>x.mediaType==='book').map(x=>({id:x.id,title:x.media?.metadata?.title || x.media?.title || msg('untitled'),cover:`/api/cover/${x.id}?v=${rememberCoverVersion(x)}`,groups:groupsOf(x, known)})));
        total=Number(data.total || 0);page++;
        if(!results.length) break;
      } while(page*100<total && page<100);
    }
    if (GROUP_BY === 'folder') separateFolders(books);
    queueLoudness(measurable);
    return json(res,200,{books});
  }
  const cover=p.match(/^\/api\/cover\/([^/]+)$/);
  if(req.method==='GET' && cover && idOk(cover[1])) {
    // Versionierte URLs invalidieren Browser- und Servercache gemeinsam.
    const id = cover[1];
    try {
      const version = u.searchParams.get('v') || 'legacy';
      if (!/^(?:[a-f0-9]{24}|legacy)$/.test(version)) return json(res,400,{error:msg('invalidCoverVersion')});
      // Nur die aktuelle Version neu erzeugen, damit beliebige Versionsparameter
      // keine zusätzlichen Dateien im Datenverzeichnis anlegen.
      let data = await readCachedCover(id, version);
      if (!data && version !== 'legacy') {
        const current = await currentCoverVersion(id);
        if (version !== current) {
          res.writeHead(302, {location: `/api/cover/${id}?v=${current}`, 'cache-control': 'no-store'});
          res.end();
          return;
        }
      }
      data ??= await getOptimizedCover(id, version);
      res.writeHead(200, {
        'content-type': 'image/webp',
        'content-length': data.length,
        'cache-control': coverCacheHeader,
        'x-content-type-options': 'nosniff'
      });
      res.end(data);
    } catch (error) {
      // Bei defekten oder nicht unterstützten Bildern bleibt die alte Route nutzbar.
      console.warn(msg('coverFailed', {id}), error.message);
      return await serveStream(res, `/api/items/${id}/cover`, null);
    }
    return;
  }
  const play=p.match(/^\/api\/play\/([^/]+)$/);
  if(req.method==='POST' && play && idOk(play[1])) {
    const session=await api(`/api/items/${play[1]}/play`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({deviceInfo:{deviceId:'hoerspielbox-echo8',clientName:'Hoerspielbox',clientVersion:APP_VERSION,manufacturer:'Amazon',model:'Echo Show 8'},supportedMimeTypes:['audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/webm'],mediaPlayer:'html5'})});
    sessions.set(session.id,{tracks:session.audioTracks||[],libraryItemId:session.libraryItemId||play[1],created:Date.now()});
    for(const [k,v] of sessions) if(Date.now()-v.created>86400000) sessions.delete(k);
    const tracks=(session.audioTracks||[]).map((t,i)=>({index:i,startOffset:Number(t.startOffset||0),duration:Number(t.duration||0),url:`/api/audio/${encodeURIComponent(session.id)}/${i}`}));
    return json(res,200,{id:session.id,libraryItemId:session.libraryItemId,currentTime:Number(session.currentTime||0),duration:Number(session.duration||0),gain:loudnessGain(play[1]),tracks});
  }
  const audio=p.match(/^\/api\/audio\/([^/]+)\/(\d+)$/);
  if(req.method==='GET' && audio && idOk(audio[1])) {
    const s=sessions.get(audio[1]);
    const t=s?.tracks?.[Number(audio[2])];
    if(!t || !t.contentUrl || !t.contentUrl.startsWith('/')) { debug('audio-track-missing'); return json(res,404,{error:msg('trackNotFound')}); }
    return await serveStream(res,t.contentUrl,req.headers.range);
  }
  const sync=p.match(/^\/api\/sync\/([^/]+)$/);
  if(req.method==='POST' && sync && idOk(sync[1])) {
    const b=await body(req);
    const currentTime=Math.max(0,Number(b.currentTime)||0);
    const timeListened=Math.max(0,Math.min(120,Number(b.timeListened)||0));
    // Manche Audiobookshelf-Versionen kennen die Session-Sync-Route nicht
    // oder haben die Session bereits verworfen. In diesem Fall den Fortschritt
    // direkt am Bibliothekseintrag speichern.
    const session = sessions.get(sync[1]);
    if (!session?.progressFallback) {
      const response = await upstream(`/api/session/${encodeURIComponent(sync[1])}/sync`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ currentTime, timeListened })
      });
      if (response.ok) {
        await response.body?.cancel();
        return json(res,200,{ok:true});
      }
      if (response.status !== 404) {
        const detail = (await response.text()).slice(0, 180);
        throw new Error(`Audiobookshelf Sync HTTP ${response.status}: ${detail}`);
      }
      await response.body?.cancel();
    }
    const itemId = session?.libraryItemId;
    if (!itemId || !idOk(itemId)) {
      return json(res,404,{error:msg('sessionGone')});
    }
    const fallback = await upstream(`/api/me/progress/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ currentTime })
    });
    if (!fallback.ok) {
      const detail = (await fallback.text()).slice(0, 180);
      throw new Error(msg('progressFailed', {status: fallback.status, detail}));
    }
    await fallback.body?.cancel();
    if (!session.progressFallback) {
      session.progressFallback = true;
      debug('sync-fallback-active', {status:fallback.status});
    }
    return json(res,200,{ok:true,method:'progress'});
  }
  if(req.method==='GET' && p==='/api/night-stars/config') return json(res,200,{...starConfig, sleepScreenEnd});
  if(req.method==='GET' && p==='/VERSION.txt') {
    res.writeHead(200,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});
    res.end(APP_VERSION + '\n');return;
  }
  if(req.method==='GET' && p==='/app.js') {
    const file=await fs.readFile(path.join(root,'app.js'));
    res.writeHead(200,{'content-type':'application/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(file);return;
  }
  if(req.method==='GET' && (p==='/' || p==='/index.html')) {
    const template=await fs.readFile(path.join(root,'index.html'),'utf8');
    const file=template.replace(/__[A-Z_]+__/g, placeholder => pageText[placeholder] ?? placeholder);
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'"});res.end(file);return;
  }
  json(res,404,{error:msg('notFound')});
 } catch(e) {console.error(e);if(!res.headersSent)json(res,502,{error:e.message});else res.destroy();}
};
// Fehlende Schreibrechte sind eine häufige Ursache für defekte Favoriten.
// Bereits beim Start auf einen falsch eingebundenen Datenordner hinweisen.
fs.mkdir(DATA_DIR, { recursive: true })
  .then(() => fs.access(DATA_DIR, 2))
  .then(() => console.log(msg('dataWritable', {dir: DATA_DIR})))
  .catch(error => {
    console.error(msg('dataNotWritable', {dir: DATA_DIR, error: error.message}));
  });
debug("startup", {version: APP_VERSION});
const server = http.createServer(handler).listen(PORT,'0.0.0.0',()=>console.log(msg('listening', {port: PORT})));
// Node ignoriert SIGTERM als Prozess 1 im Container. Ohne eigenen Handler
// wartet `docker stop` zehn Sekunden und beendet den Prozess dann hart.
const shutdown = signal => {
  console.log(msg('shutdown', {signal}));
  server.close();
  // Laufende Audiostreams würden das Beenden sonst beliebig lange aufhalten.
  server.closeAllConnections();
  loudnessProcess?.kill();
  // Einen gerade laufenden Favoriten-Schreibvorgang noch abschließen.
  favoritesQueue.finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
