const $ = id => document.getElementById(id);
const audio=$('audio');
// Texte in der gewählten Sprache (UI_LANGUAGE), vom Server in die Seite geschrieben.
const texts = JSON.parse($('texts').textContent);
const t = (key, values = {}) => texts[key].replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
const coverLabel = (title, selected, playing) => t(selected ? (playing ? 'pause' : 'resume') : 'play', {title});
const LOADING_TEXTS = [texts.loading, texts.stillLoading, texts.restarting];
// Nur freigegebene Ereignisse und Zahlen, keine URLs, Titel oder Tokens.
let debugEnabled = document.documentElement.dataset.debug === "true", debugQueue = [], debugSending = false;
function debugEvent(event, fields = {}) {
  if (!debugEnabled) return;
  debugQueue.push({event, at: Date.now(), ...fields});
  if (debugQueue.length > 100) debugQueue.shift();
}
async function flushDebug() {
  if (!debugEnabled || debugSending || !debugQueue.length || navigator.onLine === false) return;
  debugSending = true;
  const events = debugQueue.splice(0,20);
  try {
    const response = await fetch('/api/debug', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({events})});
    if (!response.ok) throw Error('Debug HTTP');
  } catch (_) { debugQueue = events.concat(debugQueue).slice(-100); }
  finally { debugSending = false; }
}
if (debugEnabled) {
  const brands = navigator.userAgentData?.brands || [];
  const chromium = brands.find(b => /^(Chromium|Google Chrome|Android WebView)$/i.test(b.brand));
  const match = navigator.userAgent.match(/(?:Chrome|Chromium|CriOS)\/(\d+)/i);
  const major = Number(chromium?.version || match?.[1] || 0);
  debugEvent('startup', Number.isSafeInteger(major) && major > 0 ? {webview:major} : {});
  window.addEventListener('offline', () => debugEvent('offline'));
  window.addEventListener('online', () => { debugEvent('online'); flushDebug(); });
  for (const event of ['waiting','stalled','loadedmetadata','ended','play']) {
    audio.addEventListener(event, () => debugEvent('audio-'+(event === 'loadedmetadata' ? 'metadata' : event), {ready:audio.readyState,network:audio.networkState}));
  }
  setInterval(flushDebug, 5000);
}
let books = [], favorites = [], session = null;
// Lautstärkeausgleich des aktiven Hörspiels, 1 bedeutet unverändert.
// Einschlaftimer und Aufwecken rechnen relativ dazu.
let bookGain = 1;
function setPlayerVolume(level) { audio.volume = level * bookGain; }
const pendingFavoriteToggles = new Set();
let trackIndex = -1, activeId = null, loadingId = null;
let elapsed = 0, lastTick = Date.now(), syncing = false, requestId = 0;
let chapterTransitionPosition = null;
let restartingBook = false;
let restartRequest = 0;
// Kurze Medien-Pausen am Kapitelende sind keine Benutzerpause.
function chapterHandoff() {
  return !!session && trackIndex >= 0 && trackIndex < session.tracks.length - 1 && atTrackBoundary();
}
function visualPlaying() {
  return !!activeId && (loadingId === activeId || switchingTrack || restartingBook ||
    (!!session && (!audio.paused && !audio.ended || chapterHandoff())));
}
function message(s){
  // Nur wichtige Meldungen anzeigen, nicht den Fortschrittssync.
  const status = $('message');
  status.textContent = s || '';
  status.hidden = !s;
}
let errorToastTimer = null;
function showErrorToast(text) {
  const toast = $('error-toast');
  clearTimeout(errorToastTimer);
  toast.textContent = text;
  toast.hidden = false;
  errorToastTimer = setTimeout(() => {
    toast.hidden = true;
    toast.textContent = '';
  }, 5000);
}
function position() {
  if (chapterTransitionPosition !== null) return chapterTransitionPosition;
  if (!session || trackIndex < 0) return 0;
  return (session.tracks[trackIndex]?.startOffset || 0) + (audio.currentTime || 0);
}
function update() {
  const isPlaying = visualPlaying();
  document.body.classList.toggle('playback-focus', flowPlaying());
  document.querySelectorAll('.book').forEach(card => {
    const selected = card.dataset.id === activeId;
    card.classList.toggle('active', selected);
    card.classList.toggle('paused', selected && !isPlaying);
    card.classList.toggle('loading', selected && loadingId === activeId);
    card.querySelector('.restart').hidden = !selected;
    card.querySelector('.cover').setAttribute(
      'aria-label',
      coverLabel(card.dataset.title, selected, isPlaying)
    );
  });
  document.querySelectorAll('.series').forEach(tile => {
    const selected = !!activeId && books.some(b => b.id === activeId && b.groups.some(({name}) => name === tile.dataset.series));
    tile.classList.toggle('active', selected);
    tile.classList.toggle('paused', selected && !isPlaying);
  });
  updateProgress();
  refreshFlowPlayback();
  scheduleFades();
}
// Fortschrittsring: einmal pro Sekunde aktualisieren, ohne das Raster neu aufzubauen.
// Der Ring beginnt oben und füllt sich im Uhrzeigersinn.
function updateProgress() {
  const duration = Number(session?.duration) || 0;
  const fraction = loadingId === activeId && loadingId !== null ? 1 : duration > 0 ? Math.max(0, Math.min(1, position() / duration)) : 0;
  const progress = (fraction * 100).toFixed(2) + '%';
  document.querySelectorAll('.book.active, .series.active, .saver-tile.flow-active').forEach(card => {
    card.style.setProperty('--track-progress', progress);
  });
}
// Nach einem Audiofehler oder Serverneustart ist die alte Hörsession unbrauchbar.
// Das nächste Antippen startet dann eine neue Session an der gespeicherten Position.
function sessionNeedsReload() {
  return !!session && (session.needsReload || !!audio.error);
}
async function restartActiveBook(bookId) {
  if (activeId !== bookId) return;
  if (pendingPlayRequest === null && sessionNeedsReload()) {
    const book = books.find(b => b.id === bookId);
    if (book) { await play(book, 0); return; }
  }
  if (pendingPlayRequest !== null || !session) { message(t('stillLoading')); return; }
  const restartId = ++restartRequest;
  const currentSession = session;
  // Ein Neustart ist kein manueller Stopp: den Cover-Fokus durchgehend halten.
  restartingBook = true;
  update();
  stopSleepTimer();
  // Erst die alte Position sichern, dann die Wiedergabe zurücksetzen.
  await sync();
  if (restartId !== restartRequest || activeId !== bookId || session !== currentSession) return;
  chapterTransitionPosition = 0;
  audio.pause();
  chooseTrack(0, true);
  update();
  message(t('restarting'));
}

function favoriteStar(id) {
  const star = document.createElement('span');
  star.className = 'favorite-star';
  star.textContent = '★';
  star.setAttribute('aria-hidden', 'true');
  star.hidden = !favorites.includes(id);
  return star;
}
// Antippen und Haltegeste für Cover und Stapel: Drei Sekunden halten ändert den Favoriten.
function addCoverGestures(card, cover, id, onTap) {
  // Touch Events funktionieren auch in älteren Android WebViews zuverlässig.
// Mausbedienung bleibt für Mac und PC erhalten.
let holdTimer = null;
let startX = 0;
let startY = 0;
let holding = false;
let ignoreClick = false;
let ignoreClickTimer = null;
let lastTouchAt = 0;

function cancelHold() {
  card.classList.remove('cover-pressed');
  clearTimeout(holdTimer);
  holdTimer = null;
  holding = false;
  if (ignoreClick) {
    clearTimeout(ignoreClickTimer);
    ignoreClickTimer = setTimeout(() => { ignoreClick = false; }, 1200);
  }
}

async function toggleFavorite() {
  ignoreClick = true;
  // Klickschutz bleibt bis zum Ende der Haltegeste aktiv.
  holding = false;
  holdTimer = null;
  card.classList.remove('cover-pressed');

  // Doppelte Anfragen fuer dasselbe Buch vermeiden, solange die API antwortet.
  if (pendingFavoriteToggles.has(id)) return;
  pendingFavoriteToggles.add(id);
  // Der Stern auf dem Cover zeigt den Favoritenstatus direkt an.
  try {
    const response = await fetch('/api/favorites/toggle', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id })
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || response.status);
    favorites = result.favorites;
    refreshFavorites();
  } catch (error) {
    showErrorToast(t('favoriteFailed', {error: error.message}));
  } finally {
    pendingFavoriteToggles.delete(id);
  }
}

function beginHold(x, y) {
  cancelHold();
  clearTimeout(ignoreClickTimer);
  ignoreClick = false;
  card.classList.add('cover-pressed');
  startX = x;
  startY = y;
  holding = true;
  holdTimer = setTimeout(toggleFavorite, 3000);
}

function moveHold(x, y) {
  if (holding && Math.hypot(x - startX, y - startY) > 12) {
    cancelHold();
  }
}

// Touch wird getrennt behandelt, da Pointer Events auf alten Geräten
// teilweise unzuverlässig sind.
cover.addEventListener('touchstart', event => {
  if (event.touches.length !== 1) return;
  const touch = event.touches[0];
  lastTouchAt = Date.now();
  beginHold(touch.clientX, touch.clientY);
}, { passive: true });
cover.addEventListener('touchmove', event => {
  if (event.touches.length !== 1) return cancelHold();
  const touch = event.touches[0];
  moveHold(touch.clientX, touch.clientY);
}, { passive: true });
// Nach dem Loslassen schickt der Browser noch künstliche Mausereignisse. Ohne neuen Zeitstempel
// begänne damit nach langem Halten eine neue Geste, und der Klickschutz wäre aufgehoben.
const endTouch = () => { lastTouchAt = Date.now(); cancelHold(); };
cover.addEventListener('touchend', endTouch);
cover.addEventListener('touchcancel', endTouch);

// Desktop: langer Mausklick.
cover.addEventListener('mousedown', event => {
  if (event.button !== 0 || Date.now() - lastTouchAt < 1000) return;
  beginHold(event.clientX, event.clientY);
});
cover.addEventListener('mousemove', event => moveHold(event.clientX, event.clientY));
cover.addEventListener('mouseup', event => {
  if (Date.now() - lastTouchAt >= 1000) cancelHold();
});
cover.addEventListener('mouseleave', event => {
  if (Date.now() - lastTouchAt >= 1000) cancelHold();
});
cover.addEventListener('contextmenu', event => event.preventDefault());
cover.addEventListener('dragstart', event => event.preventDefault());

cover.addEventListener('click', event => {
  if (ignoreClick) {
    event.preventDefault();
    clearTimeout(ignoreClickTimer);
    ignoreClick = false;
    return;
  }
  onTap();
});
}
// Lieblinge in derselben Reihenfolge wie die Übersicht. Einzelne Folgen stehen dort, wo ihr Stapel steht.
function favoriteItems() {
  const ids = new Set(favorites), stacks = seriesGroups(), items = new Map();
  overviewEntries(stacks).forEach(({name, episodes, stacked}) => {
    const groupId = stacked && stackId(name, episodes);
    if (ids.has(groupId)) items.set(groupId, () => seriesTile(name, episodes));
    episodes.forEach(b => { if (ids.has(b.id)) items.set(b.id, () => cardFor(b)); });
  });
  return items;
}
function cardFor(b) {
  const card = document.createElement('article');
  card.className = 'book';
  card.dataset.id = b.id;
  card.dataset.title = b.title;

  const cover = document.createElement('button');
  cover.type = 'button';
  cover.className = 'cover';

  const img = document.createElement('img');
  img.src = b.cover;
  img.alt = '';
  img.loading = 'lazy';
  cover.append(img);

  const star = favoriteStar(b.id);

  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'restart';
  restart.textContent = '↺';
  restart.title = t('restart');
  restart.setAttribute('aria-label', t('restartStory', {title: b.title}));
  restart.hidden = true;
  restart.addEventListener('click', async event => {
    event.stopPropagation();
    await restartActiveBook(b.id);
  });

  addCoverGestures(card, cover, b.id, () => {
    if (activeId === b.id) toggleActivePlayback();
    else play(b);
  });

  const coverWrap = document.createElement('div');
  coverWrap.className = 'cover-wrap';
  coverWrap.append(cover, star, restart);

  const inner = document.createElement('div');
  inner.className = 'book-inner';
  inner.append(coverWrap);
  card.append(inner);
  return card;
}
// Nur Favoritensterne und Favoritenleiste aktualisieren. Das Hauptgrid bleibt bestehen.
function refreshFavorites() {
  const ids = new Set(favorites);
  const fav = $('favorites');
  const items = favoriteItems();
  // Vor dem Einblenden messen: Scroll-Snap hält sonst das bisher erste Cover am Rand fest,
  // und ein davor eingefügtes neues Cover verschwindet links.
  const atStart = fav.scrollLeft < 10;
  $('favorites-section').hidden = !items.size || openSeries !== null;

  // Vorhandene Karten behalten ihre Event-Listener, Bilder und ihren Zustand.
  const existing = new Map(Array.from(fav.children, card => [card.dataset.id, card]));
  for (const card of existing.values()) {
    if (!items.has(card.dataset.id)) card.remove();
  }
  // Reihenfolge entspricht wie beim kompletten render() der Bibliotheksreihenfolge.
  Array.from(items).forEach(([id, create], index) => {
    const card = existing.get(id) || create();
    const atIndex = fav.children[index];
    if (atIndex !== card) fav.insertBefore(card, atIndex || null);
  });
  if (atStart) fav.scrollLeft = 0;

  document.querySelectorAll('.book, .series').forEach(card => {
    const star = card.querySelector('.favorite-star');
    if (star) star.hidden = !ids.has(card.dataset.id);
  });
  update();
}
// Gruppierung (GROUP_BY): Ab zwei Hörspielen werden eine Serie, ein Autor oder ein Ordner zu einem Stapel.
// Mit mehreren Serien oder Autoren liegt ein Hörspiel in jedem dieser Stapel.
let openSeries = null, overviewScroll = 0, overviewFavoritesScroll = 0;
function seriesGroups() {
  const groups = new Map();
  books.forEach(b => b.groups.forEach(({name, order}) => {
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({book: b, order});
  }));
  groups.forEach((entries, name) => {
    if (entries.length < 2) { groups.delete(name); return; }
    // Folgen ohne Nummer stehen am Ende, „10“ kommt nach „2“.
    entries.sort((a, b) => (!a.order - !b.order) ||
      a.order.localeCompare(b.order, undefined, {numeric: true}) ||
      a.book.title.localeCompare(b.book.title, undefined, {numeric: true}));
    groups.set(name, entries.map(({book}) => book));
  });
  return groups;
}
const stackId = (name, episodes) => episodes[0].groups.find(group => group.name === name).id;
const GROUP_BY = document.documentElement.dataset.groupBy;
const ALPHABET = document.documentElement.dataset.alphabet;
const STACK_NAMES = document.documentElement.dataset.stackNames === 'true';
// Mit Alphabet zählen Artikel nicht: „Der Mondwal“ steht unter M.
const sortName = name => ALPHABET !== 'off' ? name.replace(/^(der|die|das|ein|eine|the|an?)\s+(?=\S)/i, '') : name;
// Reihenfolge der Übersicht: Stapel stehen alphabetisch zwischen den einzelnen Hörspielen.
function overviewEntries(stacks) {
  const entries = books.filter(b => !b.groups.some(({name}) => stacks.has(name))).map(b => ({name: b.title, episodes: [b], stacked: false}));
  stacks.forEach((episodes, name) => entries.push({name, episodes, stacked: true}));
  if (stacks.size || ALPHABET !== 'off') entries.sort((a, b) => sortName(a.name).localeCompare(sortName(b.name), undefined, {numeric: true}));
  return entries;
}
const countText = count => t(GROUP_BY === 'series' ? 'episodes' : 'stories', {count});
const letterStrip = $('letters').firstElementChild;
// Der Rand unter der Leiste wächst erst, wenn eine Reihe darunter wandert, und verschwindet
// zwischen zwei Reihen. Karteireiter und Überschriften direkt unter der Leiste bleiben so sichtbar.
function softEdge(edge) {
  const grid = $('grid'), cards = grid.children;
  if (!cards.length) return 0;
  // Binärsuche: erste Karte, die noch unter der Leiste hervorschaut.
  let from = 0, to = cards.length - 1;
  while (from < to) {
    const middle = (from + to) >> 1;
    if (cards[middle].getBoundingClientRect().bottom > edge) to = middle; else from = middle + 1;
  }
  const row = cards[from].getBoundingClientRect();
  // Platz über der ersten Reihe, dort sitzen die Karteireiter.
  const lead = cards[0].getBoundingClientRect().top - grid.getBoundingClientRect().top;
  return Math.max(0, Math.min(1, (edge - row.top + lead) / 24, (row.bottom - edge) / 12));
}
// Weiche Ränder nur dort zeigen, wo beim Scrollen noch etwas kommt.
function updateFades() {
  const page = document.documentElement, bodyClass = document.body.classList;
  bodyClass.toggle('more-above', window.scrollY > 2);
  bodyClass.toggle('more-below', window.scrollY + window.innerHeight < page.scrollHeight - 2);
  for (const bar of [$('letters'), $('series-bar')]) {
    bar.style.setProperty('--soft', bar.hidden ? 0 : softEdge(bar.getBoundingClientRect().bottom).toFixed(2));
  }
  for (const strip of [$('favorites'), letterStrip]) {
    strip.classList.toggle('more-left', strip.scrollLeft > 2);
    strip.classList.toggle('more-right', strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2);
  }
}
// Der Mond steht fest oben, die Leiste schiebt sich beim Scrollen in seine Reihe. Wer genau
// dazwischen anhält, sähe beide versetzt. Dann gleitet die Seite das letzte Stück weiter.
const MOON_ROW = 58;
let settleTimer = null, touching = false, lastScrollY = 0, scrollingDown = true;
function settleBar() {
  const bar = [$('series-bar'), $('letters')].find(item => !item.hidden);
  if (!bar || touching || currentView === 'coverflow') return;
  const top = bar.getBoundingClientRect().top, y = window.scrollY;
  if (top <= .5 || top >= MOON_ROW || y < 1) return;
  const canDock = y + top <= document.documentElement.scrollHeight - window.innerHeight;
  const target = scrollingDown && canDock ? Math.ceil(y + top) : Math.max(0, Math.floor(y + top - MOON_ROW));
  window.scrollTo({top: target, behavior: 'smooth'});
}
const scheduleSettle = () => { clearTimeout(settleTimer); settleTimer = setTimeout(settleBar, 160); };
window.addEventListener('scroll', () => {
  if (window.scrollY !== lastScrollY) scrollingDown = window.scrollY > lastScrollY;
  lastScrollY = window.scrollY;
  scheduleSettle();
}, {passive: true});
window.addEventListener('touchstart', () => { touching = true; }, {passive: true});
for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, event => { touching = event.touches.length > 0; scheduleSettle(); }, {passive: true});
let fadeFrame = null;
const scheduleFades = () => { fadeFrame ??= requestAnimationFrame(() => { fadeFrame = null; updateFades(); }); };
for (const target of [window, $('favorites'), letterStrip]) target.addEventListener('scroll', scheduleFades, {passive: true});
window.addEventListener('resize', scheduleFades);
// Ein Buchstabe führt immer an dieselbe Stelle: Seine Reihe steht danach genauso unter der
// eingerasteten Leiste wie die erste Reihe.
function jumpTo(node) {
  const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
  const dock = Math.ceil(y + $('grid').getBoundingClientRect().top - $('letters').offsetHeight);
  const wanted = dock + Math.round(node.getBoundingClientRect().top - $('grid').firstElementChild.getBoundingClientRect().top);
  // Zu kurze Seiten können nicht einrasten, dort bleibt die Leiste unter dem Mond.
  const top = max < dock ? Math.min(max, Math.max(0, dock - MOON_ROW)) : Math.min(max, wanted);
  window.scrollTo({top, behavior: 'smooth'});
}
// Buchstabenleiste: nur vorhandene Buchstaben, Antippen springt zum ersten Cover.
function renderLetters(letters) {
  letterStrip.replaceChildren(...Array.from(letters, ([letter, node]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = letter;
    button.setAttribute('aria-label', t('jumpTo', {letter}));
    button.addEventListener('click', () => jumpTo(node));
    return button;
  }));
}
function seriesTile(name, episodes) {
  const tile = document.createElement('article');
  tile.className = 'series';
  tile.dataset.series = name;
  tile.dataset.id = stackId(name, episodes);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cover';
  button.setAttribute('aria-label', t('openGroup', {title: name, count: countText(episodes.length)}));
  const img = document.createElement('img');
  img.src = episodes[0].cover;
  img.alt = '';
  img.loading = 'lazy';
  const count = document.createElement('span');
  count.className = 'series-count';
  count.textContent = countText(episodes.length);
  const ring = document.createElement('span');
  ring.className = 'series-ring';
  button.append(ring, img, count, favoriteStar(tile.dataset.id));
  addCoverGestures(tile, button, tile.dataset.id, () => showSeries(name));
  tile.append(button);
  if (!STACK_NAMES) return tile;
  const label = document.createElement('p');
  label.className = 'series-name';
  label.textContent = name;
  tile.append(label);
  return tile;
}
function showSeries(name) {
  if (openSeries === null) { overviewScroll = window.scrollY; overviewFavoritesScroll = $('favorites').scrollLeft; }
  openSeries = name;
  render();
  window.scrollTo(0, name === null ? overviewScroll : 0);
  if (name === null) $('favorites').scrollLeft = overviewFavoritesScroll;
}
$('series-back').addEventListener('click', () => showSeries(null));
function render() {
  const fav = $('favorites');
  const grid = $('grid');
  fav.textContent = '';
  grid.textContent = '';


  const favFrag = document.createDocumentFragment();
  const allFrag = document.createDocumentFragment();
  const series = seriesGroups();
  if (openSeries !== null && !series.has(openSeries)) openSeries = null;
  const items = favoriteItems();
  items.forEach(create => favFrag.append(create()));
  $('favorites-section').hidden = !items.size || openSeries !== null;
  // Mit Namen halten alle Reihen denselben Abstand, auch Reihen ohne Stapel.
  grid.classList.toggle('with-names', STACK_NAMES && series.size > 0 && openSeries === null);
  $('series-bar').hidden = openSeries === null;
  $('letters').hidden = ALPHABET === 'off' || openSeries !== null;
  if (openSeries !== null) {
    $('series-title').textContent = openSeries;
    series.get(openSeries).forEach(b => allFrag.append(cardFor(b)));
  } else {
    const letters = new Map();
    overviewEntries(series).forEach(entry => {
      const node = entry.stacked ? seriesTile(entry.name, entry.episodes) : cardFor(entry.episodes[0]);
      const add = () => allFrag.append(node);
      if (ALPHABET === 'off') return add();
      const first = sortName(entry.name).normalize('NFD').charAt(0).toUpperCase();
      const letter = /[A-Z]/.test(first) ? first : '#';
      if (letters.has(letter)) return add();
      if (ALPHABET === 'sections') {
        const heading = document.createElement('h3');
        heading.className = 'letter-section';
        heading.textContent = letter;
        letters.set(letter, heading);
        allFrag.append(heading);
        return add();
      }
      letters.set(letter, node);
      add();
      const badge = document.createElement('span');
      badge.className = 'letter';
      badge.textContent = letter;
      badge.setAttribute('aria-hidden', 'true');
      node.append(badge);
    });
    renderLetters(letters);
  }

  fav.append(favFrag);
  grid.append(allFrag);
  update();
}
// Ohne Verbindung beim Start (z. B. wenn das Gerät nach einem Stromausfall
// schneller hochfährt als der Server) automatisch erneut versuchen.
const LOAD_RETRY_SECONDS = [5, 10, 30, 60];
// Neue Hörspiele und Favoriten anderer Geräte ohne manuelles Neuladen übernehmen.
// Der Abstand kommt aus REFRESH_MINUTES, 0 schaltet die Aktualisierung ab.
const LIBRARY_REFRESH_MS = Number(document.documentElement.dataset.refreshMinutes) * 60000;
const REFRESH_RETRY_MS = 60000;
const REFRESH_QUIET_MS = 10000;
let loadRunning = false, loadFailures = 0, loadRetryTimer = null, lastLoadAt = 0, lastRefreshAt = 0, loadErrorShown = false;
async function load() {
  if (loadRunning) return;
  loadRunning = true;
  clearTimeout(loadRetryTimer);
  loadRetryTimer = null;
  const initial = !lastLoadAt;
  debugEvent("load-start");
  try {
    const [br, fr] = await Promise.all([fetch('/api/books'), fetch('/api/favorites')]);
    const bd = await br.json();
    const fd = await fr.json();
    if (!br.ok) throw Error(bd.error || br.status);
    if (!fr.ok) throw Error(fd.error || fr.status);

    const nextBooks = bd.books || [];
    const nextFavorites = fd.favorites || [];
    const changed = JSON.stringify(nextBooks) !== JSON.stringify(books) ||
      JSON.stringify(nextFavorites) !== JSON.stringify(favorites);
    books = nextBooks;
    favorites = nextFavorites;
    lastLoadAt = Date.now();
    loadFailures = 0;
    if (loadErrorShown) { loadErrorShown = false; message(''); }
    if (initial) render();
    else if (changed) refreshLibraryView();
    restoreSavedViewOnce();
    debugEvent("load-ok");
    if (!books.length) message(texts.emptyLibrary);
    else if ($('message').textContent === texts.emptyLibrary) message('');
  } catch (e) {
    debugEvent('load-error');
    // Eine fehlgeschlagene Hintergrundaktualisierung lässt die Bibliothek
    // unverändert und wird beim nächsten Intervall erneut versucht.
    if (initial) {
      const delay = LOAD_RETRY_SECONDS[Math.min(loadFailures, LOAD_RETRY_SECONDS.length - 1)];
      loadFailures++;
      loadErrorShown = true;
      message(t('connectionFailed', {error: e.message}));
      loadRetryTimer = setTimeout(load, delay * 1000);
    }
  } finally {
    loadRunning = false;
  }
}
// Bibliothek neu aufbauen, ohne Scrollposition und aktive Wiedergabe zu verlieren.
function refreshLibraryView() {
  const scrollY = window.scrollY, favoritesScroll = $('favorites').scrollLeft;
  render();
  window.scrollTo(0, scrollY);
  $('favorites').scrollLeft = favoritesScroll;
  if (saverRows.children.length) {
    // Die bisherige Reihenverteilung bleibt über flowLayoutIds erhalten.
    if (currentView === 'coverflow') buildCoverSaver();
    else { stopFlowMotion(); flowLanes.length = 0; saverRows.replaceChildren(); }
  }
}
// Nur aktualisieren, wenn gerade nichts läuft und niemand die Oberfläche bedient.
// Nachts und bei dunklem Bildschirm bleibt es ruhig, danach wird nachgeholt.
function refreshLibraryIfIdle() {
  const now = Date.now();
  if (!LIBRARY_REFRESH_MS || !lastLoadAt || now - lastLoadAt < LIBRARY_REFRESH_MS) return;
  // Nach einem Fehlschlag höchstens einmal pro Minute erneut versuchen.
  if (now - lastRefreshAt < REFRESH_RETRY_MS || now - saverLastInteractionAt < REFRESH_QUIET_MS) return;
  if (nightMode || sleepBlackout) return;
  if (document.hidden || visualPlaying() || pendingPlayRequest !== null || !sleepDialog.hidden ||
      document.querySelector('.cover-pressed, .flow-pressed')) return;
  lastRefreshAt = now;
  load();
}
setInterval(refreshLibraryIfIdle, 10000);
window.addEventListener('online', () => { if (!lastLoadAt) load(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshLibraryIfIdle(); });
async function sync() {
  if (!session || syncing) return;
  syncing = true;
  const current = session;
  const delta = elapsed;
  elapsed = 0;
  const time = position();

  try {
    const r = await fetch('/api/sync/' + encodeURIComponent(current.id), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ currentTime: time, timeListened: delta }),
      keepalive: true
    });
    // 404: Server und Audiobookshelf kennen die Session nicht mehr.
    if (r.status === 404) current.needsReload = true;
    if (!r.ok) throw Error(String(r.status));
  } catch (e) {
    debugEvent('sync-error');
    console.warn('Fortschrittssynchronisierung fehlgeschlagen:', e);
  } finally {
    syncing = false;
  }
}
let switchingTrack = false;
let pendingSeek = null;
let seekGeneration = 0;
function cancelPendingSeek() {
  ++seekGeneration;
  if (pendingSeek) {
    audio.removeEventListener('loadedmetadata', pendingSeek);
    pendingSeek = null;
  }
}
// Kapitelwechsel ist kein manueller Wiedergabestopp.
function atTrackBoundary() {
  return audio.ended || (Number.isFinite(audio.duration) && audio.duration > 0 && audio.currentTime >= audio.duration);
}
function chooseTrack(time, autoplay) {
  cancelPendingSeek();
  if (!session?.tracks?.length) return;
  const generation = seekGeneration;
  const currentSession = session;
  const tracks = session.tracks;
  let i = tracks.findIndex((t, j) =>
    time >= t.startOffset && (j === tracks.length - 1 || time < tracks[j + 1].startOffset)
  );
  if (i < 0) i = 0;

  const t = tracks[i];
  const offset = Math.max(0, time - t.startOffset);
  const changed = i !== trackIndex;
  if (changed) {
    // Während des Quellenwechsels die letzte Buchposition beibehalten.
    chapterTransitionPosition = time;
    switchingTrack = true;
    trackIndex = i;
    debugEvent("track-change", {track:i});
    audio.src = t.url;
    audio.load();
  }

  const seek = () => {
    if (generation !== seekGeneration || session !== currentSession || trackIndex !== i) return;
    pendingSeek = null;
    try {
      audio.currentTime = offset;
    } catch (e) {}
    if (autoplay) resume();
    else chapterTransitionPosition = null;
  };
  if (changed || audio.readyState < 1) {
    pendingSeek = seek;
    audio.addEventListener('loadedmetadata', seek, { once: true });
  } else {
    seek();
  }
}
let resumeGeneration = 0;
let pendingPlayRequest = null;
function resume() {
  if (pendingPlayRequest !== null) return;
  const generation = ++resumeGeneration;
  const request = requestId;
  const seek = seekGeneration;
  const restart = restartRequest;
  const currentSession = session;
  update();
  audio.play().catch(error => {
    if (generation !== resumeGeneration || request !== requestId ||
        seek !== seekGeneration || restart !== restartRequest || session !== currentSession ||
        error?.name === 'AbortError') {
      debugEvent('resume-discarded', {reason:error?.name === 'AbortError' ? 'abort' : 'superseded'});
      return;
    }
    loadingId = null;
    if (currentSession) currentSession.needsReload = true;
    debugEvent('resume-error', {ready:audio.readyState,network:audio.networkState});
    switchingTrack = false;
    restartingBook = false;
    chapterTransitionPosition = null;
    update();
    stopSleepTimer();
    message(t('tapAgain'));
  });
}
// Ein bewusster Abbruch waehrend des Ladens ist kein Medienfehler.
function cancelLoadingPlayback() {
  if (pendingPlayRequest === null && !loadingId) return false;
  ++requestId;
  ++resumeGeneration;
  ++restartRequest;
  cancelPendingSeek();
  pendingPlayRequest = null;
  loadingId = null;
  activeId = null;
  session = null;
  trackIndex = -1;
  switchingTrack = false;
  restartingBook = false;
  chapterTransitionPosition = null;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  message('');
  update();
  debugEvent('play-discarded', {reason:'cancelled'});
  return true;
}
function toggleActivePlayback() {
  if (cancelLoadingPlayback()) return;
  if (sessionNeedsReload()) {
    const book = books.find(b => b.id === activeId);
    if (book) { play(book); return; }
  }
  if (session) visualPlaying() ? audio.pause() : resume();
}
async function play(b, startAt = null) {
  debugEvent("play-request");
  const debugStarted = Date.now();
  stopSleepTimer();
  restorePlayerVolume();
  const id = ++requestId;
  pendingPlayRequest = id;
  ++restartRequest;
  restartingBook = false;
  activeId = b.id;
  loadingId = b.id;
  message(t('loading'));
  update();
  cancelPendingSeek();
  audio.pause();
  await sync();
  if (id !== requestId) return;

  session = null;
  chapterTransitionPosition = null;
  switchingTrack = false;
  trackIndex = -1;
  audio.removeAttribute('src');
  audio.load();
  update();

  try {
    const r = await fetch('/api/play/' + encodeURIComponent(b.id), { method: 'POST' });
    debugEvent("play-response", {status:r.status,ms:Date.now()-debugStarted});
    const data = await r.json();
    if (id !== requestId) return;
    if (!r.ok) throw Error(data.error || r.status);
    if (!data.tracks?.length) throw Error(t('noTracks'));
    session = data;
    bookGain = data.gain > 0 && data.gain <= 1 ? data.gain : 1;
    setPlayerVolume(1);
    pendingPlayRequest = null;
    chooseTrack(startAt ?? (data.currentTime || 0), true);
  } catch (e) {
    if (id !== requestId) {
      debugEvent("play-discarded", {reason:"superseded"});
      return;
    }
    debugEvent("play-error", {ms:Date.now()-debugStarted});
    {
      pendingPlayRequest = null;
      activeId = null;
      loadingId = null;
      update();
      message(t('playFailed', {error: e.message}));
    }
  }
}
// Medienfehler duerfen den Player nicht dauerhaft im Ladezustand lassen.
// Ein spaetes Fehlerereignis eines ersetzten Streams darf die neue Quelle nicht abbrechen.
audio.addEventListener('error', () => {
  debugEvent('audio-error', {code:audio.error?.code || 0,ready:audio.readyState,network:audio.networkState});
  const failedSource = audio.currentSrc || audio.src;
  const failedRequest = requestId;
  const failedSeek = seekGeneration;
  queueMicrotask(() => {
    if (pendingPlayRequest !== null || failedRequest !== requestId || failedSeek !== seekGeneration ||
        !audio.error || (audio.currentSrc || audio.src) !== failedSource) return;
    // Ohne geladene Session ist ggf. gerade ein neuer API-Aufruf unterwegs.
    if (!session || trackIndex < 0) return;
    session.needsReload = true;
    cancelPendingSeek();
    loadingId = null;
    switchingTrack = false;
    restartingBook = false;
    chapterTransitionPosition = null;
    // Keine automatische Fortsetzung; der Benutzer kann nach WLAN-Rueckkehr erneut starten.
    audio.pause();
    if (sleepEndAt) stopSleepTimer();
    update();
    message(t('storyFailed'));
    showErrorToast(t('audioFailed'));
  });
});
audio.addEventListener('play',()=>{chapterTransitionPosition=null;switchingTrack=false;restartingBook=false;update();refreshSleepUi()});
// Erst bei tatsaechlicher Wiedergabebereitschaft den Ladehinweis und Ring freigeben.
audio.addEventListener('playing',()=>{
  if (pendingPlayRequest !== null || !session || audio.paused) return;
  loadingId=null;
  if (LOADING_TEXTS.includes($('message').textContent)) message('');
  update();refreshSleepUi();
});
// Die Pause beim Kapitelende darf den Einschlaftimer nicht abbrechen.
// Kein willkuerlicher Wartezeit-Puffer: Wir pruefen den Zustand des Players.
audio.addEventListener('pause',()=>{
  if (pendingPlayRequest === null && loadingId && session && !switchingTrack && !restartingBook && audio.paused) {
    loadingId=null;
    if ([texts.loading, texts.stillLoading].includes($('message').textContent)) message('');
  }
  if (!switchingTrack && !restartingBook && !sleepTimerExpiring && sleepEndAt) {
    if (atTrackBoundary()) {
      if (session && trackIndex === session.tracks.length - 1) finishSleepTimer();
      // Bei weiteren Kapiteln übernimmt das 'ended'-Ereignis den Wechsel.
    } else {
      stopSleepTimer();
    }
  }
  if (!switchingTrack && chapterHandoff()) switchingTrack = true;
  update();sync();refreshSleepUi();
});
audio.addEventListener('ended',()=>{
  if (pendingPlayRequest !== null) return;
  if (chapterHandoff()) switchingTrack = true;
  if(session&&trackIndex<session.tracks.length-1)chooseTrack(session.tracks[trackIndex+1].startOffset,true);
  else {if(sleepEndAt)finishSleepTimer();else if(!sleepBlackout)stopSleepTimer();sync()}
});setInterval(()=>{if(session&&!audio.paused)elapsed+=Math.max(0,Math.min(2,(Date.now()-lastTick)/1000));lastTick=Date.now();updateProgress()},1000);setInterval(sync,15000);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(!cancelLoadingPlayback()){audio.pause();sync()}}});load();


let sleepScreenEnd = 'off';
// Sternenhimmel: nur beim Aktivieren neu erzeugen; CSS uebernimmt die Animation.
(function setupNightStars() {
  const sky = document.getElementById('night-stars');
  if (!sky) return;

  let config = { min: 30, max: 60, brightness: 7, size: 1,
    shooting: true, shootingMin: 30, shootingMax: 90 };
  let shootingTimer = null;
  let shootingStar = null;
  let shootingCleanupTimer = null;
  const isActive = () => document.body.classList.contains('night-mode') && !document.hidden;

  function clearShooting() {
    clearTimeout(shootingTimer);
    clearTimeout(shootingCleanupTimer);
    shootingCleanupTimer = null;
    shootingTimer = null;
    if (shootingStar) {
      shootingStar.remove();
      shootingStar = null;
    }
  }

  function generateStars() {
    const fragment = document.createDocumentFragment();
    const count = config.brightness === 0 ? 0 :
      config.min + Math.floor(Math.random() * (config.max - config.min + 1));
    const strength = Math.max(0, (config.brightness - 1) / 9);
    for (let i = 0; i < count; i++) {
      const random = Math.random;
      const star = document.createElement('span');
      star.className = 'night-star';
      star.style.left = `${(3 + random() * 94).toFixed(2)}%`;
      star.style.top = `${(3 + random() * 94).toFixed(2)}%`;
      star.style.setProperty('--star-size', `${((1.5 + random() * 1.5) * config.size).toFixed(2)}px`);
      const peak = Math.min(1, 0.18 + strength * 0.72 + random() * 0.10);
      star.style.setProperty('--star-opacity', peak.toFixed(2));
      star.style.setProperty('--star-min-opacity', (peak * (0.32 + random() * 0.13)).toFixed(2));
      star.style.setProperty('--star-glow', (0.12 + strength * 0.72).toFixed(2));
      star.style.setProperty('--star-duration', `${(4.5 + random() * 5).toFixed(1)}s`);
      star.style.setProperty('--star-delay', `${(-random() * 10).toFixed(1)}s`);
      fragment.appendChild(star);
    }
    sky.replaceChildren(fragment);
    shootingStar = null;
  }

  function launchShooting() {
    shootingTimer = null;
    if (!isActive() || !config.shooting || config.brightness === 0) return;
    // Pixelbasierte Flugbahn relativ zur tatsaechlichen Sternenebene.
    // vw/vh waren bei verschachtelten CoverFlow-Containern nicht verlaesslich.
    const width = sky.clientWidth || window.innerWidth;
    const height = sky.clientHeight || window.innerHeight;
    const paths = [
      [-0.08, 0.12, 1.08, 0.62], [1.08, 0.22, -0.08, 0.72],
      [0.08, -0.08, 0.92, 1.08], [0.92, -0.08, 0.08, 1.08],
      [-0.08, 0.75, 1.08, 0.15], [1.08, 0.80, -0.08, 0.20]
    ];
    const [x1, y1, edgeX, edgeY] = paths[Math.floor(Math.random() * paths.length)];
    // Manche Sternschnuppen vergluehen bereits mitten am Himmel.
    // Andere fliegen wie bisher bis zum Bildschirmrand.
    // Der Endpunkt bleibt auf derselben Flugbahn, damit Richtung und
    // Lichtschweif auch bei kuerzeren Fluegen zusammenpassen.
    const interiorFade = Math.random() < 0.7;
    const travel = interiorFade ? 0.43 + Math.random() * 0.34 : 1;
    const x2 = x1 + (edgeX - x1) * travel;
    const y2 = y1 + (edgeY - y1) * travel;
    const dx = (x2 - x1) * width, dy = (y2 - y1) * height;
    const star = document.createElement('span');
    star.className = 'night-shooting-star';
    star.style.left = `${x1 * width}px`;
    star.style.top = `${y1 * height}px`;
    star.style.setProperty('--shoot-x', `${dx.toFixed(1)}px`);
    star.style.setProperty('--shoot-y', `${dy.toFixed(1)}px`);
    star.style.setProperty('--shoot-angle', `${Math.atan2(dy, dx) * 180 / Math.PI}deg`);
    const duration = 1.8 + Math.random() * 1.2;
    star.style.setProperty('--shoot-duration', `${duration.toFixed(2)}s`);
    star.style.setProperty('--shoot-size', `${config.size}`);
    sky.appendChild(star);
    shootingStar = star;
    // Manche Android-WebViews liefern animationend nicht zuverlaessig.
    // Ein unabhaengiger Timer verhindert, dass die Sternschnuppen nach
    // dem ersten Versuch dauerhaft blockiert bleiben.
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(shootingCleanupTimer);
      shootingCleanupTimer = null;
      if (shootingStar === star) shootingStar = null;
      star.remove();
      scheduleShooting();
    };
    star.addEventListener('animationend', finish, { once: true });
    shootingCleanupTimer = setTimeout(finish, duration * 1000 + 600);
  }

  function scheduleShooting() {
    clearTimeout(shootingTimer);
    shootingTimer = null;
    if (!isActive() || !config.shooting || config.brightness === 0 || shootingStar) return;
    const seconds = config.shootingMin + Math.random() * (config.shootingMax - config.shootingMin);
    shootingTimer = setTimeout(launchShooting, seconds * 1000);
  }

  let wasNight = document.body.classList.contains('night-mode');
  if (wasNight) { generateStars(); scheduleShooting(); }
  const observer = new MutationObserver(() => {
    const isNight = document.body.classList.contains('night-mode');
    if (isNight && !wasNight) { generateStars(); clearShooting(); scheduleShooting(); }
    if (!isNight && wasNight) clearShooting();
    wasNight = isNight;
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearShooting();
    else scheduleShooting();
  });
  fetch('/api/night-stars/config')
    .then(response => { if (!response.ok) throw Error('Sternenkonfiguration nicht erreichbar'); return response.json(); })
    .then(settings => {
      if (Number.isInteger(settings.min) && Number.isInteger(settings.max) &&
          settings.min >= 0 && settings.max >= settings.min && settings.max <= 200 &&
          Number.isInteger(settings.brightness) && settings.brightness >= 0 && settings.brightness <= 10 &&
          Number.isFinite(settings.size) && settings.size > 0 && settings.size <= 4 &&
          typeof settings.shooting === 'boolean' &&
          Number.isInteger(settings.shootingMin) && Number.isInteger(settings.shootingMax) &&
          settings.shootingMin >= 5 && settings.shootingMax >= settings.shootingMin && settings.shootingMax <= 3600) {
        config = settings;
        if (settings.sleepScreenEnd === 'keep' || settings.sleepScreenEnd === 'off') sleepScreenEnd = settings.sleepScreenEnd;
        clearShooting();
        if (document.body.classList.contains('night-mode')) generateStars();
        scheduleShooting();
      }
    })
    .catch(() => {});
})();

// Gute Nacht Modus: Android-Helligkeit und Systemlautstaerke bleiben unveraendert.
const FADE_MS = 5 * 60 * 1000;
const SLEEP_BLACKOUT_KEY = 'hoerspielbox.sleepBlackout.v1';
let sleepEndAt = 0;
let sleepTimerMode = 'clock'; // 'clock' oder 'book'
let sleepBookId = null;
let sleepFadeDisabled = false;
let sleepTimerExpiring = false;
let nightMode = false;
let sleepBlackout = false;
let suppressWakeClickUntil = 0;
const sleepOpen = $('sleep-open');
let timerWasRunning = false;
const sleepDialog = $('sleep-dialog');
const sleepStatus = $('sleep-status');
const sleepNight = $('sleep-night');
const sleepDisplayOff = $('sleep-display-off');
const sleepCancel = $('sleep-cancel');
const sleepShade = $('sleep-shade');
const sleepUntilEnd = $('sleep-until-end');

// CoverFlow ist eine alternative Ansicht. Der schwarze Screensaver ist rein visuell.
const coverSaver = $('cover-screensaver');
const saverRows = coverSaver.querySelector('.saver-rows');
const VIEW_KEY = 'hoerspielbox.view.v1';
let currentView = 'classic';
let saverLastInteractionAt = Date.now();
let classicScrollY = 0;
function noteSaverActivity() { saverLastInteractionAt = Date.now(); }
const starSky = $('night-stars');
let starScreenVisible = false;
let starScreenKept = false;
let starRevealTimer = 0;
function showStarScreen() {
  if (starScreenVisible || sleepBlackout || !nightMode) return;
  starScreenVisible = true;
  debugEvent("stars-show");
  // In CoverFlow lag der Himmel im CoverFlow-Container. Fuer Vollbild
  // muss er direkt unter body liegen, oberhalb beider Oberflaechen.
  document.body.appendChild(starSky);
  starSky.classList.remove('star-established');
  starSky.classList.add('star-fullscreen');
  clearTimeout(starRevealTimer);
  starRevealTimer = setTimeout(() => starSky.classList.add('star-established'), 2600);
  stopFlowMotion();
}
function hideStarScreen() {
  if (!starScreenVisible) return;
  starScreenVisible = false;
  debugEvent("stars-hide");
  starScreenKept = false;
  clearTimeout(starRevealTimer);
  starSky.classList.remove('star-fullscreen', 'star-established');
  if (currentView === 'coverflow') coverSaver.prepend(starSky);
  else document.body.prepend(starSky);
  noteSaverActivity();
  startFlowMotion();
}
function wakeStarScreen(event) {
  if (!starScreenVisible || sleepBlackout) return;
  if (event.cancelable) event.preventDefault();
  event.stopPropagation();
  suppressWakeClickUntil = Date.now() + 900;
  const wasKept = starScreenKept;
  hideStarScreen();
  // Nach Timerende nur die Oberflaeche freigeben, nicht die Wiedergabe beeinflussen.
  // Waehrend eines aktiven Timers bleibt das bisherige Wake-Verhalten erhalten.
  if (!wasKept) restorePlayerVolume();
}
['touchstart', 'mousedown', 'click'].forEach(type => {
  starSky.addEventListener(type, wakeStarScreen, { passive: false });
});
setInterval(() => {
  if (!nightMode || sleepBlackout || starScreenVisible || document.hidden || !sleepDialog.hidden) return;
  if (Date.now() - saverLastInteractionAt >= 30000) showStarScreen();
}, 1000);
function setView(view) {
  if (view !== 'classic' && view !== 'coverflow') return;
  if (sleepBlackout || starScreenVisible) return;
  const previousView = currentView;
  if (previousView === 'classic' && view === 'coverflow') classicScrollY = window.scrollY;
  currentView = view;
  const flow = view === 'coverflow';
  document.body.classList.toggle('coverflow-mode', flow);
  document.documentElement.classList.toggle('coverflow-mode', flow);
  scheduleFades();
  if (flow) {
    if (!saverRows.children.length && !buildCoverSaver()) {
      currentView = 'classic';
      document.body.classList.remove('coverflow-mode');
      document.documentElement.classList.remove('coverflow-mode');
      return;
    }
    coverSaver.hidden = false;
    // Sterne innerhalb der CoverFlow-Ebene, aber hinter den Laufbaendern.
    coverSaver.prepend($('night-stars'));
    startFlowMotion();
    requestAnimationFrame(() => focusFlowActiveCover(true));
  } else {
    coverSaver.hidden = true;
    // Im Classic-Modus gehoert der Himmel wieder hinter das Hauptlayout.
    document.body.prepend($('night-stars'));
    stopFlowMotion();
    // Reihen und Positionen erhalten, damit ein Ansichtswechsel nichts neu mischt.
    if (previousView === 'coverflow') requestAnimationFrame(() => window.scrollTo(0, classicScrollY));
  }
  $('saver-start').textContent = flow ? '🏠 ' + t('classicView') : '🎨 ' + t('coverflowView');
  sleepDialog.hidden = true;
  noteSaverActivity();
  try { localStorage.setItem(VIEW_KEY, currentView); } catch (e) { /* Optional */ }
}
['touchstart', 'mousedown', 'keydown', 'wheel'].forEach(type => {
  document.addEventListener(type, () => {
    noteSaverActivity();
  }, { capture: true, passive: true });
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { noteSaverActivity(); startFlowMotion(); }
  else stopFlowMotion();
});

// CoverFlow Alpha 2: echte Buchobjekte statt reiner Bild-URLs.
// Jede Reihe hat eine eigene Position. Die Bewegung läuft nur bei sichtbarem CoverFlow.
const FLOW_IDLE_RESUME_MS = 10_000;
const FLOW_FRAME_MS = 1000 / 30;
const FLOW_FOCUS_MS = 460;
const FLOW_MOMENTUM_FRICTION = 0.92; // pro 60-Hz-Frame
const FLOW_MOMENTUM_MIN_SPEED = 9; // Pixel pro Sekunde
const FLOW_MOMENTUM_MAX_SPEED = 1500;
const flowLanes = [];
// Die zufällige Reihenverteilung bleibt beim Ansichtswechsel erhalten.
let flowLayoutIds = null;
let flowFrame = 0;
let flowLastFrameAt = 0;
function shuffledFlowBooks() {
  const unique = [...new Map(books.filter(b => b.cover && b.id).map(b => [b.id, b])).values()];
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return unique;
}
function wrapFlowOffset(lane) {
  if (!lane.width) return;
  lane.offset = ((lane.offset % lane.width) + lane.width) % lane.width;
  lane.track.style.transform = `translate3d(${-lane.offset}px,0,0)`;
}
// Eine Reihe so oft wiederholen, dass sie den Bildschirm an jeder Position füllt.
// Bei kleinen Bibliotheken reichen zwei Durchläufe dafür nicht aus.
function measureFlowLane(lane) {
  lane.width = lane.set.getBoundingClientRect().width;
  if (!lane.width || !lane.bookIds.size) return;
  const needed = 1 + Math.ceil(lane.element.getBoundingClientRect().width / lane.width);
  while (lane.track.children.length < needed) lane.track.append(lane.set.cloneNode(true));
}
// Nach Drehen oder Größenänderung passen Reihenbreite und Wiederholungen nicht mehr.
window.addEventListener('resize', () => {
  if (currentView !== 'coverflow' || coverSaver.hidden) return;
  for (const lane of flowLanes) { measureFlowLane(lane); wrapFlowOffset(lane); }
  focusFlowActiveCover(true);
});
function animateFlow(now) {
  flowFrame = 0;
  if (currentView !== 'coverflow' || coverSaver.hidden || document.hidden || sleepBlackout) return;
  const delta = Math.min(100, Math.max(0, now - (flowLastFrameAt || now)));
  flowLastFrameAt = now;
  for (const lane of flowLanes) {
    if (!lane.width) measureFlowLane(lane);
    if (lane.focusAnimation) {
      const animation = lane.focusAnimation;
      const t = Math.min(1, (now - animation.startedAt) / FLOW_FOCUS_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      lane.offset = animation.from + animation.distance * eased;
      if (t >= 1) lane.focusAnimation = null;
    } else if (!lane.dragging && !lane.locked && sleepDialog.hidden) {
      if (Math.abs(lane.momentum) >= FLOW_MOMENTUM_MIN_SPEED) {
        lane.offset += lane.momentum * delta / 1000;
        lane.momentum *= Math.pow(FLOW_MOMENTUM_FRICTION, delta / (1000 / 60));
        if (Math.abs(lane.momentum) < FLOW_MOMENTUM_MIN_SPEED) lane.momentum = 0;
      } else if (now >= lane.resumeAt) {
        lane.offset += lane.direction * lane.speed * delta / 1000;
      }
    }
    wrapFlowOffset(lane);
  }
  flowFrame = requestAnimationFrame(animateFlow);
}
function startFlowMotion() {
  if (flowFrame || currentView !== 'coverflow' || coverSaver.hidden || document.hidden || sleepBlackout) return;
  flowLastFrameAt = 0;
  flowFrame = requestAnimationFrame(animateFlow);
}
function stopFlowMotion() {
  if (flowFrame) cancelAnimationFrame(flowFrame);
  flowFrame = 0;
  flowLastFrameAt = 0;
}
// Nur eine tatsächlich laufende oder ladende Wiedergabe sperrt ihre Reihe.
// Bei Pause läuft die zehnsekündige Ruhezeit erneut an.
function flowPlaying() {
  return visualPlaying();
}
// Die aktive Folge muss auch nach einem Ansichtswechsel sichtbar sein.
// Nur bei neuem Titel oder beim Öffnen zentrieren, nicht bei jedem Fortschrittstick.
function focusFlowActiveCover(force = false) {
  if (currentView !== 'coverflow' || coverSaver.hidden || !activeId || !flowLanes.length) return;
  const lane = flowLanes.find(item => item.bookIds.has(activeId));
  if (!lane || (!force && lane.focusedId === activeId)) return;
  const tile = [...lane.set.querySelectorAll('.saver-tile')].find(el => el.dataset.flowBook === activeId);
  if (!tile) return;
  lane.width = lane.set.getBoundingClientRect().width;
  const viewportWidth = lane.element.getBoundingClientRect().width;
  if (!lane.width || !viewportWidth) return;
  const target = tile.offsetLeft + tile.offsetWidth / 2 - viewportWidth / 2;
  // Auf dem zyklischen Laufband immer den kürzesten Weg nehmen.
  const distance = ((target - lane.offset + lane.width / 2) % lane.width + lane.width) % lane.width - lane.width / 2;
  lane.momentum = 0;
  lane.focusedId = activeId;
  if (Math.abs(distance) < 1) {
    lane.focusAnimation = null;
    lane.offset += distance;
    wrapFlowOffset(lane);
  } else {
    lane.focusAnimation = { from: lane.offset, distance, startedAt: performance.now() };
    startFlowMotion();
  }
}
function refreshFlowPlayback() {
  if (!flowLanes.length) return;
  const now = performance.now();
  const playing = flowPlaying();
  document.body.classList.toggle('playback-focus', playing);
  for (const lane of flowLanes) {
    const containsActive = !!activeId && lane.bookIds.has(activeId);
    const shouldLock = containsActive && playing;
    if (lane.locked && !shouldLock) {
      lane.resumeAt = now + FLOW_IDLE_RESUME_MS;
      lane.focusedId = null; // Beim Fortsetzen nach Pause erneut zentrieren.
      lane.focusAnimation = null;
    }
    lane.locked = shouldLock;
    if (shouldLock && !lane.dragging) focusFlowActiveCover();
    if (shouldLock) {
      lane.momentum = 0;
      lane.resumeAt = Infinity;
    }
    lane.element.classList.toggle('flow-locked', shouldLock);
    lane.element.querySelectorAll('.saver-tile').forEach(tile => {
      const selected = tile.dataset.flowBook === activeId;
      tile.classList.toggle('flow-active', selected);
      tile.classList.toggle('flow-paused', selected && !playing);
      const restart = tile.querySelector('.flow-restart');
      if (restart) restart.hidden = !selected;
      tile.setAttribute('aria-label', coverLabel(tile.dataset.flowTitle, selected, playing));
    });
  }
  updateProgress();
}
function setupFlowGestures(lane) {
  const el = lane.element;
  let pointerId = null, startX = 0, startY = 0, initialOffset = 0;
  let moved = false, downAt = 0;
  let pressedTile = null;
  let pressedRestart = null;
  let lastX = 0, lastAt = 0, gestureVelocity = 0;
  el.addEventListener('pointerdown', event => {
    if (pointerId !== null || !sleepDialog.hidden || sleepBlackout) return;
    // Auch in einer gesperrten Reihe bleiben alle Cover antippbar.
    // Gesperrt wird nur das horizontale Verschieben.
    pointerId = event.pointerId;
    pressedTile = event.target.closest('[data-flow-book]');
    pressedRestart = null;
    if (pressedTile) {
      const icon = pressedTile.querySelector('.flow-restart:not([hidden])');
      const rect = icon?.getBoundingClientRect();
      if (rect && event.clientX >= rect.left && event.clientX <= rect.right
          && event.clientY >= rect.top && event.clientY <= rect.bottom) {
        pressedRestart = icon;
        icon.classList.add('flow-pressed');
      } else {
        pressedTile.classList.add('flow-pressed');
      }
    }
    startX = event.clientX;
    startY = event.clientY;
    initialOffset = lane.offset;
    moved = false;
    downAt = performance.now();
    lastAt = downAt;
    lastX = startX;
    gestureVelocity = 0;
    lane.momentum = 0;
    lane.focusAnimation = null;
    lane.dragging = !lane.locked;
    if (!lane.locked) lane.resumeAt = Infinity;
    el.setPointerCapture?.(pointerId);
  });
  el.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) > 9 || Math.abs(dy) > 9) {
      moved = true;
      pressedTile?.classList.remove('flow-pressed');
      pressedRestart?.classList.remove('flow-pressed');
    }
    if (!lane.locked) {
      const now = performance.now();
      const dt = now - lastAt;
      if (dt > 0 && dt < 120) {
        const instant = -(event.clientX - lastX) * 1000 / dt;
        gestureVelocity = gestureVelocity * 0.45 + instant * 0.55;
      } else if (dt >= 120) gestureVelocity = 0;
      lastX = event.clientX;
      lastAt = now;
      lane.offset = initialOffset - dx;
      wrapFlowOffset(lane);
    }
  });
  const finish = (event, cancelled) => {
    if (event.pointerId !== pointerId) return;
    const wasTap = !cancelled && !moved && performance.now() - downAt < 650;
    // Pointer Capture liegt auf der Reihe. Das dekorative Restart-Icon
    // hat pointer-events:none und erscheint daher nicht bei elementFromPoint.
    // Stattdessen das Icon innerhalb des ursprünglich berührten Covers
    // anhand seiner tatsächlichen Bildschirmkoordinaten prüfen.
    const hit = wasTap ? document.elementFromPoint(event.clientX, event.clientY) : null;
    const target = wasTap && pressedTile && (pressedTile === hit || pressedTile.contains(hit))
      ? pressedTile : null;
    const restartIcon = target?.querySelector('.flow-restart:not([hidden])');
    const rect = restartIcon?.getBoundingClientRect();
    const restartHit = rect && event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom;
    pressedTile?.classList.remove('flow-pressed');
    pressedRestart?.classList.remove('flow-pressed');
    pressedRestart = null;
    pointerId = null;
    pressedTile = null;
    lane.dragging = false;
    if (!lane.locked) {
      lane.resumeAt = performance.now() + FLOW_IDLE_RESUME_MS;
      // Kein Schwung bei Tap, Abbruch oder sehr langsamer Bewegung.
      lane.momentum = !cancelled && moved && performance.now() - lastAt < 100
        ? Math.max(-FLOW_MOMENTUM_MAX_SPEED, Math.min(FLOW_MOMENTUM_MAX_SPEED, gestureVelocity))
        : 0;
    }
    if (wasTap && target && el.contains(target) && sleepDialog.hidden && !sleepBlackout) {
      const book = books.find(b => b.id === target.dataset.flowBook);
      if (book) {
        if (restartHit && book.id === activeId) {
          restartActiveBook(book.id);
        } else if (book.id === activeId) {
          toggleActivePlayback();
        } else {
          // Neues Hörspiel darf auch aus der gesperrten Reihe starten.
          // Die Wiedergabe übernimmt den Wechsel des aktiven Titels.
          lane.momentum = 0;
          play(book);
        }
      }
    }
  };
  el.addEventListener('pointerup', event => finish(event, false));
  el.addEventListener('pointercancel', event => finish(event, true));
  el.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointerId) finish(event, true);
  });
  // Unterdrückt den synthetischen Klick nach einer Wischgeste.
  el.addEventListener('click', event => event.preventDefault());
}
function buildCoverSaver() {
  stopFlowMotion();
  flowLanes.length = 0;
  saverRows.replaceChildren();
  const available = new Map(books.filter(b => b.cover && b.id).map(b => [b.id, b]));
  const remembered = flowLayoutIds?.flat().map(id => available.get(id)).filter(Boolean) || [];
  const rememberedIds = new Set(remembered.map(b => b.id));
  const selection = remembered.length
    ? [...remembered, ...shuffledFlowBooks().filter(b => !rememberedIds.has(b.id))]
    : shuffledFlowBooks();
  if (!selection.length) return false;
  // Alle verfügbaren Hörspiele verteilen, ohne das Limit von 12 je Reihe.
  // Die Reihenfolge bleibt beim Ansichtswechsel über flowLayoutIds erhalten.
  const rowCount = 3;
  const perRow = Math.ceil(selection.length / rowCount);
  const nextLayout = [];
  for (let row = 0; row < rowCount; row++) {
    const lane = document.createElement('div');
    lane.className = 'saver-row';
    const track = document.createElement('div');
    track.className = 'saver-track';
    const rowBooks = selection.slice(row * perRow, (row + 1) * perRow);
    nextLayout.push(rowBooks.map(book => book.id));
    let firstSet;
    for (let copy = 0; copy < 2; copy++) {
      const set = document.createElement('div');
      set.className = 'saver-set';
      if (!copy) firstSet = set;
      for (const book of rowBooks) {
        const tile = document.createElement('div');
        tile.className = 'saver-tile';
        tile.dataset.flowBook = book.id;
        tile.dataset.flowTitle = book.title;
        tile.setAttribute('aria-label', coverLabel(book.title));
        const img = document.createElement('img');
        img.src = book.cover;
        img.alt = '';
        img.loading = 'eager';
        img.draggable = false;
        tile.append(img);
        const restart = document.createElement('span');
        restart.className = 'flow-restart';
        restart.textContent = '↺';
        restart.title = t('restart');
        restart.setAttribute('aria-label', t('restartStory', {title: book.title}));
        restart.hidden = true;
        tile.append(restart);
        set.append(tile);
      }
      track.append(set);
    }
    lane.append(track);
    saverRows.append(lane);
    const state = {
      element: lane, track, set: firstSet, width: 0,
      offset: 0, direction: row % 2 ? -1 : 1,
      speed: [22, 19, 17][row], dragging: false, resumeAt: 0, momentum: 0,
      locked: false, focusedId: null, focusAnimation: null, bookIds: new Set(rowBooks.map(book => book.id))
    };
    flowLanes.push(state);
    setupFlowGestures(state);
  }
  flowLayoutIds = nextLayout;
  refreshFlowPlayback();
  requestAnimationFrame(() => {
    for (const lane of flowLanes) {
      measureFlowLane(lane);
      lane.offset = lane.width ? Math.random() * lane.width : 0;
      wrapFlowOffset(lane);
    }
    if (currentView === 'coverflow' && !coverSaver.hidden) focusFlowActiveCover(true);
    startFlowMotion();
  });
  return true;
}
$('saver-start').textContent = '🎨 ' + t('coverflowView');
$('saver-start').addEventListener('click', () => setView(currentView === 'classic' ? 'coverflow' : 'classic'));
// Die gespeicherte Ansicht nur beim ersten erfolgreichen Laden wiederherstellen.
// Bei spaeteren Bibliotheksaktualisierungen bleibt die aktuelle Auswahl erhalten.
let savedViewRestored = false;
function restoreSavedViewOnce() {
  if (savedViewRestored || !books.length || sleepBlackout || starScreenVisible) return;
  savedViewRestored = true;
  try {
    if (localStorage.getItem(VIEW_KEY) === 'coverflow') setView('coverflow');
  } catch (e) { /* Storage optional */ }
}

function canStartSleepTimer() {
  return !!session && !audio.paused && !audio.ended && !loadingId;
}
function remainingBookMs() {
  const duration = Number(session?.duration);
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.max(0, (duration - position()) * 1000);
}
function remainingSleepMs() {
  if (!sleepEndAt) return 0;
  return sleepTimerMode === 'book' ? remainingBookMs() : Math.max(0, sleepEndAt - Date.now());
}
function setSleepShade(opacity, blackedOut = false) {
  sleepBlackout = blackedOut;
  if (blackedOut) stopFlowMotion();
  else startFlowMotion();
  try {
    if (blackedOut) sessionStorage.setItem(SLEEP_BLACKOUT_KEY, '1');
    else sessionStorage.removeItem(SLEEP_BLACKOUT_KEY);
  } catch (e) { /* Kiosk kann Web-Storage sperren. */ }
  sleepShade.style.opacity = String(Math.max(0, Math.min(1, opacity)));
  sleepShade.classList.toggle('sleep-blackout', blackedOut);
}
function restorePlayerVolume() {
  setPlayerVolume(1);
  if (sleepBlackout) return;
  setSleepShade(0);
  // Jede Interaktion waehrend der letzten fuenf Minuten unterbricht das Fading,
  // laesst aber den Countdown weiterlaufen.
  if (sleepEndAt && remainingSleepMs() <= FADE_MS) sleepFadeDisabled = true;
}
function wakeSleepScreen() {
  if (sleepBlackout) suppressWakeClickUntil = Date.now() + 900;
  setSleepShade(0);
  setPlayerVolume(1);
  if (sleepEndAt) sleepFadeDisabled = true;
}
function sleepTimeLabel(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
function refreshSleepUi() {
  const remaining = remainingSleepMs();
  const active = sleepEndAt > 0;
  sleepOpen.classList.toggle('timer-active', active);
  if (document.body.classList.toggle('timer-running', active) !== timerWasRunning) { timerWasRunning = active; scheduleFades(); }
  sleepOpen.textContent = active ? '🌙 ' + sleepTimeLabel(remaining) : '🌙';
  sleepOpen.setAttribute('aria-label', active ? t('sleepRemaining', {time: sleepTimeLabel(remaining)}) : t('sleepSettings'));
  sleepStatus.textContent = active ? t('timerActive', {time: sleepTimeLabel(remaining)}) : t(canStartSleepTimer() ? 'timerInactive' : 'timerNeedsStory');
  sleepCancel.hidden = !active;
  sleepNight.textContent = t(nightMode ? 'nightOff' : 'nightOn');
  sleepNight.setAttribute('aria-pressed', String(nightMode));
  const enabled = canStartSleepTimer();
  const bookMs = remainingBookMs();
  // Nur Timer anbieten, die vor dem Ende des Hoerspiels ablaufen koennen.
  // Grundlage ist dieselbe Gesamtposition wie beim Fortschrittsring.
  sleepDialog.querySelectorAll('[data-sleep-minutes]').forEach(button => {
    const timerMs = Number(button.dataset.sleepMinutes) * 60000;
    button.disabled = !enabled || !Number.isFinite(timerMs) || bookMs < timerMs;
  });
  sleepUntilEnd.disabled = !enabled || bookMs <= 0;
  sleepUntilEnd.textContent = bookMs > 0 ? t('storyEndMinutes', {minutes: Math.ceil(bookMs / 60000)}) : t('storyEnd');
}
function stopSleepTimer() {
  if (sleepEndAt) debugEvent("sleep-stop");
  sleepEndAt = 0;
  sleepTimerMode = 'clock';
  sleepBookId = null;
  sleepFadeDisabled = false;
  setPlayerVolume(1);
  setSleepShade(0);
  if (starScreenVisible && !starScreenKept) hideStarScreen();
  refreshSleepUi();
}
function startSleepTimer(milliseconds, mode = 'clock') {
  if (!canStartSleepTimer() || !Number.isFinite(milliseconds) || milliseconds <= 0) {
    refreshSleepUi();
    return;
  }
  debugEvent("sleep-start", {ms:Math.round(milliseconds)});
  sleepTimerMode = mode;
  sleepBookId = mode === 'book' ? activeId : null;
  sleepEndAt = Date.now() + milliseconds; // Aktiv-Markierung, nur bei Uhrzeit-Timern massgeblich
  sleepFadeDisabled = false;
  setPlayerVolume(1);
  setSleepShade(0);
  nightMode = true;
  document.body.classList.add('night-mode');
  document.documentElement.classList.add('night-mode');
  sleepDialog.hidden = true;
  noteSaverActivity();
  refreshSleepUi();
  sleepTick();
}
function setNightMode(enabled) {
  nightMode = enabled;
  document.body.classList.toggle('night-mode', enabled);
  document.documentElement.classList.toggle('night-mode', enabled);
  if (!enabled) {
    hideStarScreen();
    // Beim Verlassen des Nachtmodus kein heimliches erneutes Fading.
    setPlayerVolume(1);
    setSleepShade(0);
    if (sleepEndAt) sleepFadeDisabled = true;
  }
  refreshSleepUi();
}
function finishSleepTimer() {
  // Natuerliches Hoerspielende und Countdown-Ende muessen dieselbe
  // Schlafansicht behalten. Die Pause darf keinen manuellen Stopp ausloesen.
  if (!sleepEndAt) return;
  debugEvent("sleep-end");
  const keepBlack = sleepBlackout || sleepScreenEnd === 'off';
  sleepTimerExpiring = true;
  sleepEndAt = 0;
  sleepTimerMode = 'clock';
  sleepBookId = null;
  sleepFadeDisabled = false;
  if (!audio.paused) audio.pause();
  sleepTimerExpiring = false;
  setPlayerVolume(1);
  if (keepBlack) {
    // Erst die schwarze Ebene aktivieren, dann den Sternenhimmel entfernen.
    // Sonst blitzen beim Timerende die Cover kurz durch.
    setSleepShade(1, true);
    hideStarScreen();
  } else {
    // Den Sternenhimmel vor dem Freigeben der Schlafebene auf volle
    // Deckkraft setzen. Die normale 2,5-s-Einblendung wuerde die Cover
    // beim Timerende voruebergehend wieder sichtbar machen.
    showStarScreen();
    clearTimeout(starRevealTimer);
    starSky.classList.add('star-established');
    starScreenKept = true;
    setSleepShade(0);
  }
  refreshSleepUi();
}
function sleepTick() {
  if (!sleepEndAt) return;
  const remaining = remainingSleepMs();
  if (sleepTimerMode === 'book' && sleepBookId !== activeId) { stopSleepTimer(); return; }
  if (audio.ended && session && trackIndex === session.tracks.length - 1) { finishSleepTimer(); return; }
  if (audio.paused && !switchingTrack && !atTrackBoundary()) { stopSleepTimer(); return; }
  if (remaining <= 0) {
    // Bei Kapitel-Timern ist nur das Gesamtende relevant.
    if (sleepTimerMode !== 'book' || (session && trackIndex === session.tracks.length - 1)) finishSleepTimer();
    return;
  }
  if (!sleepFadeDisabled && remaining <= FADE_MS) {
    const t = Math.max(0, Math.min(1, remaining / FADE_MS));
    // Smoothstep: weicher Einstieg und weiches Ende statt harter linearer Rampe.
    const fade = t * t * (3 - 2 * t);
    setPlayerVolume(fade);
    // Nur bei SLEEP_SCREEN_END=off wird der Bildschirm in den letzten
    // fuenf Minuten zusammen mit der Lautstaerke sanft abgedunkelt.
    // Bei keep bleiben Sterne und Hintergrund unveraendert hell.
    if (!sleepBlackout) setSleepShade(sleepScreenEnd === 'off' ? 1 - fade : 0);
  } else {
    setPlayerVolume(1);
    if (!sleepBlackout) setSleepShade(0);
  }
  refreshSleepUi();
}
sleepOpen.addEventListener('click', () => { sleepDialog.hidden = false; refreshSleepUi(); });
$('sleep-close').addEventListener('click', () => { sleepDialog.hidden = true; });
sleepDialog.addEventListener('click', event => { if (event.target === sleepDialog) sleepDialog.hidden = true; });
sleepDialog.querySelectorAll('[data-sleep-minutes]').forEach(button => {
  button.addEventListener('click', () => startSleepTimer(Number(button.dataset.sleepMinutes) * 60000));
});
sleepUntilEnd.addEventListener('click', () => startSleepTimer(remainingBookMs(), 'book'));
sleepCancel.addEventListener('click', stopSleepTimer);
sleepNight.addEventListener('click', () => setNightMode(!nightMode));
sleepDisplayOff.addEventListener('click', () => {
  sleepDialog.hidden = true;
  hideStarScreen();
  setSleepShade(1, true);
});
// Beim Aufwecken die erste Beruehrung abfangen, nicht an ein Cover weitergeben.
sleepShade.addEventListener('touchstart', event => {
  if (!sleepBlackout) return;
  event.preventDefault();
  event.stopPropagation();
  wakeSleepScreen();
}, { passive: false });
sleepShade.addEventListener('mousedown', event => {
  if (!sleepBlackout) return;
  event.preventDefault();
  event.stopPropagation();
  wakeSleepScreen();
});
sleepShade.addEventListener('click', event => {
  event.preventDefault();
  event.stopPropagation();
  if (sleepBlackout) wakeSleepScreen();
});
document.addEventListener('click', event => {
  if (Date.now() < suppressWakeClickUntil) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);
document.addEventListener('touchstart', () => {
  if (!sleepBlackout) restorePlayerVolume();
}, { passive: true });
document.addEventListener('mousedown', () => {
  if (!sleepBlackout) restorePlayerVolume();
});
// Ein Kiosk-Browser kann die Seite beim Medienende neu laden. Die fertige
// Schlafansicht ueberlebt einen Reload innerhalb desselben Browser-Tabs.
try {
  if (sessionStorage.getItem(SLEEP_BLACKOUT_KEY) === '1') {
    nightMode = true;
    document.body.classList.add('night-mode');
  document.documentElement.classList.add('night-mode');
    setSleepShade(1, true);
  }
} catch (e) { /* Kein Storage: normale Bedienung bleibt moeglich. */ }
setInterval(() => {
  // Auch ohne aktiven Timer muss das geoeffnete Menue die verbleibende
  // Hoerspielzeit und die Verfuegbarkeit der Timerbuttons aktualisieren.
  if (sleepEndAt) {
    sleepTick(); // Aktualisiert die Anzeige bereits selbst.
  } else if (!sleepDialog.hidden) {
    refreshSleepUi();
  }
}, 1000);
refreshSleepUi();
