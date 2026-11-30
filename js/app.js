import { CAMPAIGN, firebaseConfig } from './config.js';
import { renderMarkdown, esc, htmlToMarkdown } from './markdown.js';
import { COIN_CP, EXCHANGE_FEE_CP, BOXES, ITEM_SIZES, formatCp, exchangeQuote, writQuote, newAccount, newBox, boxUsed, boxFits, settle, payArrears, daysUntilInterest, MONTH_MS } from './gec-data.js';
import { EDGES, edgeById, GAMING_LIMITS, MIN_BET, GAMES, gameById, betOf, multiplier, play, resolveBet, today, PLEASURE_LEVELS, levelById, PLEASURE_SERVICES, visit, CURE } from './gaming-data.js';
import { generateNpc, rollPart, PEOPLES, AFFILIATIONS, GENDERS, AGES, WEALTH, ATTITUDES, affiliationById, OCCUPATIONS } from './npc-data.js';
import { SHOP_TYPES, SIZES, sizeById, generateShop, generateStock, setCustomItems, renownTerms, formatPrice, nicePrice, shopWeek, HAGGLE, haggleResult, rng, REPAIR_TYPES, REPAIR_RARITIES, repairQuote, FESTIVALS, festivalStock, sellRate, catalogValue, sellRenown, SELL_LIMIT, SELL_WEEKLY, TRADE_LABEL, tradeCategory, regionProfile, regionMult } from './shop-data.js';
import { generateLoot, rerollLine, SETTINGS, MODES, SRD_MAGIC, RARITIES, coinValue } from './loot-data.js';
import * as CAL from './calendar-data.js';
import * as BK from './backup.js';
import * as CD from './combat-data.js';
import * as BD from './bestiary-data.js';
import * as HD from './handouts-data.js';
import * as BT from './battle-data.js';
import { ledgerLine, normalizeCoins, cpOf, coinsOf, receive as receiveCoins, pay as payCoins, takeCoins as takeFromPurse, addCoins as addPurse, splitEvenly, gpToCp, heldBy, LEDGER_KINDS } from './backpack-data.js';

// ─── helpers ────────────────────────────────────────────────────────
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const roman = (i) => ROMAN[i] || String(i + 1);
const safeImg = (u) => (u && /^(https?:|data:image\/|\.?\/?[\w-]+\/|[\w-]+\.(png|jpe?g|webp|gif|svg)$)/i.test(u) ? u : '');

function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  const units = [[60, 'minute'], [3600, 'hour'], [86400, 'day'], [604800, 'week'], [2629800, 'month'], [31557600, 'year']];
  let [div, name] = units[0];
  for (const u of units) if (s >= u[0]) [div, name] = u;
  const n = Math.floor(s / div);
  return `${n} ${name}${n > 1 ? 's' : ''} ago`;
}

// ─── pin kinds ──────────────────────────────────────────────────────
const KINDS = {
  city: { label: 'City', color: '#8e2b20', icon: '<path d="M3 21V10l3 1.5V7l3 1.5V4h6v4.5L18 7v4.5l3-1.5v11h-7v-4a2 2 0 0 0-4 0v4z"/>' },
  town: { label: 'Town', color: '#7a4a1c', icon: '<path d="M12 3l9 8h-2.5v10h-5v-6h-3v6h-5V11H3z"/>' },
  tavern: { label: 'Tavern & Inn', color: '#9a5b1e', icon: '<path d="M5 5h10v3h2.5A2.5 2.5 0 0 1 20 10.5v4a2.5 2.5 0 0 1-2.5 2.5H15v2a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 10v5h2.2v-5z" fill-rule="evenodd"/>' },
  temple: { label: 'Temple', color: '#4b5f86', icon: '<path d="M12 2l10 5v2H2V7zM4 10h3v8H4zM10.5 10h3v8h-3zM17 10h3v8h-3zM2 19h20v3H2z"/>' },
  dungeon: { label: 'Dungeon', color: '#2f2a3d', icon: '<path fill-rule="evenodd" d="M12 2.5c-4.7 0-8.5 3.4-8.5 8 0 2.7 1.3 4.8 3.3 6v3.2c0 .7.6 1.3 1.3 1.3h7.8c.7 0 1.3-.6 1.3-1.3v-3.2c2-1.2 3.3-3.3 3.3-6 0-4.6-3.8-8-8.5-8zM8.6 14.2a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zm6.8 0a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4z"/>' },
  ruin: { label: 'Ruin', color: '#5b5f63', icon: '<path d="M3 20h18v2H3zM4 8h4v11H4zM10 11h4v8h-4zM16 5h4v14h-4zM3 7l3-2 3 2zM15 4l2.5-1.8L21 4.5z"/>' },
  nature: { label: 'Wilds', color: '#3f5b2c', icon: '<path d="M12 2l5.5 7.5H15l4.5 6.5h-6v6h-3v-6h-6L9 9.5H6.5z"/>' },
  danger: { label: 'Danger', color: '#b5451b', icon: '<path d="M12 2c.8 3.6 5.5 5.7 5.5 11a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.6 2.7-6.3.5 1.8 1.4 2.9 2.6 3.3-.6-2.7-.4-5.3.2-8z"/>' },
  quest: { label: 'Quest', color: '#b8862b', icon: '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8z"/>' },
  camp: { label: 'Camp & Hideout', color: '#6b4f2a', icon: '<path d="M12 3L2 21h7.5L12 15l2.5 6H22z"/>' },
  place: { label: 'Landmark', color: '#6d3b4f', icon: '<circle cx="12" cy="12" r="5.5"/>' },
  shop: { label: 'Shop', color: '#8a5d14', icon: '<path d="M9 3h6l-1.5 3h-3zM6.5 7.5h11c2 2.4 3 5 3 7.8C20.5 19 17 21 12 21s-8.5-2-8.5-5.7c0-2.8 1-5.4 3-7.8zM12 10v8M14.3 11.6c-.6-.6-1.4-.9-2.3-.9-1.3 0-2.3.7-2.3 1.7 0 2.3 4.6 1.2 4.6 3.4 0 1-1 1.7-2.3 1.7-1 0-1.9-.4-2.5-1" fill-rule="evenodd"/>' },
};
const kindOf = (p) => KINDS[p.kind] || KINDS.place;
const glyph = (k, size = 16) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="fill:${k.color}" aria-hidden="true">${k.icon}</svg>`;

// ─── state ──────────────────────────────────────────────────────────
const S = {
  store: null,
  pages: [], pins: [], notes: [], secrets: {}, people: [], peopleQuery: '', pendingPerson: null,
  renown: [], renownLog: [], renownTiers: null, festivals: {}, sales: [], accounts: [], journal: [], scribes: [],
  shops: [], purchases: [], haggles: [], players: [], placeShop: null,
  loot: [], lootTruth: {}, lootLog: [], partyCoins: { cp: 0, sp: 0, gp: 0, pp: 0 }, caches: [], magicItems: [], magicPublic: [], customItems: [],
  backpacks: [], backpackLog: [], backpackCfg: {}, roster: [],
  calendar: null, holidays: [], calendarLog: [], reminders: [],
  enemies: [], combat: CD.newCombat(), encounters: [], turnOrder: null, initAsk: null, initiative: [], handouts: [], reveals: [], battleMaps: [], table: null,
  pageId: null, pinId: null,
  panel: null,            // {type:'pin'|'about'|'editPin'|'editPage', id?, draft?}
  edit: false, pingMode: false, torch: false,
  map: null, overlay: null, markers: new Map(), ghost: null,
  imgSize: null, renderedImage: null, fitZoom: 0,
  turning: false, dropAnim: false,
  pendingPin: null, pendingPage: null, pendingPing: null, lastPing: 0,
};

const pageById = (id) => S.pages.find((p) => p.id === id);
const pinById = (id) => S.pins.find((p) => p.id === id);
const currentPage = () => pageById(S.pageId);
const pinsOn = (pageId) => S.pins.filter((p) => p.pageId === pageId);
const notesFor = (type, id) => S.notes.filter((n) => n.targetType === type && n.targetId === id)
  .sort((a, b) => a.createdAt - b.createdAt);
const myName = () => lsGet('atlas-name') || S.store?.displayName || '';
const isDM = () => !!S.store?.isDM;

function resolveLink(name) {
  const n = name.toLowerCase();
  const pin = S.pins.find((p) => p.title.toLowerCase() === n && pageById(p.pageId));
  if (pin) return { kind: 'pin', id: pin.id };
  const page = S.pages.find((p) => p.title.toLowerCase() === n);
  if (page) return { kind: 'page', id: page.id };
  const person = S.people.find((p) => p.name.toLowerCase() === n);
  return person ? { kind: 'person', id: person.id } : null;
}
const md = (text) => renderMarkdown(text, resolveLink);

// ─── boot ───────────────────────────────────────────────────────────
async function boot() {
  $('#atlasTitle').textContent = CAMPAIGN.title;
  document.title = CAMPAIGN.title;
  startEmbers();

  const configured = firebaseConfig.apiKey && !/^PASTE/.test(firebaseConfig.apiKey);
  try {
    if (configured) {
      const { FirebaseStore } = await import('./store-firebase.js');
      S.store = new FirebaseStore();
    } else {
      const { LocalStore } = await import('./store-local.js');
      S.store = new LocalStore();
    }
    await S.store.init();
  } catch (e) {
    console.error(e);
    $('#mapStatus').textContent = 'Could not open the atlas: ' + (e.message || e);
    $('#mapStatus').classList.add('show');
    return;
  }

  if (S.store.needsSignIn) { showGate(); return; }

  document.body.classList.toggle('is-dm', isDM());
  if (S.store.mode === 'local') $('#demoRibbon').hidden = false;
  updateFestBar();
  setupChrome();
  setupMap();
  S.store.subscribe({ pages: onPages, pins: onPins, notes: onNotes, secrets: onSecrets, people: onPeople, renown: onRenown, renownLog: onRenownLog, renownTiers: onRenownTiers, festivals: onFestivals, sales: onSales, accounts: onAccounts, journal: onJournal, scribes: onScribes, shops: onShops, purchases: onPurchases, haggles: onHaggles, players: onPlayers,
    loot: onLoot, lootTruth: onLootTruth,
    lootLog: (list) => { S.lootLog = list; refreshLootViews(); },
    partyCoins: (c) => { S.partyCoins = c; refreshLootViews(); },
    caches: (list) => { S.caches = list; refreshLootViews(); },
    magicItems: (list) => { S.magicItems = list; if (S.panel?.type === 'magicLib') renderPanel(); },
    magicPublic: (list) => { S.magicPublic = list; if (S.panel?.type === 'shop') renderPanel(); },
    customItems: (list) => { S.customItems = list; setCustomItems(list); if (['shop', 'itemLib'].includes(S.panel?.type)) renderPanel(); },
    backpacks: onBackpacks, backpackLog: onBackpackLog, backpackCfg: onBackpackCfg, roster: (list) => { S.roster = list; },
    calendar: onCalendar, holidays: onHolidays, calendarLog: onCalendarLog, reminders: onReminders,
    enemies: onEnemies, combat: onCombat, encounters: onEncounters, turnorder: onTurnOrder, turnask: onTurnAsk, initiative: onInitiative, handouts: onHandouts, reveals: onReveals, battlemaps: onBattleMaps, tabletop: onTable,
    ping: onPing, error: onError });
  startCalendarClock();
  nudgeBackup();
  // the combat tracker comes back as it was left, and on its own in a window of its own when asked for (?tracker)
  if (isDM() && trackerMode()) document.body.classList.add('tracker-mode');
  if (isDM() && !tableMode() && (trackerMode() || lsGet(CB_OPEN_KEY) === '1')) openCombat();
  if (tableMode()) { document.body.classList.add('table-mode'); renderBattle(); }
  if (isDM()) setupCombatKeys();
  // every player has a backpack from their first visit, so the DM can see who is in the party
  if (!isDM()) S.store.ensureBackpack(myName()).catch((e) => console.warn('Could not set up the backpack:', e));
}

// Full-screen welcome: sign in with Google, or (when the party list is on) a polite refusal.
function showGate(refused) {
  const gate = $('#gate');
  gate.hidden = false;
  $('#gateTitle').textContent = CAMPAIGN.title;
  const msg = $('#gateMsg'), btn = $('#gateBtn');
  if (refused) {
    msg.textContent = `${S.store.email} isn't on this campaign's party list. Ask your DM to add you, or sign in with a different Google account.`;
    btn.textContent = 'Use a different account';
    btn.onclick = () => S.store.signOut();
  } else {
    msg.textContent = CAMPAIGN.tagline + '. Sign in with your Google account to open the atlas.';
    btn.textContent = 'Sign in with Google';
    btn.onclick = () => S.store.signIn().catch((e) => {
      if (e.code !== 'auth/popup-closed-by-user') msg.textContent = 'Sign-in failed: ' + e.message;
    });
  }
}

let refusedShown = false;
function onError(e) {
  console.error(e);
  if (e.code === 'permission-denied' && !isDM() && !S.pages.length && !refusedShown) {
    refusedShown = true;
    showGate(true);
    return;
  }
  toast(e.code === 'permission-denied'
    ? 'The atlas refused that request. Check firestore.rules and the DM email list.'
    : 'Connection trouble: ' + (e.message || e));
}

// ─── data arrival ───────────────────────────────────────────────────
// Pages form a tree through their `parent` field. S.pages holds them depth-first
// (each page followed by its sub-maps), which is also the page-turning order.
// Each page gets `_depth` and `_parent` (the parent actually used: '' at the top level).
function orderPages(list) {
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0);
  const ids = new Set(list.map((p) => p.id));
  const kids = new Map();
  for (const p of list) {
    const par = p.parent && p.parent !== p.id && ids.has(p.parent) ? p.parent : '';
    if (!kids.has(par)) kids.set(par, []);
    kids.get(par).push(p);
  }
  const out = [], seen = new Set();
  const walk = (par, depth) => {
    for (const p of (kids.get(par) || []).sort(byOrder)) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      Object.assign(p, { _depth: depth, _parent: par });
      out.push(p);
      walk(p.id, depth + 1);
    }
  };
  walk('', 0);
  // pages stuck in a parent loop are never reached from the top: list them at the top level
  for (const p of [...list].sort(byOrder)) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    Object.assign(p, { _depth: 0, _parent: '' });
    out.push(p);
    walk(p.id, 1);
  }
  return out;
}

const childrenOf = (id) => S.pages.filter((p) => p._parent === id);
function ancestorsOf(id) {
  const out = [];
  for (let p = pageById(id); p?._parent; p = pageById(p._parent)) out.push(p._parent);
  return out;
}
const descendantsOf = (id) => S.pages.filter((p) => ancestorsOf(p.id).includes(id)).map((p) => p.id);

function onPages(list) {
  S.pages = orderPages(list);
  renderTOC();
  if (S.pendingPage && pageById(S.pendingPage)) {
    const id = S.pendingPage; S.pendingPage = null;
    goToPage(id, { instant: !S.pageId });
    return;
  }
  if (!S.pageId || !currentPage()) {
    const hash = parseHash();
    const start = pageById(hash.p) ? hash.p : S.pages[0]?.id;
    if (hash.pin) S.pendingPin = hash.pin;
    if (hash.person) S.pendingPerson = hash.person;
    if (start) goToPage(start, { instant: true });
    else renderEmptyAtlas();
    return;
  }
  renderPageChrome();
  const page = currentPage();
  if (page.type === 'map') { if (page.image !== S.renderedImage) loadMap(page); }
  else if (S.panel?.type !== 'editPage') renderDoc(page);
  if (S.panel?.type === 'about') renderPanel();
}

function onPins(list) {
  S.pins = list;
  renderMarkers();
  if (S.pendingPin && pinById(S.pendingPin)?.pageId === S.pageId && S.imgSize) {
    const id = S.pendingPin; S.pendingPin = null; openPin(id, { fly: true });
  }
  if (S.panel?.type === 'pin') {
    if (!pinById(S.panel.id) && !S.panel.saving) closePanel(); else renderPanel();
  }
  const page = currentPage();
  if (page?.type === 'doc' && S.panel?.type !== 'editPage') renderDoc(page); // wiki links may now resolve
}

// Renown changes refresh whichever panel shows it (not the tier editor, so edits aren't lost).
function refreshRenownViews() {
  if (['renown', 'renownDetail', 'about', 'people'].includes(S.panel?.type)) renderPanel();
}
function onRenown(list) { S.renown = list; refreshRenownViews(); if (['shop', 'shopGen'].includes(S.panel?.type)) renderPanel(); }
function onShops(list) {
  S.shops = list;
  if (['shop', 'market', 'pin', 'about'].includes(S.panel?.type)) renderPanel();
}
function onPurchases(list) { S.purchases = list; if (['shop', 'market'].includes(S.panel?.type)) renderPanel(); }
function onJournal(list) { S.journal = list; if (S.panel?.type === 'journal') renderPanel(); }
function onScribes(list) { S.scribes = (list || []).map((e) => String(e).toLowerCase()); if (S.panel?.type === 'journal') renderPanel(); }
function onAccounts(list) { S.accounts = list; if (['shop', 'inventory'].includes(S.panel?.type)) renderPanel(); }
function onSales(list) { S.sales = list; if (['shop', 'market', 'sell'].includes(S.panel?.type)) renderPanel(); }
function onHaggles(list) { S.haggles = list; if (['shop', 'market'].includes(S.panel?.type)) renderPanel(); }
function onPlayers(list) { S.players = list; if (S.panel?.type === 'market') renderPanel(); }
function onRenownLog(list) { S.renownLog = list; if (S.panel?.type === 'renownDetail') renderPanel(); }
function onRenownTiers(tiers) { S.renownTiers = tiers; refreshRenownViews(); }

// Festivals the DM has switched on (Market → Festivals). They add specials to shop stock for a while.
const activeFestivals = () => { const auto = calFestivals(); return Object.keys(FESTIVALS).filter((id) => S.festivals?.[id] || auto.includes(id)); };
function onFestivals(f) {
  S.festivals = f || {};
  updateFestBar();
  if (['shop', 'market'].includes(S.panel?.type)) renderPanel();
}
function updateFestBar() {
  const bar = $('#festBar');
  if (!bar) return;
  const names = [...activeFestivals().map((id) => FESTIVALS[id].label), ...calHolidaysToday().map((x) => x.name)];
  bar.hidden = !names.length;
  bar.textContent = names.map((n) => `\u2726 ${n}`).join('  \u00b7  ');
  bar.onclick = () => openMarket('shops');
}
const festivalNotes = () => activeFestivals().map((id) => h('p', { class: 'fest-note' }, h('strong', { text: `\u2726 ${FESTIVALS[id].label}` }), FESTIVALS[id].blurb));
// The town's market for trade goods: what's cheap here and what it will pay well for.
// The settlement a place belongs to, so a district pin on a city's map, a pin that opens that city's map, and the
// city's own page all count as the same town; inns inside it do too. A pin on a dukedom's own map with no map of
// its own is a town in itself. (Dukedoms are the top level, and cities and towns sit under them.)
const WORLD_MAPS = ['sollara-political', 'sollara'];
function settlementOf(ref) {
  const r = String(ref || '');
  let pageId = null, pin = null;
  if (r.startsWith('pin:')) { pin = pinById(r.slice(4)); if (pin) pageId = pin.linkPage && pageById(pin.linkPage) ? pin.linkPage : pin.pageId; }
  else if (r.startsWith('page:')) pageId = r.slice(5);
  const page = pageId && pageById(pageId);
  if (!page) return { key: r || 'somewhere', label: placeOf(r)?.label || r || 'somewhere' };
  const chain = [...ancestorsOf(pageId).reverse(), pageId];  // root first: dukedom, city, building (the world maps are not a place to live)
  while (chain.length > 1 && WORLD_MAPS.includes(chain[0])) chain.shift();
  if (pin && !pin.linkPage && chain.length <= 1) return { key: `pin:${pin.id}`, label: pin.title };
  const home = pageById(chain[1] || chain[0]);
  return { key: `page:${home.id}`, label: home.title };
}
const placeKeyOf = (shop) => settlementOf(shop.location).label;
function marketNote(shop) {
  const pr = regionProfile(placeKeyOf(shop));
  const list = (cats) => cats.map((c) => TRADE_LABEL[c]).join(', ');
  if (!pr.cheap.length && !pr.dear.length) return null;
  return h('p', { class: 'market-note' }, 'In this market: ',
    pr.cheap.length ? h('span', {}, h('b', { text: 'cheap' }), ` ${list(pr.cheap)}`) : null,
    pr.cheap.length && pr.dear.length ? '; ' : null,
    pr.dear.length ? h('span', {}, h('b', { text: 'dear' }), ` ${list(pr.dear)}`) : null, '.');
}
function festivalControls() {
  return h('div', { class: 'festivals' }, h('strong', { text: 'Festivals' }),
    ...Object.entries(FESTIVALS).map(([id, f]) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: !!S.festivals?.[id], onchange: (e) => S.store.saveFestivals({ ...S.festivals, [id]: e.target.checked }).catch((err) => toast('Could not change it: ' + err.message)) }),
      ` ${f.label}`)));
}

function onSecrets(list) {
  S.secrets = Object.fromEntries(list.map((s) => [s.id, s.text]));
  if (['pin', 'about', 'person', 'renownDetail'].includes(S.panel?.type)) renderPanel();
  const page = currentPage();
  if (page?.type === 'doc' && S.panel?.type !== 'editPage') renderDoc(page);
}

// The DM's private box on a pin or page. Only rendered for the DM, and only the DM ever receives the text.
function secretBox(id) {
  const text = isDM() && S.secrets[id];
  return text ? h('aside', { class: 'secret' }, h('h4', { text: 'DM only' }), h('div', { class: 'prose', html: md(text) })) : null;
}

function secretField(id) {
  const ta = h('textarea', { name: 'secret', rows: 5, placeholder: "Plots, true motives, what players don't know yet…" });
  ta.value = (id && S.secrets[id]) || '';
  return field('DM secrets (players never receive this)', ta);
}

async function saveSecret(id, fd) {
  const text = fd.get('secret') || '';
  if ((S.secrets[id] || '') !== text) await S.store.saveSecret(id, text);
}

function onNotes(list) {
  S.notes = list;
  $$('.notes[data-target]').forEach(fillNotes);
  renderMarkers();
}

// ─── table of contents ──────────────────────────────────────────────
// Which branches the reader has opened (remembered per browser). Turning to a page
// opens the branch holding it.
const tocOpen = new Set((() => { try { return JSON.parse(lsGet('atlas-toc-open')) || []; } catch { return []; } })());
function toggleBranch(id) {
  tocOpen.has(id) ? tocOpen.delete(id) : tocOpen.add(id);
  lsSet('atlas-toc-open', JSON.stringify([...tocOpen]));
  renderTOC();
}

function renderTOC() {
  const ol = $('#tocList');
  ol.replaceChildren();
  const isOpen = (id) => tocOpen.has(id);
  let hideBelow = Infinity; // depth under a closed branch
  S.pages.forEach((p, i) => {
    if (p._depth > hideBelow) return;
    hideBelow = Infinity;
    const kids = childrenOf(p.id);
    const open = kids.length && isOpen(p.id);
    if (kids.length && !open) hideBelow = p._depth;

    const sibs = childrenOf(p._parent);
    const si = sibs.indexOf(p);
    const thumb = p.type === 'map' && safeImg(p.image)
      ? h('img', { src: p.image, alt: '', loading: 'lazy' })
      : h('span', { class: 'toc-doc', html: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></svg>' });
    const toggle = kids.length
      ? h('button', {
        class: `toc-toggle${open ? ' open' : ''}`, 'aria-expanded': open ? 'true' : 'false',
        title: `${open ? 'Hide' : 'Show'} ${kids.length} map${kids.length > 1 ? 's' : ''} inside`,
        'aria-label': `${open ? 'Collapse' : 'Expand'} ${p.title}`, onclick: () => toggleBranch(p.id),
        html: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
      })
      : h('span', { class: 'toc-toggle none' });
    const li = h('li', {
      class: `toc-item${p.id === S.pageId ? ' current' : ''}${p.hidden ? ' hidden-page' : ''}${p._depth ? ' nested' : ''}`,
      style: `--depth:${p._depth}`, 'data-id': p.id,
    },
      toggle,
      h('button', { class: 'toc-link', onclick: () => { closeTOC(); goToPage(p.id); } },
        h('span', { class: 'toc-num', text: roman(i) }),
        h('span', { class: 'toc-thumb' }, thumb),
        h('span', { class: 'toc-text' },
          h('strong', { text: p.title }),
          h('small', { text: (p.hidden ? 'Hidden · ' : '') + (kids.length && !open ? `${kids.length} inside · ` : '') + (p.subtitle || (p.type === 'map' ? 'Map' : 'Document')) }))),
      isDM() ? h('span', { class: 'toc-order' },
        h('button', { title: 'Move up', 'aria-label': 'Move up', disabled: si <= 0, onclick: () => moveSibling(p, -1), text: '▲' }),
        h('button', { title: 'Move down', 'aria-label': 'Move down', disabled: si >= sibs.length - 1, onclick: () => moveSibling(p, 1), text: '▼' })) : null);
    ol.append(li);
  });
}

// ▲/▼ move a page among the pages that share its parent (its sub-maps come along).
async function moveSibling(p, delta) {
  const sibs = childrenOf(p._parent);
  const i = sibs.indexOf(p), j = i + delta;
  if (i < 0 || j < 0 || j >= sibs.length) return;
  [sibs[i], sibs[j]] = [sibs[j], sibs[i]];
  await Promise.all(sibs.map((s, k) => (s.order === k ? null : S.store.savePage({ order: k }, s.id))));
}

function openTOC() { document.body.classList.add('toc-open'); }
function closeTOC() { document.body.classList.remove('toc-open'); }

// ─── page navigation ────────────────────────────────────────────────
function goToPage(id, { dir, instant } = {}) {
  const page = pageById(id);
  if (!page) return;
  if (id === S.pageId) { renderPage(); return; }
  if (S.turning) return;
  const from = S.pages.findIndex((p) => p.id === S.pageId);
  const to = S.pages.findIndex((p) => p.id === id);
  dir ||= to < from ? 'prev' : 'next';

  // keep a pin that's about to open, and a person opened from a link while the first page loads
  if (S.panel && S.pageId != null && !(S.panel.type === 'pin' && S.pendingPin === S.panel.id)) closePanel(true);
  const swap = () => { S.pageId = id; renderPage(); };
  if (instant || reduced || S.pageId == null) { swap(); return; }

  S.turning = true;
  const pv = $('#pageView');
  pv.classList.add(`turn-out-${dir}`);
  setTimeout(() => {
    pv.classList.remove(`turn-out-${dir}`);
    swap();
    pv.classList.add(`turn-in-${dir}`);
    setTimeout(() => {
      pv.classList.remove(`turn-in-${dir}`);
      S.turning = false;
      S.map?.invalidateSize();
    }, 520);
  }, 360);
}

function step(delta) {
  const i = S.pages.findIndex((p) => p.id === S.pageId);
  const next = S.pages[i + delta];
  if (next) goToPage(next.id, { dir: delta > 0 ? 'next' : 'prev' });
}

function renderPageChrome() {
  const page = currentPage();
  if (!page) return;
  const i = S.pages.indexOf(page);
  const parent = page._parent && pageById(page._parent);
  $('#pageTitle').textContent = (parent ? `${parent.title.replace(/^Dukedom of /, '')} › ` : '') + page.title + (page.hidden ? ' (hidden)' : '');
  $('#folio').textContent = `${roman(i)} of ${roman(S.pages.length - 1)}`;
  $('#prevBtn').disabled = $('#cornerPrev').disabled = i <= 0;
  $('#nextBtn').disabled = $('#cornerNext').disabled = i >= S.pages.length - 1;
  document.body.classList.toggle('on-map', page.type === 'map');
  // open the branch holding this page (the reader can still close it afterwards)
  const path = ancestorsOf(page.id).filter((id) => !tocOpen.has(id));
  if (path.length) { path.forEach((id) => tocOpen.add(id)); lsSet('atlas-toc-open', JSON.stringify([...tocOpen])); }
  renderTOC();
  updateHash();
}

function renderPage() {
  const page = currentPage();
  if (!page) return;
  renderPageChrome();
  const tab = $('#aboutTab');
  tab.hidden = !(page.type === 'map' && page.body?.trim());
  tab.textContent = `About ${page.title.replace(/^Dukedom of /, '')}`;
  if (page.type === 'map') {
    $('#docView').hidden = true;
    $('#mapWrap').hidden = false;
    loadMap(page);
  } else {
    $('#mapWrap').hidden = true;
    $('#docView').hidden = false;
    setPingMode(false);
    renderDoc(page);
    if (S.pendingPin) S.pendingPin = null;
  }
}

function renderEmptyAtlas() {
  $('#mapWrap').hidden = true;
  const doc = $('#docView');
  doc.hidden = false;
  doc.replaceChildren(h('div', { class: 'doc-inner empty' },
    h('h1', { class: 'doc-title', text: 'An empty atlas' }),
    h('p', { text: isDM() ? 'Open the contents menu and add your first map.' : 'The Dungeon Master hasn\'t added any pages yet.' }),
    isDM() ? h('div', { class: 'row', style: 'justify-content:center' },
      S.store.importSeed ? h('button', { class: 'btn', text: 'Import the starter atlas', onclick: importSeed }) : null,
      h('button', { class: 'btn ghost', text: 'Add a blank page', onclick: () => openPageEditor(null) })) : null));
  $('#pageTitle').textContent = '';
  $('#folio').textContent = '';
}

async function importSeed(e) {
  const btn = e.currentTarget;
  btn.disabled = true; btn.textContent = 'Importing…';
  try {
    const { SEED } = await import('./seed.js');
    await S.store.importSeed(SEED);
    toast('Starter atlas imported.');
  } catch (err) {
    toast('Import failed: ' + err.message);
    btn.disabled = false; btn.textContent = 'Try the import again';
  }
}

// Adds only what's new in js/seed.js (pages, pins, secrets the atlas doesn't have yet) plus its PATCHES.
// Existing pages, pins, notes and edits are left alone. Runs from the local copy, where seed.js exists.
async function syncSeed(e) {
  const btn = e.currentTarget;
  btn.disabled = true; btn.textContent = 'Importing…';
  try {
    const { SEED, PATCHES = [] } = await import(`./seed.js?v=${Date.now()}`);
    const missing = (obj, has) => Object.fromEntries(Object.entries(obj || {}).filter(([id]) => !has(id)));
    const add = {
      pages: missing(SEED.pages, pageById),
      pins: missing(SEED.pins, pinById),
      secrets: missing(SEED.secrets, (id) => id in S.secrets),
      people: missing(SEED.people, personById),
    };
    const counts = [Object.keys(add.pages).length, Object.keys(add.pins).length, Object.keys(add.secrets).length, Object.keys(add.people).length];
    if (counts.some(Boolean)) await S.store.importSeed(add);
    // Patches only fill in fields that are still unset, so they never undo the DM's own edits.
    let patched = 0;
    for (const { col, id, data } of PATCHES) {
      const target = col === 'pins' ? pinById(id) : col === 'pages' ? pageById(id) : null;
      if (!target) continue;
      const fill = Object.fromEntries(Object.entries(data).filter(([k]) => target[k] === undefined));
      if (!Object.keys(fill).length) continue;
      await (col === 'pins' ? S.store.savePin(fill, id) : S.store.savePage(fill, id));
      patched++;
    }
    toast(`Added ${counts[0]} pages, ${counts[1]} pins, ${counts[3]} people and ${counts[2]} secrets; updated ${patched} existing pins/pages.`);
  } catch (err) {
    toast('Import failed: ' + err.message);
  }
  btn.disabled = false; btn.textContent = 'Import new starter content';
}

// ─── the map ────────────────────────────────────────────────────────
function setupMap() {
  S.map = L.map('map', {
    crs: L.CRS.Simple, zoomSnap: 0.05, zoomDelta: 0.5, wheelPxPerZoomLevel: 90,
    attributionControl: false, zoomControl: false, maxBoundsViscosity: 0.85,
    inertia: true, bounceAtZoomLimits: false,
  });
  L.control.zoom({ position: 'bottomright' }).addTo(S.map);
  // Give the map a starting view straight away. Leaflet will not measure a map's size (invalidateSize does nothing) until it
  // has a view, so a map first drawn while hidden (size 0) would stay stuck at size 0 and never show its picture.
  S.map.setView([0, 0], 0, { animate: false });

  S.map.on('click', (e) => {
    if (!S.imgSize) return;
    if (S.pingMode) { ping(e.latlng); return; }
    if (S.placeShop && isDM()) { placeShopPin(fromLatLng(e.latlng)); return; }
    if (S.edit && isDM()) { openPinEditor(null, fromLatLng(e.latlng)); return; }
    if (S.panel?.type === 'pin') closePanel();
  });
  S.map.on('contextmenu', (e) => { if (S.imgSize) ping(e.latlng); });

  const compass = $('#compass');
  let lastCenter = null;
  S.map.on('move', () => {
    const c = S.map.getCenter();
    if (lastCenter) {
      const dx = c.lng - lastCenter.lng;
      const tilt = Math.max(-35, Math.min(35, dx * 0.4));
      compass.style.setProperty('--tilt', `${tilt}deg`);
    }
    lastCenter = c;
  });
  S.map.on('moveend', () => { compass.style.setProperty('--tilt', '0deg'); lastCenter = null; });
  S.map.on('zoomend', () => {
    $('#mapWrap').classList.toggle('far', S.map.getZoom() < S.fitZoom - 0.1);
  });

  const wrap = $('#mapWrap');
  const torch = $('#torch');
  const moveTorch = (x, y) => {
    const r = wrap.getBoundingClientRect();
    torch.style.setProperty('--tx', `${x - r.left}px`);
    torch.style.setProperty('--ty', `${y - r.top}px`);
  };
  wrap.addEventListener('pointermove', (e) => { if (S.torch) moveTorch(e.clientX, e.clientY); });

  new ResizeObserver(() => {
    if (!S.imgSize) return;
    if (S.flying) { S.map.invalidateSize(); return; }
    // never fitted yet (loaded while hidden), or reader hasn't zoomed: keep it fitted
    const wasFit = !S.fitted || Math.abs(S.map.getZoom() - S.fitZoom) < 0.06;
    S.map.invalidateSize();
    fitLimits(wasFit);
  }).observe(wrap);
}

const toLatLng = (x, y) => L.latLng(S.imgSize.h * (1 - y), S.imgSize.w * x);
function fromLatLng(ll) {
  const clamp = (v) => Math.min(1, Math.max(0, v));
  return { x: clamp(ll.lng / S.imgSize.w), y: clamp(1 - ll.lat / S.imgSize.h) };
}

function fitLimits(refit) {
  const size = S.map.getSize();
  if (!size.x || !size.y) return; // hidden (background tab): fit once we have a size
  const b = L.latLngBounds([0, 0], [S.imgSize.h, S.imgSize.w]);
  S.map.options.minZoom = -20; // getBoundsZoom clamps to the current limits, so lift them first
  S.map.options.maxZoom = 20;
  const fit = S.map.getBoundsZoom(b, false, L.point(24, 24));
  if (!Number.isFinite(fit)) return;
  S.fitZoom = fit;
  S.map.setMinZoom(fit - 0.75);
  S.map.setMaxZoom(fit + 3.5);
  S.map.setMaxBounds(b.pad(isPhone() ? 1 : 0.25)); // phones need room to lift pins above the sheet
  if (refit) { S.map.fitBounds(b, { animate: false, padding: [12, 12] }); S.fitted = true; }
  $('#mapWrap').classList.toggle('far', S.map.getZoom() < S.fitZoom - 0.1);
}

function loadMap(page) {
  const status = $('#mapStatus');
  const url = safeImg(page.image);
  $('#mapWrap').classList.toggle('no-labels', !page.labels);
  S.map.invalidateSize();
  if (url && url === S.renderedImage && S.overlay) {
    renderMarkers();
    afterMapReady();
    return;
  }
  S.overlay?.remove(); S.overlay = null;
  S.imgSize = null; S.renderedImage = null; S.fitted = false;
  renderMarkers();
  if (!url) {
    status.textContent = isDM() ? 'This map has no image yet. Open "About" and edit the page to add one.' : 'This map has not been drawn yet.';
    status.classList.add('show');
    return;
  }
  status.textContent = 'Unrolling the map…';
  status.classList.add('show', 'loading');
  const img = new Image();
  img.onload = () => {
    if (S.pageId !== page.id) return;
    status.classList.remove('show', 'loading');
    S.imgSize = { w: img.naturalWidth, h: img.naturalHeight };
    S.overlay = L.imageOverlay(url, [[0, 0], [S.imgSize.h, S.imgSize.w]], { className: 'map-img' }).addTo(S.map);
    S.renderedImage = url;
    S.map.invalidateSize();
    fitLimits(true);
    S.dropAnim = !reduced;
    renderMarkers();
    afterMapReady();
  };
  img.onerror = () => {
    status.textContent = `Couldn't load the image "${page.image}". Check the path or URL.`;
    status.classList.remove('loading');
  };
  img.src = url;
}

function afterMapReady() {
  if (S.pendingPin) {
    const pin = pinById(S.pendingPin);
    if (pin?.pageId === S.pageId) { S.pendingPin = null; openPin(pin.id, { fly: true }); }
  }
  if (S.pendingPing?.pageId === S.pageId) { showRipple(S.pendingPing); S.pendingPing = null; }
}

function pinHTML(p, count, idx) {
  const k = kindOf(p);
  const cls = ['pin', p.hidden && 'is-hidden', p.noLabel && 'no-label', p.id === S.pinId && 'is-active', idx >= 0 && 'drop'].filter(Boolean).join(' ');
  return `<div class="${cls}" style="--c:${k.color};--d:${Math.max(0, idx) * 70}ms">
    <svg viewBox="0 0 44 56" class="pin-svg" aria-hidden="true">
      <path class="pin-body" d="M22 54C22 54 4 35 4 21a18 18 0 0 1 36 0c0 14-18 33-18 33z"/>
      <path class="pin-shine" d="M11 13a13 13 0 0 1 9-6"/>
      <circle cx="22" cy="21" r="12.5" class="pin-face"/>
      <g transform="translate(12.4 11.4) scale(.8)" class="pin-glyph">${k.icon}</g>
    </svg>
    ${count ? `<span class="pin-count">${count}</span>` : ''}
    <span class="pin-label">${esc(p.title)}</span>
  </div>`;
}

function renderMarkers() {
  for (const m of S.markers.values()) m.remove();
  S.markers.clear();
  const page = currentPage();
  if (!S.imgSize || page?.type !== 'map') return;
  pinsOn(page.id).forEach((p, i) => {
    const count = notesFor('pin', p.id).length;
    const icon = L.divIcon({ className: 'pin-wrap', html: pinHTML(p, count, S.dropAnim ? i : -1), iconSize: [44, 56], iconAnchor: [22, 54] });
    const m = L.marker(toLatLng(p.x, p.y), { icon, draggable: S.edit && isDM(), title: p.title, riseOnHover: true, keyboard: true }).addTo(S.map);
    m.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      if (S.pingMode) { ping(m.getLatLng()); return; }
      openPin(p.id);
    });
    m.on('dragend', () => {
      S.store.savePin(fromLatLng(m.getLatLng()), p.id).catch((err) => toast('Could not move the pin: ' + err.message));
    });
    S.markers.set(p.id, m);
  });
  S.dropAnim = false;
}

function highlightPin() {
  for (const [id, m] of S.markers) m.getElement()?.querySelector('.pin')?.classList.toggle('is-active', id === S.pinId);
}

// ─── pings ──────────────────────────────────────────────────────────
function ping(latlng) {
  setPingMode(false);
  const { x, y } = fromLatLng(latlng);
  S.store.sendPing({ pageId: S.pageId, x, y, by: myName() || (isDM() ? 'The DM' : 'Someone') })
    .catch((e) => toast('Ping failed: ' + e.message));
}

function onPing(p) {
  if (!p?.at || p.at <= S.lastPing) return;
  S.lastPing = p.at;
  if (Date.now() - p.at > 60_000) return; // stale ping from a previous session
  if (String(p.pageId).startsWith('bm:')) { showBattleRipple(p); return; }   // a ping on a battle map
  const page = pageById(p.pageId);
  if (!page) return;
  if (p.pageId === S.pageId && S.imgSize) { showRipple(p); return; }
  toast(`${p.by} is pointing at something on "${page.title}"`, 'Go there', () => {
    S.pendingPing = p;
    goToPage(p.pageId);
  });
}

function showRipple(p) {
  const ll = toLatLng(p.x, p.y);
  if (!S.map.getBounds().pad(-0.1).contains(ll)) S.map.panTo(ll);
  const icon = L.divIcon({
    className: 'ping-wrap', iconSize: [160, 160], iconAnchor: [80, 80],
    html: `<div class="ping"><i></i><i></i><i></i><b>${esc(p.by)}</b></div>`,
  });
  const m = L.marker(ll, { icon, interactive: false, zIndexOffset: 2000 }).addTo(S.map);
  setTimeout(() => m.remove(), 4200);
}

function setPingMode(on) {
  S.pingMode = on;
  $('#battleView')?.classList.toggle('pinging', !!on);
  $('#pingBtn').classList.toggle('on', on);
  if (on && S.edit) setEdit(false);
  modeHint();
}

function setEdit(on) {
  S.edit = on && isDM();
  $('#editBtn').classList.toggle('on', S.edit);
  document.body.classList.toggle('editing', S.edit);
  if (S.edit && S.pingMode) setPingMode(false);
  renderMarkers();
  modeHint();
}

function modeHint() {
  const hint = $('#modeHint');
  const text = S.pingMode ? 'Click the map to ping that spot for everyone. Press Esc to cancel.'
    : S.placeShop ? `Click the map where ${shopById(S.placeShop)?.name || 'the shop'} stands. Press Esc to skip.`
    : S.edit ? 'Edit mode: click the map to add a location. Drag pins to move them.' : '';
  hint.textContent = text;
  hint.classList.toggle('show', !!text);
  $('#mapWrap').classList.toggle('crosshair', S.pingMode || S.edit || !!S.placeShop);
}

// ─── the codex panel ────────────────────────────────────────────────
function openPin(id, { fly } = {}) {
  const pin = pinById(id);
  if (!pin) return;
  if (pin.pageId !== S.pageId) {
    S.pendingPin = id;
    goToPage(pin.pageId);
    return;
  }
  S.pinId = id;
  S.panel = pin.shopId && shopById(pin.shopId) ? { type: 'shop', id: pin.shopId } : { type: 'pin', id };
  renderPanel();
  highlightPin();
  updateHash();
  if (fly && S.imgSize) {
    const target = toLatLng(pin.x, pin.y);
    const z = Math.max(S.map.getZoom(), S.fitZoom + 1);
    if (reduced) { S.map.setView(target, z, { animate: false }); keepPinInView(); return; }
    S.flying = true;
    S.map.once('moveend', () => { S.flying = false; keepPinInView(); });
    S.map.flyTo(target, z, { duration: 0.9 });
  }
}

function openAbout() {
  const page = currentPage();
  if (!page) return;
  if (S.panel?.type === 'about') { closePanel(); return; }
  S.pinId = null; highlightPin();
  S.panel = { type: 'about', id: page.id };
  renderPanel();
}

// Reading panels (the session journal) open wide, and the reader can stretch them to fill the page.
const WIDE_PANELS = ['journal', 'journalEdit'];
const wantsFull = () => { try { return localStorage.getItem('atlas-panel-full') === '1'; } catch { return false; } };
const fullBtn = () => h('button', { class: 'btn ghost js-fullbtn', type: 'button', title: 'Read the journal across the whole page',
  text: WIDE_PANELS.includes(S.panel?.type) && wantsFull() ? 'Exit full screen' : 'Full screen',
  onclick: () => { try { localStorage.setItem('atlas-panel-full', wantsFull() ? '0' : '1'); } catch {} syncPanelWidth(); } });
function syncPanelWidth() {
  const wide = WIDE_PANELS.includes(S.panel?.type), full = wide && wantsFull();
  document.body.classList.toggle('panel-wide', wide);
  document.body.classList.toggle('panel-full', full);
  document.querySelectorAll('.js-fullbtn').forEach((b) => { b.textContent = full ? 'Exit full screen' : 'Full screen'; });
  setTimeout(() => S.map?.invalidateSize(), 420);
}

function closePanel(silent) {
  document.body.classList.remove('panel-wide', 'panel-full');
  S.panel = null;
  S.pinId = null;
  S.ghost?.remove(); S.ghost = null;
  $('#panel').classList.remove('open');
  document.body.classList.remove('panel-open');
  highlightPin();
  if (!silent) updateHash();
  setTimeout(() => S.map?.invalidateSize(), 380);
}

function renderPanel() {
  const body = $('#panelBody');
  const scroll = body.scrollTop;
  const sameView = body.dataset.view === `${S.panel.type}:${S.panel.id}`;
  body.replaceChildren();
  body.dataset.view = `${S.panel.type}:${S.panel.id}`;
  const views = { pin: pinView, about: aboutView, editPin: pinEditor, editPage: pageEditor, people: peopleView, person: personView, editPerson: personEditor,
    journal: journalView, journalEdit: journalEditView, sell: sellView, npcGen: npcGenView, renown: renownView, renownDetail: renownDetailView, renownTiers: renownTiersView,
    shop: shopView, shopGen: shopGenView, shopEdit: shopEditView, market: marketView, backpack: backpackView, inventory: inventoryView, calendar: calendarView, holidayEdit: holidayEditView, reminderEdit: reminderEditView, backup: backupView,
    lootGen: lootGenView, magicLib: magicLibView, magicEdit: magicEditView, itemLib: itemLibView, itemEdit: itemEditView, handouts: handoutsView, handoutEdit: handoutEditView };
  body.append(views[S.panel.type]());
  if (sameView) body.scrollTop = scroll; else body.scrollTop = 0;
  const wasOpen = $('#panel').classList.contains('open');
  syncPanelWidth();
  $('#panel').classList.add('open');
  document.body.classList.add('panel-open');
  if (!wasOpen) setTimeout(() => { S.map?.invalidateSize(); keepPinInView(); }, 400);
}

const isPhone = () => matchMedia('(max-width: 760px)').matches;

function keepPinInView() {
  const pin = S.pinId && pinById(S.pinId);
  if (!pin || !S.imgSize || pin.pageId !== S.pageId || S.flying) return;
  // on phones the codex is a bottom sheet, so keep the pin in the strip above it
  const size = S.map.getSize();
  const pt = S.map.latLngToContainerPoint(toLatLng(pin.x, pin.y));
  const box = { l: 50, t: 70, r: size.x - 50, b: size.y - (isPhone() && S.panel ? $('#panel').offsetHeight + 10 : 80) };
  const dx = pt.x < box.l ? pt.x - box.l : pt.x > box.r ? pt.x - box.r : 0;
  const dy = pt.y < box.t ? pt.y - box.t : pt.y > box.b ? pt.y - box.b : 0;
  if (dx || dy) S.map.panBy([dx, dy], { animate: !reduced });
}

function pinView() {
  const p = pinById(S.panel.id);
  if (!p) return h('p', { class: 'muted', text: 'Inscribing…' });
  const k = kindOf(p);
  const link = p.linkPage && pageById(p.linkPage);
  return h('div', { class: 'codex' },
    pictureImg(p, 'codex-img'),
    h('div', { class: 'codex-kind', style: `--c:${k.color}`, html: `${glyph(k, 18)}<span>${esc(k.label)}${p.hidden ? ' · Hidden from players' : ''}</span>` }),
    h('h2', { class: 'codex-title', text: p.title }),
    h('div', { class: 'codex-actions' },
      link ? h('button', { class: 'btn', onclick: () => goToPage(link.id) }, `Open ${link.type === 'map' ? 'map' : 'page'}: ${link.title} →`) : null,
      h('button', { class: 'btn ghost', text: 'Center on map', onclick: () => openPin(p.id, { fly: true }) }),
      h('button', { class: 'btn ghost', text: 'Copy link', onclick: () => copyLink(p) }),
      isDM() ? h('button', { class: 'btn ghost', text: 'Edit', onclick: () => openPinEditor(p.id) }) : null),
    h('div', { class: 'prose', html: md(p.body) || '<p class="muted">Nothing is known of this place… yet.</p>' }),
    SETTLEMENT_KINDS.includes(p.kind) ? renownCard(`pin:${p.id}`) : null,
    peopleHere(peopleAt('pin', p.id), `pin:${p.id}`),
    shopsHere(shopsAt('pin', p.id), `pin:${p.id}`),
    cachesHere(cachesAt('pin', p.id), `pin:${p.id}`),
    secretBox(p.id),
    h('div', { class: 'ornament', 'aria-hidden': 'true' }),
    notesSection('pin', p.id));
}

function aboutView() {
  const page = currentPage();
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: `<span>${page.type === 'map' ? 'Map' : 'Document'} · Page ${roman(S.pages.indexOf(page))}${page.hidden ? ' · Hidden from players' : ''}</span>` }),
    h('h2', { class: 'codex-title', text: page.title }),
    page.subtitle ? h('p', { class: 'codex-sub', text: page.subtitle }) : null,
    renownCard(`page:${page.id}`),
    isDM() ? h('div', { class: 'codex-actions' },
      h('button', { class: 'btn ghost', text: 'Edit page', onclick: () => openPageEditor(page.id) })) : null,
    page.type === 'map' ? h('div', { class: 'prose', html: md(page.body) }) : null,
    peopleHere(peopleAt('page', page.id), `page:${page.id}`),
    shopsHere(shopsAt('page', page.id), `page:${page.id}`),
    cachesHere(cachesAt('page', page.id), `page:${page.id}`),
    secretBox(page.id),
    page.type === 'map' && pinsOn(page.id).length ? legend(page) : null,
    h('div', { class: 'ornament', 'aria-hidden': 'true' }),
    notesSection('page', page.id));
}

function legend(page) {
  const pins = pinsOn(page.id).sort((a, b) => a.title.localeCompare(b.title));
  return h('details', { class: 'legend' },
    h('summary', { text: `Places on this map (${pins.length})` }),
    h('ul', {}, pins.map((p) => h('li', {},
      h('button', { class: 'legend-item', onclick: () => openPin(p.id, { fly: true }), html: `${glyph(kindOf(p))}<span>${esc(p.title)}</span>` })))));
}

async function copyLink(p) {
  const url = `${location.origin}${location.pathname}#p=${p.pageId}&pin=${p.id}`;
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in your group chat.'); }
  catch { toast(url); }
}

// ─── people ─────────────────────────────────────────────────────────
// A register of NPCs, separate from the maps. Each person lists the places they're
// found ("pin:<id>" or "page:<id>"), and those places list them back.
const personById = (id) => S.people.find((p) => p.id === id);
// sort by the name itself, ignoring titles like "Duke" or "The"
const HONORIFIC = /^(The|Duke|Duchess|Lord|Lady|Sir|Dame|Captain|Father|Mother|Brother|Sister)\s+/i;
const byName = (a, b) => a.name.replace(HONORIFIC, '').localeCompare(b.name.replace(HONORIFIC, ''));

function onPeople(list) {
  S.people = list.sort(byName);
  if (S.pendingPerson && personById(S.pendingPerson)) {
    const id = S.pendingPerson; S.pendingPerson = null; openPerson(id);
  } else if (['people', 'person', 'pin', 'about'].includes(S.panel?.type)) {
    if (S.panel.type === 'person' && !personById(S.panel.id) && !S.panel.saving) openPeople(); else renderPanel();
  }
}

// people found at a pin, or anywhere on a page (the page itself or any pin on it)
function peopleAt(type, id) {
  return S.people.filter((p) => (p.places || []).some((ref) => {
    if (ref === `${type}:${id}`) return true;
    return type === 'page' && ref.startsWith('pin:') && pinById(ref.slice(4))?.pageId === id;
  }));
}

function placeInfo(ref) {
  const [type, id] = ref.split(':');
  if (type === 'pin') {
    const pin = pinById(id);
    return pin && pageById(pin.pageId) && { label: pin.title, sub: pageById(pin.pageId).title.replace(/^Dukedom of /, ''), go: () => openPin(id, { fly: true }) };
  }
  const page = pageById(id);
  return page && { label: page.title, sub: page.type === 'map' ? 'Map' : 'Document', go: () => goToPage(id) };
}

function avatarHTML(p, cls = 'avatar') {
  if (safeImg(p.image)) return `<span class="${cls}"><img src="${esc(p.image)}" alt=""></span>`;
  const initials = p.name.replace(HONORIFIC, '')
    .split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return `<span class="${cls} seal">${esc(initials || '?')}</span>`;
}

function personRow(p) {
  return h('button', { class: `person-row${p.hidden ? ' is-hidden' : ''}`, onclick: () => openPerson(p.id) },
    h('span', { html: avatarHTML(p) }),
    h('span', { class: 'person-text' },
      h('strong', { text: p.name }),
      h('small', { text: [p.hidden ? 'Hidden' : '', p.title].filter(Boolean).join(' · ') || ' ' })));
}

function peopleHere(list, placeRef) {
  if (!list.length && !isDM()) return null;
  return h('section', { class: 'people-here' },
    h('h3', { class: 'notes-title', text: `People here${list.length ? ` (${list.length})` : ''}` }),
    list.map((p) => !isDM() ? personRow(p) : h('div', { class: 'person-line' }, personRow(p),
      h('button', { class: 'trash-btn', type: 'button', title: `Delete ${p.name}`, 'aria-label': `Delete ${p.name}`,
        html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
        onclick: async () => {
          if (!confirm(`Remove ${p.name} from the atlas? This cannot be undone.`)) return;
          await S.store.deletePerson(p.id).catch((e) => toast(e.message));
        } }))),
    isDM() ? h('button', { class: 'btn small ghost', text: '+ Add a person here', onclick: () => openPersonEditor(null, [placeRef]) }) : null);
}

function openPeople() {
  S.pinId = null; highlightPin();
  S.panel = { type: 'people', id: 'all' };
  renderPanel();
  updateHash();
  if (!isPhone()) $('#panelBody .people-search')?.focus();
}

function openPerson(id) {
  if (!personById(id)) return;
  S.pinId = null; highlightPin();
  S.panel = { type: 'person', id };
  renderPanel();
  updateHash();
}

// Which People groups the reader has opened (remembered per browser).
const groupsOpen = new Set((() => { try { return JSON.parse(lsGet('atlas-people-open')) || []; } catch { return []; } })());
function toggleGroup(g) {
  groupsOpen.has(g) ? groupsOpen.delete(g) : groupsOpen.add(g);
  lsSet('atlas-people-open', JSON.stringify([...groupsOpen]));
}

// Groups nest with " / ": "Emmett / The Roosting Crow" sits inside "Emmett".
const GROUP_SEP = ' / ';
const normGroup = (g) => (g || '').split('/').map((s) => s.trim()).filter(Boolean).join(GROUP_SEP);
const groupLabel = (g) => normGroup(g).split(GROUP_SEP).join(' › ');

function groupTree(people) {
  const root = { children: new Map(), people: [] };
  for (const p of people) {
    let node = root;
    const parts = (normGroup(p.group) || 'Others').split(GROUP_SEP);
    parts.forEach((name, i) => {
      if (!node.children.has(name)) node.children.set(name, { name, path: parts.slice(0, i + 1).join(GROUP_SEP), children: new Map(), people: [] });
      node = node.children.get(name);
    });
    node.people.push(p);
  }
  return root;
}
const sortedChildren = (node) => [...node.children.values()]
  .sort((a, b) => (a.name === 'Others') - (b.name === 'Others') || a.name.localeCompare(b.name));
const groupCount = (node) => node.people.length + [...node.children.values()].reduce((n, c) => n + groupCount(c), 0);

// Every group path in use, including parents that only hold other groups.
function allGroupPaths() {
  const paths = new Set();
  for (const p of S.people) {
    const parts = normGroup(p.group).split(GROUP_SEP).filter(Boolean);
    parts.forEach((_, i) => paths.add(parts.slice(0, i + 1).join(GROUP_SEP)));
  }
  return [...paths].sort((a, b) => a.localeCompare(b));
}

// Rename or move a group (and everything inside it) by editing its path.
async function renameGroup(path) {
  const answer = prompt(`Rename or move "${groupLabel(path)}" and everyone in it.\n\nUse / to put it inside another group, e.g. Emmett / The Roosting Crow`, path);
  const next = normGroup(answer);
  if (!next || next === path) return;
  if ((next + GROUP_SEP).startsWith(path + GROUP_SEP)) { toast("A group can't go inside itself."); return; }
  const affected = S.people.filter((p) => { const g = normGroup(p.group); return g === path || g.startsWith(path + GROUP_SEP); });
  try {
    await Promise.all(affected.map((p) => S.store.savePerson({ group: next + normGroup(p.group).slice(path.length) }, p.id)));
    const moving = S.renown.filter((r) => r.key === `group:${path}` || r.key.startsWith(`group:${path}${GROUP_SEP}`));
    await Promise.all(moving.map((r) => S.store.moveRenown(r.key, `group:${next}${r.key.slice(`group:${path}`.length)}`)));
  } catch (e) { toast('Could not move the group: ' + e.message); return; }
  // keep it (and its parents) open in its new spot
  next.split(GROUP_SEP).forEach((_, i, parts) => groupsOpen.add(parts.slice(0, i + 1).join(GROUP_SEP)));
  lsSet('atlas-people-open', JSON.stringify([...groupsOpen]));
  toast(`Moved ${affected.length} ${affected.length === 1 ? 'person' : 'people'} to "${groupLabel(next)}".`);
  if (S.panel?.type === 'people') renderPanel();
}

function peopleView() {
  const list = h('div', { class: 'people-list' });
  const search = h('input', { type: 'search', class: 'people-search', placeholder: 'Search people, titles, groups, places…', value: S.peopleQuery });
  const fill = () => {
    const words = S.peopleQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = S.people.filter((p) => {
      const text = [p.name, p.title, p.group, p.body, ...(p.places || []).map((r) => placeInfo(r)?.label)].join(' ').toLowerCase();
      return words.every((w) => text.includes(w));
    });
    // groups start closed; a search opens every group with a match
    const searching = words.length > 0;
    const renderGroup = (node, depth) => {
      const open = searching || groupsOpen.has(node.path);
      return h('section', { class: `people-group${open ? ' open' : ''}${depth ? ' sub' : ''}` },
        h('div', { class: 'group-row' },
          h('button', {
            class: 'group-head', 'aria-expanded': open ? 'true' : 'false',
            onclick: () => { toggleGroup(node.path); fill(); },
            html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg><span>${esc(node.name)}</span>${renownFor(`group:${node.path}`) ? renownBadge(renownFor(`group:${node.path}`)) : ''}<em>${groupCount(node)}</em>`,
          }),
          isDM() && node.path !== 'Others' ? h('button', {
            class: 'group-edit', title: 'Rename or move this group', 'aria-label': `Rename or move ${node.name}`,
            onclick: () => renameGroup(node.path), text: '✎',
          }) : null),
        open ? [
          ...node.people.sort(byName).map(personRow),
          ...sortedChildren(node).map((child) => renderGroup(child, depth + 1)),
        ] : null);
    };
    list.replaceChildren(...(matches.length
      ? sortedChildren(groupTree(matches)).map((node) => renderGroup(node, 0))
      : [h('p', { class: 'muted', text: S.people.length ? 'No one matches that.' : 'No one has been added yet.' })]));
  };
  search.addEventListener('input', () => { S.peopleQuery = search.value; fill(); });
  fill();
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>Dramatis Personae</span>' }),
    h('h2', { class: 'codex-title', text: 'People of the Realm' }),
    h('p', { class: 'codex-sub', text: `${S.people.length} ${S.people.length === 1 ? 'person' : 'people'} known` }),
    isDM() ? h('div', { class: 'codex-actions' },
      h('button', { class: 'btn', text: '+ Add a person', onclick: () => openPersonEditor(null, []) }),
      h('button', { class: 'btn ghost', text: 'Generate an NPC', onclick: () => openNpcGen() })) : null,
    search,
    list);
}

function personView() {
  const p = personById(S.panel.id);
  if (!p) return h('p', { class: 'muted', text: 'Inscribing…' });
  const places = (p.places || []).map((ref) => placeInfo(ref)).filter(Boolean);
  return h('div', { class: 'codex' },
    h('button', { class: 'linklike back', text: '← All people', onclick: openPeople }),
    h('div', { class: 'person-head' },
      h('span', { html: avatarHTML(p, 'avatar big') }),
      h('div', {},
        h('div', { class: 'codex-kind', html: `<span>${esc(groupLabel(p.group) || 'Person')}${p.hidden ? ' · Hidden from players' : ''}</span>` }),
        h('h2', { class: 'codex-title', text: p.name }),
        p.title ? h('p', { class: 'codex-sub', text: p.title }) : null)),
    h('div', { class: 'codex-actions' },
      h('button', { class: 'btn ghost', text: 'Copy link', onclick: () => copyPersonLink(p) }),
      isDM() ? h('button', { class: 'btn ghost', text: 'Edit', onclick: () => openPersonEditor(p.id) }) : null),
    places.length ? h('div', { class: 'found-at' },
      h('h4', { text: 'Found at' }),
      places.map((pl) => h('button', { class: 'place-chip', onclick: pl.go }, h('strong', { text: pl.label }), h('small', { text: pl.sub })))) : null,
    h('div', { class: 'prose', html: md(p.body) || '<p class="muted">Little is known of them… yet.</p>' }),
    secretBox(p.id),
    h('div', { class: 'ornament', 'aria-hidden': 'true' }),
    notesSection('person', p.id));
}

async function copyPersonLink(p) {
  const url = `${location.origin}${location.pathname}#p=${S.pageId}&person=${p.id}`;
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in your group chat.'); }
  catch { toast(url); }
}

function openPersonEditor(id, places) {
  S.panel = { type: 'editPerson', id: id || 'new', places };
  renderPanel();
  $('#panelBody input[name=name]')?.focus();
}

// Chips for the places a person is found, plus a type-ahead to add more.
function placePicker(initial) {
  const refs = [...initial];
  const box = h('div', { class: 'place-picker' });
  const chips = h('div', { class: 'chips' });
  const options = [
    ...S.pages.map((pg) => [`${pg.title} (whole page)`, `page:${pg.id}`]),
    ...S.pins.filter((pin) => pageById(pin.pageId)).map((pin) => [`${pin.title} — ${pageById(pin.pageId).title}`, `pin:${pin.id}`]),
  ];
  const listId = 'place-options';
  const input = h('input', { type: 'text', list: listId, placeholder: 'Type a place or map name…' });
  const draw = () => chips.replaceChildren(...refs.map((ref) => {
    const info = placeInfo(ref);
    return h('span', { class: 'chip' }, info ? `${info.label} · ${info.sub}` : '(deleted place)',
      h('button', { type: 'button', 'aria-label': 'Remove', text: '×', onclick: () => { refs.splice(refs.indexOf(ref), 1); draw(); } }));
  }));
  input.addEventListener('change', () => {
    const hit = options.find(([label]) => label === input.value);
    if (hit && !refs.includes(hit[1])) refs.push(hit[1]);
    input.value = '';
    draw();
  });
  draw();
  box.append(chips, input, h('datalist', { id: listId }, options.map(([label]) => h('option', { value: label }))));
  box.getRefs = () => refs;
  return box;
}

// Square-crop and shrink a picked image so it can live inside the person's record
// (no file storage needed). Crops a little above center, where faces usually are.
async function shrinkPortrait(file, size = 256) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w = img.naturalWidth, hgt = img.naturalHeight, s = Math.min(w, hgt);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (w - s) / 2, (hgt - s) * 0.3, s, s, 0, 0, size, size);
    const webp = c.toDataURL('image/webp', 0.82);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function portraitField(value) {
  let current = value || '';
  const hidden = h('input', { type: 'hidden', name: 'image', value: current });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const box = h('div', { class: 'portrait-drop', tabindex: '0', role: 'button', 'aria-label': 'Choose a portrait image' });
  const remove = h('button', { type: 'button', class: 'btn small ghost', text: 'Remove' });
  const link = h('input', { type: 'text', placeholder: 'or paste an image link', value: current.startsWith('data:') ? '' : current });
  const set = (v) => { current = v; hidden.value = v; draw(); };
  const draw = () => {
    box.innerHTML = current && safeImg(current) ? `<img src="${esc(current)}" alt="">` : '<span>Click or drop<br>a picture</span>';
    remove.hidden = !current;
  };
  const load = async (f) => {
    if (!f || !f.type.startsWith('image/')) { toast("That file isn't an image."); return; }
    box.classList.add('busy');
    try { set(await shrinkPortrait(f)); link.value = ''; }
    catch { toast("Couldn't read that image. Try a PNG or JPG."); }
    box.classList.remove('busy');
  };
  box.addEventListener('click', () => file.click());
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
  box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', (e) => { e.preventDefault(); box.classList.remove('over'); load(e.dataTransfer.files[0]); });
  file.addEventListener('change', () => load(file.files[0]));
  remove.addEventListener('click', () => { set(''); link.value = ''; });
  link.addEventListener('change', () => set(link.value.trim()));
  draw();
  return field('Portrait', h('div', { class: 'portrait-field' },
    box,
    h('div', { class: 'portrait-side' },
      h('small', { text: 'Any picture works; it is cropped to a square and shrunk to a small portrait.' }),
      link, remove),
    file, hidden));
}

// Free-text group, with the existing groups offered as a folded tree (and a filter) to click through.
// (Not a <label>: clicking a group button must not focus/trigger anything else.)
function groupField(value, groups) {
  const input = h('input', { name: 'group', maxlength: 120, value: normGroup(value), placeholder: 'Type a new group, e.g. Emmett / The Roosting Crow' });
  const find = h('input', { type: 'search', id: 'groupFind', placeholder: 'Find a group…', autocomplete: 'off' });
  const tree = h('div', { class: 'group-tree' });
  const inside = h('button', { type: 'button', class: 'btn small ghost', hidden: true });
  const open = new Set();
  const parentOf = (g) => g.split(GROUP_SEP).slice(0, -1).join(GROUP_SEP);
  const last = (g) => g.split(GROUP_SEP).pop();
  const seedOpen = () => { // start with the chosen group's branch unfolded
    const parts = normGroup(input.value).split(GROUP_SEP).filter(Boolean);
    parts.forEach((_, n) => open.add(parts.slice(0, n + 1).join(GROUP_SEP)));
  };
  seedOpen();
  const pick = (g) => { input.value = normGroup(input.value) === g ? '' : g; draw(); };
  const chip = (g, text) => h('button', { type: 'button', class: `group-pick${normGroup(input.value) === g ? ' on' : ''}`, title: groupLabel(g), text, onclick: () => pick(g) });
  const branch = (parent) => {
    const kids = groups.filter((g) => parentOf(g) === parent);
    return kids.map((g) => {
      const has = groups.some((x) => parentOf(x) === g), isOpen = open.has(g);
      return h('div', { class: 'group-node' },
        h('div', { class: 'group-line' },
          has ? h('button', { type: 'button', class: 'group-fold', 'aria-expanded': isOpen ? 'true' : 'false', 'aria-label': `${isOpen ? 'Fold' : 'Unfold'} ${last(g)}`, text: isOpen ? '▾' : '▸',
            onclick: () => { isOpen ? open.delete(g) : open.add(g); draw(); } }) : h('span', { class: 'group-fold-gap' }),
          chip(g, last(g))),
        has && isOpen ? h('div', { class: 'group-kids' }, branch(g)) : null);
    });
  };
  const draw = () => {
    const q = find.value.trim().toLowerCase();
    if (q) {
      const hits = groups.filter((g) => g.toLowerCase().includes(q));
      tree.replaceChildren(...(hits.length ? hits.map((g) => h('div', { class: 'group-line' }, chip(g, g.split(GROUP_SEP).join(' → ')))) : [h('small', { class: 'muted', text: 'No group matches that. Type a new one above.' })]));
    } else tree.replaceChildren(...branch(''));
    // once a group is picked, offer to start a new group inside it
    const cur = normGroup(input.value);
    inside.hidden = !groups.includes(cur);
    inside.textContent = `+ New group inside ${last(cur)}`;
    inside.onclick = () => { input.value = cur + GROUP_SEP; input.focus(); draw(); };
  };
  input.addEventListener('input', () => { seedOpen(); draw(); });
  find.addEventListener('input', draw);
  draw();
  return h('div', { class: 'field' },
    h('span', { text: 'Group' }),
    input,
    groups.length ? h('small', { text: 'Or pick an existing group:' }) : null,
    groups.length ? find : null,
    groups.length ? tree : null,
    inside,
    h('small', { text: 'Typing a name that isn’t listed creates a new group. Use / to put a group inside another, e.g. "Emmett / The Roosting Crow". Leave it blank to list them under "Others".' }));
}

function personEditor() {
  const isNew = S.panel.id === 'new';
  const p = isNew ? { name: '', title: '', group: '', image: '', body: '', hidden: false, places: S.panel.places || [] } : personById(S.panel.id);
  if (!p) return h('p', { text: 'This person no longer exists.' });
  const groups = allGroupPaths();
  const body = h('textarea', { name: 'body', rows: 8 }); body.value = p.body || '';
  const picker = placePicker(p.places || []);
  const form = h('form', { class: 'editor' },
    h('h2', { class: 'codex-title', text: isNew ? 'Add a person' : 'Edit person' }),
    field('Name', h('input', { name: 'name', required: true, maxlength: 120, value: p.name })),
    field('Title or role', h('input', { name: 'title', maxlength: 160, value: p.title || '', placeholder: 'e.g. Duke of Harthall, "The Gilded Lion"' })),
    groupField(p.group || '', groups),
    portraitField(p.image),
    field('Found at', picker, 'Places this person can be found. They show up in each place\'s "People here".'),
    field('Description', body, 'Formatting: **bold**, *italic*, - list items, &gt; quote, [[Link to a place or person]].'),
    secretField(isNew ? null : p.id),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'hidden', checked: !!p.hidden }), ' Hidden from players (DM only)'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'submit', text: isNew ? 'Add person' : 'Save' }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => (isNew ? openPeople() : openPerson(p.id)) }),
      !isNew ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Remove ${p.name} from the atlas?`)) return;
        await S.store.deletePerson(p.id).catch((e) => toast(e.message));
        openPeople();
      } }) : null));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = {
      name: fd.get('name').trim(), title: fd.get('title').trim(), group: normGroup(fd.get('group')),
      image: fd.get('image').trim(), body: fd.get('body'), hidden: fd.get('hidden') === 'on', places: picker.getRefs(),
    };
    try {
      if (isNew) {
        S.panel = { type: 'person', id: null, saving: true };
        const id = await S.store.savePerson(data);
        await saveSecret(id, fd);
        openPerson(id);
        if (!personById(id)) S.pendingPerson = id;
      } else {
        await S.store.savePerson(data, p.id);
        await saveSecret(p.id, fd);
        openPerson(p.id);
      }
    } catch (err) { toast('Could not save: ' + err.message); }
  });
  return form;
}

// ─── selling to a shop ──────────────────────────────────────────────
// Anything a player buys goes into the party's Loot as "goods". The DM can give it to a character; until then
// any player can sell it. The DM can also sell found loot. What a shop pays is the item's value times its rate,
// moved by the town's market (cheap where it's made, dear where it's scarce), the party's standing and the seller's
// haggle. A shop can only absorb so much in a sale and in a week. The coins go to the party purse (DM sales)
// or are owed to the player (recorded in the ledger, like a purchase).
const gpToCoins = (gp) => { const cp = Math.round(gp * 100); return { pp: 0, gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 }; };

// What a purchase becomes in Loot. mine: it goes straight into the buyer's backpack instead of the party stash.
function goodsDoc(shop, item, qty, buyer, mine) {
  const place = placeOf(shop.location), now = Date.now();
  return { kind: 'goods', name: item.name, detail: '', value: item.price, cost: item.cost, qty, status: 'identified',
    source: `Bought at ${shop.name}${place ? ` in ${place.label}` : ''}`, boughtBy: buyer, boughtByUid: S.store.uid, boughtAt: now, foundAt: now,
    cat: tradeCategory(item.name), fromPlace: placeKeyOf(shop),
    ...(mine ? { holderUid: myUid(), claimedBy: buyer, claimedAt: now } : {}) };
}

// Put a purchase into the party stash. Returns true if it landed.
async function stashGoods(shop, item, qty, buyer) {
  try {
    await S.store.saveLoot(goodsDoc(shop, item, qty, buyer, false));
    return true;
  } catch (e) { toast('Bought, but it couldn\u2019t be added to the party\u2019s Loot: ' + e.message); return false; }
}

function openSell(id) {
  S.panel = { type: 'sell', id, shopId: '', qty: 0, unit: '' };
  renderPanel();
}

function sellOffer(shop, x, worth) {
  const rate = sellRate(shop.type, x);
  const rn = renownAt(shop.location);
  const standing = sellRenown(rn?.r.score ?? 0, !!SHOP_TYPES[shop.type]?.inverse);
  const cat = x.cat || tradeCategory(x.name);
  const region = cat ? regionMult(placeKeyOf(shop), cat) : 1;
  const wk = weekOf(shop).week;
  // a player's own haggle here works both ways: a good roll earns more when selling
  const mine = x.kind === 'goods' && !isDM() ? S.haggles.find((g) => g.shopId === shop.id && g.week === wk && g.uid === S.store.uid) : null;
  const haggle = mine ? Math.min(1.2, Math.max(0.8, 2 - mine.mult)) : 1;
  const soldThisWeek = S.sales.filter((s) => s.shopId === shop.id && s.week === wk).reduce((n, s) => n + (Number(s.total) || 0), 0);
  const room = Math.max(0, (SELL_WEEKLY[shop.size] || SELL_WEEKLY[2]) - soldThisWeek);
  return { rate, standing, region, haggle, room, cat, unit: standing.refuses ? 0 : nicePrice(worth * rate * standing.mult * region * haggle) };
}

function sellView() {
  const P = S.panel, x = S.loot.find((l) => l.id === P.id), dm = isDM();
  const back = h('button', { class: 'linklike back', text: '\u2190 Back to Loot', onclick: () => openMarket('loot') });
  if (!x) return h('div', { class: 'codex' }, back, h('p', { class: 'muted', text: 'That item is no longer in Loot.' }));
  if (!dm && (x.kind !== 'goods' || (x.claimedBy && !heldMine(x)))) return h('div', { class: 'codex' }, back, h('p', { class: 'muted', text: 'Only your DM can sell that.' }));
  const have = x.qty || 1;
  const listed = Number(x.value) || 0, fromCatalog = listed ? null : catalogValue(x.name);
  const base = listed || fromCatalog || (x.kind === 'gear' ? 1 : 0);
  const worth = dm && P.unit !== '' && P.unit != null ? Math.max(0, Number(P.unit) || 0) : base;
  const qty = Math.min(have, Math.max(1, P.qty || have));
  const shops = S.shops.filter((s) => dm || !s.hidden);
  const buyers = shops.map((shop) => ({ shop, o: sellOffer(shop, x, worth) })).filter((b) => b.o.rate > 0)
    .sort((p, q) => q.o.unit - p.o.unit);
  const chosen = buyers.find((b) => b.shop.id === P.shopId) || buyers[0];

  let offer = null;
  if (chosen) {
    const { shop, o } = chosen, place = placeOf(shop.location), limit = SELL_LIMIT[shop.size] || SELL_LIMIT[2];
    const total = Math.round(o.unit * qty * 100) / 100;
    const problem = o.standing.refuses ? `${shop.name} won\u2019t deal with the party.`
      : !worth ? 'Set what it is worth first.'
      : total > limit ? `That\u2019s more than a ${sizeById(shop.size).name.toLowerCase()} shop can pay in one sale (up to ${formatPrice(limit)}). Sell fewer, or find a bigger town.`
      : total > o.room ? `${shop.name} has bought about as much as it can this week (${formatPrice(o.room)} left). Try next week, or another town.` : '';
    const paid = Number(x.cost);
    const gain = x.kind === 'goods' && paid >= 0 && o.unit ? Math.round((o.unit - paid) * qty * 100) / 100 : null;
    const note = [
      `${formatPrice(worth)} each \u00d7 ${Math.round(o.rate * 100)}%`,
      o.region !== 1 ? `\u00d7 ${Math.round(o.region * 100)}% for this market` : '',
      o.standing.mult !== 1 ? `\u00d7 ${Math.round(o.standing.mult * 100)}% for the party\u2019s standing` : '',
      o.haggle !== 1 ? `\u00d7 ${Math.round(o.haggle * 100)}% for your haggle` : '',
    ].filter(Boolean).join(' ') + (qty > 1 ? `, \u00d7 ${qty}` : '') + '.';
    offer = h('div', { class: 'sell-offer' },
      h('div', { class: 'sell-total', text: o.standing.refuses ? '\u2014' : formatPrice(total) }),
      o.standing.refuses ? null : h('small', { class: 'muted', text: note }),
      gain != null && !problem ? h('p', { class: gain >= 0 ? 'muted' : 'repair-no', text: gain >= 0 ? `A profit of ${formatPrice(gain)} on what was paid.` : `A loss of ${formatPrice(-gain)} on what was paid.` }) : null,
      problem ? h('p', { class: 'repair-no', text: problem }) : null,
      dm && x.claimedBy ? h('p', { class: 'muted', text: `${x.claimedBy} claimed this, so the money is theirs${x.holderUid ? ' and goes into their backpack' : ''}. It isn\u2019t added to the party purse.` }) : null,
      !dm ? h('p', { class: 'muted', text: usingBackpack() ? 'The gold goes straight into your backpack.' : 'The gold is paid to you at the table; your DM settles it from the ledger.' }) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: 'Sell it', disabled: !!problem, onclick: () => doSell(x, shop, qty, total, o.unit, place) })));
  }
  const cat = x.cat || tradeCategory(x.name);
  const here = chosen && cat ? regionMult(placeKeyOf(chosen.shop), cat) : 1;

  return h('div', { class: 'codex' },
    back,
    h('div', { class: 'codex-kind', html: '<span>Selling</span>' }),
    h('h2', { class: 'codex-title', text: `${have > 1 ? `${have} \u00d7 ` : ''}${x.name}` }),
    x.detail ? h('p', { class: 'muted', text: x.detail }) : null,
    x.kind === 'goods' && x.cost != null ? h('p', { class: 'muted', text: `Bought for ${formatPrice(x.cost)} each${x.source ? ` (${x.source.replace(/^Bought at /, '')})` : ''}.` }) : null,
    dm
      ? field('Worth each (gold)', h('input', { type: 'number', min: 0, step: 'any', value: worth || '', onchange: (e) => { P.unit = e.target.value; renderPanel(); } }),
        listed ? 'Its listed value.' : fromCatalog ? 'From the shops\u2019 price list.' : x.kind === 'gear' ? 'Mundane finds have no set value, so this is a guess. Change it if you like.' : 'No value set. Enter one.')
      : h('p', { class: 'muted', text: `Standard value: ${formatPrice(worth)} each.` }),
    buyers.length ? [
      field('Sell to', h('select', { onchange: (e) => { P.shopId = e.target.value; renderPanel(); } },
        buyers.map(({ shop, o }) => h('option', { value: shop.id, selected: shop.id === chosen.shop.id,
          text: `${shop.name} \u00b7 ${placeOf(shop.location)?.label || 'elsewhere'} \u00b7 ${sizeById(shop.size).name} \u00b7 ${o.standing.refuses ? 'won\u2019t deal' : `pays ${formatPrice(o.unit)} each`}` })))),
      cat ? h('p', { class: 'market-note', text: `${cap(TRADE_LABEL[cat])} ${here > 1.05 ? 'are wanted here and fetch more' : here < 0.95 ? 'are plentiful here and fetch less' : 'sell at ordinary prices here'}.` }) : null,
      have > 1 ? field(`How many (of ${have})`, h('input', { type: 'number', min: 1, max: have, value: qty, onchange: (e) => { P.qty = parseInt(e.target.value, 10) || have; renderPanel(); } })) : null,
      offer] : h('p', { class: 'muted', text: 'None of the shops you know would buy this. Merchants buy the goods they sell themselves; a general store or imports house will take most things.' }));
}

async function doSell(x, shop, qty, total, unit, place) {
  if (!confirm(`Sell ${qty > 1 ? `${qty} \u00d7 ` : ''}${x.name} to ${shop.name} for ${formatPrice(total)}?`)) return;
  try {
    const left = (x.qty || 1) - qty;
    const buyerName = String(myName() || S.store.displayName || 'A party member').slice(0, 60);
    if (!isDM() && usingBackpack()) {
      // the goods leave, the receipt is written and the gold arrives in the backpack, all in one step
      await earn(gpToCp(total), { kind: 'sell', text: `Sold ${qty > 1 ? `${qty} × ` : ''}${x.name} to ${shop.name}${place ? ` (${place.label})` : ''}`, ref: (t) => t.newId('sales') }, (t, logId, saleId) => {
        if (left <= 0) t.del('loot', x.id); else t.update('loot', x.id, { qty: left });
        t.set('sales', saleId, { shopId: shop.id, week: weekOf(shop).week, itemName: x.name, qty, unitPrice: unit, total, cost: Math.round((Number(x.cost) || 0) * qty * 100) / 100,
          buyer: buyerName, buyerUid: myUid(), at: Date.now(), settled: true, paid: 'backpack', logId });
      });
      toast(`Sold for ${formatPrice(total)}. It is in your backpack.`);
      openMarket('loot');
      return;
    }
    if (isDM() && x.holderUid) {
      // the DM sells something a character carries: the gold goes into that character's backpack
      await S.store.transact(async (t) => {
        const purse = await t.purse(x.holderUid, x.claimedBy || '');
        if (left <= 0) t.del('loot', x.id); else t.update('loot', x.id, { qty: left });
        t.setCoins(purse, receiveCoins(purse.coins, gpToCp(total)), { kind: 'sell', text: `Sold ${qty > 1 ? `${qty} × ` : ''}${x.name} to ${shop.name}${place ? ` (${place.label})` : ''}`, owner: x.claimedBy || purse.owner });
      });
      await S.store.addLootLog(`${x.claimedBy} sold ${qty > 1 ? `${qty} × ` : ''}${x.name} to ${shop.name}${place ? ` (${place.label})` : ''} for ${formatPrice(total)}, paid into their backpack.`).catch(() => {});
      toast(`Sold for ${formatPrice(total)}. It is in ${x.claimedBy}’s backpack.`);
      openMarket('loot');
      return;
    }
    if (isDM()) {
      if (left <= 0) await S.store.deleteLoot(x.id); else await S.store.saveLoot({ qty: left }, x.id);
      if (!x.claimedBy) await S.store.savePartyCoins(addCoins(S.partyCoins, gpToCoins(total)));
      await S.store.addLootLog(`${x.claimedBy ? `${x.claimedBy} sold` : 'Sold'} ${qty > 1 ? `${qty} \u00d7 ` : ''}${x.name} to ${shop.name}${place ? ` (${place.label})` : ''} for ${formatPrice(total)}${x.claimedBy ? ', paid to them' : ''}.`);
      toast(x.claimedBy ? `Sold. Pay ${x.claimedBy} ${formatPrice(total)}.` : `Sold for ${formatPrice(total)}. It\u2019s in the party purse.`);
    } else {
      // the goods leave the stash first; the sale is then written to the ledger for the DM to settle
      if (left <= 0) await S.store.deleteLoot(x.id); else await S.store.saveLoot({ qty: left }, x.id);
      await S.store.addSale({ shopId: shop.id, week: weekOf(shop).week, itemName: x.name, qty, unitPrice: unit, total, cost: Math.round((Number(x.cost) || 0) * qty * 100) / 100,
        buyer: String(myName() || S.store.displayName || 'A party member').slice(0, 60) });
      toast(`Sold for ${formatPrice(total)}. It\u2019s on the ledger; your DM pays you.`);
    }
    openMarket('loot');
  } catch (e) { toast('Could not sell it: ' + e.message); }
}

// Ledger: what players have sold (the DM pays them out).
function salesBlock(onlyOpen) {
  const dm = isDM();
  const list = S.sales.filter((x) => (dm ? (!onlyOpen || !x.settled) : x.buyerUid === S.store.uid)).sort((p, q) => q.at - p.at);
  if (!list.length) return null;
  const owed = list.filter((x) => !x.settled).reduce((n, x) => n + x.total, 0);
  return h('div', { class: 'ledger-sales' },
    h('h4', { class: 'market-place', text: dm ? 'Sales (gold the party is owed)' : 'My sales' }),
    h('p', { class: 'ledger-sum', text: `${list.length} sale${list.length === 1 ? '' : 's'}${owed ? ` \u00b7 ${formatPrice(owed)} ${dm ? 'to pay out' : 'owed to you'}` : ''}` }),
    h('ol', { class: 'ledger' }, list.map((x) => {
      const shop = shopById(x.shopId), gain = Number.isFinite(x.cost) && x.cost > 0 ? Math.round((x.total - x.cost) * 100) / 100 : null;
      return h('li', { class: x.settled ? 'settled' : '' },
        h('div', { class: 'ledger-main' },
          h('strong', { text: `${x.qty} \u00d7 ${x.itemName}` }),
          h('span', { class: 'ledger-total', text: formatPrice(x.total) })),
        h('div', { class: 'ledger-meta' },
          h('span', { text: dm ? x.buyer : 'You' }), ' \u00b7 sold to ',
          shop ? h('button', { class: 'linklike', text: shop.name, onclick: () => openShop(shop.id) }) : h('span', { text: '(closed shop)' }),
          ' \u00b7 ', h('time', { text: ago(x.at), title: new Date(x.at).toLocaleString() }),
          gain != null ? h('span', { class: 'tag', text: gain >= 0 ? `profit ${formatPrice(gain)}` : `loss ${formatPrice(-gain)}` }) : null,
          x.settled ? h('span', { class: 'tag settled-tag', text: 'paid' }) : null),
        dm ? h('div', { class: 'ledger-actions' },
          h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!x.settled, onchange: (e) => S.store.updateSale(x.id, { settled: e.target.checked }).catch((err) => toast(err.message)) }), ' Paid out')) : null);
    })));
}

// ─── the session journal ────────────────────────────────────────────
// A write-up of each session. The scribe (a player the DM names) and the DM write it; the party reads it.
// Entries fold away so the dates are easy to scan. Drafts are seen only by the scribe and the DM.
const canWriteJournal = () => isDM() || S.scribes.includes(String(S.store?.email || '').toLowerCase());

function fmtJournalDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return iso || 'undated';
  return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
}

function openJournal(entryId) {
  S.pinId = null; highlightPin();
  S.panel = { type: 'journal', id: 'all', open: new Set(entryId ? [entryId] : []) };
  renderPanel();
}

function openJournalEditor(id) {
  S.panel = { type: 'journalEdit', id: id || 'new' };
  renderPanel();
}

function journalView() {
  const P = S.panel, writer = canWriteJournal();
  P.open ||= new Set();
  const entries = [...S.journal].filter((e) => writer || !e.draft)
    .sort((x, y) => (y.n - x.n) || String(y.date || '').localeCompare(String(x.date || '')) || (y.createdAt || 0) - (x.createdAt || 0));

  const fill = (box, e) => {
    if (box.dataset.filled) return;
    box.dataset.filled = '1';
    box.append(
      h('div', { class: 'prose', html: md(e.body || '') || '<p class="muted">(Nothing written yet.)</p>' }),
      h('p', { class: 'j-meta', text: `Written by ${e.author || 'the scribe'}${e.editedAt && e.editedAt - (e.createdAt || 0) > 60000 ? `, edited ${ago(e.editedAt)}` : ''}` }),
      writer ? h('div', { class: 'row' }, h('button', { class: 'btn small ghost', type: 'button', text: 'Edit this entry', onclick: () => openJournalEditor(e.id) })) : null,
      notesSection('journal', e.id));
  };
  const row = (e) => {
    const body = h('div', { class: 'j-body' });
    const d = h('details', { class: 'journal-entry', open: P.open.has(e.id) },
      h('summary', {},
        h('span', { class: 'j-head' }, h('span', { class: 'j-date', text: `${fmtJournalDate(e.date)}${Number.isInteger(e.gameDay) ? ` \u00b7 ${CAL.formatDate(e.gameDay, true)}` : ''}` }), h('span', { class: 'j-title', text: e.title })),
        h('span', { class: 'j-n' }, `Session ${e.n}`, e.draft ? h('span', { class: 'tag', text: 'draft' }) : null)),
      body);
    if (d.open) fill(body, e);
    d.addEventListener('toggle', () => { d.open ? P.open.add(e.id) : P.open.delete(e.id); if (d.open) fill(body, e); });
    return d;
  };

  const scribeBox = isDM() ? h('details', { class: 'legend' },
    h('summary', { text: 'Who may write the journal' }),
    h('p', { class: 'muted', text: 'The Google addresses of the players who may write entries, separated by commas. They sign in to the atlas with that address. You can always write too.' }),
    (() => {
      const input = h('input', { type: 'text', value: S.scribes.join(', '), placeholder: 'player@gmail.com' });
      return h('div', {}, input, h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Save the scribes', onclick: async () => {
        const emails = [...new Set(input.value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
        if (emails.some((x) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))) { toast('One of those does not look like an email address.'); return; }
        try { await S.store.saveScribes(emails); toast(emails.length ? 'Saved. They can write in the journal now.' : 'Saved. Only you can write in the journal.'); }
        catch (err) { toast('Could not save: ' + err.message); }
      } })));
    })()) : null;

  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>The Chronicle</span>' }),
    h('h2', { class: 'codex-title', text: 'Session Journal' }),
    h('p', { class: 'codex-sub', text: `${entries.filter((e) => !e.draft).length} session${entries.filter((e) => !e.draft).length === 1 ? '' : 's'} written up` }),
    h('div', { class: 'codex-actions' },
      writer ? h('button', { class: 'btn', type: 'button', text: '+ New entry', onclick: () => openJournalEditor(null) }) : null,
      writer ? h('a', { class: 'btn ghost', href: 'scribe-guide.html', target: '_blank', rel: 'noopener', text: 'How to write it' }) : null,
      fullBtn()),
    scribeBox,
    entries.length > 1 ? h('p', { class: 'muted' },
      h('button', { class: 'linklike', type: 'button', text: 'Open all', onclick: () => { entries.forEach((e) => P.open.add(e.id)); renderPanel(); } }), ' \u00b7 ',
      h('button', { class: 'linklike', type: 'button', text: 'Close all', onclick: () => { P.open.clear(); renderPanel(); } })) : null,
    entries.length ? h('div', { class: 'journal-list' }, entries.map(row))
      : h('p', { class: 'muted', text: writer ? 'No entries yet. Press "+ New entry" to write up the first session.' : 'No sessions have been written up yet.' }));
}

function journalEditView() {
  const P = S.panel, isNew = P.id === 'new', e = isNew ? null : S.journal.find((x) => x.id === P.id);
  if (!canWriteJournal()) return h('p', { class: 'muted', text: 'Only the scribe can write in the journal.' });
  if (!isNew && !e) return h('p', { class: 'muted', text: 'That entry no longer exists.' });
  const nextN = S.journal.reduce((m, x) => Math.max(m, x.n || 0), 0) + 1;
  const t = new Date(), today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const n = h('input', { type: 'number', min: 0, max: 9999, value: e?.n ?? nextN });
  const date = h('input', { type: 'date', value: e?.date || today });
  const gd0 = e ? (Number.isInteger(e.gameDay) ? CAL.dateOf(e.gameDay) : null) : (calDay() != null ? CAL.dateOf(calDay()) : null);
  const gMonth = h('select', { id: 'jgMonth' }, h('option', { value: '', text: 'No in-game date' }), ...CAL.MONTHS.map((m, i) => h('option', { value: i + 1, text: `${i + 1}. ${m.name}`, selected: gd0?.month === i + 1 })));
  const gDay = h('select', { id: 'jgDay' }, ...Array.from({ length: 28 }, (_, i) => h('option', { value: i + 1, text: String(i + 1), selected: (gd0?.dom || 1) === i + 1 })));
  const gCycle = h('input', { type: 'number', id: 'jgCycle', min: 1, max: 99999, value: gd0?.cycle ?? 742 });
  const title = h('input', { type: 'text', maxlength: 160, value: e?.title || '', placeholder: 'e.g. The Night at the Roosting Crow' });
  const body = h('textarea', { rows: 18, placeholder: 'What happened this session? Who did we meet, where did we go, what did we decide, what is still unresolved?' });
  body.value = e?.body || '';
  const preview = h('div', { class: 'prose journal-preview', hidden: true });
  const tabWrite = h('button', { class: 'btn small on', type: 'button', text: 'Write' });
  const tabPrev = h('button', { class: 'btn small ghost', type: 'button', text: 'Preview' });
  const show = (previewing) => {
    preview.hidden = !previewing; body.hidden = previewing;
    tabWrite.classList.toggle('on', !previewing); tabPrev.classList.toggle('on', previewing);
    tabWrite.classList.toggle('ghost', previewing); tabPrev.classList.toggle('ghost', !previewing);
    if (previewing) preview.innerHTML = md(body.value) || '<p class="muted">Nothing to preview yet.</p>';
  };
  tabWrite.onclick = () => show(false); tabPrev.onclick = () => show(true);

  // pasting from Google Docs (or Word) keeps bold, italics, headings and lists
  body.addEventListener('paste', (ev) => {
    const html = ev.clipboardData?.getData('text/html');
    if (!html || !/<(b|strong|i|em|h[1-6]|li|a)\b|font-weight|font-style/i.test(html)) return;
    const converted = htmlToMarkdown(html);
    if (!converted) return;
    ev.preventDefault();
    body.setRangeText(converted, body.selectionStart, body.selectionEnd, 'end');
    toast('Pasted, keeping bold, italics, headings and lists. (Ctrl+Shift+V pastes plain text instead.)');
  });

  const save = async (draft) => {
    const data = { n: Math.max(0, parseInt(n.value, 10) || 0), date: date.value || today, gameDay: gMonth.value ? CAL.toDayNumber(Number(gCycle.value) || 742, Number(gMonth.value), Number(gDay.value)) : null,
      title: title.value.trim(), body: body.value, draft,
      author: String(myName() || S.store.displayName || 'The scribe').slice(0, 60), editedAt: Date.now() };
    if (!data.title) { toast('Give the entry a title first.'); title.focus(); return; }
    try {
      const id = await S.store.saveJournal(data, e?.id);
      toast(draft ? 'Saved as a draft. Only you and the DM can see it.' : 'Published. The party can read it now.');
      openJournal(id);
    } catch (err) { toast('Could not save: ' + err.message); }
  };

  const published = e && !e.draft;
  return h('form', { class: 'editor journal-form', onsubmit: (ev) => ev.preventDefault() },
    h('h2', { class: 'codex-title', text: isNew ? 'New journal entry' : 'Edit journal entry' }),
    h('div', { class: 'codex-actions' }, fullBtn()),
    h('div', { class: 'row gen-pickers' }, field('Session number', n), field('Date played', date)),
    h('div', { class: 'row gen-pickers' }, field('In-game month', gMonth, 'Filled in from the calendar. Choose "No in-game date" to leave it off.'), field('Day', gDay), field('Cycle', gCycle)),
    field('Title', title),
    h('div', { class: 'field' }, h('span', { text: 'The story so far' }),
      h('div', { class: 'j-tools' }, tabWrite, tabPrev), body, preview,
      h('small', { html: 'Formatting: <b>**bold**</b>, <em>*italic*</em>, <code># Heading</code>, <code>- list item</code>, <code>&gt; quote</code>, and <code>[[Emmett]]</code> to link to a place or person. Paste from Google Docs and the formatting comes with it.' })),
    h('div', { class: 'row' },
      published
        ? [h('button', { class: 'btn', type: 'button', text: 'Save changes', onclick: () => save(false) }),
          h('button', { class: 'btn ghost', type: 'button', text: 'Make it a draft again', onclick: () => save(true) })]
        : [h('button', { class: 'btn', type: 'button', text: 'Publish', onclick: () => save(false) }),
          h('button', { class: 'btn ghost', type: 'button', text: 'Save as a draft', onclick: () => save(true) })],
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => openJournal(e?.id) }),
      e ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Delete "${e.title}" for good? Notes under it will be left without a home.`)) return;
        await S.store.deleteJournal(e.id).catch((err) => toast(err.message));
        openJournal();
      } }) : null));
}

// ─── the calendar ───────────────────────────────────────────────────
// The date is worked out from the calendar document and the real (Eastern) clock, so it moves at midnight by itself
// even when nobody has the atlas open. Until the DM starts it, nothing here shows and shops keep their own 7-day timers.
const calDay = () => CAL.currentDay(S.calendar);          // null until the calendar has been started
const calHolidays = () => CAL.allHolidays(S.holidays);
const SEASON_ART = { summer: 'img/season-summer.webp', autumn: 'img/season-autumn.webp', winter: 'img/season-winter.webp', spring: 'img/season-spring.webp' };
const monthEmblem = (m) => `img/months/${CAL.MONTHS[m - 1].name.toLowerCase()}.webp`;
// The painted emblems of the five holidays that come with the calendar (ones the DM adds have none).
const holidayEmblem = (x) => x.builtin ? h('img', { class: 'cal-emblem', src: `img/holiday-${x.id}.webp`, alt: '', loading: 'lazy' }) : null;
const weekOf = (shop) => shopWeek(shop, Date.now(), calDay());
// "Firstday, the 8th of Solarius"
const dayText = (n) => { const d = CAL.dateOf(n); return `${CAL.WEEKDAYS[d.weekday].name}, the ${CAL.ordinal(d.dom)} of ${CAL.MONTHS[d.month - 1].name}`; };
const restockText = (st) => st.nextRestock ? daysUntil(st.nextRestock)
  : `on Firstday, the ${CAL.ordinal(CAL.dateOf(CAL.weekStart(calDay()) + 7).dom)} of ${CAL.MONTHS[CAL.dateOf(CAL.weekStart(calDay()) + 7).month - 1].name} (in ${st.daysLeft} day${st.daysLeft === 1 ? '' : 's'}${S.calendar?.paused ? ', if the calendar moves' : ''})`;

// Festivals the calendar has switched on by their dates, and holidays on today that are not shop festivals.
const calFestivals = () => { const d = calDay(); return d == null || S.calendar?.autoFestivals === false ? [] : CAL.festivalsOn(d, calHolidays()); };
const calHolidaysToday = () => { const d = calDay(); return d == null ? [] : CAL.holidaysOn(d, calHolidays()).filter((x) => !x.festival || !FESTIVALS[x.festival]); };

let calSeen = null;      // the day we last showed, to notice when it turns over
function onCalendar(c) { S.calendar = c; calChanged(); }
function onHolidays(list) { S.holidays = list; calChanged(); }
function onCalendarLog(list) { S.calendarLog = list; if (S.panel?.type === 'calendar') renderPanel(); }
function calChanged(fromClock) {
  const d = calDay();
  if (calSeen != null && d != null && d !== calSeen && (fromClock || !isDM())) noteNewDay(calSeen, d);
  calSeen = d;
  updateCalButton();
  updateFestBar();
  if (remAnnounced) announceReminders(!!fromClock);
  refreshCalViews(fromClock);
}
function refreshCalViews(fromClock) {
  if (!['calendar', 'shop', 'market', 'sell', 'backpack'].includes(S.panel?.type)) return;
  if (fromClock && document.activeElement?.closest?.('#panelBody input, #panelBody textarea, #panelBody select')) return;
  renderPanel();
}
// Told to everyone who has the atlas open when the date changes: a new day, and a new week with new stock.
function noteNewDay(before, d) {
  const weekTurned = CAL.dateOf(d).week !== CAL.dateOf(before).week;
  toast(`${weekTurned && d > before ? 'A new week begins. ' : ''}It is now ${CAL.formatDate(d, true)}.${weekTurned && d > before ? ' The shops have restocked.' : ''}`);
}
function startCalendarClock() {
  const tick = () => { if (calDay() !== calSeen) calChanged(true); };
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}

function updateCalButton() {
  const btn = $('#calendarBtn');
  if (!btn) return;
  const d = calDay();
  btn.hidden = d == null && !isDM();
  const dt = d == null ? null : CAL.dateOf(d);
  $('#calNum').textContent = dt ? String(dt.dom) : '';
  const due = dueNow().length;
  btn.classList.toggle('alert', due > 0);
  btn.title = dt ? `${CAL.formatDate(dt)}${S.calendar?.paused ? ' (paused)' : ''}${due ? ` \u00b7 ${due} reminder${due === 1 ? '' : 's'} due` : ''}` : 'The calendar (not started yet)';
}

function openCalendar(opts = {}) {
  S.pinId = null; highlightPin();
  const d = calDay(), dt = d == null ? null : CAL.dateOf(d);
  S.panel = { type: 'calendar', id: 'cal', cycle: dt?.cycle, month: dt?.month, sel: d, ...opts };
  renderPanel();
}

// A line for the DM's history of the date, and the toast that says what changed.
async function logCalendar(entry) { try { return await S.store.addCalendarLog(entry); } catch (e) { console.warn('Could not log the calendar:', e); return null; } }

// The DM moves the date: forward (or back) by some days.
async function moveCalendar(days, note) {
  days = Math.round(Number(days) || 0);
  if (!days) { toast('Choose how many days.'); return; }
  const from = calDay() ?? 0, next = CAL.advanced(S.calendar, days);
  try {
    await S.store.saveCalendar(next);
    const passed = days > 0 ? CAL.holidaysBetween(from, next.day, calHolidays()) : [];
    const id = await logCalendar({ kind: 'advance', days: next.day - from, from, to: next.day, note: String(note || '').slice(0, 160), passed: passed.map((x) => x.holiday.name).slice(0, 8) });
    const weeks = CAL.dateOf(next.day).week - CAL.dateOf(from).week;
    const rems = days > 0 ? CAL.remindersBetween(from, next.day, S.reminders) : [];
    toast(`${days > 0 ? 'Moved on' : 'Moved back'} ${Math.abs(next.day - from)} day${Math.abs(next.day - from) === 1 ? '' : 's'} to ${CAL.formatDate(next.day, true)}.${weeks > 0 ? ' The shops have restocked.' : ''}${passed.length ? ` Passed: ${passed.map((x) => x.holiday.name).join(', ')}.` : ''}${rems.length ? ` Reminders due: ${rems.map((r) => r.title).join('; ')}.` : ''}`,
      'Undo', () => undoMove(id));
  } catch (e) { toast('Could not move the date: ' + e.message); }
}
// Set the exact date (also how the calendar is started).
async function setCalendar(cycle, month, dom, note) {
  const from = calDay(), to = CAL.toDayNumber(cycle, month, dom), starting = from == null;
  try {
    await S.store.saveCalendar({ ...CAL.anchored(S.calendar, to), autoFestivals: S.calendar?.autoFestivals !== false });
    await logCalendar({ kind: starting ? 'start' : 'set', days: starting ? 0 : to - from, from: from ?? to, to, note: String(note || '').slice(0, 160), passed: [] });
    toast(starting ? `The calendar is running. It is ${CAL.formatDate(to, true)}.` : `The date is now ${CAL.formatDate(to, true)}.`);
  } catch (e) { toast('Could not set the date: ' + e.message); }
}
async function pauseCalendar(on) {
  const d = calDay();
  try {
    await S.store.saveCalendar(on ? CAL.paused(S.calendar) : CAL.resumed(S.calendar));
    await logCalendar({ kind: on ? 'pause' : 'resume', days: 0, from: d, to: d, note: '', passed: [] });
    toast(on ? 'The calendar is paused. The date stands still until you resume it.' : 'The calendar is running again.');
  } catch (e) { toast('Could not change that: ' + e.message); }
}
// Take back the last move of the date.
async function undoMove(id) {
  const last = (id && S.calendarLog.find((x) => x.id === id)) || [...S.calendarLog].sort((a, b) => b.at - a.at).find((x) => ['advance', 'set'].includes(x.kind) && !x.undone);
  if (!last || last.undone) { toast('There is nothing to undo.'); return; }
  const undo = last.to - last.from, from = calDay() ?? 0, next = CAL.advanced(S.calendar, -undo);
  try {
    await S.store.saveCalendar(next);
    await S.store.updateCalendarLog(last.id, { undone: true });
    await logCalendar({ kind: 'undo', days: next.day - from, from, to: next.day, note: `Took back the move of ${undo} day${Math.abs(undo) === 1 ? '' : 's'}`, passed: [] });
    toast(`Undone. It is ${CAL.formatDate(next.day, true)} again.`);
  } catch (e) { toast('Could not undo: ' + e.message); }
}

function calendarView() {
  const P = S.panel, d = calDay();
  if (d == null) return calStartView();
  const dt = CAL.dateOf(d), season = CAL.SEASONS[dt.season], hols = calHolidays(), todays = CAL.holidaysOn(d, hols);
  const wrap = h('div', { class: 'cal' });

  wrap.append(h('header', { class: `cal-head s-${season.id}`, style: `background-image:linear-gradient(180deg,rgba(20,12,6,.3),rgba(20,12,6,.78)),url('${SEASON_ART[season.id]}')` },
    h('img', { class: 'cal-sun', src: 'img/sun.webp', alt: '' }),
    h('div', { class: 'cal-eyebrow', text: 'The Sacred Calendar of the Sollaran Archonate' }),
    h('h2', { class: 'cal-weekday', text: CAL.WEEKDAYS[dt.weekday].name }),
    h('p', { class: 'cal-date', text: `The ${CAL.ordinal(dt.dom)} of ${CAL.MONTHS[dt.month - 1].name}, Cycle ${dt.cycle}` }),
    h('p', { class: 'cal-season', text: `${season.name} · ${season.title}` }),
    S.calendar.paused ? h('p', { class: 'cal-paused', text: 'The calendar is paused.' }) : null));
  wrap.append(h('p', { class: 'cal-note', text: `${CAL.WEEKDAYS[dt.weekday].name}: ${CAL.WEEKDAYS[dt.weekday].blurb} ${dt.weekday === 0 ? 'A new week begins, and the shops restock.' : `The shops restock in ${CAL.daysToFirstday(d)} day${CAL.daysToFirstday(d) === 1 ? '' : 's'}, on Firstday.`}` }));
  if (isDM() && dueNow().length) wrap.append(h('div', { class: 'cal-due', id: 'calDue' }, h('strong', { text: 'Reminders due' }), ...dueNow().map((r) => remRow(r, d))));
  if (todays.length) wrap.append(...todays.map((x) => h('div', { class: 'fest-note cal-today-hol' }, holidayEmblem(x), h('div', {}, h('strong', { text: `✦ ${x.name}` }), x.blurb || ''))));

  // the month shown, with ‹ › to look at others
  const shown = { cycle: P.cycle ?? dt.cycle, month: P.month ?? dt.month };
  const goMonth = (delta) => {
    let m = shown.month + delta, c = shown.cycle;
    if (m < 1) { m = 12; c = Math.max(1, c - 1); } else if (m > 12) { m = 1; c += 1; }
    P.cycle = c; P.month = m; renderPanel();
  };
  const mo = CAL.MONTHS[shown.month - 1], mSeason = CAL.SEASONS[Math.floor((shown.month - 1) / 3)];
  wrap.append(h('div', { class: `cal-month-bar s-${mSeason.id}` },
    h('button', { class: 'icon-btn small', type: 'button', title: 'Last month', 'aria-label': 'Last month', onclick: () => goMonth(-1) }, h('span', { text: '‹' })),
    h('img', { class: 'cal-month-emblem', src: monthEmblem(shown.month), alt: '' }),
    h('div', { class: 'cal-month-name' }, h('strong', { text: `${shown.month}. ${mo.name}` }), h('small', { text: `${mo.title} · Cycle ${shown.cycle}` })),
    h('button', { class: 'icon-btn small', type: 'button', title: 'Next month', 'aria-label': 'Next month', onclick: () => goMonth(1) }, h('span', { text: '›' }))));
  wrap.append(h('p', { class: 'cal-blurb', text: mo.blurb }));
  wrap.append(monthGrid(shown.cycle, shown.month, d, P.sel, hols));
  if (shown.cycle !== dt.cycle || shown.month !== dt.month) {
    wrap.append(h('button', { class: 'btn small ghost cal-today-btn', type: 'button', text: 'Back to today', onclick: () => { P.cycle = dt.cycle; P.month = dt.month; P.sel = d; renderPanel(); } }));
  }
  wrap.append(selectedDay(P.sel ?? d, d, hols));

  // the twelve months, by season
  wrap.append(h('div', { class: 'cal-year', 'aria-label': 'The twelve months' }, ...CAL.SEASONS.map((s, si) =>
    h('div', { class: `cal-season-col s-${s.id}` }, h('span', { class: 'cal-season-name', text: s.name }),
      ...[0, 1, 2].map((k) => {
        const m = si * 3 + k + 1;
        return h('button', { type: 'button', class: `cal-m${m === shown.month ? ' on' : ''}${m === dt.month && shown.cycle === dt.cycle ? ' now' : ''}`, title: CAL.MONTHS[m - 1].title,
          onclick: () => { P.month = m; renderPanel(); } }, `${m}. ${CAL.MONTHS[m - 1].name}`);
      })))));

  // what is coming
  const coming = [];
  for (let from = d + 1, i = 0; coming.length < 3 && i < 8; i++) {
    const nx = CAL.nextHoliday(from, hols.filter((x) => !coming.some((c) => c.holiday === x)));
    if (!nx) break;
    coming.push(nx); from = nx.n + 1;
  }
  const todayStarts = todays.filter((x) => !CAL.occursOn(x, d - 1));
  wrap.append(h('div', { class: 'cal-coming' }, h('strong', { text: 'Coming up' }),
    ...(todayStarts.length || coming.length ? [...todayStarts.map((x) => h('p', {}, h('b', { text: x.name }), ' is today.')),
      ...coming.map((c) => h('p', {}, h('b', { text: c.holiday.name }), ` ${dayText(c.n)}, in ${c.n - d} day${c.n - d === 1 ? '' : 's'}.`, c.holiday.hidden && isDM() ? h('em', { text: ' (hidden from players)' }) : null))]
      : [h('p', { class: 'muted', text: 'No holidays in sight.' })])));

  wrap.append(holidayList(hols));
  if (isDM()) wrap.append(reminderList(d), calendarDM(d, dt));
  return wrap;
}

// Before the calendar exists: players wait, and the DM sets the date.
function calStartView() {
  const wrap = h('div', { class: 'cal' }, h('h2', { class: 'codex-title', text: 'The Sacred Calendar' }));
  if (!isDM()) { wrap.append(h('p', { class: 'muted', text: 'The calendar has not been set yet. Ask your DM.' })); return wrap; }
  const cycle = h('input', { type: 'number', id: 'calStartCycle', min: 1, max: 99999, value: 742 });
  const month = h('select', { id: 'calStartMonth' }, ...CAL.MONTHS.map((m, i) => h('option', { value: i + 1, text: `${i + 1}. ${m.name}`, selected: i === 4 })));
  const day = h('select', { id: 'calStartDay' }, ...Array.from({ length: 28 }, (_, i) => h('option', { value: i + 1, text: `${i + 1}${CAL.WEEKDAYS[i % 7].name ? ` (${CAL.WEEKDAYS[i % 7].name})` : ''}`, selected: i === 1 })));
  wrap.append(
    h('p', { text: 'Set the date it is in the campaign now. From then on the calendar moves on by itself, one day for each real day (the day turns over at midnight Eastern), even when nobody has the atlas open. Every shop will restock on each Firstday. You move the date by hand for travel and downtime.' }),
    h('div', { class: 'row gen-pickers' }, field('Month', month), field('Day', day), field('Cycle', cycle)),
    h('button', { class: 'btn', id: 'calStartBtn', type: 'button', text: 'Start the calendar', onclick: () => setCalendar(Number(cycle.value) || 742, Number(month.value), Number(day.value), 'The calendar was started') }));
  return wrap;
}

function monthGrid(cycle, month, today, sel, hols) {
  const first = CAL.toDayNumber(cycle, month, 1);
  const grid = h('div', { class: 'cal-grid', role: 'grid', 'aria-label': `${CAL.MONTHS[month - 1].name}, Cycle ${cycle}` },
    ...CAL.WEEKDAYS.map((w, i) => h('span', { class: 'cal-wd', title: w.name, text: CAL.ordinal(i + 1) })));
  for (let i = 0; i < CAL.MONTH_DAYS; i++) {
    const n = first + i, here = CAL.holidaysOn(n, hols);
    const cls = ['cal-day', n === today ? 'today' : '', n < today ? 'past' : '', n === sel ? 'sel' : '', here.length ? 'hol' : '', i % 7 === 0 ? 'fd' : '', isDM() && CAL.remindersOn(S.reminders, n).length ? 'rem' : ''].filter(Boolean).join(' ');
    grid.append(h('button', { type: 'button', class: cls, 'data-n': n, 'aria-label': `${dayText(n)}${here.length ? `: ${here.map((x) => x.name).join(', ')}` : ''}${n === today ? ' (today)' : ''}${cls.includes(' rem') || cls.endsWith('rem') ? ' (reminder)' : ''}`,
      title: here.length ? here.map((x) => x.name).join(', ') : dayText(n), style: here.length ? `--hc:${here[0].color || '#b8862b'}` : null,
      onclick: () => { S.panel.sel = n; renderPanel(); } },
    h('span', { text: String(i + 1) }), here.length ? h('i', { class: 'cal-dot', 'aria-hidden': 'true' }) : null));
  }
  return grid;
}

// The day picked on the grid: what it is, what falls on it, and (for the DM) what can be done with it.
function selectedDay(n, today, hols) {
  const here = CAL.holidaysOn(n, hols), dt = CAL.dateOf(n), rel = n === today ? 'Today' : n > today ? `In ${n - today} day${n - today === 1 ? '' : 's'}` : `${today - n} day${today - n === 1 ? '' : 's'} ago`;
  return h('div', { class: 'cal-detail' },
    h('strong', { text: CAL.formatDate(dt) }), h('small', { text: rel }),
    h('p', { class: 'muted', text: `${CAL.WEEKDAYS[dt.weekday].name}: ${CAL.WEEKDAYS[dt.weekday].blurb}` }),
    ...here.map((x) => h('div', { class: 'cal-hol-item', style: `--hc:${x.color || '#b8862b'}` }, holidayEmblem(x), h('div', {}, h('b', { text: x.name }),
      x.span > 1 ? h('small', { text: ` ${x.span} days` }) : null, x.hidden && isDM() ? h('small', { text: ' hidden from players' }) : null, x.blurb ? h('p', { text: x.blurb }) : null))),
    ...(isDM() ? CAL.remindersOn(S.reminders, n).map((r) => remRow(r, today)) : []),
    isDM() ? h('div', { class: 'row' },
      n !== today ? h('button', { class: 'btn small ghost', type: 'button', text: 'Make this today', onclick: () => { if (confirm(`Set the date to ${CAL.formatDate(n)}?`)) setCalendar(dt.cycle, dt.month, dt.dom, 'Set from the calendar'); } }) : null,
      h('button', { class: 'btn small ghost', type: 'button', text: '+ Add a holiday here', onclick: () => openHolidayEditor(null, { month: dt.month, day: dt.dom, cycle: dt.cycle }) }),
      h('button', { class: 'btn small ghost', type: 'button', text: '+ Add a reminder here', onclick: () => openReminderEditor(null, { month: dt.month, day: dt.dom, cycle: dt.cycle }) })) : null);
}

function holidayList(hols) {
  const sorted = [...hols].sort((a, b) => a.month - b.month || a.day - b.day);
  return h('details', { class: 'legend cal-holidays' }, h('summary', { text: `Holidays (${sorted.length})` }),
    h('ul', { class: 'cal-hol-list' }, ...sorted.map((x) => h('li', { style: `--hc:${x.color || '#b8862b'}` },
      h('span', { class: 'cal-dot' }), h('b', { text: x.name }),
      h('small', { text: ` ${x.day} ${CAL.MONTHS[x.month - 1].name}${x.repeat === 'once' ? `, Cycle ${x.cycle} only` : ''}${x.span > 1 ? `, ${x.span} days` : ''}${x.hidden && isDM() ? ', hidden from players' : ''}` }),
      isDM() && !x.builtin ? h('button', { class: 'linklike', type: 'button', text: 'edit', onclick: () => openHolidayEditor(x) }) : null))),
    isDM() ? h('button', { class: 'btn small ghost', type: 'button', text: '+ Add a holiday', onclick: () => openHolidayEditor(null) }) : null);
}

// The DM's controls: move the date, set it, pause it, and the history.
function calendarDM(d, dt) {
  const days = h('input', { type: 'number', id: 'calDays', min: -400, max: 400, value: 1, 'aria-label': 'Days' });
  const note = h('input', { type: 'text', id: 'calNote', maxlength: 160, placeholder: 'Why? (e.g. travelled to Lynport)', 'aria-label': 'Reason' });
  const quick = (label, n) => h('button', { class: 'btn small ghost', type: 'button', text: label, onclick: () => moveCalendar(n, note.value) });
  const cycle = h('input', { type: 'number', id: 'calSetCycle', min: 1, max: 99999, value: dt.cycle });
  const month = h('select', { id: 'calSetMonth' }, ...CAL.MONTHS.map((m, i) => h('option', { value: i + 1, text: `${i + 1}. ${m.name}`, selected: i + 1 === dt.month })));
  const day = h('select', { id: 'calSetDay' }, ...Array.from({ length: 28 }, (_, i) => h('option', { value: i + 1, text: String(i + 1), selected: i + 1 === dt.dom })));
  const lastMove = [...S.calendarLog].sort((a, b) => b.at - a.at).find((x) => ['advance', 'set'].includes(x.kind) && !x.undone);
  const history = [...S.calendarLog].sort((a, b) => b.at - a.at).slice(0, 12);
  const kindText = { start: 'Started', advance: 'Moved', set: 'Set', pause: 'Paused', resume: 'Resumed', undo: 'Undone' };
  return h('details', { class: 'legend cal-dm', open: true }, h('summary', { text: 'Move the calendar (DM)' }),
    h('p', { class: 'muted', text: 'The date moves on by itself at midnight Eastern. Use these for travel, rests and downtime. Every shop restocks when the date reaches a Firstday.' }),
    h('div', { class: 'row' }, quick('+1 day', 1), quick('+3 days', 3), quick('+1 week', 7), quick('+1 month', 28), quick('−1 day', -1)),
    h('div', { class: 'row' }, field('Days', days), field('Reason (kept in the history)', note)),
    h('div', { class: 'row' }, h('button', { class: 'btn small', id: 'calMoveBtn', type: 'button', text: 'Move the date', onclick: () => moveCalendar(Number(days.value), note.value) }),
      lastMove ? h('button', { class: 'btn small ghost', id: 'calUndoBtn', type: 'button', text: 'Undo the last move', onclick: () => undoMove() }) : null),
    h('div', { class: 'cal-set' }, h('strong', { text: 'Set the exact date' }),
      h('div', { class: 'row gen-pickers' }, field('Month', month), field('Day', day), field('Cycle', cycle)),
      h('button', { class: 'btn small ghost', id: 'calSetBtn', type: 'button', text: 'Set the date', onclick: () => { if (confirm('Set the date to this? The shops will restock if it lands in a new week.')) setCalendar(Number(cycle.value) || dt.cycle, Number(month.value), Number(day.value), note.value || 'Set by the DM'); } })),
    h('div', { class: 'row' },
      h('button', { class: 'btn small ghost', id: 'calPauseBtn', type: 'button', text: S.calendar.paused ? 'Resume the calendar' : 'Pause the calendar', onclick: () => pauseCalendar(!S.calendar.paused) }),
      h('small', { class: 'muted', text: S.calendar.paused ? 'It is standing still, so it will not move until you resume it.' : 'Pause it for weeks the party is not playing, so no days slip by.' })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'calAutoFest', checked: S.calendar.autoFestivals !== false, onchange: (e) => S.store.saveCalendar({ autoFestivals: e.target.checked }).catch((err) => toast('Could not change it: ' + err.message)) }),
      ' Festivals switch on by themselves on their dates'),
    history.length ? h('details', { class: 'legend' }, h('summary', { text: 'History of the date' }),
      h('ul', { class: 'sales cal-history' }, ...history.map((x) => h('li', { class: x.undone ? 'undone' : '', text:
        `${kindText[x.kind] || x.kind}${x.kind === 'advance' || x.kind === 'undo' ? ` ${x.days > 0 ? '+' : ''}${x.days} day${Math.abs(x.days) === 1 ? '' : 's'}` : ''} → ${CAL.formatDate(x.to, true)}${x.note ? `. ${x.note}` : ''}${x.passed?.length ? `. Passed: ${x.passed.join(', ')}` : ''} · ${ago(x.at)}` })))) : null);
}

// ── the DM's reminders: a note pinned to a day, for the DM alone ────
const dueNow = () => (isDM() && calDay() != null ? CAL.dueReminders(S.reminders, calDay()) : []);
let remAnnounced = null, remSaid = false;     // the reminders already announced; null until the first list arrives
function onReminders(list) {
  S.reminders = list;
  remAnnounced ||= new Set();
  announceReminders(false);
  updateCalButton();
  if (S.panel?.type === 'calendar') renderPanel();
}
// Tell the DM about reminders that have come due: when the atlas opens, and when the date reaches them by itself.
function announceReminders(say) {
  if (!remSaid && calDay() != null) { say = true; remSaid = true; }
  const fresh = dueNow().filter((r) => !remAnnounced.has(r.id));
  fresh.forEach((r) => remAnnounced.add(r.id));
  if (say && fresh.length) toast(`Reminder${fresh.length > 1 ? 's' : ''} due: ${fresh.map((r) => r.title).join('; ')}.`, 'Open the calendar', () => openCalendar());
}
function remWhen(r, today) {
  const d = r.day - today;
  return d === 0 ? 'Today' : d > 0 ? `In ${d} day${d === 1 ? '' : 's'}, ${dayText(r.day)}` : `Due ${-d} day${d === -1 ? '' : 's'} ago, ${dayText(r.day)}`;
}
function remRow(r, today) {
  return h('div', { class: `cal-rem${r.done ? ' done' : ''}` },
    h('div', {}, h('b', { text: r.title }), h('small', { text: remWhen(r, today) }), r.note ? h('p', { text: r.note }) : null),
    h('div', { class: 'row' },
      r.done ? null : h('button', { class: 'btn small', type: 'button', text: 'Done', title: 'Mark it done', onclick: () => S.store.saveReminder({ done: true, doneAt: Date.now() }, r.id).catch((e) => toast(e.message)) }),
      h('button', { class: 'linklike', type: 'button', text: 'edit', onclick: () => openReminderEditor(r) })));
}
function reminderList(today) {
  const open = [...S.reminders].filter((r) => !r.done).sort((a, b) => a.day - b.day), done = S.reminders.filter((r) => r.done).sort((a, b) => b.day - a.day).slice(0, 10);
  return h('details', { class: 'legend cal-reminders', open: open.length > 0 }, h('summary', { text: `Reminders (${open.length})` }),
    h('p', { class: 'muted', text: 'Notes pinned to a date, for you alone. The calendar button shows a dot when one is due, and moving the date tells you which you went over.' }),
    open.length ? h('div', {}, ...open.map((r) => remRow(r, today))) : h('p', { class: 'muted', text: 'None waiting.' }),
    done.length ? h('details', { class: 'legend' }, h('summary', { text: `Done (${done.length})` }), h('div', {}, ...done.map((r) => remRow(r, today)))) : null,
    h('button', { class: 'btn small ghost', id: 'remAdd', type: 'button', text: '+ Add a reminder', onclick: () => openReminderEditor(null) }));
}
function openReminderEditor(rem, preset) { S.panel = { type: 'reminderEdit', id: rem?.id || 'new', preset: rem ? null : preset || null }; renderPanel(); }
function reminderEditView() {
  const P = S.panel, isNew = P.id === 'new', r = isNew ? null : S.reminders.find((y) => y.id === P.id);
  if (!isDM()) return h('p', { class: 'muted', text: 'Only the DM has reminders.' });
  if (!isNew && !r) return h('p', { class: 'muted', text: 'That reminder no longer exists.' });
  const at = r ? CAL.dateOf(r.day) : P.preset || (calDay() != null ? CAL.dateOf(calDay()) : { month: 1, dom: 1, day: 1, cycle: 742 });
  const pre = { month: at.month, dom: at.dom ?? at.day, cycle: at.cycle };
  const title = h('input', { type: 'text', id: 'remTitle', maxlength: 100, value: r?.title || '', placeholder: 'e.g. The cult finishes its ritual' });
  const note = h('textarea', { id: 'remNote', rows: 4, maxlength: 400, placeholder: 'What should you remember?' }); note.value = r?.note || '';
  const month = h('select', { id: 'remMonth' }, ...CAL.MONTHS.map((m, i) => h('option', { value: i + 1, text: `${i + 1}. ${m.name}`, selected: i + 1 === pre.month })));
  const day = h('select', { id: 'remDay' }, ...Array.from({ length: 28 }, (_, i) => h('option', { value: i + 1, text: String(i + 1), selected: i + 1 === pre.dom })));
  const cycle = h('input', { type: 'number', id: 'remCycle', min: 1, max: 99999, value: pre.cycle });
  const inDays = h('input', { type: 'number', id: 'remInDays', min: 0, max: 100000, placeholder: 'e.g. 12' });
  const back = () => openCalendar();
  const save = async () => {
    const data = CAL.reminderFrom({ title: title.value, note: note.value, month: month.value, dom: day.value, cycle: cycle.value, inDays: inDays.value, done: r?.done }, calDay());
    if (data.error) { toast(data.error); return; }
    try { await S.store.saveReminder(data, r?.id); toast('Reminder saved.'); back(); } catch (e) { toast('Could not save: ' + e.message); }
  };
  return h('form', { class: 'editor', onsubmit: (ev) => ev.preventDefault() },
    h('h2', { class: 'codex-title', text: isNew ? 'New reminder' : 'Edit reminder' }),
    field('Title', title), field('Note', note),
    h('div', { class: 'row gen-pickers' }, field('Month', month), field('Day', day), field('Cycle', cycle)),
    field('Or: days from today', inDays, 'If you fill this in, it is used instead of the date above.'),
    h('div', { class: 'row' }, h('button', { class: 'btn', id: 'remSave', type: 'button', text: 'Save', onclick: save }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: back }),
      r ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => { if (!confirm(`Delete "${r.title}"?`)) return; await S.store.deleteReminder(r.id).catch((e) => toast(e.message)); back(); } }) : null));
}

// Add or change a holiday (DM).
function openHolidayEditor(hol, preset) {
  S.panel = { type: 'holidayEdit', id: hol?.id || 'new', preset: hol ? null : preset || null };
  renderPanel();
}
function holidayEditView() {
  const P = S.panel, isNew = P.id === 'new', x = isNew ? null : S.holidays.find((y) => y.id === P.id);
  if (!isDM()) return h('p', { class: 'muted', text: 'Only the DM changes holidays.' });
  if (!isNew && !x) return h('p', { class: 'muted', text: 'That holiday no longer exists.' });
  const pre = P.preset || {}, back = () => openCalendar();
  const name = h('input', { type: 'text', id: 'holName', maxlength: 80, value: x?.name || '', placeholder: 'e.g. The Harvest Moot' });
  const month = h('select', { id: 'holMonth' }, ...CAL.MONTHS.map((m, i) => h('option', { value: i + 1, text: `${i + 1}. ${m.name}`, selected: i + 1 === (x?.month ?? pre.month ?? 1) })));
  const day = h('select', { id: 'holDay' }, ...Array.from({ length: 28 }, (_, i) => h('option', { value: i + 1, text: String(i + 1), selected: i + 1 === (x?.day ?? pre.day ?? 1) })));
  const repeat = h('select', { id: 'holRepeat' }, h('option', { value: 'yearly', text: 'Every cycle', selected: (x?.repeat || 'yearly') === 'yearly' }), h('option', { value: 'once', text: 'Once, in one cycle', selected: x?.repeat === 'once' }));
  const cycle = h('input', { type: 'number', id: 'holCycle', min: 1, max: 99999, value: x?.cycle ?? pre.cycle ?? (calDay() != null ? CAL.dateOf(calDay()).cycle : 742) });
  const span = h('input', { type: 'number', id: 'holSpan', min: 1, max: 28, value: x?.span ?? 1 });
  const color = h('input', { type: 'color', id: 'holColor', value: x?.color || '#b8862b' });
  const blurb = h('textarea', { id: 'holBlurb', rows: 4, maxlength: 600, placeholder: 'What happens on this day?' }); blurb.value = x?.blurb || '';
  const hidden = h('input', { type: 'checkbox', id: 'holHidden', checked: !!x?.hidden });
  const cycleField = field('Which cycle', cycle);
  const showCycle = () => { cycleField.hidden = repeat.value !== 'once'; };
  repeat.onchange = showCycle; showCycle();
  const save = async () => {
    const data = CAL.holidayFrom({ name: name.value, month: month.value, day: day.value, repeat: repeat.value, cycle: cycle.value, span: span.value, blurb: blurb.value, color: color.value, hidden: hidden.checked });
    if (data.error) { toast(data.error); return; }
    try { await S.store.saveHoliday(data, x?.id); toast('Holiday saved.'); back(); } catch (e) { toast('Could not save: ' + e.message); }
  };
  return h('form', { class: 'editor', onsubmit: (ev) => ev.preventDefault() },
    h('h2', { class: 'codex-title', text: isNew ? 'New holiday' : 'Edit holiday' }),
    field('Name', name),
    h('div', { class: 'row gen-pickers' }, field('Month', month), field('Day', day)),
    h('div', { class: 'row gen-pickers' }, field('Repeats', repeat), cycleField),
    h('div', { class: 'row gen-pickers' }, field('Lasts (days)', span), field('Colour', color)),
    field('About it', blurb),
    h('label', { class: 'check' }, hidden, ' Hide it from the players (they will not see it on the calendar)'),
    h('div', { class: 'row' }, h('button', { class: 'btn', id: 'holSave', type: 'button', text: 'Save', onclick: save }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: back }),
      x ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Delete "${x.name}"?`)) return;
        await S.store.deleteHoliday(x.id).catch((e) => toast(e.message));
        back();
      } }) : null));
}

// ─── backup and restore (DM) ────────────────────────────────────────
// One file holds everything in the atlas. Restoring never wipes anything: it shows what is missing (deleted since)
// and what has changed since the backup, and only puts back what the DM ticks. See js/backup.js.
const lastBackup = () => Number(lsGet('atlas-last-backup')) || 0;
function downloadFile(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
// Read everything, save it as a file, and hand back what was read.
async function takeBackup(tag = 'backup') {
  const current = await S.store.readEverything();
  const backup = BK.makeBackup(current, { project: S.store.projectId || '', by: S.store.displayName || 'The DM' });
  downloadFile(BK.backupFileName(new Date(), tag), JSON.stringify(backup));
  if (tag === 'backup') lsSet('atlas-last-backup', String(Date.now()));
  return { backup, current };
}
const countItems = (counts) => Object.values(counts || {}).reduce((n, c) => n + c, 0);
// Once per visit, a quiet nudge if it has been a while.
function nudgeBackup() {
  if (!isDM()) return;
  const last = lastBackup(), days = last ? (Date.now() - last) / 86400000 : Infinity;
  if (days > 14) setTimeout(() => toast(last ? `It has been ${Math.floor(days)} days since your last backup.` : 'You have not made a backup of the atlas yet.', 'Back up', () => openBackup()), 6000);
}

function openBackup() { S.pinId = null; highlightPin(); S.panel = { type: 'backup', id: 'b', stage: 'idle' }; renderPanel(); }

function backupView() {
  const P = S.panel, last = lastBackup();
  if (!isDM()) return h('p', { class: 'muted', text: 'Only the DM keeps backups.' });
  const wrap = h('div', { class: 'codex backup' },
    h('div', { class: 'codex-kind', html: '<span>Backup</span>' }),
    h('h2', { class: 'codex-title', text: 'Backup and restore' }),
    h('h3', { class: 'notes-title', text: 'Make a backup' }),
    h('p', { text: 'Saves everything to one file on your computer: pages, pins, people, DM secrets, shops, loot, backpacks, the calendar and the journal. Players’ private notes are not included.' }),
    h('p', { class: 'muted', id: 'bkLast', text: last ? `Your last backup from this browser was ${ago(last)}.` : 'You have not made a backup from this browser yet.' }),
    h('div', { class: 'row' }, h('button', { class: 'btn', id: 'bkMake', type: 'button', text: 'Download a backup now', onclick: async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Reading the atlas…';
      try { const { backup } = await takeBackup(); toast(`Backup saved: ${countItems(backup.counts).toLocaleString()} items.`); }
      catch (err) { toast('Could not make the backup: ' + err.message); }
      if (S.panel?.type === 'backup') renderPanel();
    } })),
    h('div', { class: 'warn' }, h('p', { text: 'Keep the file private. It holds your DM secrets and hidden pages.' })),
    h('h3', { class: 'notes-title', text: 'Put things back' }),
    h('p', { text: 'Choose a backup file. The atlas compares it with what is here now and shows what is missing and what has changed. You tick what you want back. Nothing else is touched, and nothing is ever deleted.' }));
  wrap.append(restorePart(P));
  return wrap;
}

function restorePart(P) {
  const box = h('div', { class: 'bk-restore' });
  const file = h('input', { type: 'file', id: 'bkFile', accept: '.json,application/json', onchange: async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const backup = JSON.parse(await f.text()), ok = BK.checkBackup(backup);
      if (!ok.ok) { P.stage = 'idle'; P.error = ok.error; renderPanel(); return; }
      P.stage = 'reading'; P.error = ''; renderPanel();
      const current = await S.store.readEverything();
      P.backup = { createdAt: backup.createdAt, by: backup.by, project: backup.project, counts: ok.counts };
      P.plan = BK.planRestore(backup, current);
      P.picked = new Set(P.plan.missing.filter((x) => BK.TICKED_WHEN_MISSING.includes(x.col)).map((x) => `${x.col}/${x.id}`));
      P.stage = 'ready'; renderPanel();
    } catch (err) { P.stage = 'idle'; P.error = /JSON/.test(err.message) ? 'That file is not a readable backup.' : err.message; renderPanel(); }
  } });
  box.append(field('The backup file', file));
  if (P.error) box.append(h('p', { class: 'bk-error', id: 'bkError', text: P.error }));
  if (P.stage === 'reading') box.append(h('p', { class: 'muted', text: 'Comparing it with the atlas as it is now…' }));
  if (P.stage === 'done') box.append(h('div', { class: 'note', id: 'bkDone' }, h('p', { text: P.result })));
  if (P.stage !== 'ready') return box;

  const { plan, backup } = P, key = (x) => `${x.col}/${x.id}`;
  const apply = h('button', { class: 'btn', id: 'bkApply', type: 'button' });
  const refresh = () => { const n = P.picked.size; apply.textContent = n ? `Put back ${n} selected` : 'Nothing selected'; apply.disabled = !n; };
  const group = (title, items, withNow) => {
    if (!items.length) return null;
    const byCol = new Map();
    for (const x of items) { if (!byCol.has(x.col)) byCol.set(x.col, []); byCol.get(x.col).push(x); }
    return h('div', { class: 'bk-group' }, h('h4', { class: 'bk-title', text: `${title} (${items.length})` }),
      ...[...byCol].map(([col, list]) => {
        const rows = list.map((x) => {
          const cb = h('input', { type: 'checkbox', checked: P.picked.has(key(x)), 'data-key': key(x), onchange: (e) => { if (e.target.checked) P.picked.add(key(x)); else P.picked.delete(key(x)); refresh(); } });
          return h('label', { class: 'check bk-item' }, cb, h('span', {}, x.label, withNow && x.now !== x.label ? h('small', { text: ` (now: ${x.now})` }) : null));
        });
        const all = h('input', { type: 'checkbox', checked: list.every((x) => P.picked.has(key(x))), onchange: (e) => {
          list.forEach((x) => (e.target.checked ? P.picked.add(key(x)) : P.picked.delete(key(x))));
          rows.forEach((r) => { r.querySelector('input').checked = e.target.checked; }); refresh();
        } });
        return h('details', { class: 'legend bk-col', open: list.length <= 8 }, h('summary', { text: `${BK.LABELS[col] || col} (${list.length})` }),
          h('label', { class: 'check bk-all' }, all, ' Select all'), ...rows);
      }));
  };
  box.append(...[
    h('div', { class: 'bk-meta', id: 'bkMeta' }, h('strong', { text: `Backup from ${new Date(backup.createdAt).toLocaleString()}` }), h('small', { text: ` · ${countItems(backup.counts).toLocaleString()} items${backup.by ? ` · by ${backup.by}` : ''}` })),
    backup.project && S.store.projectId && backup.project !== S.store.projectId ? h('div', { class: 'warn' }, h('p', { text: `This backup was made from a different atlas (${backup.project}). Check that it is the one you mean.` })) : null,
    !plan.missing.length && !plan.changed.length ? h('p', { id: 'bkNothing', text: 'Nothing is missing, and nothing you can put back has changed. The atlas matches this backup.' }) : null,
    group('Missing now', plan.missing, false),
    group('Changed since', plan.changed, true),
    plan.changed.length ? h('p', { class: 'muted', text: 'Putting a changed item back replaces the newer version with the one in the backup.' }) : null,
    h('p', { class: 'muted', text: 'Money, stock, history and the calendar’s date keep moving, so they are only offered when something has been deleted.' }),
    h('div', { class: 'row' }, apply, h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => { P.stage = 'idle'; renderPanel(); } })),
  ].filter(Boolean));
  apply.onclick = async () => {
    const items = [...plan.missing, ...plan.changed].filter((x) => P.picked.has(key(x))).map(({ col, id, data }) => ({ col, id, data }));
    if (!items.length) return;
    if (!confirm(`Put back ${items.length} item${items.length === 1 ? '' : 's'}?\n\nA copy of the atlas as it is now will be saved to your computer first, in case you change your mind.`)) return;
    apply.disabled = true; apply.textContent = 'Saving a safety copy…';
    try {
      await takeBackup('before-restore');
      apply.textContent = 'Putting things back…';
      await S.store.restoreDocs(items);
      P.stage = 'done'; P.result = `Put back ${items.length} item${items.length === 1 ? '' : 's'}. A copy of the atlas from just before is in your downloads.`;
      toast(`Put back ${items.length} item${items.length === 1 ? '' : 's'}.`);
    } catch (err) { P.stage = 'idle'; P.error = 'Could not put everything back: ' + err.message; }
    if (S.panel?.type === 'backup') renderPanel();
  };
  refresh();
  return box;
}

// ─── NPC generator ──────────────────────────────────────────────────
// DM only. Pin as much or as little as you like (people, affiliation, role, age, wealth, attitude);
// everything else is rolled. Every field it makes can be edited or re-rolled before it's saved.
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function npcDraft(npc) { return { ...npc, hidden: true, places: [] }; }

function openNpcGen(opts = {}) {
  S.panel = { type: 'npcGen', id: 'new', opts, d: npcDraft(generateNpc(opts)) };
  renderPanel();
}

function npcGenView() {
  const P = S.panel, o = P.opts, d = P.d;
  const regenerate = () => { P.d = npcDraft(generateNpc(o)); renderPanel(); };

  const pin = (label, key, options) => field(label, h('select', {
    onchange: (e) => { o[key] = e.target.value; if (key === 'affiliation') o.role = ''; renderPanel(); },
  }, [h('option', { value: '', text: 'Random' }), ...options.map(([v, t]) => h('option', { value: v, selected: o[key] === v, text: t }))]));

  const aff = o.affiliation ? affiliationById(o.affiliation) : null;
  const roles = aff ? (aff.cover ? OCCUPATIONS : aff.roles) : [];

  const form = h('form', { class: 'editor npc-form' });
  const sync = () => {
    const fd = new FormData(form);
    for (const k of ['name', 'title', 'ageLine', 'appearance', 'manner', 'trait', 'want', 'secret', 'stat', 'attitude', 'group']) if (fd.has(k)) d[k] = fd.get(k);
    d.hidden = fd.get('hidden') === 'on';
    d.places = picker.getRefs();
  };
  const reroll = (part) => h('button', { type: 'button', class: 'btn small ghost', text: '\u21bb', title: 'Roll this one again', 'aria-label': 'Roll this one again',
    onclick: () => { sync(); d[part] = rollPart(part, d.ctx); renderPanel(); } });
  const row = (label, control, part) => field(label, h('div', { class: 'npc-input' }, control, part ? reroll(part) : null));
  const text = (name) => h('input', { name, type: 'text', maxlength: 200, value: d[name] || '' });
  const area = (name, rows = 2) => { const t = h('textarea', { name, rows }); t.value = d[name] || ''; return t; };
  const picker = placePicker(d.places || []);

  form.append(
    h('h3', { class: 'npc-sub', text: 'What you see' }),
    row('Name', text('name'), 'name'),
    row('Title or role', text('title')),
    row('Who they are', text('ageLine')),
    row('Appearance', area('appearance', 3), 'appearance'),
    row('Manner', area('manner'), 'manner'),
    row('Nature', text('trait'), 'trait'),
    row('Wants', area('want'), 'want'),
    h('h3', { class: 'npc-sub', text: 'DM only' }),
    row('Stat block to look up', text('stat')),
    field('Attitude toward the party', h('select', { name: 'attitude' }, ATTITUDES.map(([v, t]) => h('option', { value: v, selected: d.attitude === v, text: t })))),
    row('Secret', area('secret', 3), 'secret'),
    d.lore ? h('p', { class: 'muted npc-lore', text: `Lore: ${d.lore}` }) : null,
    h('h3', { class: 'npc-sub', text: 'Add to the atlas' }),
    groupField(d.group || '', allGroupPaths()),
    field('Found at', picker, 'Places this person can be found (optional).'),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'hidden', checked: d.hidden }), ' Hidden from players (DM only)'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'submit', name: 'save', text: 'Add to People' }),
      h('button', { class: 'btn ghost', type: 'submit', name: 'again', text: 'Add, then roll another' }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => openPeople() })));
  form.addEventListener('input', sync);
  form.addEventListener('change', sync);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    sync();
    const again = e.submitter?.name === 'again';
    const name = (d.name || '').trim();
    if (!name) { toast('Give them a name first.'); return; }
    const body = [`*${d.ageLine}.*`, d.appearance, [d.manner, d.trait].filter(Boolean).join(' '), d.want ? `**Wants:** ${d.want}` : ''].filter(Boolean).join('\n\n');
    const dm = [`**Stat block:** ${d.stat || 'Commoner'}`, `**Attitude toward the party:** ${cap(d.attitude || 'neutral')}`, d.secret ? `**Secret:** ${d.secret}` : '', d.lore ? `**Lore note:** ${d.lore}` : ''].filter(Boolean).join('\n\n');
    try {
      const id = await S.store.savePerson({ name, title: (d.title || '').trim(), group: normGroup(d.group), image: '', body, hidden: d.hidden, places: d.places });
      await S.store.saveSecret(id, dm);
      toast(`${name} is in People.`);
      if (again) { openNpcGen({ ...o }); return; }
      S.panel = { type: 'person', id: null, saving: true };
      openPerson(id);
      if (!personById(id)) S.pendingPerson = id;
    } catch (err) { toast('Could not save: ' + err.message); }
  });

  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>Dramatis Personae</span>' }),
    h('h2', { class: 'codex-title', text: 'Generate an NPC' }),
    h('p', { class: 'muted', text: 'Pin anything you want, leave the rest random, then roll. You can edit or re-roll every detail before adding them.' }),
    h('div', { class: 'row gen-pickers' },
      pin('People', 'people', PEOPLES.map((p) => [p.id, p.label])),
      pin('Affiliation', 'affiliation', AFFILIATIONS.map((a) => [a.id, a.label]))),
    aff && roles.length ? h('div', { class: 'row gen-pickers' }, pin('Role', 'role', roles.map((x) => [x.title.replace('{nation}', 'a foreign power'), x.title]))) : null,
    h('div', { class: 'row gen-pickers' },
      pin('Gender', 'gender', GENDERS), pin('Age', 'age', AGES)),
    h('div', { class: 'row gen-pickers' },
      pin('Wealth', 'wealth', WEALTH), pin('Attitude', 'attitude', ATTITUDES)),
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: '\u21bb Roll a new NPC', onclick: regenerate })),
    form);
}

// ─── renown ─────────────────────────────────────────────────────────
// The party's standing with a place ("page:<id>") or a People group ("group:<path>"):
// a score from -10 to +10 that falls into named tiers. Each tier says what that standing
// means; a place or group can add its own specifics. Every change is logged with a reason.
const RENOWN_MIN = -10, RENOWN_MAX = 10;
const DEFAULT_TIERS = [
  { name: 'Reviled', min: -10, text: 'Guards may arrest you on sight, no one will trade with you, and there may be a price on your heads.' },
  { name: 'Distrusted', min: -6, text: 'Prices are higher, doors close in your faces, and the Watch keeps an eye on you.' },
  { name: 'Disliked', min: -2, text: 'Folk are cool toward you: the worse price, the slower service, and never the benefit of the doubt.' },
  { name: 'Unknown', min: 0, text: 'Nobody knows your names. Ordinary prices and ordinary treatment.' },
  { name: 'Respected', min: 3, text: 'Locals share rumors and lend a hand; small favors come easily.' },
  { name: 'Honored', min: 7, text: 'Discounts, free lodging, and an audience with the local leaders when you ask.' },
  { name: 'Exalted', min: 10, text: 'Heroes here. People will take real risks on your behalf.' },
];
const renownTiers = () => [...(S.renownTiers?.length ? S.renownTiers : DEFAULT_TIERS)].sort((a, b) => a.min - b.min);
function tierFor(score) {
  const tiers = renownTiers();
  let t = tiers[0];
  for (const x of tiers) if (score >= x.min) t = x;
  return t;
}
function tierTone(t) {
  const tiers = renownTiers(), next = tiers[tiers.indexOf(t) + 1];
  const max = next ? next.min - 1 : RENOWN_MAX;
  return max < 0 ? 'neg' : t.min > 0 ? 'pos' : 'neu';
}
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const renownFor = (key) => S.renown.find((r) => r.key === key);
const renownSecretId = (key) => `renown-${encodeURIComponent(key)}`;

function renownTarget(key) {
  const i = key.indexOf(':'), type = key.slice(0, i), id = key.slice(i + 1);
  if (type === 'page') {
    const page = pageById(id);
    return page && { label: page.title, sub: page._parent ? `in ${pageById(page._parent)?.title.replace(/^Dukedom of /, '')}` : 'Place', go: () => { goToPage(id); setTimeout(openAbout, 600); } };
  }
  if (type === 'pin') {
    const pin = pinById(id), page = pin && pageById(pin.pageId);
    return page && { label: pin.title, sub: `in ${page.title.replace(/^Dukedom of /, '')}`, go: () => openPin(id, { fly: true }) };
  }
  const exists = S.people.some((p) => { const g = normGroup(p.group); return g === id || g.startsWith(id + GROUP_SEP); });
  return exists && { label: groupLabel(id), sub: 'Group', go: openPeople };
}

function meterHTML(score) {
  const span = RENOWN_MAX - RENOWN_MIN, pct = (v) => ((v - RENOWN_MIN) / span) * 100;
  const tiers = renownTiers();
  const segs = tiers.map((t, i) => {
    const from = Math.max(t.min, RENOWN_MIN), to = i + 1 < tiers.length ? tiers[i + 1].min : RENOWN_MAX + 1;
    return `<span class="seg ${tierTone(t)}" style="left:${pct(from - 0.5)}%;width:${pct(to - 0.5) - pct(from - 0.5)}%" title="${esc(t.name)}"></span>`;
  }).join('');
  return `<div class="renown-meter" role="img" aria-label="Renown ${signed(score)} on a scale of ${RENOWN_MIN} to +${RENOWN_MAX}">${segs}<i class="zero" style="left:${pct(0)}%"></i><b class="mark" style="left:${pct(score)}%"></b></div>`;
}

function renownBadge(r) {
  const t = tierFor(r.score);
  return `<span class="renown-badge ${tierTone(t)}">${esc(t.name)} <em>${signed(r.score)}</em></span>`;
}

// The card on a place's About panel. DMs can start tracking a place that has none yet.
function renownCard(key) {
  const r = renownFor(key);
  if (!r) {
    return isDM() ? h('section', { class: 'renown-card empty' },
      h('button', { class: 'btn small ghost', text: '+ Track the party’s renown here', onclick: () => startRenown(key) })) : null;
  }
  const t = tierFor(r.score);
  return h('section', { class: `renown-card ${tierTone(t)}` },
    h('div', { class: 'renown-top' },
      h('span', { class: 'renown-label', text: 'Party renown' }),
      h('span', { html: renownBadge(r) }),
      r.hidden && isDM() ? h('span', { class: 'tag', text: 'hidden' }) : null),
    h('div', { html: meterHTML(r.score) }),
    h('p', { class: 'renown-text', text: t.text }),
    r.perks ? h('div', { class: 'prose renown-perks', html: md(r.perks) }) : null,
    h('button', { class: 'linklike', text: isDM() ? 'Adjust, history & details →' : 'History & details →', onclick: () => openRenown(key) }));
}

async function startRenown(key) {
  try {
    await S.store.saveRenown(key, { score: 0, hidden: false, perks: '', updatedAt: Date.now() });
    openRenown(key);
  } catch (e) { toast('Could not start tracking: ' + e.message); }
}

function openRenownList() {
  S.pinId = null; highlightPin();
  S.panel = { type: 'renown', id: 'all' };
  renderPanel();
}
function openRenown(key) {
  S.pinId = null; highlightPin();
  S.panel = { type: 'renownDetail', id: key };
  renderPanel();
}

function renownView() {
  const rows = S.renown.map((r) => ({ r, target: renownTarget(r.key) }))
    .filter((x) => x.target || isDM())
    .sort((a, b) => b.r.score - a.r.score || (a.target?.label || '').localeCompare(b.target?.label || ''));
  const tracked = new Set(S.renown.map((r) => r.key));
  let picker = null;
  if (isDM()) {
    const groups = allGroupPaths();
    const sel = h('select', {},
      h('option', { value: '', text: 'Choose a place or group…' }),
      h('optgroup', { label: 'Places' }, S.pages.filter((p) => !tracked.has(`page:${p.id}`)).map((p) =>
        h('option', { value: `page:${p.id}`, text: `${' '.repeat(p._depth)}${p.title}` }))),
      h('optgroup', { label: 'Towns & cities on maps' }, S.pins
        .filter((p) => SETTLEMENT_KINDS.includes(p.kind) && pageById(p.pageId) && !tracked.has(`pin:${p.id}`))
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((p) => h('option', { value: `pin:${p.id}`, text: `${p.title} (${pageById(p.pageId).title.replace(/^Dukedom of /, '')})` }))),
      groups.length ? h('optgroup', { label: 'Groups' }, groups.filter((g) => !tracked.has(`group:${g}`)).map((g) =>
        h('option', { value: `group:${g}`, text: groupLabel(g) }))) : null);
    picker = h('div', { class: 'renown-start' }, sel,
      h('button', { class: 'btn small', type: 'button', text: 'Start tracking', onclick: () => sel.value && startRenown(sel.value) }));
  }
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>Standing of the party</span>' }),
    h('h2', { class: 'codex-title', text: 'Renown' }),
    h('p', { class: 'codex-sub', text: 'How the realm regards you, place by place.' }),
    rows.length
      ? h('div', { class: 'renown-list' }, rows.map(({ r, target }) => h('button', { class: 'renown-row', onclick: () => openRenown(r.key) },
        h('span', { class: 'renown-row-text' },
          h('strong', { text: target ? target.label : '(deleted)' }),
          h('small', { text: [target?.sub, r.hidden ? 'hidden from players' : ''].filter(Boolean).join(' · ') })),
        h('span', { html: renownBadge(r) }),
        h('span', { class: 'renown-row-meter', html: meterHTML(r.score) }))))
      : h('p', { class: 'muted', text: isDM() ? 'Not tracking renown anywhere yet. Pick a place or group below.' : 'The realm has yet to take notice of you.' }),
    picker,
    h('details', { class: 'legend renown-tiers' },
      h('summary', { text: 'What the tiers mean' }),
      h('ul', {}, renownTiers().map((t, i, all) => {
        const max = i + 1 < all.length ? all[i + 1].min - 1 : RENOWN_MAX;
        return h('li', {}, h('span', { html: `<span class="renown-badge ${tierTone(t)}">${esc(t.name)} <em>${t.min === max ? signed(t.min) : `${signed(t.min)} to ${signed(max)}`}</em></span>` }), h('p', { text: t.text }));
      })),
      isDM() ? h('button', { class: 'btn small ghost', text: 'Edit tiers', onclick: () => { S.panel = { type: 'renownTiers', id: 'tiers' }; renderPanel(); } }) : null));
}

function renownDetailView() {
  const key = S.panel.id, r = renownFor(key), target = renownTarget(key);
  if (!r) return h('p', { class: 'muted', text: 'No longer tracked.' });
  const t = tierFor(r.score);
  const log = S.renownLog.filter((l) => l.key === key).sort((a, b) => b.at - a.at);
  const reason = h('input', { type: 'text', maxlength: 200, placeholder: 'Why? e.g. Returned the miller’s daughter' });
  const amount = h('input', { type: 'number', min: -20, max: 20, step: 1, value: 1, class: 'renown-amount', 'aria-label': 'Amount' });
  const adjust = async (delta) => {
    if (!delta) return;
    const score = Math.max(RENOWN_MIN, Math.min(RENOWN_MAX, r.score + delta));
    const actual = score - r.score;
    if (!actual) { toast(`Already at ${signed(r.score)}.`); return; }
    try {
      await S.store.saveRenown(key, { score, updatedAt: Date.now() });
      await S.store.logRenown({ key, delta: actual, score, reason: reason.value.trim(), at: Date.now(), hidden: !!r.hidden });
      const before = t, after = tierFor(score);
      toast(after.name !== before.name ? `Renown is now ${after.name} (${signed(score)}).` : `Renown ${signed(actual)} → ${signed(score)}.`);
    } catch (e) { toast('Could not change renown: ' + e.message); }
  };
  const perks = h('textarea', { rows: 3, placeholder: 'e.g. Free rooms at the Roosting Crow. The Claytons give you first pick of the flour.' });
  perks.value = r.perks || '';
  const notes = h('textarea', { rows: 3, placeholder: 'e.g. If this drops below -3, the Ashen Eye makes contact.' });
  notes.value = S.secrets[renownSecretId(key)] || '';
  return h('div', { class: 'codex' },
    h('button', { class: 'linklike back', text: '← All renown', onclick: openRenownList }),
    h('div', { class: 'codex-kind', html: `<span>Party renown${r.hidden ? ' · Hidden from players' : ''}</span>` }),
    h('h2', { class: 'codex-title', text: target ? target.label : '(deleted)' }),
    target ? h('button', { class: 'linklike', text: key.startsWith('page:') ? 'Go to this place →' : 'Open People →', onclick: target.go }) : null,
    h('section', { class: `renown-card ${tierTone(t)}` },
      h('div', { class: 'renown-top' }, h('span', { class: 'renown-label', text: 'Standing' }), h('span', { html: renownBadge(r) })),
      h('div', { html: meterHTML(r.score) }),
      h('p', { class: 'renown-text', text: t.text }),
      r.perks ? h('div', { class: 'prose renown-perks', html: md(r.perks) }) : null),
    secretBox(renownSecretId(key)),
    isDM() ? h('section', { class: 'renown-dm' },
      h('h3', { class: 'notes-title', text: 'Adjust' }),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', text: '− 1', onclick: () => adjust(-1) }),
        h('button', { class: 'btn', type: 'button', text: '+ 1', onclick: () => adjust(1) }),
        h('span', { class: 'muted', text: 'or' }),
        amount,
        h('button', { class: 'btn ghost', type: 'button', text: 'Apply', onclick: () => adjust(parseInt(amount.value, 10) || 0) })),
      reason,
      h('h3', { class: 'notes-title', text: 'Here specifically' }),
      perks,
      h('small', { class: 'muted', text: 'Shown to players under the tier’s usual effects. Formatting and [[links]] work.' }),
      h('h3', { class: 'notes-title', text: 'DM notes' }),
      notes,
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!r.hidden, onchange: (e) => S.store.saveRenown(key, { hidden: e.target.checked }).catch((err) => toast(err.message)) }), ' Hidden from players'),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', type: 'button', text: 'Save details', onclick: async () => {
          try {
            await S.store.saveRenown(key, { perks: perks.value });
            if ((S.secrets[renownSecretId(key)] || '') !== notes.value) await S.store.saveSecret(renownSecretId(key), notes.value);
            toast('Saved.');
          } catch (e) { toast('Could not save: ' + e.message); }
        } }),
        h('button', { class: 'btn danger small', type: 'button', text: 'Stop tracking', onclick: async () => {
          if (!confirm('Stop tracking renown here? Its history is deleted too.')) return;
          await S.store.deleteRenown(key).catch((e) => toast(e.message));
          if (S.secrets[renownSecretId(key)]) S.store.saveSecret(renownSecretId(key), '').catch(() => {});
          openRenownList();
        } }))) : null,
    h('h3', { class: 'notes-title', text: `History${log.length ? ` (${log.length})` : ''}` }),
    log.length
      ? h('ol', { class: 'renown-log' }, log.map((l) => h('li', {},
        h('span', { class: `delta ${l.delta > 0 ? 'pos' : 'neg'}`, text: signed(l.delta) }),
        h('span', { class: 'why', text: l.reason || (l.delta > 0 ? 'Renown gained' : 'Renown lost') }),
        h('time', { text: `${signed(l.score)} · ${ago(l.at)}`, title: new Date(l.at).toLocaleString() }))))
      : h('p', { class: 'muted', text: 'No changes yet.' }));
}

function renownTiersView() {
  const rows = h('div', { class: 'tier-rows' });
  const addRow = (t = { name: '', min: 0, text: '' }) => {
    const row = h('div', { class: 'tier-row' },
      h('div', { class: 'row' },
        h('input', { type: 'text', class: 'tier-name', value: t.name, placeholder: 'Tier name', maxlength: 40 }),
        h('label', { class: 'tier-min' }, 'from ', h('input', { type: 'number', min: RENOWN_MIN, max: RENOWN_MAX, value: t.min })),
        h('button', { type: 'button', class: 'linklike', text: 'remove', onclick: () => row.remove() })),
      h('textarea', { rows: 2, placeholder: 'What this standing means for the party' }));
    row.querySelector('textarea').value = t.text;
    rows.append(row);
  };
  renownTiers().forEach(addRow);
  return h('div', { class: 'codex' },
    h('button', { class: 'linklike back', text: '← All renown', onclick: openRenownList }),
    h('h2', { class: 'codex-title', text: 'Renown tiers' }),
    h('p', { class: 'codex-sub', text: `Each tier runs from its number up to the next tier’s. Scores go from ${RENOWN_MIN} to +${RENOWN_MAX}.` }),
    rows,
    h('div', { class: 'row' },
      h('button', { class: 'btn small ghost', type: 'button', text: '+ Add a tier', onclick: () => addRow() }),
      h('button', { class: 'btn small', type: 'button', text: 'Save tiers', onclick: async () => {
        const tiers = [...rows.querySelectorAll('.tier-row')].map((row) => ({
          name: row.querySelector('.tier-name').value.trim(),
          min: Math.max(RENOWN_MIN, Math.min(RENOWN_MAX, parseInt(row.querySelector('.tier-min input').value, 10) || 0)),
          text: row.querySelector('textarea').value.trim(),
        })).filter((t) => t.name);
        if (!tiers.length) { toast('Keep at least one tier.'); return; }
        if (new Set(tiers.map((t) => t.min)).size !== tiers.length) { toast('Two tiers start at the same number.'); return; }
        tiers.sort((a, b) => a.min - b.min);
        tiers[0].min = RENOWN_MIN; // the lowest tier covers everything below the next
        try { await S.store.saveRenownTiers(tiers); toast('Tiers saved.'); openRenownList(); }
        catch (e) { toast('Could not save: ' + e.message); }
      } }),
      h('button', { class: 'linklike', type: 'button', text: 'Reset to defaults', onclick: () => { rows.replaceChildren(); DEFAULT_TIERS.forEach(addRow); } })));
}

// ─── shops ──────────────────────────────────────────────────────────
// Generated shops live at a place ("pin:<id>" or "page:<id>"). Their stock is generated from
// the shop's seed and the current week (see shop-data.js), so it restocks itself every 7 days
// on every device. Purchases are recorded in a ledger and subtracted from that week's stock.
// The party's renown where the shop is changes its prices and what it will sell.
const shopById = (id) => S.shops.find((s) => s.id === id);
const SETTLEMENT_KINDS = ['city', 'town'];
const shortTitle = (t) => t.replace(/^Dukedom of /, '');
// The great cities: shops here start out as Metropolis (the size can still be changed when generating).
const METROPOLISES = ['Solvarig', 'Saubantch'];

// A place's name, the map it's on, and a sensible settlement size for a new shop there.
function placeOf(ref) {
  if (!ref) return null;
  if (ref.startsWith('pin:')) {
    const pin = pinById(ref.slice(4)), page = pin && pageById(pin.pageId);
    if (!pin || !page) return null;
    const size = METROPOLISES.includes(pin.title) ? 5 : pin.kind === 'city' ? 4 : pin.kind === 'town' ? 2 : 1;
    return { label: pin.title, sub: shortTitle(page.title), pageId: page.id, group: `${shortTitle(page.title)}${GROUP_SEP}${pin.title}`, size, go: () => openPin(pin.id, { fly: true }) };
  }
  const page = pageById(ref.slice(5));
  return page && { label: page.title, sub: page._parent ? shortTitle(pageById(page._parent)?.title || '') : 'Map', pageId: page.id, group: shortTitle(page.title),
    size: METROPOLISES.includes(shortTitle(page.title)) ? 5 : 3, go: () => goToPage(page.id) };
}

// The nearest tracked standing: the place itself, then the map it's on, then that map's parents.
// (Hidden standings aren't sent to players, so they don't affect prices.)
function renownAt(ref) {
  const chain = [ref];
  const pageId = ref.startsWith('pin:') ? pinById(ref.slice(4))?.pageId : ref.slice(5);
  if (pageId) {
    if (ref.startsWith('pin:')) chain.push(`page:${pageId}`);
    chain.push(...ancestorsOf(pageId).map((id) => `page:${id}`));
  }
  for (const key of chain) {
    const r = renownFor(key);
    if (r && (!r.hidden || isDM())) return { r, key };
  }
  return null;
}

function shopsAt(type, id) {
  return S.shops.filter((s) => s.location === `${type}:${id}`
    || (type === 'page' && s.location.startsWith('pin:') && pinById(s.location.slice(4))?.pageId === id));
}

function stockFor(shop) {
  const { week, nextRestock, daysLeft } = weekOf(shop);
  const sold = new Map();
  for (const p of S.purchases) if (p.shopId === shop.id && p.week === week) sold.set(p.itemKey, (sold.get(p.itemKey) || 0) + p.qty);
  const rn = renownAt(shop.location);
  const score = rn?.r.score ?? 0;
  const inverse = !!SHOP_TYPES[shop.type]?.inverse; // the black market likes those the law doesn't
  const terms = renownTerms(inverse ? -score : score);
  const myHaggle = S.haggles.find((x) => x.shopId === shop.id && x.week === week && x.uid === S.store.uid) || null;
  const haggleMult = myHaggle?.mult ?? 1;
  const overrides = shop.priceOverrides || {};
  const house = (shop.extras || []).filter((x) => x.name).map((x) => ({
    key: `house:${x.name}`, name: x.name, grade: 'standard', price: Number(x.price) || 0,
    qty: x.qty === '' || x.qty == null ? null : Number(x.qty), service: x.qty === '' || x.qty == null, house: true,
  }));
  const homebrew = homebrewStock(shop, week);
  const festive = festivalStock(shop, week, activeFestivals());
  const removed = new Set(shop.removed || []), qtyOv = shop.qtyOverrides || {};
  const generated = generateStock(shop, week).filter((i) => !removed.has(i.key))
    .map((i) => (i.qty != null && qtyOv[i.key] != null ? { ...i, qty: Math.max(0, Number(qtyOv[i.key]) || 0) } : i));
  const items = [...house, ...festive, ...generated, ...homebrew].map((i) => {
    const price = overrides[i.key] != null ? Number(overrides[i.key]) : i.price;
    return {
      ...i, price,
      left: i.qty == null ? Infinity : Math.max(0, i.qty - (sold.get(i.key) || 0)),
      cost: nicePrice(price * (tradeCategory(i.name) ? regionMult(placeKeyOf(shop), tradeCategory(i.name)) : 1) * terms.mult * haggleMult),
      available: !terms.refuses && !!terms.allow[i.grade],
    };
  });
  return { week, nextRestock, daysLeft, items, rn, score, terms, inverse, myHaggle };
}

// Homebrew (the DM's items marked "in shops") sometimes appears under the counter in big-city
// Arcane Curios, Exotic Imports and Black Markets. Seeded by shop and week like the rest of the stock.
function homebrewStock(shop, week) {
  if (!['arcane', 'imports', 'blackmarket'].includes(shop.type) || shop.size < 4 || !S.magicPublic.length) return [];
  const r = rng(`hb:${shop.seed}:${week}`);
  if (r() > (shop.size >= 5 ? 0.4 : 0.25)) return [];
  const m = [...S.magicPublic].sort((a, b) => a.id.localeCompare(b.id))[Math.floor(r() * S.magicPublic.length)];
  return [{ key: `hb:${m.id}|rare`, name: m.name, grade: 'rare', price: nicePrice((Number(m.value) || 100) * (shop.priceMod || 1)), qty: 1 }];
}

const daysUntil = (t) => {
  const d = (t - Date.now()) / 86400000;
  return d < 1 ? `in ${Math.max(1, Math.round(d * 24))} hours` : `in ${Math.round(d)} day${Math.round(d) === 1 ? '' : 's'}`;
};

function shopRow(shop) {
  const place = placeOf(shop.location);
  return h('button', { class: `person-row shop-row${shop.hidden ? ' is-hidden' : ''}`, onclick: () => openShop(shop.id) },
    h('span', { class: 'avatar seal shop-seal', html: glyph(KINDS.shop, 20) }),
    h('span', { class: 'person-text' },
      h('strong', { text: shop.name }),
      h('small', { text: [shop.hidden ? 'Hidden' : '', SHOP_TYPES[shop.type]?.label, place?.label].filter(Boolean).join(' · ') })));
}

function shopsHere(list, ref) {
  if (!list.length && !isDM()) return null;
  return h('section', { class: 'people-here' },
    h('h3', { class: 'notes-title', text: `Shops here${list.length ? ` (${list.length})` : ''}` }),
    list.map(shopRow),
    isDM() ? h('button', { class: 'btn small ghost', text: '+ Generate a shop here', onclick: () => openShopGen(ref) }) : null);
}

// A shop panel remembers the screen it was opened from (the Market's list, the ledger, a town's "Shops here"...),
// so its Back link can return you there. Editing a shop and coming back keeps the same Back link.
const BACKABLE = ['market', 'pin', 'about', 'people', 'person', 'journal', 'renown', 'renownDetail'];
function openShop(id) {
  const shop = shopById(id);
  if (!shop) return;
  const prev = S.panel;
  let from = null;
  if (prev && ['shop', 'shopEdit', 'shopGen'].includes(prev.type)) from = prev.from || null;
  else if (prev && BACKABLE.includes(prev.type)) { from = { ...prev }; delete from.from; }
  S.pinId = shop.pinId && pinById(shop.pinId)?.pageId === S.pageId ? shop.pinId : null;
  highlightPin();
  S.panel = { type: 'shop', id, from };
  renderPanel();
}
function goBackFrom(from) {
  if (!from) return;
  if (from.type === 'pin') {
    const pin = pinById(from.id);
    if (!pin) { closePanel(); return; }
    if (pin.pageId !== S.pageId) { openPin(from.id); return; }
    S.pinId = from.id; highlightPin();
  } else if (from.type === 'about' && from.id !== S.pageId) { openMarket('shops'); return; }
  else { S.pinId = null; highlightPin(); }
  S.panel = { ...from };
  renderPanel();
  updateHash();
}
function backLabel(from) {
  if (from.type === 'market') return from.tab === 'ledger' ? '← Back to the ledger' : from.tab === 'loot' ? '← Back to Loot' : '← All shops';
  if (from.type === 'pin') return `← ${pinById(from.id)?.title || 'Back'}`;
  if (from.type === 'about') return '← Back to this page';
  if (from.type === 'person') return `← ${personById(from.id)?.name || 'Back'}`;
  if (from.type === 'people') return '← All people';
  if (from.type === 'journal') return '← Back to the journal';
  return '← Back';
}

function shopView() {
  const shop = shopById(S.panel.id);
  if (!shop) return h('p', { class: 'muted', text: 'This shop has closed its doors.' });
  const t = SHOP_TYPES[shop.type], place = placeOf(shop.location), st = stockFor(shop);
  const person = shop.personId && personById(shop.personId);
  const pct = Math.round(Math.abs(1 - st.terms.mult) * 1000) / 10;
  const sales = S.purchases.filter((p) => p.shopId === shop.id).sort((a, b) => b.at - a.at).slice(0, 8);

  const buy = async (item) => {
    if (item.name === 'Identify an item') { await buyIdentification(shop, st, item); return; }
    const max = Number.isFinite(item.left) ? item.left : 1000;
    const answer = prompt(`How many "${item.name}"? (${Number.isFinite(item.left) ? `${item.left} in stock, ` : ''}${formatPrice(item.cost)} each)`, '1');
    if (answer == null) return;
    const qty = parseInt(answer, 10);
    if (!(qty > 0) || qty > max) { toast(`Enter a number from 1 to ${max}.`); return; }
    const total = Math.round(item.cost * qty * 100) / 100;
    const pack = usingBackpack();
    if (!confirm(`Buy ${qty} × ${item.name} from ${shop.name} for ${formatPrice(total)}?\n\n${pack ? `It comes out of your backpack (you have ${coinText(myPurse())}).` : 'It goes on the ledger; settle the gold with your DM.'}`)) return;
    const buyer = myName() || S.store.displayName || 'A party member';
    try {
      const extra = st.myHaggle && st.myHaggle.mult !== 1 ? { haggle: st.myHaggle.mult } : {};
      if (pack) {
        // coins out, the goods into the backpack and the receipt, all in one step
        await spend(gpToCp(total), { kind: 'buy', text: `Bought ${qty} × ${item.name} at ${shop.name}`, ref: (t) => t.newId('purchases') }, (t, logId, purchaseId) => {
          t.set('purchases', purchaseId, { shopId: shop.id, week: st.week, itemKey: item.key, itemName: item.name, qty, unitPrice: item.cost, total, buyer, buyerUid: myUid(), at: Date.now(), settled: true, paid: 'backpack', logId, ...extra });
          if (!item.service) t.add('loot', goodsDoc(shop, item, qty, buyer, true));
        });
        toast(`Bought ${qty} × ${item.name} for ${formatPrice(total)}.${item.service ? ' Paid from your backpack.' : ' It’s in your backpack.'}`);
        return;
      }
      await S.store.addPurchase({ shopId: shop.id, week: st.week, itemKey: item.key, itemName: item.name, qty, unitPrice: item.cost, total, buyer, ...extra });
      toast(`Bought ${qty} × ${item.name} for ${formatPrice(total)}. It’s on the ledger.${item.service ? '' : await stashGoods(shop, item, qty, buyer) ? ' It’s in the party’s Loot.' : ''}`);
    } catch (e) { toast('Could not buy: ' + e.message); }
  };

  const from = S.panel.from;
  const back = from ? h('button', { class: 'linklike back', type: 'button', text: backLabel(from), onclick: () => goBackFrom(from) }) : null;

  return h('div', { class: 'codex' },
    back,
    h('div', { class: 'codex-kind', html: `${glyph(KINDS.shop, 18)}<span>${esc(t?.label || 'Shop')} · ${esc(sizeById(shop.size).name)}${shop.hidden ? ' · Hidden from players' : ''}</span>` }),
    h('h2', { class: 'codex-title', text: shop.name }),
    place ? h('button', { class: 'linklike', text: `${place.label}${place.sub ? `, ${place.sub}` : ''} →`, onclick: place.go }) : null,
    h('p', { class: 'shop-keeper' },
      'Proprietor: ',
      person ? h('a', { href: '#', class: 'wiki', 'data-kind': 'person', 'data-id': person.id, text: shop.proprietor.name }) : h('strong', { text: shop.proprietor.name }),
      ` (${shop.proprietor.race}). `, h('em', { text: shop.proprietor.quirk })),
    shop.description ? h('div', { class: 'prose', html: md(shop.description) }) : null,
    h('div', { class: `shop-terms ${st.terms.refuses ? 'neg' : st.score > 0 ? 'pos' : st.score < 0 ? 'neg' : 'neu'}` },
      st.rn ? h('span', { html: `Your standing${st.rn.key !== shop.location ? ` in ${esc(renownTarget(st.rn.key)?.label || '')}` : ''}: ${renownBadge(st.rn.r)}` }) : h('span', { text: 'They don’t know you here yet.' }),
      h('span', { text: [
        // only mention held-back goods if something on the shelf is actually held back
        st.terms.refuses || st.items.some((i) => !i.available) ? st.terms.note : '',
        !st.terms.refuses && pct ? `Prices ${pct}% ${st.terms.mult < 1 ? 'lower' : 'higher'}.` : '',
      ].filter(Boolean).join(' ') || 'Ordinary prices; everything on the shelves is for sale.' })),
    marketNote(shop),
    ...festivalNotes(),
    st.inverse ? h('p', { class: 'muted shop-restock', text: 'A black market: the less the law likes you, the better they treat you.' }) : null,
    haggleBox(shop, st),
    repairBox(shop, st),
    gecBox(shop, st),
    gamingBox(shop, st),
    pleasureBox(shop, st),
    h('p', { class: 'muted shop-restock', text: `Stock refreshes ${restockText(st)}.` }),
    st.items.length ? h('table', { class: 'stock' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Item' }), h('th', { text: 'Left' }), h('th', { text: 'Price' }), h('th', {}))),
      h('tbody', {}, st.items.map((i) => h('tr', { class: `${i.grade}${i.available ? '' : ' unavailable'}${i.left ? '' : ' sold-out'}` },
        h('td', {}, h('span', { text: i.name }), i.grade !== 'standard' ? h('span', { class: `grade ${i.grade}`, text: i.grade === 'rare' ? 'under the counter' : 'fine' }) : null,
          i.house ? h('span', { class: 'grade house', text: 'house special' }) : null,
          i.festival ? h('span', { class: 'grade house', text: i.festival }) : null,
          !i.available && !st.terms.refuses ? h('small', { text: 'Not for you, not yet' }) : null),
        h('td', { class: 'num', text: !Number.isFinite(i.left) ? (i.service ? 'service' : '\u221e') : i.left || '\u2014' }),
        h('td', { class: 'num' },
          i.cost !== i.price ? h('s', { text: formatPrice(i.price) }) : null,
          h('span', { text: formatPrice(i.cost) })),
        h('td', {}, h('button', { class: 'btn small', type: 'button', text: 'Buy', disabled: !i.available || !i.left, onclick: () => buy(i) })))))) : h('p', { class: 'muted', text: 'The shelves are bare this week.' }),
    isDM() ? h('div', { class: 'codex-actions' },
      h('button', { class: 'btn ghost', type: 'button', text: 'Restock now', onclick: async () => {
        await S.store.saveShop({ restockOffset: (shop.restockOffset || 0) + 1 }, shop.id).catch((e) => toast(e.message));
        toast('Fresh stock is on the shelves.');
      } }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Edit', onclick: () => { S.panel = { type: 'shopEdit', id: shop.id, from: S.panel.from }; renderPanel(); } }),
      !shop.pinId || !pinById(shop.pinId) ? h('button', { class: 'btn ghost', type: 'button', text: 'Place on map', onclick: () => startPlacingShop(shop.id) }) : null,
      !shop.pinId || !pinById(shop.pinId) ? h('button', { class: 'btn ghost', type: 'button', id: 'shopUsePin', text: 'Use an existing pin…', onclick: () => pickExistingPin(shop) }) : null) : null,
    sales.length ? h('details', { class: 'legend' },
      h('summary', { text: 'Recent purchases' }),
      h('ul', { class: 'sales' }, sales.map((p) => h('li', { text: `${p.buyer}: ${p.qty} × ${p.itemName}, ${formatPrice(p.total)} · ${ago(p.at)}` })))) : null,
    h('div', { class: 'ornament', 'aria-hidden': 'true' }),
    notesSection('shop', shop.id));
}

// Repairs: a price calculator for damaged weapons and armor (three damage slots each).
// The player says what kind of item, how fine it is (look its rarity up on D&D Beyond) and how many
// slots are used; the smith's size decides whether they can do it, and renown and haggling apply.
function repairBox(shop, st) {
  if (!REPAIR_TYPES.includes(shop.type) || st.terms.refuses) return null;
  const R = (S.panel.repair ||= { kind: 'weapon', rarity: 'common', slots: 1, item: '', renown: true });
  const out = h('div', { class: 'repair-quote' });
  const haggleMult = st.myHaggle?.mult ?? 1;

  const pay = async (q, cost) => {
    const rar = REPAIR_RARITIES.find((x) => x.id === R.rarity);
    const what = `${R.item.trim() ? R.item.trim() + ' \u2014 ' : ''}${rar.label.toLowerCase()} ${R.kind}, ${R.slots} slot${R.slots > 1 ? 's' : ''}${R.slots === 3 ? ' (broken)' : ''}`;
    const pack = usingBackpack();
    if (!confirm(`Pay ${formatPrice(cost)} to have ${what} repaired at ${shop.name}?\n\n${pack ? `It comes out of your backpack (you have ${coinText(myPurse())}).` : 'It goes on the ledger; settle the gold with your DM.'}`)) return;
    const buyer = myName() || S.store.displayName || 'A party member';
    try {
      const extra = st.myHaggle && st.myHaggle.mult !== 1 ? { haggle: st.myHaggle.mult } : {};
      const record = { shopId: shop.id, week: st.week, itemKey: `repair|${R.rarity}|${R.slots}`, itemName: `Repair: ${what}`.slice(0, 160), qty: 1, unitPrice: cost, total: cost, buyer, ...extra };
      if (pack) {
        await spend(gpToCp(cost), { kind: 'repair', text: `Repairs at ${shop.name}`, ref: (t) => t.newId('purchases') }, (t, logId, purchaseId) => {
          t.set('purchases', purchaseId, { ...record, buyerUid: myUid(), at: Date.now(), settled: true, paid: 'backpack', logId });
        });
        toast(`Repaired. ${formatPrice(cost)} came out of your backpack.`);
        return;
      }
      await S.store.addPurchase(record);
      toast(`Repaired. ${formatPrice(cost)} is on the ledger.`);
    } catch (e) { toast('Could not arrange it: ' + e.message); }
  };

  const update = () => {
    const rar = REPAIR_RARITIES.find((x) => x.id === R.rarity) || REPAIR_RARITIES[0];
    const q = repairQuote(R.rarity, R.slots, shop.size);
    if (!q.ok) { out.replaceChildren(h('p', { class: 'repair-no', text: q.reason })); return; }
    const mult = (R.renown ? st.terms.mult : 1) * haggleMult;
    const cost = nicePrice(q.gp * mult);
    out.replaceChildren(...[
      h('p', {},
        h('strong', { class: 'repair-price', text: formatPrice(cost) }),
        mult !== 1 ? h('s', { text: ` ${formatPrice(nicePrice(q.gp))}` }) : null),
      h('small', { class: 'muted', text: `${formatPrice(rar.slot)} for the first slot, rising for each one${R.slots === 3 ? ', plus a bit extra to rebuild a broken piece' : ''}. Done on the spot.${mult !== 1 ? ' Includes your standing and haggling here.' : ''}` }),
      isDM() ? null : h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Pay for the repair', onclick: () => pay(q, cost) }))].filter(Boolean));
  };

  const on = (key, num) => (e) => { R[key] = num ? Number(e.target.value) : e.target.value; update(); };
  const kind = h('select', { onchange: on('kind') },
    [['weapon', 'Weapon'], ['armor', 'Armor or shield']].map(([v, t]) => h('option', { value: v, selected: v === R.kind, text: t })));
  const rarity = h('select', { onchange: on('rarity') },
    REPAIR_RARITIES.map((r) => h('option', { value: r.id, selected: r.id === R.rarity, text: `${r.label} \u2014 ${r.hint}` })));
  const slots = h('select', { onchange: on('slots', true) },
    [[1, '1 slot used'], [2, '2 slots used'], [3, '3 slots (broken)']].map(([v, t]) => h('option', { value: v, selected: v === R.slots, text: t })));
  const item = h('input', { type: 'text', maxlength: 60, placeholder: 'Which item? (optional, for the ledger)', value: R.item, oninput: (e) => { R.item = e.target.value; } });
  update();
  return h('details', { class: 'legend repair', open: true },
    h('summary', { text: 'Repairs \u2014 weapons & armor' }),
    h('p', { class: 'muted', text: 'Look up your item\u2019s rarity on D&D Beyond. Finer gear needs a bigger smith.' }),
    h('div', { class: 'row gen-pickers' }, field('Kind', kind), field('Rarity', rarity), field('Damage', slots)),
    item,
    isDM() ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: R.renown, onchange: (e) => { R.renown = e.target.checked; update(); } }), ' Apply the party\u2019s standing here to this quote') : null,
    out);
}

// ─── The G.E.C. (Grand Exchange Consortium) ─────────────────────────
// Four services at the Consortium's counter: exchanging coins (a 5 cp fee each time), Writs of Exchange (5%,
// honored at any other branch), a savings account (3% a month, this branch only) and safety-deposit boxes
// paid from the account. Accounts, boxes and writs belong to the player who opened them. Money changing hands
// goes on the ledger for the DM to settle; interest and fees follow real time (a "month" is 30 days).
function gecBox(shop, st) {
  if (shop.type !== 'gec' || st.terms.refuses) return null;
  const G = (S.panel.gec ||= { from: 'gp', to: 'sp', amt: '', writ: '', dep: '', wd: '', boxes: {} });
  const uid = S.store.uid, now = Date.now(), here = placeKeyOf(shop), where = placeOf(shop.location)?.label || shop.name;
  const accId = `${shop.id}__${uid}`;
  const mine = S.accounts.find((x) => x.id === accId || (x.shopId === shop.id && x.uid === uid));
  const acc = mine ? settle(mine, now) : null;   // brought up to date: interest added, due fees taken
  const who = () => String(myName() || S.store.displayName || 'A party member').slice(0, 60);
  const bill = (name, total, key) => S.store.addPurchase({ shopId: shop.id, week: st.week, itemKey: key, itemName: name.slice(0, 160), qty: 1, unitPrice: total, total, buyer: who() });
  const payOut = (name, total) => S.store.addSale({ shopId: shop.id, week: st.week, itemName: name.slice(0, 200), qty: 1, unitPrice: total, total, cost: 0, buyer: who() });
  const accData = (x) => ({ shopId: shop.id, uid, owner: x.owner || who(), balance: Math.round(x.balance), since: x.since, boxes: x.boxes, log: x.log.slice(-30), gamble: x.gamble || {} });
  const saveAcc = (x) => S.store.saveAccount(accId, accData(x));
  const note = (x, text) => { x.log.push({ at: Date.now(), text }); };
  const pack = usingBackpack();     // with backpacks on, coins come from and go to the backpack, not the DM's table
  // the receipt a service leaves on the player's own ledger (already settled, because the backpack paid it)
  const receipt = (t, purchaseId, logId, name, total, key) => t.set('purchases', purchaseId, { shopId: shop.id, week: st.week, itemKey: key, itemName: name.slice(0, 160), qty: 1, unitPrice: total, total, buyer: who(), buyerUid: uid, at: Date.now(), settled: true, paid: 'backpack', logId });
  const run = (fn) => async (e) => {
    const btn = e?.currentTarget; if (btn) btn.disabled = true;
    try { await fn(); } catch (err) { toast('Could not do that: ' + err.message); }
    if (btn?.isConnected) btn.disabled = false;
  };
  const section = (title, ...kids) => h('details', { class: 'legend gec', open: true }, h('summary', { text: title }), ...kids);
  const numIn = (obj, key, ph, step = '1') => h('input', { type: 'number', min: 0, step, value: obj[key], placeholder: ph, onchange: (e) => { obj[key] = e.target.value; renderPanel(); } });
  const coinSel = (key) => h('select', { onchange: (e) => { G[key] = e.target.value; renderPanel(); } },
    (key === 'from' ? ['pp', 'gp', 'sp', 'cp'] : ['gp', 'sp', 'cp']).map((c) => h('option', { value: c, selected: G[key] === c, text: { pp: 'platinum', gp: 'gold', sp: 'silver', cp: 'copper' }[c] })));
  const sizeSel = (obj, key) => h('select', { onchange: (e) => { obj[key] = e.target.value; renderPanel(); } },
    Object.entries(ITEM_SIZES).map(([k, v]) => h('option', { value: k, selected: (obj[key] || 'small') === k, text: `${v.label} (${v.hint})` })));

  // 1. exchanging coins
  const q = exchangeQuote(G.from, G.to, G.amt);
  const exchange = section('Exchange coins',
    h('p', { class: 'muted', text: `1 pp = 10 gp, 1 gp = 10 sp = 100 cp. The Consortium keeps ${EXCHANGE_FEE_CP} cp on every exchange, and change is given in gold, silver and copper.` }),
    pack ? h('p', {}, 'In your backpack: ', h('strong', { id: 'gecPurse', text: coinText(myPurse()) })) : null,
    h('div', { class: 'row gen-pickers' }, field('How many', numIn(G, 'amt', 'coins')), field('From', coinSel('from')), field('Into', coinSel('to'))),
    q.ok ? h('p', {}, h('strong', { text: `You hand over ${q.gave} and receive ${q.text}.` })) : h('p', { class: 'muted', text: G.amt ? q.reason : '' }),
    h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Exchange', disabled: !q.ok, onclick: run(async () => {
      if (pack) {
        // the coins are changed in the backpack itself, and the fee is taken
        const n = Math.floor(Number(G.amt));
        await S.store.transact(async (t) => {
          const purse = await t.purse(uid, who());
          if ((purse.coins[G.from] || 0) < n) throw new Error(`You do not have ${n} ${G.from} in your backpack (you have ${coinText(purse.coins)}).`);
          const next = { ...purse.coins, [G.from]: purse.coins[G.from] - n };
          for (const c of ['gp', 'sp', 'cp']) next[c] = (next[c] || 0) + (q.coins[c] || 0);
          const purchaseId = t.newId('purchases');
          const logId = t.setCoins(purse, next, { kind: 'service', text: `Exchanged ${q.gave} for ${q.text} at ${where}`, ref: purchaseId });
          receipt(t, purchaseId, logId, `Exchange: ${q.gave} \u2192 ${q.text} (${EXCHANGE_FEE_CP} cp fee)`, EXCHANGE_FEE_CP / 100, `exchange|${G.from}|${G.to}`);
        });
        G.amt = ''; toast('Done. The coins are changed in your backpack, less the fee.'); renderPanel();
        return;
      }
      await bill(`Exchange: ${q.gave} \u2192 ${q.text} (${EXCHANGE_FEE_CP} cp fee)`, EXCHANGE_FEE_CP / 100, `exchange|${G.from}|${G.to}`);
      G.amt = ''; toast('Done. Swap the coins with your DM; the fee is on the ledger.'); renderPanel();
    }) })));

  // 2. writs of exchange
  const wq = writQuote(G.writ);
  // with backpacks, a writ in someone else's backpack is theirs to cash, not yours
  const writs = S.loot.filter((x) => x.kind === 'writ' && (!x.holderUid || x.holderUid === uid || isDM()));
  const writBlock = section('Writs of Exchange',
    h('p', { class: 'muted', text: 'Pay here, and the Consortium writes a paper that any other branch will honor, so you need not carry the gold. It costs 5% more. Whoever holds the writ can cash it, so guard it.' }),
    h('div', { class: 'row gen-pickers' }, field('A writ for (gold)', numIn(G, 'writ', 'gold'))),
    wq.ok ? h('p', {}, h('strong', { text: `The writ is for ${formatPrice(wq.amount)}. The fee is ${formatPrice(wq.fee)}, so you pay ${formatPrice(wq.total)}.` }))
      : h('p', { class: 'muted', text: G.writ ? wq.reason : '' }),
    h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Buy a writ', disabled: !wq.ok, onclick: run(async () => {
      const writDoc = { kind: 'writ', name: `Writ of Exchange (${formatPrice(wq.amount)})`,
        detail: `Pay the bearer ${formatPrice(wq.amount)} at any Grand Exchange Consortium outside ${where}. Issued at ${where}.`,
        value: wq.amount, cost: wq.total, qty: 1, status: 'identified', source: `Issued by ${shop.name} in ${where}`,
        boughtBy: who(), boughtByUid: uid, boughtAt: now, cat: '', fromPlace: here, issuedShop: shop.id };
      if (pack) {
        await spend(gpToCp(wq.total), { kind: 'writBuy', text: `Bought a writ for ${formatPrice(wq.amount)} at ${where}`, ref: (t) => t.newId('purchases') }, (t, logId, purchaseId) => {
          receipt(t, purchaseId, logId, `Writ of Exchange: ${formatPrice(wq.amount)} (fee ${formatPrice(wq.fee)})`, wq.total, 'writ|issue');
          t.add('loot', { ...writDoc, foundAt: now, holderUid: uid, claimedBy: who(), claimedAt: now });
        });
        G.writ = ''; toast(`A writ for ${formatPrice(wq.amount)} is in your backpack. ${formatPrice(wq.total)} came out of your coins.`); renderPanel();
        return;
      }
      await bill(`Writ of Exchange: ${formatPrice(wq.amount)} (fee ${formatPrice(wq.fee)})`, wq.total, 'writ|issue');
      await S.store.saveLoot(writDoc);
      G.writ = ''; toast(`A writ for ${formatPrice(wq.amount)} is in the party\u2019s Loot. Pay ${formatPrice(wq.total)} at the table.`); renderPanel();
    }) })),
    writs.length ? h('div', {},
      h('h4', { class: 'market-place', text: 'Writs in the party\u2019s Loot' }),
      h('ul', { class: 'sales' }, writs.map((x) => {
        const sameCity = x.fromPlace === here;
        return h('li', {}, `${x.name}, issued in ${x.fromPlace || 'an unknown city'}${x.claimedBy ? ` (held by ${x.claimedBy})` : ''} `,
          sameCity ? h('small', { class: 'muted', text: 'Cash it at a branch in another city.' }) : h('button', { class: 'linklike', text: 'cash it here', onclick: run(async () => {
            if (!confirm(`Cash ${x.name} at ${shop.name}? The writ is used up, and ${formatPrice(x.value)} ${pack ? 'goes into your backpack' : 'is owed to you'}.`)) return;
            if (pack) {
              // the writ is used up and its value paid into the backpack, in one step
              await earn(gpToCp(x.value), { kind: 'writ', text: `Cashed ${x.name} at ${where} (issued in ${x.fromPlace || 'elsewhere'})`, ref: x.id }, (t) => { t.del('loot', x.id); });
              toast(`Cashed. ${formatPrice(x.value)} is in your backpack.`); renderPanel();
              return;
            }
            await S.store.deleteLoot(x.id);
            await payOut(`Writ of Exchange cashed: ${formatPrice(x.value)} (issued in ${x.fromPlace || 'elsewhere'})`, Number(x.value));
            toast(`Cashed. ${formatPrice(x.value)} is owed to you; your DM pays it out.`); renderPanel();
          }) }));
      }))) : null);

  // 3. savings account
  let savings;
  if (!acc) {
    savings = section('Savings account',
      h('p', { class: 'muted', text: `Keep gold safe and earn 3% a month. The account is yours alone and works only at this branch, in ${where}.` }),
      h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Open an account', onclick: run(async () => { await saveAcc(newAccount(shop.id, uid, who(), now)); toast('Account opened.'); }) })));
  } else {
    const depCp = Math.round((parseFloat(G.dep) || 0) * 100), wdCp = Math.round((parseFloat(G.wd) || 0) * 100);
    savings = section('Savings account',
      h('div', { class: 'bal', text: formatCp(acc.balance) }),
      h('p', { class: 'muted', text: `3% interest every 30 days; the next is in ${daysUntilInterest(acc, now)} day${daysUntilInterest(acc, now) === 1 ? '' : 's'}. This account works only at this branch.` }),
      h('div', { class: 'row gen-pickers' },
        field('Deposit (gold)', numIn(G, 'dep', 'gold', 'any')), field('Withdraw (gold)', numIn(G, 'wd', 'gold', 'any'))),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', type: 'button', text: 'Deposit', disabled: !(depCp > 0), onclick: run(async () => {
          if (pack) {
            // the coins leave the backpack and the balance rises, in one step
            await spend(depCp, { kind: 'deposit', text: `Savings deposit at ${where}: ${formatCp(depCp)}`, ref: accId }, (t) => {
              acc.balance += depCp; note(acc, `Deposited ${formatCp(depCp)}`); t.set('accounts', accId, accData(acc));
            });
            G.dep = ''; toast(`Deposited ${formatCp(depCp)} from your backpack.`); renderPanel();
            return;
          }
          await bill(`Savings deposit: ${formatCp(depCp)}`, depCp / 100, 'savings|deposit');
          acc.balance += depCp; note(acc, `Deposited ${formatCp(depCp)}`); await saveAcc(acc);
          G.dep = ''; toast(`Deposited ${formatCp(depCp)}. Hand the coins to your DM; it is on the ledger.`); renderPanel();
        }) }),
        h('button', { class: 'btn small ghost', type: 'button', text: 'Withdraw', disabled: !(wdCp > 0 && wdCp <= acc.balance), onclick: run(async () => {
          if (pack) {
            // the balance falls and the coins arrive in the backpack, in one step
            await earn(wdCp, { kind: 'withdraw', text: `Savings withdrawal at ${where}: ${formatCp(wdCp)}`, ref: accId }, (t) => {
              acc.balance -= wdCp; note(acc, `Withdrew ${formatCp(wdCp)}`); t.set('accounts', accId, accData(acc));
            });
            G.wd = ''; toast(`Withdrew ${formatCp(wdCp)} into your backpack.`); renderPanel();
            return;
          }
          acc.balance -= wdCp; note(acc, `Withdrew ${formatCp(wdCp)}`); await saveAcc(acc);
          await payOut(`Savings withdrawal: ${formatCp(wdCp)}`, wdCp / 100);
          G.wd = ''; toast(`Withdrew ${formatCp(wdCp)}. Your DM pays it out; it is on the ledger.`); renderPanel();
        }) })),
      wdCp > acc.balance ? h('p', { class: 'repair-no', text: 'The account does not hold that much.' }) : null,
      acc.log.length ? h('details', { class: 'legend' }, h('summary', { text: 'Account history' }),
        h('ul', { class: 'sales' }, [...acc.log].reverse().slice(0, 12).map((x) => h('li', { text: `${x.text} \u00b7 ${ago(x.at)}` })))) : null);
  }

  // 4. safety-deposit boxes
  let boxes;
  if (!acc) {
    boxes = section('Safety-deposit boxes', h('p', { class: 'muted', text: 'Open a savings account first. Box rent is taken from it each month.' }));
  } else {
    const stash = S.loot.filter((x) => (x.kind === 'goods' && (!x.claimedBy || heldMine(x))) || (x.kind === 'own' && heldMine(x)));   // the party's stash, and what is in your own backpack
    const card = (box) => {
      const f = (G.boxes[box.id] ||= { name: '', size: 'small', qty: '1', loot: '', lsize: 'small', lqty: '1' });
      const info = BOXES[box.size], used = boxUsed(box);
      const put = async (name, size, qty, after) => {
        if (!name.trim()) throw new Error('Name the item.');
        if (!(qty >= 1)) throw new Error('Enter how many.');
        if (!boxFits(box, size, qty)) throw new Error(`That will not fit. The box has ${info.cap - used} unit${info.cap - used === 1 ? '' : 's'} left (small = 1, medium = 2, large = 4).`);
        const same = box.items.find((i) => i.name === name.trim() && i.size === size);
        if (same) same.qty += qty; else box.items.push({ name: name.trim().slice(0, 80), qty, size });
        note(acc, `Put ${qty} \u00d7 ${name.trim()} in a ${info.label.toLowerCase()} box`);
        await saveAcc(acc);
        if (after) await after();
      };
      const lootPick = stash.find((x) => x.id === f.loot);
      return h('div', { class: `box-card${box.locked ? ' is-locked' : ''}` },
        h('h5', { text: `${info.label} box \u00b7 ${used} of ${info.cap} units used` }),
        h('small', { class: 'muted', text: `${formatCp(info.fee)} a month, paid through ${new Date(box.paidThrough).toLocaleDateString()}.` }),
        box.locked ? h('div', {},
          h('p', { class: 'repair-no', text: `Locked: ${box.arrears} month${box.arrears === 1 ? '' : 's'} of rent unpaid (${formatCp(box.arrears * info.fee)}). Your things are safe, but nothing goes in or out until it is paid.` }),
          h('button', { class: 'btn small', type: 'button', text: 'Pay what is owed', onclick: run(async () => {
            const res = payArrears(acc, box.id, Date.now());
            if (!res.ok) throw new Error(res.reason);
            await saveAcc(res.acc); toast('Paid. The box is open again.'); renderPanel();
          }) })) : h('div', {},
          box.items.length ? h('ul', {}, box.items.map((it, i) => h('li', {}, `${it.qty} \u00d7 ${it.name} (${ITEM_SIZES[it.size]?.label.toLowerCase() || it.size}) `,
            h('button', { class: 'linklike', text: 'take out', onclick: run(async () => {
              if (!confirm(`Take ${it.qty} \u00d7 ${it.name} out of the box?${usingBackpack() ? ' It goes into your bag.' : ''}`)) return;
              if (usingBackpack()) await addOwnItem({ name: it.name, qty: it.qty, detail: 'Taken out of a safety-deposit box.' }, 'Took');
              box.items.splice(i, 1); note(acc, `Took ${it.name} out of a ${info.label.toLowerCase()} box`); await saveAcc(acc); renderPanel();
            }) })))) : h('p', { class: 'muted', text: 'Empty.' }),
          h('div', { class: 'row gen-pickers' },
            field('Put in (name)', h('input', { type: 'text', maxlength: 80, value: f.name, placeholder: 'e.g. Longsword +1', onchange: (e) => { f.name = e.target.value; } })),
            field('How big', sizeSel(f, 'size')), field('How many', numIn(f, 'qty', '1'))),
          h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Put it in the box', onclick: run(async () => {
            await put(f.name, f.size || 'small', parseInt(f.qty, 10), null); f.name = ''; f.qty = '1'; renderPanel();
          }) })),
          stash.length ? h('div', { class: 'row gen-pickers' },
            field('Or from your backpack or the party\u2019s Loot', h('select', { onchange: (e) => { f.loot = e.target.value; renderPanel(); } },
              [h('option', { value: '', text: 'Choose goods\u2026' }), ...stash.map((x) => h('option', { value: x.id, selected: f.loot === x.id, text: `${x.qty} \u00d7 ${x.name}${heldMine(x) ? ' (in your backpack)' : ' (party Loot)'}` }))])),
            lootPick ? field('How big', sizeSel(f, 'lsize')) : null,
            lootPick ? field(`How many (of ${lootPick.qty})`, numIn(f, 'lqty', '1')) : null,
            lootPick ? h('button', { class: 'btn small', type: 'button', text: 'Move it into the box', onclick: run(async () => {
              const n = Math.min(lootPick.qty, parseInt(f.lqty, 10) || 0);
              await put(lootPick.name, f.lsize || 'small', n, async () => {
                const left = (lootPick.qty || 1) - n;
                if (left <= 0) await S.store.deleteLoot(lootPick.id); else await S.store.saveLoot({ qty: left }, lootPick.id);
              });
              f.loot = ''; renderPanel();
            }) }) : null) : null,
          !box.items.length ? h('button', { class: 'linklike', text: 'hand the box back (no refund)', onclick: run(async () => {
            if (!confirm('Hand this box back? The rent already paid is not refunded.')) return;
            acc.boxes = acc.boxes.filter((b) => b.id !== box.id); note(acc, `Handed back a ${info.label.toLowerCase()} box`); await saveAcc(acc); renderPanel();
          }) }) : null));
    };
    boxes = section('Safety-deposit boxes',
      h('p', { class: 'muted', text: 'Rent a box to keep things safe. The rent comes out of your savings account each month. A small box holds 4 small items, or 2 medium, or 1 large; a medium box twice that, and a large box four times.' }),
      acc.boxes.length ? acc.boxes.map(card) : h('p', { class: 'muted', text: 'You have no boxes here.' }),
      h('div', { class: 'row' }, Object.entries(BOXES).map(([size, b]) => h('button', { class: 'btn small ghost', type: 'button',
        text: `Rent a ${b.label.toLowerCase()} box (${formatCp(b.fee)})`, disabled: acc.balance < b.fee || acc.boxes.length >= 12,
        onclick: run(async () => {
          acc.balance -= b.fee; acc.boxes.push(newBox(size, Date.now())); note(acc, `Rented a ${b.label.toLowerCase()} box: \u2212${formatCp(b.fee)}`);
          await saveAcc(acc); toast(`A ${b.label.toLowerCase()} box is yours. The first month is paid.`); renderPanel();
        }) }))),
      acc.balance < BOXES.small.fee ? h('small', { class: 'muted', text: 'The first month\u2019s rent is taken from the account straight away.' }) : null);
  }

  // the DM sees every account at this branch
  const branch = isDM() ? S.accounts.filter((x) => x.shopId === shop.id) : [];
  const dmList = isDM() ? section(`Accounts at this branch (${branch.length})`,
    branch.length ? h('ul', { class: 'sales' }, branch.map((x) => {
      const v = settle(x, now), items = v.boxes.reduce((n, b) => n + b.items.length, 0);
      return h('li', {}, `${x.owner}: ${formatCp(v.balance)}, ${v.boxes.length} box${v.boxes.length === 1 ? '' : 'es'}${items ? ` holding ${items} item${items === 1 ? '' : 's'}` : ''}${v.boxes.some((b) => b.locked) ? ' (a box is locked)' : ''} `,
        h('button', { class: 'linklike', text: 'set balance\u2026', onclick: run(async () => {
          const ans = prompt(`Set ${x.owner}'s balance (in gold, e.g. 12.5):`, String(v.balance / 100));
          if (ans == null) return;
          const cp = Math.round(parseFloat(ans) * 100);
          if (!(cp >= 0)) throw new Error('Enter a number.');
          await S.store.saveAccount(x.id, { shopId: v.shopId, uid: v.uid, owner: v.owner, balance: cp, since: v.since, boxes: v.boxes, gamble: v.gamble || {}, log: [...v.log, { at: Date.now(), text: `The DM set the balance to ${formatCp(cp)}` }].slice(-30) });
        }) }),
        v.boxes.some((b) => b.items.length) ? h('ul', {}, v.boxes.flatMap((b) => b.items.map((it) => h('li', { text: `${BOXES[b.size].label} box: ${it.qty} \u00d7 ${it.name}` })))) : null);
    })) : h('p', { class: 'muted', text: 'No one has opened an account here yet.' })) : null;

  return h('div', { class: 'gec-wrap' }, exchange, writBlock, savings, boxes, dmList);
}

// ─── gaming houses and pleasure houses ──────────────────────────────
// Both are paid for from the player's savings account at the G.E.C. in the same town: the stake or the price comes out
// of it, and winnings go back in. The DM reveals these shops when the party finds them (they start hidden).
function houseLevelPicker(d, key, label, options, flavorOf, hint) {
  const sel = h('select', { onchange: (e) => { d[key] = e.target.value; d.description = flavorOf(e.target.value); renderPanel(); } },
    options.map(([k, t]) => h('option', { value: k, selected: d[key] === k, text: t })));
  return h('div', { class: 'row gen-pickers' }, field(label, sel, hint));
}

// the player's savings account at a G.E.C. branch in this shop's town, brought up to date
function townBank(shop) {
  const uid = S.store.uid, town = settlementOf(shop.location).key;
  const picked = shop.bankShopId && S.shops.find((x) => x.id === shop.bankShopId && x.type === 'gec');   // the DM can name the branch
  const gecs = picked ? [picked] : S.shops.filter((x) => x.type === 'gec' && settlementOf(x.location).key === town);
  const found = S.accounts.filter((x) => x.uid === uid && gecs.some((g) => g.id === x.shopId))
    .map((raw) => ({ raw, acc: settle(raw, Date.now()) })).sort((p, q) => q.acc.balance - p.acc.balance)[0];
  return found ? { gecs, acc: found.acc, accId: found.raw.id, gec: gecs.find((g) => g.id === found.raw.shopId) } : { gecs, acc: null };
}
const saveBank = (bank, acc) => S.store.saveAccount(bank.accId, { shopId: acc.shopId, uid: acc.uid, owner: acc.owner, balance: Math.round(acc.balance),
  since: acc.since, boxes: acc.boxes, log: acc.log.slice(-30), gamble: acc.gamble || {} });

function bankLine(shop, bank) {
  if (bank.acc) return h('p', {}, 'Your bankroll: ', h('strong', { text: formatCp(bank.acc.balance) }), h('small', { class: 'muted', text: ` (savings account at ${bank.gec?.name || 'the G.E.C.'})` }));
  return h('p', { class: 'repair-no', text: bank.gecs.length
    ? 'You need a savings account with money in it at the G.E.C. in this town. Open one there first.'
    : `There is no G.E.C. in ${settlementOf(shop.location).label}, so you have no savings account to pay from.${S.shops.some((x) => x.type === 'gec') ? ` There are branches in ${[...new Set(S.shops.filter((x) => x.type === 'gec').map((x) => settlementOf(x.location).label))].join(', ')}.` : ''}` });
}

// Where a gaming or pleasure house is paid from: with backpacks on, the backpack or the savings account; otherwise
// (as before) only the savings account.
function bankroll(shop, bank, G) {
  if (!usingBackpack()) return bankLine(shop, bank);
  const pick = field('Pay from', h('select', { onchange: (e) => { G.from = e.target.value; renderPanel(); } },
    [['bag', 'Your backpack'], ['account', 'Your savings account']].map(([v, t]) => h('option', { value: v, selected: G.from === v, text: t }))));
  return h('div', {}, pick, G.from === 'bag'
    ? h('p', {}, 'In your backpack: ', h('strong', { text: coinText(myPurse()) }))
    : bankLine(shop, bank));
}
const utcDay = () => Math.floor(Date.now() / 86400000);
// what this player has won (or lost) at a house today from the backpack, in copper
const bagTally = (houseId) => { const g = backpackOf(myUid())?.gamble?.[houseId]; return g && g.day === utcDay() ? g.net : 0; };

function gamingBox(shop, st) {
  if (shop.type !== 'gaming' || st.terms.refuses) return null;
  const G = (S.panel.gam ||= { game: 'dice', bet: '', stake: '', last: null });
  const edge = edgeById(shop.edge), lim = GAMING_LIMITS[shop.size] || GAMING_LIMITS[2], bank = townBank(shop);
  const pack = usingBackpack();
  G.from = pack ? (G.from || 'bag') : 'account';
  const useBag = pack && G.from === 'bag';          // staking from the backpack, not the savings account
  const game = gameById(G.game);
  if (!game.bets.some((b) => b.id === G.bet)) G.bet = game.bets[0].id;
  const bet = betOf(game, G.bet), mult = multiplier(game, bet, edge.pct);
  const day = today(), tally = (bank.acc?.gamble || {})[shop.id];
  // winnings count across both: the house's daily limit is the same whichever way you pay
  const net = (tally?.day === day ? tally.net : 0) + (pack ? bagTally(shop.id) : 0);
  const roll = useBag ? cpOf(myPurse()) : (bank.acc?.balance || 0);
  const stakeCp = Math.round((parseFloat(G.stake) || 0) * 100);
  const capReached = net >= lim.win;
  const problem = !useBag && !bank.acc ? 'No bankroll.' : capReached ? 'The house will pay you no more today. Come back tomorrow.'
    : stakeCp < MIN_BET ? `The smallest bet is ${formatCp(MIN_BET)}.` : stakeCp > lim.bet ? `The most this house takes on one bet is ${formatCp(lim.bet)}.`
    : stakeCp > roll ? `You do not have that much in your ${useBag ? 'backpack' : 'account'}.` : '';
  const run = (fn) => async (e) => { const b = e?.currentTarget; if (b) b.disabled = true; try { await fn(); } catch (err) { toast('Could not play: ' + err.message); } if (b?.isConnected) b.disabled = false; };

  return h('details', { class: 'legend gec', open: true },
    h('summary', { text: 'The tables' }),
    h('p', { class: 'muted', text: `Stakes come out of your ${pack ? 'backpack or savings account' : 'savings account'} and winnings go back in. This house takes bets from ${formatCp(MIN_BET)} to ${formatCp(lim.bet)}, and will not pay one player more than ${formatCp(lim.win)} in winnings in a day.` }),
    isDM() ? h('p', { class: 'muted', text: `DM: this house keeps ${edge.label} on average.` }) : null,
    bankroll(shop, bank, G),
    (bank.acc || useBag) ? h('p', { class: 'muted', text: `Won today at this house: ${formatCp(Math.max(0, net))} of ${formatCp(lim.win)}.` }) : null,
    h('div', { class: 'row gen-pickers' },
      field('Game', h('select', { onchange: (e) => { G.game = e.target.value; G.bet = ''; G.last = null; renderPanel(); } }, GAMES.map((x) => h('option', { value: x.id, selected: G.game === x.id, text: x.label })))),
      field('Your bet', h('select', { onchange: (e) => { G.bet = e.target.value; renderPanel(); } }, game.bets.map((b) => h('option', { value: b.id, selected: G.bet === b.id, text: b.label })))),
      field('Stake (gold)', h('input', { type: 'number', min: 0, step: 'any', value: G.stake, placeholder: 'gold', onchange: (e) => { G.stake = e.target.value; renderPanel(); } }))),
    h('p', { class: 'muted', text: game.blurb }),
    h('p', {}, h('strong', { text: `A win returns ${mult.toFixed(2)} times your stake.` }), game.tie ? ' A tie returns your stake.' : ''),
    problem && G.stake ? h('p', { class: 'repair-no', text: problem }) : null,
    h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Place the bet', disabled: !!problem, onclick: run(async () => {
      const res = play(G.game, G.bet);
      const out = resolveBet({ stake: stakeCp, mult, win: res.win, push: res.push, netToday: net, cap: lim.win });
      if (useBag) {
        // the stake and the winnings go through the backpack, and today's tally for this house is kept with it
        const verdict = out.profit > 0 ? `won ${formatCp(out.profit)}` : out.profit < 0 ? `lost ${formatCp(-out.profit)}` : 'got the stake back';
        const utc = utcDay();
        await S.store.transact(async (t) => {
          const purse = await t.purse(myUid(), whoAmI());
          if (cpOf(purse.coins) < stakeCp) throw new Error('You do not have that much in your backpack.');
          let next;
          if (out.profit >= 0) next = receiveCoins(purse.coins, out.profit);
          else { const p = payCoins(purse.coins, -out.profit); if (!p.ok) throw new Error(p.reason); next = p.coins; }
          const prev = purse.gamble?.[shop.id], prevNet = prev && prev.day === utc ? prev.net : 0;
          t.setCoins(purse, next, { kind: 'bet', ref: shop.id, text: `${game.label} at ${shop.name}: ${verdict}`,
            gamble: { ...(purse.gamble || {}), [shop.id]: { day: utc, net: prevNet + out.profit } } });
        });
        G.last = { text: res.text, verdict, win: out.profit > 0, capped: out.capped };
        renderPanel();
        return;
      }
      const acc = bank.acc;
      acc.balance += out.profit;
      acc.gamble = { ...(acc.gamble || {}), [shop.id]: { day, net: net + out.profit } };
      const verdict = out.profit > 0 ? `won ${formatCp(out.profit)}` : out.profit < 0 ? `lost ${formatCp(-out.profit)}` : 'got the stake back';
      acc.log.push({ at: Date.now(), text: `${game.label} at ${shop.name}: ${verdict}` });
      await saveBank(bank, acc);
      G.last = { text: res.text, verdict, win: out.profit > 0, capped: out.capped };
      renderPanel();
    }) })),
    G.last ? h('div', { class: `gam-result ${G.last.win ? 'win' : G.last.verdict.startsWith('lost') ? 'loss' : ''}` },
      h('strong', { text: `You ${G.last.verdict}.` }), G.last.text,
      G.last.capped ? h('small', { class: 'muted', text: ' The house paid out up to its daily limit for you.' }) : null) : null,
    h('details', { class: 'legend' }, h('summary', { text: 'What the house pays' }),
      h('ul', { class: 'sales' }, game.bets.slice(0, 8).map((b) => h('li', { text: `${b.label}: a win returns ${multiplier(game, b, edge.pct).toFixed(2)} \u00d7 your stake` })),
        game.bets.length > 8 ? h('li', { class: 'muted', text: 'Each single number pays alike.' }) : null)));
}

function pleasureBox(shop, st) {
  if (shop.type !== 'pleasure' || st.terms.refuses) return null;
  const G = (S.panel.visit ||= { last: null });
  const lv = levelById(shop.level), bank = townBank(shop);
  const pack = usingBackpack();
  G.from = pack ? (G.from || 'bag') : 'account';
  const useBag = pack && G.from === 'bag';
  const run = (fn) => async (e) => { const b = e?.currentTarget; if (b) b.disabled = true; try { await fn(); } catch (err) { toast('Could not do that: ' + err.message); } if (b?.isConnected) b.disabled = false; };
  return h('details', { class: 'legend gec', open: true },
    h('summary', { text: `${lv.label} house \u2014 company and comfort` }),
    h('p', { class: 'muted', text: `Comforts: ${lv.comforts}. Risk of a nasty surprise: ${lv.danger}.${isDM() ? ` (DM: about ${Math.round(lv.risk * 100)}% a visit.)` : ''} You pay from ${pack ? 'your backpack, or' : ''} your savings account at the G.E.C. in this town.` }),
    bankroll(shop, bank, G),
    ...PLEASURE_SERVICES.map((s, i) => {
      const cost = lv.prices[i], afford = useBag ? cpOf(myPurse()) >= cost : bank.acc && bank.acc.balance >= cost;
      return h('div', { class: 'visit-row' },
        h('span', {}, s.label, ' ', h('small', { class: 'muted', text: formatCp(cost) })),
        h('button', { class: 'btn small', type: 'button', text: 'Go in', disabled: !afford, onclick: run(async () => {
          if (!confirm(`${s.label} at ${shop.name} for ${formatCp(cost)}?`)) return;
          const v = visit(shop.level, s.id);
          if (useBag) {
            await spend(cost, { kind: 'service', ref: shop.id, text: `${shop.name}, ${s.label.toLowerCase()}: ${formatCp(cost)}. ${v.buff.name}${v.disease ? `; caught ${v.disease.name}` : ''}` });
            G.last = { cost, service: s.label, v };
            renderPanel();
            return;
          }
          const acc = bank.acc;
          acc.balance -= cost;
          acc.log.push({ at: Date.now(), text: `${shop.name}, ${s.label.toLowerCase()}: ${formatCp(cost)}. ${v.buff.name}${v.disease ? `; caught ${v.disease.name}` : ''}` });
          await saveBank(bank, acc);
          G.last = { cost, service: s.label, v };
          renderPanel();
        }) }));
    }),
    G.last ? h('div', { class: `gam-result ${G.last.v.disease ? 'loss' : 'win'}` },
      h('strong', { text: `${G.last.v.buff.name}` }), G.last.v.buff.text,
      h('small', { class: 'muted', text: ' (Lasts until your next long rest.)' }),
      G.last.v.disease ? h('p', {}, h('strong', { text: `But you have caught ${G.last.v.disease.name}.` }), G.last.v.disease.text, h('small', { class: 'muted', text: ` ${CURE}` })) : null) : null,
    h('p', { class: 'muted', text: `Your DM decides how any ailment plays out. The result is also written in your ${useBag ? 'backpack' : 'account'} history.` }));
}

// Haggling: once per player, per shop, per week. Good rolls knock prices down, bad ones push them up.
function haggleBox(shop, st) {
  if (st.terms.refuses) return null;
  if (isDM()) {
    const tries = S.haggles.filter((x) => x.shopId === shop.id && x.week === st.week).sort((a, b) => b.at - a.at);
    return tries.length ? h('div', { class: 'haggle dm' },
      h('strong', { text: 'Haggling this week' }),
      h('ul', {}, tries.map((x) => h('li', {},
        `${x.buyer}: ${rollText(x)}. ${haggleResult(x.roll).text} `,
        h('button', { class: 'linklike', text: 'reset', title: 'Let them try again', onclick: () => S.store.deleteHaggle(x.id).catch((e) => toast(e.message)) }))))) : null;
  }
  if (st.myHaggle) {
    const x = st.myHaggle, res = haggleResult(x.roll);
    return h('div', { class: `haggle ${res.mult < 1 ? 'pos' : res.mult > 1 ? 'neg' : 'neu'}` },
      h('span', { class: `d20 still${x.die === 20 ? ' crit' : x.die === 1 ? ' fumble' : ''}`, text: x.die ?? '?' }),
      h('div', {},
        h('strong', { text: `You haggled: ${rollText(x)}.` }), ' ', res.text,
        h('small', { text: ' Applies to your purchases here until the stock refreshes.' })));
  }
  const me = S.players.find((p) => p.id === S.store.uid);
  const die = h('span', { class: 'd20', text: '20', 'aria-hidden': 'true' });
  const box = h('div', { class: 'haggle' },
    die,
    h('div', {},
      h('button', { class: 'btn small ghost', type: 'button', text: '\u2696 Haggle (once this week)', onclick: (e) => haggle(e.currentTarget) }),
      h('small', { text: me
        ? ` Rolls a d20 + your Persuasion (${signed(me.persuasion)}). Good rolls lower your prices here this week; bad ones raise them.`
        : ' Rolls a d20 + your Persuasion. Good rolls lower your prices here this week; bad ones raise them.' })));
  async function haggle(btn) {
    let bonus = me?.persuasion;
    if (bonus == null) {
      const answer = prompt('What is your character\u2019s Persuasion bonus? (e.g. 3, or -1)\n\nYou only set this once; after that your DM keeps it up to date.');
      if (answer == null) return;
      bonus = parseInt(String(answer).replace('+', ''), 10);
      if (!Number.isFinite(bonus) || bonus < -5 || bonus > 20) { toast('Enter your Persuasion bonus as a number, e.g. 3.'); return; }
      try {
        const rec = await S.store.savePlayer({ name: String(myName() || S.store.displayName || 'A party member').slice(0, 60), persuasion: bonus, setAt: Date.now() });
        if (Number.isFinite(rec?.persuasion)) bonus = rec.persuasion;
      } catch (err) {
        toast(err.code === 'permission-denied'
          ? 'Could not save your bonus: the atlas’s database rules need updating. Let your DM know.'
          : 'Could not save your bonus: ' + err.message);
        return;
      }
    }
    btn.disabled = true;
    const roll = await tumble(die); // the atlas rolls the d20
    const total = roll + bonus, res = haggleResult(total);
    try {
      await S.store.addHaggle({ shopId: shop.id, week: st.week, die: roll, bonus, roll: total, mult: res.mult, buyer: myName() || S.store.displayName || 'A party member' });
      const said = rollText({ die: roll, bonus, roll: total });
      toast(`${said[0].toUpperCase()}${said.slice(1)}. ${res.text}`);
    } catch (err) {
      btn.disabled = false;
      toast(err.message.includes('already') ? err.message : 'Could not haggle: ' + err.message);
    }
  }
  return box;
}

// "rolled 13 + 4 = 17" (or just the total for haggles from before the atlas did the rolling)
function rollText(x) {
  if (x.die == null) return `rolled ${x.roll}`;
  const nat = x.die === 20 ? ' (natural 20!)' : x.die === 1 ? ' (natural 1)' : '';
  return `rolled ${x.die} ${x.bonus < 0 ? '\u2212' : '+'} ${Math.abs(x.bonus)} = ${x.roll}${nat}`;
}

// A fair d20, shown tumbling for a moment before it lands.
function tumble(el) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const result = (buf[0] % 20) + 1;
  return new Promise((resolve) => {
    if (reduced) { el.textContent = result; resolve(result); return; }
    el.classList.add('rolling');
    let n = 0;
    const spin = setInterval(() => {
      el.textContent = 1 + Math.floor(Math.random() * 20);
      if (++n >= 14) {
        clearInterval(spin);
        el.textContent = result;
        el.classList.remove('rolling');
        el.classList.toggle('crit', result === 20);
        el.classList.toggle('fumble', result === 1);
        setTimeout(() => resolve(result), 350);
      }
    }, 60);
  });
}

// DM: items this shop always stocks, on top of the generated stock.
function shopAddChoices(shop) {
  const groups = [], seen = new Set();
  const add = (label, rows) => {
    const rs = rows.map(([name, price, , flags = '']) => ({ name, price: nicePrice((Number(price) || 0) * (shop.priceMod || 1)), service: String(flags).includes('s') }))
      .filter((r) => r.name && !seen.has(r.name.toLowerCase()));
    rs.forEach((r) => seen.add(r.name.toLowerCase()));
    if (rs.length) groups.push({ label, rows: rs.sort((a, b) => a.name.localeCompare(b.name)) });
  };
  add('My custom items', S.customItems.map((x) => [x.name, x.shop?.price ?? x.price ?? 0, 1, x.shop?.flags || '']));
  add('Usually sold at this kind of shop', SHOP_TYPES[shop.type]?.catalog || []);
  add('Everything else', Object.entries(SHOP_TYPES).filter(([k]) => k !== shop.type).flatMap(([, t]) => t.catalog));
  return groups;
}

function houseSpecialsEditor(extras, shop) {
  const rows = h('div', { class: 'tier-rows' });
  const add = (x = { name: '', price: '', qty: '' }) => {
    const row = h('div', { class: 'special-row' },
      h('input', { type: 'text', class: 'sp-name', placeholder: 'Item or service, e.g. Crow’s house ale (mug)', value: x.name, maxlength: 80 }),
      h('input', { type: 'number', class: 'sp-price', placeholder: 'gp', step: '0.01', min: '0', value: x.price }),
      h('input', { type: 'number', class: 'sp-qty', placeholder: 'per week', step: '1', min: '0', value: x.qty ?? '' }),
      h('button', { type: 'button', class: 'linklike', text: 'remove', onclick: () => row.remove() }));
    rows.append(row);
  };
  extras.forEach(add);
  const wrap = h('div', { class: 'field' },
    h('span', { text: 'Added items' }),
    h('small', { text: 'Always in stock, every week, on top of the random stock. Price in gold (0.1 = 1 sp). Leave "per week" blank for a service that never runs out.' }),
    rows,
    h('div', { class: 'row' },
      shop ? h('button', { type: 'button', class: 'btn small', id: 'addFromList', text: '+ Add from the item list…', onclick: async () => {
        const groups = shopAddChoices(shop), pool = new Map();
        groups.forEach((g, gi) => g.rows.forEach((r, ri) => pool.set(`${gi}:${ri}`, r)));
        const ask = await modalBox('Add an item to this shop', 'It will be in stock every week. You can change the price and amount after.', (fail) => {
          const sel = h('select', { id: 'addItemSel' }, h('option', { value: '', text: 'Choose an item…' }),
            ...groups.map((g, gi) => h('optgroup', { label: g.label }, g.rows.map((r, ri) => h('option', { value: `${gi}:${ri}`, text: `${r.name} (${formatPrice(r.price)})` })))));
          const qty = h('input', { type: 'number', id: 'addItemQty', min: 0, max: 999, step: 1, value: 3 });
          return { okText: 'Add', nodes: [field('Item', sel), field('How many each week', qty, 'Leave blank for something that never runs out.')], focus: sel,
            read: () => { if (!sel.value) return fail('Choose an item.', sel); const r = pool.get(sel.value); return { name: r.name, price: r.price, qty: r.service || qty.value === '' ? '' : Math.max(0, parseInt(qty.value, 10) || 0) }; } };
        });
        if (ask) add(ask);
      } }) : null,
      h('button', { type: 'button', class: 'btn small ghost', text: '+ Write your own', onclick: () => add() })));
  wrap.value = () => [...rows.querySelectorAll('.special-row')].map((r) => ({
    name: r.querySelector('.sp-name').value.trim(),
    price: Math.max(0, parseFloat(r.querySelector('.sp-price').value) || 0),
    qty: r.querySelector('.sp-qty').value === '' ? '' : Math.max(0, parseInt(r.querySelector('.sp-qty').value, 10) || 0),
  })).filter((x) => x.name);
  return wrap;
}

// DM: this week's random stock. Change a price or an amount, or take an item off the shelf. All of it sticks:
// a price or amount you set applies whenever that item comes back, and a removed item stays removed until you put it back.
function stockEditor(shop) {
  const price = { ...(shop.priceOverrides || {}) }, qty = { ...(shop.qtyOverrides || {}) };
  const removed = new Set(shop.removed || []);
  const items = generateStock(shop, weekOf(shop).week);
  const here = new Set(items.map((i) => i.key));
  const list = h('div', { class: 'override-list' });
  const draw = () => {
    const saved = new Map([...list.querySelectorAll('.stock-row')].map((r) => [r.dataset.key, { p: r.querySelector('.st-price').value, q: r.querySelector('.st-qty').value }]));
    list.replaceChildren(...items.map((i) => {
      const gone = removed.has(i.key), s = saved.get(i.key);
      const pIn = h('input', { type: 'number', class: 'st-price', step: '0.01', min: '0', placeholder: String(i.price), value: s ? s.p : (price[i.key] ?? ''), disabled: gone, 'aria-label': `${i.name} price` });
      const qIn = h('input', { type: 'number', class: 'st-qty', step: '1', min: '0', max: '999', placeholder: i.qty == null ? 'always' : String(i.qty), value: s ? s.q : (qty[i.key] ?? ''), disabled: gone || i.qty == null, 'aria-label': `${i.name} amount` });
      return h('div', { class: `stock-row${gone ? ' is-removed' : ''}`, 'data-key': i.key },
        h('span', { class: 'st-name', text: i.name }), pIn, qIn,
        h('button', { type: 'button', class: 'linklike', text: gone ? 'put back' : 'remove', onclick: () => { gone ? removed.delete(i.key) : removed.add(i.key); draw(); } }));
    }));
  };
  draw();
  const away = [...removed].filter((k) => !here.has(k));
  const awayNote = away.length ? h('p', { class: 'muted' }, `${away.length} other item${away.length === 1 ? '' : 's'} you removed earlier stay off the shelf. `,
    h('button', { type: 'button', class: 'linklike', text: 'Put them all back', onclick: () => { away.forEach((k) => removed.delete(k)); awayNote.remove(); } })) : null;
  const wrap = h('details', { class: 'legend', open: true },
    h('summary', { text: 'This week’s stock: prices, amounts and what’s on the shelf' }),
    h('small', { class: 'muted', text: 'Prices are in gold, before renown and haggling. Leave a box blank to use the generated one. Remove takes an item off the shelf for good; to put a different one on, use “Added items” below.' }),
    h('div', { class: 'stock-head' }, h('span', { text: 'Item' }), h('span', { text: 'Price (gp)' }), h('span', { text: 'Amount' }), h('span')),
    list,
    awayNote);
  wrap.value = () => {
    const p = { ...price }, q = { ...qty };
    for (const row of list.querySelectorAll('.stock-row')) {
      const k = row.dataset.key, pv = row.querySelector('.st-price').value, qv = row.querySelector('.st-qty').value;
      if (pv === '') delete p[k]; else p[k] = Math.max(0, parseFloat(pv) || 0);
      if (qv === '') delete q[k]; else q[k] = Math.max(0, parseInt(qv, 10) || 0);
    }
    return { priceOverrides: p, qtyOverrides: q, removed: [...removed] };
  };
  return wrap;
}

// DM: each player's Persuasion bonus, as used for haggling. Players set it once; you keep it current.
function partyBonuses() {
  const players = [...S.players].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return h('details', { class: 'legend party' },
    h('summary', { text: `Party Persuasion (${players.length})` }),
    players.length ? h('ul', {}, players.map((p) => {
      const input = h('input', { type: 'number', min: -5, max: 20, step: 1, value: p.persuasion, 'aria-label': `${p.name} Persuasion bonus` });
      return h('li', {},
        h('span', { text: p.name || 'A party member' }),
        input,
        h('button', { class: 'btn small ghost', type: 'button', text: 'Save', onclick: async () => {
          const v = parseInt(input.value, 10);
          if (!Number.isFinite(v)) return;
          await S.store.savePlayer({ persuasion: v }, p.id).then(() => toast(`${p.name}: Persuasion ${signed(v)}.`)).catch((e) => toast(e.message));
        } }));
    })) : h('p', { class: 'muted', text: 'Players appear here the first time they haggle.' }));
}

// ─── shop generator (DM) ────────────────────────────────────────────
function openShopGen(ref) {
  const place = placeOf(ref);
  S.panel = { type: 'shopGen', id: ref, draft: generateShop('general', place?.size || 2) };
  renderPanel();
}

function shopGenView() {
  const ref = S.panel.id, place = placeOf(ref), d = S.panel.draft;
  const regenerate = (type, size) => { S.panel.draft = generateShop(type, size); renderPanel(); };
  const typeSel = h('select', { onchange: (e) => regenerate(e.target.value, d.size) },
    Object.entries(SHOP_TYPES).map(([k, v]) => h('option', { value: k, selected: k === d.type, text: v.label })));
  const sizeSel = h('select', { onchange: (e) => regenerate(d.type, e.target.value) },
    SIZES.map((s) => h('option', { value: s.id, selected: s.id === d.size, text: s.name })));
  const name = h('input', { type: 'text', maxlength: 80, value: d.name });
  const keeper = h('input', { type: 'text', maxlength: 60, value: d.proprietor.name });
  const desc = h('textarea', { rows: 2 }); desc.value = d.description;
  const addPerson = h('input', { type: 'checkbox', checked: true });
  const spots = freePinsOn(place?.pageId);
  const addPin = h('select', { id: 'shopPinSel' },
    h('option', { value: 'new', selected: ref.startsWith('page:'), text: 'Place a new pin (you click the map)' }),
    spots.length ? h('optgroup', { label: 'Use a pin already on this map' }, spots.map((p) => h('option', { value: p.id, text: p.title }))) : null,
    h('option', { value: 'none', selected: !ref.startsWith('page:'), text: 'No pin' }));
  const hidden = h('input', { type: 'checkbox', checked: !!SHOP_TYPES[d.type]?.hiddenByDefault });
  const preview = stockFor({ ...d, id: '__preview', createdAt: Date.now(), restockOffset: 0, location: ref });
  return h('div', { class: 'codex editor' },
    h('h2', { class: 'codex-title', text: 'Generate a shop' }),
    h('p', { class: 'codex-sub', text: `at ${place ? `${place.label}${place.sub ? `, ${place.sub}` : ''}` : 'this place'}` }),
    h('div', { class: 'row gen-pickers' }, field('Kind of shop', typeSel), field('Settlement size', sizeSel)),
    d.type === 'gaming' ? houseLevelPicker(d, 'edge', 'House edge', Object.entries(EDGES).map(([k, v]) => [k, v.label]), (k) => EDGES[k].flavor,
      'How much the house keeps, on average, of every coin staked. Players see the payouts, never this label.') : null,
    d.type === 'pleasure' ? houseLevelPicker(d, 'level', 'Quality of the house', Object.entries(PLEASURE_LEVELS).map(([k, v]) => [k, v.label]), (k) => PLEASURE_LEVELS[k].flavor,
      'The finer the house, the better the comforts and the smaller the risk. It also sets the prices.') : null,
    h('small', { class: 'muted', text: 'Bigger settlements stock more items, finer goods and rarer finds.' }),
    h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', text: '↻ Reroll', onclick: () => regenerate(d.type, d.size) })),
    field('Shop name', name),
    field('Proprietor', keeper, `${esc(d.proprietor.race)}. ${esc(d.proprietor.quirk)}`),
    field('Description', desc),
    h('details', { class: 'legend', open: true },
      h('summary', { text: `This week’s stock (${preview.items.length} items)` }),
      h('ul', { class: 'sales' }, preview.items.map((i) => h('li', { text: `${i.name} ${i.qty == null ? '(service)' : `×${i.qty}`} — ${formatPrice(i.cost)}${i.grade === 'rare' ? ' (under the counter)' : ''}` })))),
    h('label', { class: 'check' }, addPerson, ' Add the proprietor to People'),
    field('Pin on the map', addPin),
    h('label', { class: 'check' }, hidden, ' Hidden from players for now'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', text: 'Save shop', onclick: async (e) => {
        e.currentTarget.disabled = true;
        const data = {
          ...d, name: name.value.trim() || d.name, description: desc.value.trim(),
          proprietor: { ...d.proprietor, name: keeper.value.trim() || d.proprietor.name },
          location: ref, createdAt: Date.now(), restockOffset: 0, hidden: hidden.checked,
        };
        try {
          const id = await S.store.saveShop(data);
          if (addPerson.checked) {
            const personId = await S.store.savePerson({
              name: data.proprietor.name, title: `${SHOP_TYPES[data.type].label}, ${data.name}`,
              group: `${place?.group || 'Merchants'}${GROUP_SEP}Merchants`, places: [ref],
              body: `${data.proprietor.race}. ${data.proprietor.quirk}`, image: '', hidden: data.hidden,
            });
            await S.store.saveShop({ personId }, id);
          }
          if (addPin.value === 'new') startPlacingShop(id);
          else if (addPin.value !== 'none') { await attachShopPin(id, addPin.value); openShop(id); }
          else openShop(id);
        } catch (err) { toast('Could not save the shop: ' + err.message); }
      } }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => closePanel() })));
}

function shopEditView() {
  const shop = shopById(S.panel.id);
  if (!shop) return h('p', { text: 'This shop no longer exists.' });
  const name = h('input', { type: 'text', maxlength: 80, value: shop.name });
  const desc = h('textarea', { rows: 3 }); desc.value = shop.description || '';
  const size = h('select', {}, SIZES.map((s) => h('option', { value: s.id, selected: s.id === shop.size, text: s.name })));
  const edgeSel = h('select', {}, Object.entries(EDGES).map(([k, v]) => h('option', { value: k, selected: (shop.edge || 'moderate') === k, text: v.label })));
  const levelSel = h('select', {}, Object.entries(PLEASURE_LEVELS).map(([k, v]) => h('option', { value: k, selected: (shop.level || 'common') === k, text: v.label })));
  const bankSel = h('select', {}, [h('option', { value: '', text: 'Automatic (a G.E.C. in the same town)' }),
    ...S.shops.filter((x) => x.type === 'gec').map((g) => h('option', { value: g.id, selected: shop.bankShopId === g.id, text: `${g.name} · ${settlementOf(g.location).label}` }))]);
  const hidden = h('input', { type: 'checkbox', checked: !!shop.hidden });
  const specials = houseSpecialsEditor(shop.extras || [], shop);
  const overrides = stockEditor(shop);
  return h('div', { class: 'codex editor' },
    h('h2', { class: 'codex-title', text: 'Edit shop' }),
    field('Shop name', name),
    field('Description', desc),
    field('Settlement size', size, 'Changing the size changes what the shop stocks from now on.'),
    shop.type === 'gaming' ? field('House edge', edgeSel, 'How much the house keeps, on average, of every coin staked.') : null,
    shop.type === 'pleasure' ? field('Quality of the house', levelSel, 'Sets the comforts, the risk and the prices.') : null,
    shop.type === 'gaming' || shop.type === 'pleasure' ? field('Paid from the savings account at', bankSel, 'Normally the G.E.C. in the same town. Pick a branch to override that.') : null,
    overrides,
    specials,
    h('label', { class: 'check' }, hidden, ' Hidden from players'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', text: 'Save', onclick: async () => {
        try {
          await S.store.saveShop({ name: name.value.trim() || shop.name, description: desc.value.trim(), size: Number(size.value), hidden: hidden.checked,
            ...(shop.type === 'gaming' ? { edge: edgeSel.value } : {}), ...(shop.type === 'pleasure' ? { level: levelSel.value } : {}),
            ...(shop.type === 'gaming' || shop.type === 'pleasure' ? { bankShopId: bankSel.value } : {}),
            extras: specials.value(), ...overrides.value() }, shop.id);
          const pin = shop.pinId && pinById(shop.pinId);
          if (pin && !shop.pinShared && (pin.title !== name.value.trim() || !!pin.hidden !== hidden.checked)) await S.store.savePin({ title: name.value.trim() || shop.name, hidden: hidden.checked }, pin.id);
          openShop(shop.id);
        } catch (e) { toast('Could not save: ' + e.message); }
      } }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => openShop(shop.id) }),
      h('button', { class: 'btn danger', type: 'button', text: 'Close the shop', onclick: async () => {
        if (!confirm(`Close "${shop.name}" for good? ${shop.pinShared ? 'Its pin stays on the map, no longer tied to the shop;' : 'Its pin is removed;'} its ledger entries and proprietor stay.`)) return;
        if (shop.pinId && pinById(shop.pinId)) {
          if (shop.pinShared) await S.store.savePin({ shopId: '' }, shop.pinId).catch(() => {});
          else await S.store.deletePin(shop.pinId).catch(() => {});
        }
        await S.store.deleteShop(shop.id).catch((e) => toast(e.message));
        openMarket();
      } })));
}

// Pins already on a map that no shop has claimed, so a shop can be tied to one the DM placed by hand.
function freePinsOn(pageId) {
  const taken = new Set(S.shops.map((x) => x.pinId).filter(Boolean));
  return S.pins.filter((p) => p.pageId === pageId && !p.shopId && !taken.has(p.id)).sort((a, b) => String(a.title).localeCompare(String(b.title)));
}

// Tie a shop to a pin that is already there. The pin keeps its name, icon and notes; it just opens the shop.
async function attachShopPin(shopId, pinId) {
  const shop = shopById(shopId), pin = pinById(pinId);
  if (!shop || !pin) return;
  await S.store.savePin({ shopId }, pinId);
  await S.store.saveShop({ pinId, pinShared: true }, shopId);
  const person = shop.personId && personById(shop.personId);
  if (person && !(person.places || []).includes(`pin:${pinId}`)) await S.store.savePerson({ places: [...(person.places || []), `pin:${pinId}`] }, person.id).catch(() => {});
}

async function pickExistingPin(shop) {
  const place = placeOf(shop.location), spots = freePinsOn(place?.pageId);
  if (!spots.length) { toast('There are no free pins on that map yet. Add one in Edit mode first.'); return; }
  const ask = await modalBox('Use a pin already on the map', `Pick the pin that marks ${shop.name}. It keeps its name and icon, and opens the shop when clicked.`, (fail) => {
    const sel = h('select', { id: 'pickPinSel' }, h('option', { value: '', text: 'Choose a pin…' }), spots.map((p) => h('option', { value: p.id, text: p.title })));
    return { okText: 'Use this pin', nodes: [field('Pin', sel)], focus: sel, read: () => sel.value || fail('Choose a pin.', sel) };
  });
  if (!ask) return;
  try { await attachShopPin(shop.id, ask); openShop(shop.id); } catch (e) { toast('Could not use that pin: ' + e.message); }
}

// Put a shop's pin on the map: turn to the map its place is on, then the next click places it.
function startPlacingShop(id) {
  const shop = shopById(id), place = shop && placeOf(shop.location);
  if (!shop || !place) { openShop(id); return; }
  S.placeShop = id;
  closePanel(true);
  if (S.pageId !== place.pageId) goToPage(place.pageId);
  setEdit(false);
  modeHint();
}

async function placeShopPin(pos) {
  const shop = shopById(S.placeShop);
  S.placeShop = null;
  modeHint();
  if (!shop) return;
  const page = currentPage();
  try {
    const pinId = await S.store.savePin({ title: shop.name, kind: 'shop', body: '', x: pos.x, y: pos.y, pageId: page.id,
      pageHidden: !!page.hidden, hidden: !!shop.hidden, shopId: shop.id, linkPage: '' });
    await S.store.saveShop({ pinId }, shop.id);
    const person = shop.personId && personById(shop.personId);
    if (person && !(person.places || []).includes(`pin:${pinId}`)) await S.store.savePerson({ places: [...(person.places || []), `pin:${pinId}`] }, person.id);
    openShop(shop.id);
  } catch (e) { toast('Could not place the shop: ' + e.message); }
}

// ─── market & ledger ────────────────────────────────────────────────
function openMarket(tab) {
  S.pinId = null; highlightPin();
  S.panel = { type: 'market', id: 'all', tab: tab || S.panel?.tab || 'shops' };
  renderPanel();
}

function marketView() {
  const tab = S.panel.tab || 'shops';
  const setTab = (t) => { if (S.panel?.type !== 'market') return; S.panel.tab = t; renderPanel(); };
  const tabs = h('div', { class: 'tabs' },
    h('button', { class: tab === 'shops' ? 'on' : '', text: 'Shops', onclick: () => setTab('shops') }),
    h('button', { class: tab === 'loot' ? 'on' : '', text: 'Loot', onclick: () => setTab('loot') }),
    h('button', { class: tab === 'ledger' ? 'on' : '', text: isDM() ? 'Ledger' : 'My purchases', onclick: () => setTab('ledger') }));
  let body;
  if (tab === 'shops') {
    const byPlace = new Map();
    for (const s of S.shops) {
      const label = placeOf(s.location) ? `${placeOf(s.location).label}${placeOf(s.location).sub ? `, ${placeOf(s.location).sub}` : ''}` : 'Elsewhere';
      if (!byPlace.has(label)) byPlace.set(label, []);
      byPlace.get(label).push(s);
    }
    body = byPlace.size
      ? [...byPlace.keys()].sort().map((label) => h('section', { class: 'people-group open' },
        h('h4', { class: 'market-place', text: label }),
        byPlace.get(label).sort((a, b) => a.name.localeCompare(b.name)).map(shopRow)))
      : [h('p', { class: 'muted', text: isDM() ? 'No shops yet. Open a town or map’s panel and use "+ Generate a shop here".' : 'No shops have been found yet.' })];
    if (isDM()) body.unshift(h('div', { class: 'row loot-dm' }, h('button', { class: 'btn ghost', text: `Custom items (${S.customItems.length})`, onclick: () => { S.panel = { type: 'itemLib', id: 'all', back: 'shops' }; renderPanel(); } })));
  } else if (tab === 'loot') {
    body = lootTab();
  } else {
    const onlyOpen = S.panel.onlyOpen ?? true;
    const mine = (p) => p.buyerUid === S.store.uid;
    const list = S.purchases.filter((p) => (isDM() ? (!onlyOpen || !p.settled) : mine(p))).sort((a, b) => b.at - a.at);
    const haggles = S.haggles.filter((x) => isDM() || x.uid === S.store.uid).sort((a, b) => b.at - a.at).slice(0, 20);
    const owed = list.filter((p) => !p.settled).reduce((n, p) => n + p.total, 0);
    body = [
      isDM() ? h('div', { class: 'ledger-bar' },
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: onlyOpen, onchange: (e) => { if (S.panel?.type !== 'market') return; S.panel.onlyOpen = e.target.checked; renderPanel(); } }), ' Unsettled only'),
        list.some((p) => !p.settled) ? h('button', { class: 'btn small ghost', text: 'Settle all shown', onclick: async () => {
          if (!confirm(`Mark ${list.filter((p) => !p.settled).length} purchases as settled?`)) return;
          await Promise.all(list.filter((p) => !p.settled).map((p) => S.store.updatePurchase(p.id, { settled: true }))).catch((e) => toast(e.message));
        } }) : null) : null,
      h('p', { class: 'ledger-sum', text: `${list.length} purchase${list.length === 1 ? '' : 's'}${owed ? ` · ${formatPrice(owed)} unsettled` : ''}` }),
      list.length ? h('ol', { class: 'ledger' }, list.map((p) => {
        const shop = shopById(p.shopId);
        return h('li', { class: p.settled ? 'settled' : '' },
          h('div', { class: 'ledger-main' },
            h('strong', { text: `${p.qty} \u00d7 ${p.itemName}${p.haggle ? ` (haggled ${p.haggle < 1 ? '\u2212' : '+'}${Math.round(Math.abs(1 - p.haggle) * 100)}%)` : ''}` }),
            h('span', { class: 'ledger-total', text: formatPrice(p.total) })),
          h('div', { class: 'ledger-meta' },
            h('span', { text: isDM() ? p.buyer : 'You' }), ' · ',
            shop ? h('button', { class: 'linklike', text: shop.name, onclick: () => openShop(shop.id) }) : h('span', { text: '(closed shop)' }),
            ' · ', h('time', { text: ago(p.at), title: new Date(p.at).toLocaleString() }),
            p.settled ? h('span', { class: 'tag settled-tag', text: 'settled' }) : null),
          isDM() ? h('div', { class: 'ledger-actions' },
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!p.settled, onchange: (e) => S.store.updatePurchase(p.id, { settled: e.target.checked }).catch((err) => toast(err.message)) }), ' Settled'),
            h('button', { class: 'linklike', text: 'void', title: 'Undo this purchase (returns the stock)', onclick: async () => {
              if (confirm(`Void ${p.buyer}'s purchase of ${p.qty} × ${p.itemName}? The items go back on the shelf.`)) await S.store.deletePurchase(p.id).catch((e) => toast(e.message));
            } })) : null);
      })) : h('p', { class: 'muted', text: isDM() ? 'Nothing to settle.' : 'You haven\u2019t bought anything yet.' }),
      salesBlock(onlyOpen),
      haggles.length ? h('details', { class: 'legend' },
        h('summary', { text: `Haggling (${haggles.length})` }),
        h('ul', { class: 'sales' }, haggles.map((x) => h('li', {
          text: `${isDM() ? x.buyer : 'You'} at ${shopById(x.shopId)?.name || '(closed shop)'}: ${rollText(x)}. ${haggleResult(x.roll).text} \u00b7 ${ago(x.at)}`,
        })))) : null,
      isDM() ? partyBonuses() : null,
    ];
  }
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>Trade & coin</span>' }),
    h('h2', { class: 'codex-title', text: 'Market' }),
    isDM() ? festivalControls() : null,
    ...festivalNotes(),
    tabs,
    body);
}

// ─── loot ───────────────────────────────────────────────────────────
// The party's shared stash ("Loot"), coins, hidden caches at places, a homebrew magic item library,
// and unidentified magic items. Players see an unidentified item only by its description; what it
// really is lives in lootTruth (DM only). When a player pays a shop to identify something, the item
// is marked "being studied" and the DM's browser reveals it the next time the DM opens the atlas.
// ─── backpacks ──────────────────────────────────────────────────────
// Every character carries one backpack: their coins, and the things they own (loot marked with their uid).
// While the DM has backpacks switched on, what a player buys, sells, banks or is given goes through it, and
// every move of the coins is written to a ledger the DM can read. With backpacks off, everything works the
// old way (gold settled with the DM at the table). Each change is one all-or-nothing step (store.transact),
// so a purchase can never take the coins and lose the item, or the other way round.
const backpackOn = () => !!S.backpackCfg?.on;
const usingBackpack = () => backpackOn() && !isDM();     // the DM is not a player and has no backpack
const myUid = () => S.store.uid;
const whoAmI = () => String(myName() || S.store.displayName || 'A party member').slice(0, 60);
const backpackOf = (uid) => S.backpacks.find((b) => b.uid === uid || b.id === uid) || null;
const myPurse = () => normalizeCoins(backpackOf(myUid())?.coins);
const heldMine = (x) => heldBy(x, myUid(), whoAmI());

function onBackpacks(list) { S.backpacks = list; refreshBackpackViews(); }
function onBackpackLog(list) {
  S.backpackLog = list;
  if (S.panel?.type === 'backpack') renderPanel();
  if (!isDM()) noteGifts(list);
}
// Tell a player what other players have given them, once, the next time they have the atlas open.
function noteGifts(list) {
  const seen = Number(lsGet('atlas-gifts-seen')) || 0;
  const fresh = list.filter((l) => ['gift', 'giftItem'].includes(l.kind) && l.at > seen).sort((a, b) => a.at - b.at);
  if (!fresh.length) return;
  lsSet('atlas-gifts-seen', String(fresh[fresh.length - 1].at));
  toast(fresh.map((l) => l.text).join(' '));
}
function onBackpackCfg(cfg) { S.backpackCfg = cfg || {}; refreshBackpackViews(); }
function refreshBackpackViews() {
  const btn = $('#backpackBtn');
  if (btn) btn.title = isDM() ? 'Backpacks: the party’s coins and things' : `Your backpack: ${coinText(myPurse())}`;
  if (['backpack', 'inventory', 'shop', 'market', 'sell'].includes(S.panel?.type)) renderPanel();
}

// Pay from, or be paid into, the backpack. info: { kind, text, ref } (ref may be a function of the step, for an
// id made there). work(t, logId, ref) adds the other writes that go with it (the item, the receipt).
async function backpackMove(sign, cp, info, work) {
  return S.store.transact(async (t) => {
    const purse = await t.purse(myUid(), whoAmI());
    let next;
    if (sign < 0) {
      const paid = payCoins(purse.coins, cp);
      if (!paid.ok) throw new Error(paid.reason);
      next = paid.coins;
    } else next = receiveCoins(purse.coins, cp);
    const ref = typeof info.ref === 'function' ? info.ref(t) : (info.ref || '');
    const logId = t.setCoins(purse, next, { ...info, ref });
    return work ? work(t, logId, ref) : null;
  });
}
const spend = (cp, info, work) => backpackMove(-1, cp, info, work);
const earn = (cp, info, work) => backpackMove(1, cp, info, work);

function openBackpack(id) {
  S.pinId = null; highlightPin();
  S.panel = { type: 'backpack', id: id || (isDM() ? 'all' : 'me') };
  renderPanel();
}

const historyLine = (l) => ['giveItem', 'giftItem', 'addItem', 'dropItem'].includes(l.kind) ? h('li', { text: `${l.text} \u00b7 ${ago(l.at)}` })
  : l.kind === 'gift' ? h('li', { text: `+${formatCp(l.deltaCp)} ${l.text} \u00b7 ${ago(l.at)}` })
  : h('li', { text: `${l.deltaCp >= 0 ? '+' : '−'}${formatCp(Math.abs(l.deltaCp))} ${l.text} · now ${formatCp(l.balanceCp)} · ${ago(l.at)}` });

function backpackView() {
  const dm = isDM();
  if (dm && S.panel.id === 'all') return backpackRoster();
  const uid = dm ? S.panel.id : myUid();
  const b = backpackOf(uid);
  const owner = b?.owner || (dm ? '' : whoAmI());
  const purse = normalizeCoins(b?.coins), value = cpOf(purse);
  const items = S.loot.filter((x) => heldBy(x, uid, owner)).sort((p, q) => (q.claimedAt || q.boughtAt || 0) - (p.claimedAt || p.boughtAt || 0));
  const log = S.backpackLog.filter((l) => l.uid === uid).sort((p, q) => q.at - p.at).slice(0, 60);
  return h('div', { class: 'codex' },
    dm ? h('button', { class: 'linklike back', type: 'button', text: '← All backpacks', onclick: () => openBackpack('all') }) : null,
    h('div', { class: 'codex-kind', html: '<span>Backpack</span>' }),
    h('h2', { class: 'codex-title', text: dm ? `${owner || 'A player'}’s backpack` : 'Your backpack' }),
    !backpackOn() ? h('p', { class: 'muted', text: dm ? 'Backpacks are switched off, so players still settle gold with you at the table.' : 'Backpacks are not in use yet. Until your DM switches them on, gold is still settled at the table.' }) : null,
    h('div', { class: 'loot-coins' },
      h('span', { class: 'coin-icon', 'aria-hidden': 'true', html: glyph(KINDS.shop, 22) }),
      h('div', {}, h('strong', { id: 'bpCoins', text: coinText(purse) }), h('small', { text: value ? `about ${formatCp(value)} in all` : 'The coin purse is empty.' })),
      dm ? h('div', { class: 'row coin-actions' },
        h('button', { class: 'btn small ghost', text: 'Give coins', onclick: () => dmCoins(uid, owner, 'give') }),
        h('button', { class: 'btn small ghost', text: 'Take coins', onclick: () => dmCoins(uid, owner, 'take') }),
        h('button', { class: 'btn small ghost', text: 'Set coins', onclick: () => dmCoins(uid, owner, 'set') }),
        h('button', { class: 'btn small ghost', id: 'bpGiveItem', text: 'Give item', onclick: () => dmGiveItem(uid, owner) }),
        h('button', { class: 'btn small ghost', id: 'bpInventory', text: 'Full inventory', onclick: () => openInventory(uid) })) : null),
    !dm ? h('p', { class: 'muted', text: 'What you buy lands here, and what you sell or bank comes out of it. Visit a shop to spend, or a G.E.C. branch to bank your coins.' }) : null,
    !dm ? h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', text: 'Go to the Market', onclick: () => openMarket('shops') }),
      backpackOn() ? h('button', { class: 'btn small ghost', id: 'bpGiveCoins', type: 'button', text: 'Give coins to a player…', onclick: giveCoinsToFriend }) : null) : null,
    !dm ? h('div', { class: 'row' },
      backpackOn() ? h('button', { class: 'btn small', id: 'bpAddItem', type: 'button', text: 'Add an item…', onclick: addBagItem }) : null,
      h('button', { class: 'btn small ghost', id: 'bpInventory', type: 'button', text: 'Full inventory', onclick: () => openInventory(myUid()) })) : null,
    h('h3', { class: 'notes-title', text: `${dm ? 'Carrying' : 'You are carrying'}${items.length ? ` (${items.length})` : ''}` }),
    items.length ? h('ol', { class: 'loot-list' }, items.map(lootRow)) : h('p', { class: 'muted', text: 'Nothing yet.' }),
    log.length ? h('details', { class: 'legend', open: true },
      h('summary', { text: `History (${log.length})` }),
      h('ul', { class: 'sales', id: 'bpHistory' }, log.map(historyLine))) : null);
}

// DM: everyone's backpack at a glance, the on/off switch, and the clean-up of old claims.
function backpackRoster() {
  const list = [...S.backpacks].sort((a, b) => (a.owner || '').localeCompare(b.owner || ''));
  const unlinked = S.loot.filter((x) => x.claimedBy && !x.holderUid);
  const total = list.reduce((n, b) => n + cpOf(b.coins), 0);
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>Backpacks</span>' }),
    h('h2', { class: 'codex-title', text: 'The party’s backpacks' }),
    h('div', { class: 'loot-coins' },
      h('div', {}, h('strong', { id: 'bpSwitch', text: backpackOn() ? 'Backpacks are ON for players' : 'Backpacks are OFF' }),
        h('small', { text: backpackOn() ? 'Players pay, are paid and bank through their backpacks.' : 'Players settle gold with you at the table, as before.' })),
      h('div', { class: 'row coin-actions' }, h('button', { class: 'btn small ghost', id: 'bpToggle', text: backpackOn() ? 'Switch off' : 'Switch on', onclick: toggleBackpacks }))),
    list.length ? h('ol', { class: 'loot-list', id: 'bpRoster' }, list.map((b) => {
      const n = S.loot.filter((x) => heldBy(x, b.uid, b.owner)).length;
      return h('li', { class: 'loot-item' },
        h('div', { class: 'loot-main' }, h('strong', { text: b.owner || 'A player' }), h('span', { class: 'loot-value', text: coinText(b.coins) })),
        h('div', { class: 'loot-meta', text: `${n} item${n === 1 ? '' : 's'}` }),
        h('div', { class: 'loot-actions' },
          h('button', { class: 'linklike', text: 'open', onclick: () => openBackpack(b.uid) }),
          h('button', { class: 'linklike', text: 'give coins', onclick: () => dmCoins(b.uid, b.owner, 'give') }),
          h('button', { class: 'linklike', text: 'take coins', onclick: () => dmCoins(b.uid, b.owner, 'take') }),
          h('button', { class: 'linklike', text: 'set coins', onclick: () => dmCoins(b.uid, b.owner, 'set') }),
          h('button', { class: 'linklike', text: 'give item', onclick: () => dmGiveItem(b.uid, b.owner) }),
          h('button', { class: 'linklike', text: 'inventory', onclick: () => openInventory(b.uid) })));
    })) : h('p', { class: 'muted', text: 'Nobody has opened the atlas since backpacks arrived. Each player gets a backpack the first time they do.' }),
    list.length ? h('p', { class: 'muted', text: `Carried by the party in all: ${formatCp(total)}.` }) : null,
    unlinked.length ? h('div', {},
      h('p', { class: 'muted', text: `${unlinked.length} claimed item${unlinked.length === 1 ? ' is' : 's are'} not tied to a backpack yet (they were claimed by name).` }),
      h('div', { class: 'row' }, h('button', { class: 'btn small ghost', id: 'bpLink', text: 'Match them to backpacks by name', onclick: linkClaimedItems }))) : null,
    h('p', { class: 'muted', text: 'The ledger of every coin that moves is in each player’s history (open their backpack).' }));
}

async function toggleBackpacks() {
  const turningOn = !backpackOn();
  const msg = turningOn
    ? 'Switch backpacks ON?\n\nFrom now on, what players buy comes out of their backpack, and what they sell or bank goes into it. Give each player their starting coins first (open a backpack, then "Give coins"), or they will not be able to buy anything.'
    : 'Switch backpacks OFF?\n\nPlayers go back to settling gold with you at the table. Coins already in backpacks stay there.';
  if (!confirm(msg)) return;
  await S.store.saveBackpackConfig({ on: turningOn }).catch((e) => toast('Could not switch it: ' + e.message));
  await S.store.addLootLog(turningOn ? 'Backpacks switched on.' : 'Backpacks switched off.').catch(() => {});
}

// Items the DM claimed for a character by typing their name now follow that character's backpack.
async function linkClaimedItems() {
  const names = new Map(S.backpacks.map((b) => [String(b.owner || '').trim().toLowerCase(), b]));
  const todo = S.loot.filter((x) => x.claimedBy && !x.holderUid);
  const missed = new Set();
  let done = 0;
  for (const x of todo) {
    const b = names.get(String(x.claimedBy).trim().toLowerCase());
    if (!b) { missed.add(x.claimedBy); continue; }
    try { await S.store.saveLoot({ holderUid: b.uid }, x.id); done++; } catch (e) { toast('Could not link ' + x.name + ': ' + e.message); }
  }
  toast(`Matched ${done} item${done === 1 ? '' : 's'}.${missed.size ? ` No backpack yet for: ${[...missed].join(', ')}.` : ''}`);
}

// ── a player's own things ───────────────────────────────────────────
// Players put what they already own (say, from their character sheet) into their bag. Those things are tagged
// "added by player", and a shop will not buy them for gold until the DM has verified them.
function bagItemForm(title, init = {}) {
  return modalBox(title, 'Things you add are tagged, so your DM can see them. A shop will only buy them once your DM has verified them.', (fail) => {
    const name = h('input', { type: 'text', id: 'bagName', maxlength: 80, autocomplete: 'off', value: init.name || '', placeholder: 'e.g. Longsword +1' });
    const qty = h('input', { type: 'number', id: 'bagQty', min: 1, max: 999, step: 1, value: init.qty || 1 });
    const note = h('textarea', { id: 'bagNote', rows: 2, maxlength: 300, placeholder: 'optional' });
    note.value = init.detail || '';
    const magic = h('input', { type: 'checkbox', id: 'bagMagic', checked: !!init.magic });
    const rarity = h('select', { id: 'bagRarity' }, RARITIES.map((r) => h('option', { value: r, selected: r === (init.rarity || 'uncommon'), text: r })));
    const rarityField = field('Rarity', rarity);
    rarityField.hidden = !magic.checked;
    magic.addEventListener('change', () => { rarityField.hidden = !magic.checked; });
    return {
      okText: 'Save',
      nodes: [field('Name', name), field('How many', qty), field('Notes', note), h('label', { class: 'check' }, magic, ' This is a magic item'), rarityField],
      focus: name,
      read: () => {
        const n = parseInt(qty.value, 10);
        if (!name.value.trim()) return fail('Type the item’s name.', name);
        if (!(n >= 1 && n <= 999)) return fail('How many? Enter a number from 1 to 999.', qty);
        return { name: name.value.trim(), qty: n, detail: note.value.trim(), magic: magic.checked, rarity: magic.checked ? rarity.value : '' };
      },
    };
  });
}

// A line in the player's own history (no coins move).
async function bagLog(kind, text, ref) {
  const uid = myUid(), owner = backpackOf(uid)?.owner || whoAmI(), now = Date.now();
  await S.store.transact(async (t) => {
    const purse = await t.purse(uid, owner);
    t.add('backpackLog', ledgerLine({ uid, owner, kind, deltaCp: 0, balanceCp: cpOf(purse.coins), text, ref: ref || '' }, now));
  });
}

// Put something the player owns into their own bag, with a line in their history.
async function addOwnItem({ name, qty, detail = '', magic = false, rarity = '' }, verb = 'Added') {
  const uid = myUid(), owner = backpackOf(uid)?.owner || whoAmI(), now = Date.now();
  const label = `${qty > 1 ? `${qty} × ` : ''}${name}`;
  await S.store.transact(async (t) => {
    const purse = await t.purse(uid, owner);
    const id = t.newId('loot');
    t.set('loot', id, { kind: 'own', name, detail, qty, status: 'identified', source: '', foundAt: now, holderUid: uid, claimedBy: owner, claimedAt: now,
      addedBy: owner, addedByUid: uid, ...(magic ? { magic: true, rarity } : {}) });
    t.add('backpackLog', ledgerLine({ uid, owner, kind: 'addItem', deltaCp: 0, balanceCp: cpOf(purse.coins), text: `${verb} ${label} ${verb === 'Added' ? 'to your bag' : 'in your bag'}`, ref: id }, now));
  });
  return label;
}

async function addBagItem() {
  if (!backpackOn()) { toast('Backpacks are not in use yet.'); return; }
  const ask = await bagItemForm('Add an item to your bag');
  if (!ask) return;
  try { toast(`Added ${await addOwnItem(ask)} to your bag.`); }
  catch (e) { toast('Could not add it: ' + (e.message || 'try again once you have opened the atlas.')); }
}

async function editBagItem(x) {
  const ask = await bagItemForm('Edit this item', x);
  if (!ask) return;
  try { await S.store.saveLoot({ name: ask.name, qty: ask.qty, detail: ask.detail, magic: ask.magic, rarity: ask.rarity }, x.id); toast('Saved.'); }
  catch (e) { toast('Could not save: ' + e.message); }
}

async function removeBagItem(x) {
  if (!confirm(`Remove ${x.qty > 1 ? `${x.qty} × ` : ''}${x.name} from your bag for good?`)) return;
  try {
    await S.store.deleteLoot(x.id);
    await bagLog('dropItem', `Removed ${x.qty > 1 ? `${x.qty} × ` : ''}${x.name} from your bag`, x.id).catch(() => {});
  } catch (e) { toast('Could not remove it: ' + e.message); }
}

// DM: accept something a player added. It then sells like anything else (a magic item stays what it is, just trusted).
async function verifyBagItem(x) {
  const listed = catalogValue(x.name);
  const ans = prompt(`Verify "${x.name}" for ${x.claimedBy || 'the player'}?\n\nWhat is one worth, in gold? Enter 0 for nothing${listed != null ? ` (shops list it at ${formatPrice(listed)})` : ''}.`, listed != null ? String(listed) : '0');
  if (ans == null) return;
  const v = parseFloat(ans);
  if (!(v >= 0)) { toast('Enter a number, like 5 or 0.'); return; }
  try {
    await S.store.saveLoot({ verified: true, value: v || null, ...(x.magic ? {} : { kind: 'goods', cat: tradeCategory(x.name) || null }) }, x.id);
    await S.store.addLootLog(`${x.name} verified for ${x.claimedBy || 'a character'}.`).catch(() => {});
  } catch (e) { toast('Could not verify: ' + e.message); }
}

// ── everything a character owns, in one place ───────────────────────
function openInventory(uid) {
  S.pinId = null; highlightPin();
  S.panel = { type: 'inventory', id: uid || myUid() };
  renderPanel();
}

function inventoryView() {
  const dm = isDM(), uid = dm ? S.panel.id : myUid();
  const b = backpackOf(uid), owner = b?.owner || (dm ? '' : whoAmI());
  const now = Date.now();
  const bag = S.loot.filter((x) => heldBy(x, uid, owner)).sort((p, q) => String(p.name).localeCompare(String(q.name)));
  const accounts = S.accounts.filter((x) => x.uid === uid).map((x) => settle(x, now));
  const bagCount = bag.reduce((n, x) => n + (x.qty || 1), 0);
  const boxCount = accounts.reduce((n, a) => n + a.boxes.reduce((m, bx) => m + bx.items.reduce((k, it) => k + (Number(it.qty) || 0), 0), 0), 0);
  const savings = accounts.reduce((n, a) => n + (a.balance || 0), 0);
  const tag = (text, cls = 'fine') => h('span', { class: `grade ${cls}`, text });
  const row = (text, tags = [], sub = '') => h('li', { class: 'loot-item', 'data-t': `${text} ${sub}`.toLowerCase() },
    h('div', { class: 'loot-main' }, h('strong', { text }), ...tags),
    sub ? h('div', { class: 'loot-meta', text: sub }) : null);
  const bagRows = bag.map((x) => row(`${x.qty > 1 ? `${x.qty} × ` : ''}${x.name}`, [
    x.rarity ? tag(x.rarity, 'rare') : null,
    x.kind === 'own' && !x.verified ? tag('added by player') : null,
    x.status === 'unidentified' ? tag('unidentified', 'house') : null,
    x.status === 'identified' && x.value && x.kind !== 'own' ? h('span', { class: 'loot-value', text: formatPrice(x.value * (x.qty || 1)) }) : null,
  ].filter(Boolean), x.detail || ''));
  const boxBlocks = accounts.flatMap((a) => {
    const shop = shopById(a.shopId), where = [shop?.name || 'A G.E.C. branch', placeOf(shop?.location)?.label].filter(Boolean).join(', ');
    return a.boxes.map((bx) => h('div', { class: 'box-card' },
      h('h5', { text: `${where} · ${BOXES[bx.size].label} box · ${boxUsed(bx)} of ${BOXES[bx.size].cap} units` }),
      bx.locked ? h('p', { class: 'repair-no', text: 'Locked: the rent is unpaid, so nothing goes in or out.' }) : null,
      bx.items.length ? h('ul', { class: 'loot-list' }, bx.items.map((it) => row(`${it.qty} × ${it.name}`, [tag(ITEM_SIZES[it.size]?.label.toLowerCase() || it.size, 'house')]))) : h('p', { class: 'muted', text: 'Empty.' })));
  });
  const search = h('input', { type: 'search', id: 'invSearch', placeholder: 'Find an item…', autocomplete: 'off' });
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    document.querySelectorAll('.inventory-view li[data-t]').forEach((li) => { li.hidden = !!q && !li.dataset.t.includes(q); });
  });
  return h('div', { class: 'codex inventory-view' },
    h('button', { class: 'linklike back', type: 'button', text: dm ? '← All backpacks' : '← Your backpack', onclick: () => openBackpack(dm ? 'all' : 'me') }),
    h('div', { class: 'codex-kind', html: '<span>Inventory</span>' }),
    h('h2', { class: 'codex-title', text: dm ? `${owner || 'A player'}’s inventory` : 'Your inventory' }),
    h('p', { class: 'muted', id: 'invSummary', text: `${bagCount} item${bagCount === 1 ? '' : 's'} in the bag, ${boxCount} in safety-deposit boxes.` }),
    h('div', { class: 'loot-coins' },
      h('div', {}, h('strong', { id: 'invCoins', text: `In the bag: ${coinText(normalizeCoins(b?.coins))}` }),
        h('small', { text: `Savings at the G.E.C.: ${accounts.length ? formatCp(savings) : 'no accounts'}` }))),
    search,
    h('h3', { class: 'notes-title', text: `In the bag (${bag.length})` }),
    bagRows.length ? h('ol', { class: 'loot-list', id: 'invBag' }, bagRows) : h('p', { class: 'muted', text: 'Nothing in the bag.' }),
    h('h3', { class: 'notes-title', text: 'In G.E.C. boxes' }),
    boxBlocks.length ? boxBlocks : h('p', { class: 'muted', text: 'No safety-deposit boxes.' }),
    h('p', { class: 'muted', text: 'Other places things are kept, like lockers, will be listed here once they are set up.' }),
    h('div', { class: 'row' }, h('button', { class: 'btn small ghost', type: 'button', text: 'Open the bag', onclick: () => openBackpack(dm ? uid : 'me') })));
}

// DM: give, take or set a character's coins (always with a line in the ledger).
async function dmCoins(uid, owner, mode) {
  const cur = normalizeCoins(backpackOf(uid)?.coins);
  const who = owner || 'them';
  const title = { give: `Give coins to ${who}`, take: `Take coins from ${who}`, set: `Set ${owner ? owner + '\u2019s' : 'their'} coins` }[mode];
  const ask = await modalBox(title, `They hold ${coinText(cur)}.`, (fail) => {
    const coin = coinFields(mode === 'set' ? cur : {});
    const why = mode === 'set' ? null : h('input', { type: 'text', id: 'coinWhy', maxlength: 120, autocomplete: 'off', placeholder: 'Optional. It goes in their history.' });
    return {
      okText: { give: 'Give', take: 'Take', set: 'Set' }[mode], focus: coin.focus,
      nodes: [field(mode === 'set' ? 'Set it to' : 'How much', coin.node), why ? field('Why', why) : null].filter(Boolean),
      read: () => {
        const amount = coin.read();
        if (!amount) return fail(COIN_BAD, coin.focus);
        if (mode !== 'set' && !cpOf(amount)) return fail(COIN_NONE, coin.focus);
        return { amount, why: why ? why.value.trim().slice(0, 120) : '' };
      },
    };
  });
  if (!ask) return;
  const { amount, why } = ask;
  try {
    await S.store.transact(async (t) => {
      const purse = await t.purse(uid, owner);
      let next;
      if (mode === 'give') next = addPurse(purse.coins, amount);
      else if (mode === 'take') { const r = takeFromPurse(purse.coins, amount); if (!r.ok) throw new Error(r.reason); next = r.coins; }
      else next = normalizeCoins(amount);
      const kind = { give: 'award', take: 'take', set: 'set' }[mode];
      t.setCoins(purse, next, { kind, owner, text: `${LEDGER_KINDS[kind]}${why ? `: ${why}` : ''}` });
    });
    toast(`${{ give: 'Gave', take: 'Took', set: 'Set' }[mode]} ${coinText(amount)}${mode === 'take' ? ' from' : mode === 'set' ? ' for' : ' to'} ${owner || 'them'}.`);
  } catch (e) { toast('Could not do that: ' + e.message); }
}

// DM: hand a character something in the moment (not from generated loot). Pick from everything the atlas knows
// about, or write your own. It lands in their backpack as an ordinary item they can carry, give or sell.
function giveItemChoices() {
  const groups = [], seen = new Set();
  const add = (label, rows) => { const rs = rows.filter((r) => r.name && !seen.has(r.key)); rs.forEach((r) => seen.add(r.key)); if (rs.length) groups.push({ label, rows: rs }); };
  const mundane = (name, price) => ({ key: name.toLowerCase(), name, price: Number(price) || 0, kind: 'goods' });
  add('My custom items', S.customItems.map((x) => mundane(x.name, x.shop?.price)));
  add('My magic items', S.magicItems.map((m) => ({ key: m.name.toLowerCase(), name: m.name, price: Number(m.value) || 0, kind: 'magic', rarity: m.rarity, detail: m.detail || '' })));
  const gear = new Map();
  for (const t of Object.values(SHOP_TYPES)) for (const [name, price, , flags = ''] of t.catalog) if (!flags.includes('s') && !gear.has(name.toLowerCase())) gear.set(name.toLowerCase(), mundane(name, price));
  add('Everyday gear and goods', [...gear.values()].sort((a, b) => a.name.localeCompare(b.name)));
  add('Magic items (SRD)', SRD_MAGIC.map((m) => ({ key: m.name.toLowerCase(), name: m.name, price: Number(m.value) || 0, kind: 'magic', rarity: m.rarity, detail: m.detail || '' })).sort((a, b) => a.name.localeCompare(b.name)));
  return groups;
}

async function dmGiveItem(uid, owner) {
  const groups = giveItemChoices(), pool = new Map();
  groups.forEach((g, gi) => g.rows.forEach((r, ri) => pool.set(`${gi}:${ri}`, r)));
  const ask = await modalBox(`Give ${owner || 'them'} an item`, 'It goes into their backpack straight away.', (fail) => {
    const sel = h('select', { id: 'giveItemSel' },
      h('option', { value: '', text: 'Choose an item…' }),
      h('option', { value: '__own', text: 'Custom item (write your own)…' }),
      ...groups.map((g, gi) => h('optgroup', { label: g.label }, g.rows.map((r, ri) => h('option', { value: `${gi}:${ri}`, text: r.rarity ? `${r.name} (${r.rarity})` : r.name })))));
    const name = h('input', { type: 'text', id: 'giveItemName', maxlength: 80, autocomplete: 'off', placeholder: 'e.g. A sealed letter from the Duke' });
    const value = h('input', { type: 'number', id: 'giveItemValue', min: 0, step: '0.01', placeholder: 'optional' });
    const detail = h('textarea', { id: 'giveItemDetail', rows: 2, maxlength: 300, placeholder: 'optional' });
    const qty = h('input', { type: 'number', id: 'giveItemQty', min: 1, max: 999, step: 1, value: 1 });
    const own = [field('Name', name), field('Worth (gp each)', value), field('Description', detail)];
    own.forEach((f) => { f.hidden = true; });
    sel.addEventListener('change', () => { own.forEach((f) => { f.hidden = sel.value !== '__own'; }); if (sel.value === '__own') name.focus(); });
    return {
      okText: 'Give',
      nodes: [field('Item', sel), ...own, field('How many', qty)],
      focus: sel,
      read: () => {
        const n = parseInt(qty.value, 10);
        if (!(n >= 1 && n <= 999)) return fail('How many? Enter a number from 1 to 999.', qty);
        if (!sel.value) return fail('Choose an item, or pick "Something else".', sel);
        if (sel.value === '__own') {
          if (!name.value.trim()) return fail('Type the item’s name.', name);
          return { item: { name: name.value.trim(), price: Math.max(0, parseFloat(value.value) || 0), kind: 'goods', detail: detail.value.trim() }, qty: n };
        }
        return { item: pool.get(sel.value), qty: n };
      },
    };
  });
  if (!ask) return;
  const { item, qty } = ask, now = Date.now(), label = `${qty > 1 ? `${qty} × ` : ''}${item.name}`;
  try {
    await S.store.transact(async (t) => {
      const purse = await t.purse(uid, owner);
      const id = t.newId('loot');
      t.set('loot', id, { kind: item.kind, name: item.name, detail: item.detail || '', value: item.price || null, qty, status: 'identified', source: '',
        ...(item.rarity ? { rarity: item.rarity } : {}), foundAt: now, holderUid: uid, claimedBy: owner, claimedAt: now });
      t.add('backpackLog', ledgerLine({ uid, owner, kind: 'giftItem', deltaCp: 0, balanceCp: cpOf(purse.coins), text: `The DM gave you ${label}.`, ref: id }, now));
    });
    await S.store.addLootLog(`The DM gave ${owner || 'a character'} ${label}.`).catch(() => {});
    toast(`Gave ${label} to ${owner || 'them'}.`);
  } catch (e) { toast('Could not give it: ' + e.message); }
}

const COIN_KEYS = ['pp', 'gp', 'sp', 'cp'];
const coinText = (c) => COIN_KEYS.filter((k) => c?.[k]).map((k) => `${Number(c[k]).toLocaleString()} ${k}`).join(', ') || 'No coins';
const addCoins = (a, b, sign = 1) => Object.fromEntries(COIN_KEYS.map((k) => [k, Math.max(0, (Number(a?.[k]) || 0) + sign * (Number(b?.[k]) || 0))]));
const COIN_NAMES = { pp: 'Platinum', gp: 'Gold', sp: 'Silver', cp: 'Copper' };
// Four boxes, one for each kind of coin, to type a number into (start fills them in). read() gives the coins, or null
// when a box holds something that is not a whole number of 0 or more.
function coinFields(start = {}) {
  const inputs = Object.fromEntries(COIN_KEYS.map((k) => [k, h('input', { type: 'number', id: `coin-${k}`, min: 0, max: 1e9, step: 1, inputmode: 'numeric', placeholder: '0', value: start[k] || '' })]));
  const node = h('div', { class: 'coin-boxes', role: 'group', 'aria-label': 'Coins' },
    ...COIN_KEYS.map((k) => h('label', { class: `field coin-${k}` }, h('span', { text: COIN_NAMES[k] }), inputs[k])));
  const read = () => {
    const out = {};
    for (const k of COIN_KEYS) {
      const raw = inputs[k].value.trim(), n = raw === '' ? 0 : Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > 1e9) return null;
      out[k] = n;
    }
    return out;
  };
  return { node, read, focus: inputs.gp };
}
const COIN_BAD = 'Coins must be whole numbers, 0 or more.', COIN_NONE = 'Put a number in at least one of the coin boxes.';
const lootById = (id) => S.loot.find((x) => x.id === id);
const partyNames = () => [...new Set([...S.backpacks.map((b) => b.owner), ...S.players.map((p) => p.name), ...S.loot.map((x) => x.claimedBy)].filter(Boolean))].sort();
// the backpack a typed name belongs to (ignoring capitals and stray spaces)
const backpackByName = (name) => S.backpacks.find((b) => b.owner && String(b.owner).trim().toLowerCase() === String(name || '').trim().toLowerCase()) || null;

function onLoot(list) { S.loot = list; processIdentifications(); refreshLootViews(); }
function onLootTruth(list) { S.lootTruth = Object.fromEntries(list.map((x) => [x.id, x])); processIdentifications(); refreshLootViews(); }
function refreshLootViews() {
  if (S.panel?.type === 'market' && S.panel.tab === 'loot') renderPanel();
  else if (['pin', 'about', 'backpack', 'inventory', 'shop'].includes(S.panel?.type)) renderPanel();   // a shop shows writs; a backpack shows what is carried
}

// DM's browser only: reveal anything a player has paid to identify.
const identifying = new Set();
async function processIdentifications() {
  if (!isDM()) return;
  const waiting = S.loot.filter((x) => x.status === 'pending' && S.lootTruth[x.id] && !identifying.has(x.id));
  if (!waiting.length) return;
  waiting.forEach((x) => identifying.add(x.id));
  try {
    for (const x of waiting) await revealItem(x, x.pendingIn ? `Identified in ${x.pendingIn}` : 'Identified');
    toast(`${waiting.length} item${waiting.length === 1 ? '' : 's'} identified for the party.`);
  } catch (e) { toast('Could not identify: ' + e.message); }
  waiting.forEach((x) => identifying.delete(x.id));
}

async function revealItem(item, how) {
  const t = S.lootTruth[item.id];
  if (!t) return;
  await S.store.saveLoot({ name: t.name, detail: t.detail || '', value: t.value ?? null, rarity: t.rarity || '', status: 'identified', identifiedAt: Date.now() }, item.id);
  await S.store.addLootLog(`${how}: “${item.name}” turned out to be ${t.name}${t.rarity ? ` (${t.rarity})` : ''}.`);
}

// Put a pile of generated loot into the party's stash.
// holder (optional): a backpack, { uid, owner }. The coins and things go straight into that character's backpack
// instead of the party's stash.
async function giveLoot(pile, source, holder) {
  const hasCoins = COIN_KEYS.some((k) => pile.coins?.[k]);
  if (hasCoins && holder) {
    await S.store.transact(async (t) => {
      const purse = await t.purse(holder.uid, holder.owner);
      t.setCoins(purse, addPurse(purse.coins, pile.coins), { kind: 'loot', text: `Found${source ? ` at ${source}` : ''}: ${coinText(pile.coins)}`, owner: holder.owner });
    });
  } else if (hasCoins) await S.store.savePartyCoins(addCoins(S.partyCoins, pile.coins));
  const mine = holder ? { holderUid: holder.uid, claimedBy: holder.owner, claimedAt: Date.now() } : {};
  for (const line of pile.lines) {
    if (line.kind === 'magic' && line.magic) {
      const m = line.magic;
      const id = await S.store.saveLoot({ kind: 'magic', name: m.label || 'A curious item', detail: m.unidentified || '', value: null, qty: line.qty || 1, status: 'unidentified', source, ...mine });
      await S.store.saveLootTruth(id, { name: m.name, detail: m.detail || '', rarity: m.rarity || '', value: m.value ?? null, type: m.type || '', homebrewId: m.homebrewId || '' });
    } else {
      await S.store.saveLoot({ kind: line.kind, name: line.name, detail: line.detail || '', value: line.value || null, qty: line.qty || 1, status: 'identified', source, ...mine });
    }
  }
  const things = [
    hasCoins ? coinText(pile.coins) : '',
    ...pile.lines.map((l) => `${l.qty > 1 ? `${l.qty} × ` : ''}${l.kind === 'magic' ? (l.magic?.label || 'a curious item').replace(/^A /, 'a ') : l.name}`),
  ].filter(Boolean);
  await S.store.addLootLog(`${holder ? `${holder.owner} found` : 'Found'}${source ? ` at ${source}` : ''}: ${things.join('; ') || 'nothing of value'}.`);
}

// ── assigning generated loot, then dropping it ─────────────────────
const sortedBackpacks = () => [...S.backpacks].sort((a, b) => (a.owner || '').localeCompare(b.owner || ''));
const lootLineName = (l) => `${l.qty > 1 ? `${l.qty} \u00d7 ` : ''}${l.kind === 'magic' ? (l.magic?.label || 'a curious item').replace(/^A /, 'a ') : l.name}`;
// A choice of who gets something: value '' means "whatever is chosen above" (the first option's wording is passed in),
// 'party' the shared Loot, or a character's uid. extra: more options after the first (like "shared evenly").
const recipientSelect = (value, firstLabel, onPick, extra = []) => h('select', { class: 'gl-to', onchange: (e) => onPick(e.target.value) },
  [h('option', { value: '', selected: !value, text: firstLabel }), ...extra,
    h('option', { value: 'party', selected: value === 'party', text: 'The party\u2019s Loot' }),
    ...sortedBackpacks().map((b) => h('option', { value: b.uid, selected: value === b.uid, text: b.owner || 'A player' }))]);

// Who gets what: a Map from '' (the party's shared Loot) or a character's uid to { coins, lines }.
// defaultTo is the "give everything to" choice; a line's own choice (l.to) overrides it, and the coins have theirs (d.coinsTo).
function lootPlan(d, defaultTo) {
  const plan = new Map();
  const slot = (key) => { if (!plan.has(key)) plan.set(key, { coins: normalizeCoins({}), lines: [] }); return plan.get(key); };
  const dest = (to) => { const v = to === 'party' ? '' : (to || defaultTo || ''); return v && backpackOf(v) ? v : ''; };
  const coins = normalizeCoins(d.coins);
  if (d.coinsTo === 'split') {
    const who = (d.splitAmong || []).filter((uid) => backpackOf(uid));
    const { share, left } = splitEvenly(coins, who.length);
    if (who.length && cpOf(share)) { who.forEach((uid) => { slot(uid).coins = share; }); slot('').coins = addPurse(slot('').coins, left); }
    else slot('').coins = coins;
  } else slot(dest(d.coinsTo)).coins = addPurse(slot(dest(d.coinsTo)).coins, coins);
  for (const l of d.lines) slot(dest(l.to)).lines.push(l);
  for (const [key, share] of [...plan]) if (!cpOf(share.coins) && !share.lines.length) plan.delete(key);
  return plan;
}

// Drop the whole plan in one all-or-nothing step: coins into backpacks, things into backpacks or the party's Loot.
async function dropLoot(plan, source) {
  const now = Date.now(), told = [];
  let partyCoins = null;
  await S.store.transact(async (t) => {
    const purses = new Map();
    for (const key of plan.keys()) if (key) { const b = backpackOf(key); if (!b) throw new Error('One of those characters has no backpack yet.'); purses.set(key, await t.purse(b.uid, b.owner)); }
    for (const [key, share] of plan) {
      const holder = key ? backpackOf(key) : null, hasCoins = cpOf(share.coins) > 0;
      if (hasCoins && holder) { const purse = purses.get(key); t.setCoins(purse, addPurse(purse.coins, share.coins), { kind: 'loot', text: `Found${source ? ` at ${source}` : ''}: ${coinText(share.coins)}`, owner: holder.owner }); }
      else if (hasCoins) partyCoins = share.coins;
      const mine = holder ? { holderUid: holder.uid, claimedBy: holder.owner, claimedAt: now } : {};
      for (const line of share.lines) {
        if (line.kind === 'magic' && line.magic) {
          const m = line.magic;
          const id = t.add('loot', { foundAt: now, kind: 'magic', name: m.label || 'A curious item', detail: m.unidentified || '', value: null, qty: line.qty || 1, status: 'unidentified', source: source || '', ...mine });
          t.set('lootTruth', id, { name: m.name, detail: m.detail || '', rarity: m.rarity || '', value: m.value ?? null, type: m.type || '', homebrewId: m.homebrewId || '' });
        } else t.add('loot', { foundAt: now, kind: line.kind, name: line.name, detail: line.detail || '', value: line.value || null, qty: line.qty || 1, status: 'identified', source: source || '', ...mine });
      }
      told.push(`${holder ? holder.owner : 'the party\u2019s Loot'}: ${[hasCoins ? coinText(share.coins) : '', ...share.lines.map(lootLineName)].filter(Boolean).join(', ')}`);
    }
    if (partyCoins) t.set('party', 'coins', addCoins(S.partyCoins, partyCoins));
    t.add('lootLog', { text: `Found${source ? ` at ${source}` : ''}. ${told.join('; ') || 'Nothing of value'}.`, at: now });
  });
  return told;
}

// ── the Loot tab ────────────────────────────────────────────────────
function lootTab() {
  const unclaimed = S.loot.filter((x) => !x.claimedBy).sort((a, b) => (b.foundAt || 0) - (a.foundAt || 0));
  const claimed = S.loot.filter((x) => x.claimedBy).sort((a, b) => (b.claimedAt || 0) - (a.claimedAt || 0));
  const log = [...S.lootLog].sort((a, b) => b.at - a.at);
  const pendingCount = S.loot.filter((x) => x.status === 'pending').length;
  return [
    h('div', { class: 'loot-coins' },
      h('span', { class: 'coin-icon', 'aria-hidden': 'true', html: glyph(KINDS.shop, 22) }),
      h('div', {},
        h('strong', { text: coinText(S.partyCoins) }),
        coinValue(S.partyCoins) ? h('small', { text: `about ${formatPrice(coinValue(S.partyCoins))} in all` }) : h('small', { text: 'The party purse is empty.' })),
      isDM() ? h('div', { class: 'row coin-actions' },
        h('button', { class: 'btn small ghost', text: 'Split evenly', onclick: splitCoins }),
        h('button', { class: 'btn small ghost', text: 'Take coins', onclick: takeCoins }),
        h('button', { class: 'btn small ghost', text: 'Add coins', onclick: addCoinsPrompt })) : null),
    isDM() ? h('div', { class: 'row loot-dm' },
      h('button', { class: 'btn', text: '+ Generate loot', onclick: () => openLootGen(S.pageId ? `page:${S.pageId}` : '') }),
      h('button', { class: 'btn ghost', text: `Magic items (${S.magicItems.length})`, onclick: () => { S.panel = { type: 'magicLib', id: 'all' }; renderPanel(); } }),
      h('button', { class: 'btn ghost', text: `Custom items (${S.customItems.length})`, onclick: () => { S.panel = { type: 'itemLib', id: 'all', back: 'loot' }; renderPanel(); } }),
      pendingCount ? h('span', { class: 'tag', text: `${pendingCount} being identified` }) : null) : null,
    isDM() && S.caches.length ? h('details', { class: 'legend caches' },
      h('summary', { text: `Hidden caches (${S.caches.length})` }),
      h('ul', {}, S.caches.map(cacheRow))) : null,
    h('h3', { class: 'notes-title', text: `In the party’s Loot${unclaimed.length ? ` (${unclaimed.length})` : ''}` }),
    unclaimed.length ? h('ol', { class: 'loot-list' }, unclaimed.map(lootRow)) : h('p', { class: 'muted', text: 'Nothing unclaimed. The party’s pockets are light.' }),
    claimed.length ? h('details', { class: 'legend' },
      h('summary', { text: `Claimed (${claimed.length})` }),
      h('ol', { class: 'loot-list' }, claimed.map(lootRow))) : null,
    log.length ? h('details', { class: 'legend' },
      h('summary', { text: 'History' }),
      h('ul', { class: 'sales' }, log.slice(0, 60).map((l) => h('li', { text: `${l.text} · ${ago(l.at)}` })))) : null,
  ];
}

function lootRow(x) {
  const truth = isDM() && S.lootTruth[x.id];
  const status = x.status === 'unidentified' ? 'Unidentified' : x.status === 'pending' ? 'Being studied by the sage…' : '';
  return h('li', { class: `loot-item ${x.kind || ''} ${x.status || ''}` },
    h('div', { class: 'loot-main' },
      h('strong', { text: `${x.qty > 1 ? `${x.qty} × ` : ''}${x.name}` }),
      x.rarity ? h('span', { class: 'grade rare', text: x.rarity }) : null,
      status ? h('span', { class: `grade ${x.status === 'pending' ? 'fine' : 'house'}`, text: status }) : null,
      x.kind === 'own' && !x.verified ? h('span', { class: 'grade fine', text: 'added by player' }) : null,
      h('span', { class: 'loot-value', text: x.status !== 'identified' ? 'value unknown' : x.value ? formatPrice(x.value * (x.qty || 1)) : '' })),
    x.detail ? h('div', { class: 'loot-detail', text: x.detail }) : null,
    truth && x.status !== 'identified' ? h('div', { class: 'loot-truth', text: `DM: really ${truth.name}${truth.rarity ? ` (${truth.rarity})` : ''}${truth.value ? `, ${formatPrice(truth.value)}` : ''}. ${truth.detail || ''}` }) : null,
    x.kind === 'goods' && x.cost != null ? h('div', { class: 'loot-detail', text: `Bought for ${formatPrice(x.cost)} each${x.boughtBy ? ` by ${x.boughtBy}` : ''}.` }) : null,
    h('div', { class: 'loot-meta' },
      [x.source ? `Found at ${x.source}` : '', x.claimedBy ? `Claimed by ${x.claimedBy}` : '', x.pendingBy ? (x.status === 'identified' ? `identified in ${x.pendingIn || 'town'} (paid by ${x.pendingBy})` : `sent to be identified by ${x.pendingBy}${x.pendingIn ? ` in ${x.pendingIn}` : ''}`) : ''].filter(Boolean).join(' · ')),
    isDM() ? h('div', { class: 'loot-actions' },
      !x.claimedBy ? h('button', { class: 'linklike', text: x.kind === 'goods' || x.kind === 'writ' ? 'give to a character…' : 'claim…', onclick: () => claimItem(x) }) : h('button', { class: 'linklike', text: 'unclaim', onclick: () => unclaimItem(x) }),
      x.status === 'identified' && x.kind !== 'hook' && x.kind !== 'writ' ? h('button', { class: 'linklike', text: 'sell…', title: 'Sell it to a shop', onclick: () => openSell(x.id) }) : null,
      x.kind === 'own' && !x.verified ? h('button', { class: 'linklike', text: 'verify…', title: 'Accept what the player added and set its worth', onclick: () => verifyBagItem(x) }) : null,
      x.status !== 'identified' ? h('button', { class: 'linklike', text: 'reveal', title: 'Identify it now, for free', onclick: () => revealItem(x, 'Identified').catch((e) => toast(e.message)) }) : null,
      h('button', { class: 'linklike', text: 'remove', onclick: async () => {
        if (!confirm(`Remove "${x.name}" from Loot for good?`)) return;
        await S.store.deleteLoot(x.id).catch((e) => toast(e.message));
        await S.store.addLootLog(`Removed from Loot: ${x.name}.`).catch(() => {});
      } })) : null,
    !isDM() && ((x.kind === 'goods' && (!x.claimedBy || heldMine(x))) || (backpackOn() && x.holderUid === myUid()) || (x.kind === 'own' && x.holderUid === myUid()))
      ? h('div', { class: 'loot-actions' },
        x.kind === 'goods' && (!x.claimedBy || heldMine(x)) ? h('button', { class: 'linklike', text: 'sell…', title: 'Sell it to a shop', onclick: () => openSell(x.id) }) : null,
        x.kind === 'own' && x.holderUid === myUid() && !x.verified ? h('button', { class: 'linklike', text: 'edit', onclick: () => editBagItem(x) }) : null,
        x.kind === 'own' && x.holderUid === myUid() ? h('button', { class: 'linklike', text: 'remove', onclick: () => removeBagItem(x) }) : null,
        backpackOn() && x.holderUid === myUid() ? h('button', { class: 'linklike', text: 'give…', title: 'Give it to another player', onclick: () => giveItem(x) }) : null) : null);
}

// ── giving to another player ────────────────────────────────────────
// Players hand coins and things to each other. It is instant: one all-or-nothing step takes it out of the giver's
// backpack and puts it into the receiver's, with a line in both histories. The receiver is told the next time
// they have the atlas open.
const rosterOthers = () => S.roster.filter((r) => r.uid !== myUid() && r.name).sort((a, b) => a.name.localeCompare(b.name));
// A small box over the page. build(fail) returns { nodes, read, focus, okText }: read() gives the answer, or calls
// fail(message, element) and gives null. Resolves to the answer, or null when cancelled.
function modalBox(title, lead, build) {
  return new Promise((resolve) => {
    const err = h('p', { class: 'give-err', id: 'giveErr', role: 'alert' });
    const fail = (message, el) => { err.textContent = message; el?.focus(); return null; };
    const { nodes, read, focus, okText = 'Give' } = build(fail);
    const ok = () => { const v = read(); if (v) close(v); };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); }
      else if (e.key === 'Enter' && !/^(BUTTON|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); ok(); }
    };
    const close = (v) => { document.removeEventListener('keydown', onKey, true); box.remove(); resolve(v); };
    const box = h('div', { class: 'modal give-modal', onclick: (e) => { if (e.target === box) close(null); } },
      h('div', { class: 'search-card give-card', role: 'dialog', 'aria-label': title },
        h('h2', { class: 'codex-title', text: title }),
        lead ? h('p', { class: 'muted', text: lead }) : null,
        ...nodes, err,
        h('div', { class: 'row' },
          h('button', { class: 'btn', id: 'giveOk', type: 'button', text: okText, onclick: ok }),
          h('button', { class: 'btn ghost', id: 'giveCancel', type: 'button', text: 'Cancel', onclick: () => close(null) }))));
    box.addEventListener('input', () => { err.textContent = ''; });
    document.addEventListener('keydown', onKey, true);
    document.body.append(box);
    focus?.focus();
  });
}
const qtyField = (max) => h('input', { type: 'number', id: 'giveQty', min: 1, max, step: 1, value: max });
// Read the coin boxes and a count (or call fail); returns false when it failed.
function readExtras(fail, coin, qty, qtyMax, out) {
  if (coin) {
    out.amount = coin.read();
    if (!out.amount) { fail(COIN_BAD, coin.focus); return false; }
    if (!cpOf(out.amount)) { fail(COIN_NONE, coin.focus); return false; }
  }
  if (qty) {
    out.qty = parseInt(qty.value, 10);
    if (!(out.qty >= 1 && out.qty <= qtyMax)) { fail(`Enter a number from 1 to ${qtyMax}.`, qty); return false; }
  }
  return true;
}

// A player gives to another player: a drop-down of the others (and, for coins, an amount; for a stack, how many).
// Resolves to { to, amount, qty } or null when cancelled.
function askGive({ title, lead, coins, qtyMax }) {
  const others = rosterOthers();
  if (!others.length) { toast('No other player has opened the atlas yet.'); return Promise.resolve(null); }
  return modalBox(title, lead, (fail) => {
    const who = h('select', { id: 'giveWho' },
      others.length > 1 ? h('option', { value: '', text: 'Choose a player…' }) : null,
      ...others.map((r) => h('option', { value: r.uid, text: r.name })));
    const coin = coins ? coinFields() : null, qty = qtyMax > 1 ? qtyField(qtyMax) : null;
    return {
      nodes: [field('Give it to', who), coin ? field('How much', coin.node) : null, qty ? field(`How many (you have ${qtyMax})`, qty) : null].filter(Boolean),
      focus: others.length === 1 && coin ? coin.focus : who,
      read: () => {
        const to = others.find((r) => r.uid === who.value);
        if (!to) return fail('Choose who to give it to.', who);
        const out = { to, amount: null, qty: null };
        return readExtras(fail, coin, qty, qtyMax, out) ? out : null;
      },
    };
  });
}

// The DM picks a character from the party's names, or someone else by typing, or (many) ticks several.
// Resolves to { name } (or { names } when many), plus amount and qty when asked for, or null when cancelled.
function askWho({ title, lead, many, coins, qtyMax, okText = 'OK' }) {
  const names = partyNames();
  return modalBox(title, lead, (fail) => {
    const other = h('input', { type: 'text', id: 'whoOther', maxlength: 60, autocomplete: 'off', placeholder: many ? 'Names, with commas between' : 'Their name' });
    const coin = coins ? coinFields() : null, qty = qtyMax > 1 ? qtyField(qtyMax) : null;
    let list, pick, otherField;
    if (many) {
      pick = names.map((n) => h('input', { type: 'checkbox', value: n, checked: true }));
      list = h('div', { class: 'who-list', id: 'whoList' }, ...names.map((n, i) => h('label', { class: 'check' }, pick[i], ' ' + n)));
      otherField = field('Someone not listed (optional)', other);
    } else {
      list = h('select', { id: 'whoSel' },
        names.length === 1 ? null : h('option', { value: '', text: 'Choose…' }),
        ...names.map((n) => h('option', { value: n, text: n })),
        h('option', { value: '__other', text: 'Someone else…' }));
      otherField = field('Their name', other);
      otherField.hidden = names.length > 0;
      if (!names.length) list.value = '__other';
      list.addEventListener('change', () => { otherField.hidden = list.value !== '__other'; if (!otherField.hidden) other.focus(); });
    }
    return {
      okText,
      nodes: [field(many ? 'Who' : 'Who is it for', list), otherField, coin ? field('How much', coin.node) : null, qty ? field(`How many (there are ${qtyMax})`, qty) : null].filter(Boolean),
      focus: list,
      read: () => {
        const out = { amount: null, qty: null };
        if (many) {
          out.names = [...pick.filter((c) => c.checked).map((c) => c.value), ...other.value.split(',').map((x) => x.trim()).filter(Boolean)];
          if (!out.names.length) return fail('Tick at least one person.');
        } else {
          out.name = list.value === '__other' ? other.value.trim() : list.value;
          if (!out.name) return fail(list.value === '__other' ? 'Type their name.' : 'Choose who it is for.', list.value === '__other' ? other : list);
        }
        return readExtras(fail, coin, qty, qtyMax, out) ? out : null;
      },
    };
  });
}
// The database says little when the other player has no backpack yet (they have not opened the atlas), so say it for it.
const giftError = (e, to) => !String(e?.message || '').trim() || /no document|not-found|permission|insufficient|false for|evaluation error/i.test(e.message) ? `${to.name} may not have opened the atlas yet. Ask them to open it once, then try again.` : e.message;

async function giveCoinsToFriend() {
  if (!backpackOn()) { toast('Backpacks are not in use yet.'); return; }
  const ask = await askGive({ title: 'Give coins', lead: `You hold ${coinText(myPurse())}.`, coins: true });
  if (!ask) return;
  const { to, amount } = ask;
  const me = whoAmI();
  try {
    await S.store.transact(async (t) => {
      const purse = await t.purse(myUid(), me);
      const paid = payCoins(purse.coins, cpOf(amount));
      if (!paid.ok) throw new Error(paid.reason);
      t.setCoins(purse, paid.coins, { kind: 'give', ref: to.uid, text: `Gave ${coinText(amount)} to ${to.name}` });
      t.giftCoins(to.uid, to.name, amount, { text: `${me} gave you ${coinText(amount)}.` });
    });
    toast(`You gave ${coinText(amount)} to ${to.name}.`);
  } catch (e) { toast('Could not give it: ' + giftError(e, to)); }
}

// What a split-off part of a stack carries with it (the same fields the rules let a player write).
const GIFT_FIELDS = ['kind', 'name', 'detail', 'value', 'cost', 'status', 'source', 'boughtBy', 'boughtByUid', 'boughtAt', 'foundAt', 'cat', 'fromPlace'];
async function giveItem(x) {
  if (!backpackOn() || x.holderUid !== myUid()) return;
  const stack = x.qty || 1;
  const ask = await askGive({ title: `Give ${x.name}`, qtyMax: x.kind === 'goods' ? stack : 1 });
  if (!ask) return;
  const { to } = ask;
  const qty = ask.qty || stack;
  const me = whoAmI(), now = Date.now(), label = `${qty > 1 ? `${qty} \u00d7 ` : ''}${x.name}`;
  try {
    await S.store.transact(async (t) => {
      const purse = await t.purse(myUid(), me);
      let ref = x.id;
      if (qty === (x.qty || 1)) t.update('loot', x.id, { holderUid: to.uid, claimedBy: to.name, claimedAt: now });
      else {
        ref = t.newId('loot');
        t.update('loot', x.id, { qty: x.qty - qty });
        t.set('loot', ref, { ...Object.fromEntries(GIFT_FIELDS.filter((k) => x[k] !== undefined).map((k) => [k, x[k]])), qty, holderUid: to.uid, claimedBy: to.name, claimedAt: now, giftFrom: x.id });
      }
      t.add('backpackLog', ledgerLine({ uid: myUid(), owner: me, kind: 'giveItem', deltaCp: 0, balanceCp: cpOf(purse.coins), text: `Gave ${label} to ${to.name}`, ref }, now));
      t.add('backpackLog', ledgerLine({ uid: to.uid, owner: to.name, kind: 'giftItem', deltaCp: 0, balanceCp: 0, text: `${me} gave you ${label}.`, ref }, now));
    });
    toast(`You gave ${label} to ${to.name}.`);
  } catch (e) { toast('Could not give it: ' + giftError(e, to)); }
}

async function claimItem(x) {
  const stack = x.qty || 1;
  const ask = await askWho({ title: x.kind === 'goods' || x.kind === 'writ' ? `Give ${x.name}` : `Who claims ${x.name}?`, qtyMax: stack, okText: 'Give' });
  if (!ask) return;
  const who = ask.name, qty = ask.qty || stack;
  try {
    // a name that matches a backpack puts the item in that character's backpack
    const holder = backpackByName(who) ? { holderUid: backpackByName(who).uid } : {};
    if (qty === (x.qty || 1)) {
      await S.store.saveLoot({ claimedBy: who.trim(), claimedAt: Date.now(), ...holder }, x.id);
    } else {
      // split the stack: the claimed part becomes its own entry (with its secret identity copied)
      await S.store.saveLoot({ qty: x.qty - qty }, x.id);
      const { id, ...rest } = x;
      const newId = await S.store.saveLoot({ ...rest, qty, claimedBy: who.trim(), claimedAt: Date.now(), ...holder });
      if (S.lootTruth[x.id]) { const { id: _t, ...truth } = S.lootTruth[x.id]; await S.store.saveLootTruth(newId, truth); }
    }
    await S.store.addLootLog(`${who.trim()} claimed ${qty > 1 ? `${qty} × ` : ''}${x.name}.`);
  } catch (e) { toast('Could not claim: ' + e.message); }
}

async function unclaimItem(x) {
  await S.store.saveLoot({ claimedBy: null, claimedAt: null, holderUid: null }, x.id).catch((e) => toast(e.message));
  await S.store.addLootLog(`${x.name} went back into Loot (was ${x.claimedBy}’s).`).catch(() => {});
}

async function takeCoins() {
  const ask = await askWho({ title: 'Take coins from Loot', lead: `In Loot: ${coinText(S.partyCoins)}`, coins: true, okText: 'Take' });
  if (!ask) return;
  const who = ask.name, amount = ask.amount;
  if (COIN_KEYS.some((k) => amount[k] > (S.partyCoins[k] || 0))) { toast('There isn’t that much in Loot.'); return; }
  const b = backpackByName(who);
  if (b) {
    // out of the party's coins and into that character's backpack, in one step
    try {
      await S.store.transact(async (t) => {
        const purse = await t.purse(b.uid, b.owner);
        t.set('party', 'coins', addCoins(S.partyCoins, amount, -1));
        t.setCoins(purse, addPurse(purse.coins, amount), { kind: 'loot', text: `Took ${coinText(amount)} from the party’s coins`, owner: b.owner });
      });
      toast(`${b.owner} took ${coinText(amount)}. It is in their backpack.`);
    } catch (e) { toast('Could not do that: ' + e.message); return; }
  } else await S.store.savePartyCoins(addCoins(S.partyCoins, amount, -1)).catch((e) => toast(e.message));
  await S.store.addLootLog(`${who.trim()} took ${coinText(amount)}.`).catch(() => {});
}

async function addCoinsPrompt() {
  const ask = await modalBox('Add coins to Loot', `In Loot now: ${coinText(S.partyCoins)}.`, (fail) => {
    const coin = coinFields();
    const why = h('input', { type: 'text', id: 'coinWhy', maxlength: 120, autocomplete: 'off', placeholder: 'Optional, such as a chest or a reward' });
    return {
      okText: 'Add', focus: coin.focus,
      nodes: [field('How much', coin.node), field('Where did it come from?', why)],
      read: () => {
        const amount = coin.read();
        if (!amount) return fail(COIN_BAD, coin.focus);
        if (!cpOf(amount)) return fail(COIN_NONE, coin.focus);
        return { amount, why: why.value.trim() };
      },
    };
  });
  if (!ask) return;
  await S.store.savePartyCoins(addCoins(S.partyCoins, ask.amount)).catch((e) => toast(e.message));
  await S.store.addLootLog(`Added to Loot${ask.why ? ` (${ask.why})` : ''}: ${coinText(ask.amount)}.`).catch(() => {});
}

async function splitCoins() {
  const ask = await askWho({ title: 'Split the coins evenly', lead: `In Loot: ${coinText(S.partyCoins)}. Untick anyone who is not sharing.`, many: true, okText: 'Split' });
  if (!ask) return;
  const names = [...new Set(ask.names)];
  const share = Object.fromEntries(COIN_KEYS.map((k) => [k, Math.floor((S.partyCoins[k] || 0) / names.length)]));
  if (!COIN_KEYS.some((k) => share[k])) { toast('Not enough coins to split.'); return; }
  const total = Object.fromEntries(COIN_KEYS.map((k) => [k, share[k] * names.length]));
  const left = addCoins(S.partyCoins, total, -1);
  if (!confirm(`Each of ${names.join(', ')} gets ${coinText(share)}.${COIN_KEYS.some((k) => left[k]) ? `\n${coinText(left)} stays in Loot (it doesn’t divide evenly).` : ''}`)) return;
  const packs = names.map(backpackByName);
  if (packs.some(Boolean)) {
    // each name that has a backpack gets their share in it; the party's coins go down by what was handed out
    const unmatched = names.filter((_, i) => !packs[i]);
    if (unmatched.length && !confirm(`No backpack for ${unmatched.join(', ')}. Their share stays in Loot. Carry on?`)) return;
    const matched = packs.filter(Boolean);
    const handed = Object.fromEntries(COIN_KEYS.map((k) => [k, share[k] * matched.length]));
    try {
      await S.store.transact(async (t) => {
        const purses = [];
        for (const b of matched) purses.push(await t.purse(b.uid, b.owner));
        t.set('party', 'coins', addCoins(S.partyCoins, handed, -1));
        purses.forEach((p) => t.setCoins(p, addPurse(p.coins, share), { kind: 'split', text: `Coins split ${names.length} ways: ${coinText(share)} each`, owner: p.owner }));
      });
    } catch (e) { toast('Could not split them: ' + e.message); return; }
    await S.store.addLootLog(`Coins split ${names.length} ways: ${matched.map((b) => b.owner).join(', ')} each took ${coinText(share)}, into their backpacks.`).catch(() => {});
    return;
  }
  await S.store.savePartyCoins(left).catch((e) => toast(e.message));
  await S.store.addLootLog(`Coins split ${names.length} ways: ${names.join(', ')} each took ${coinText(share)}.`).catch(() => {});
}

// ── hidden caches ───────────────────────────────────────────────────
const cachesAt = (type, id) => S.caches.filter((c) => c.place === `${type}:${id}`
  || (type === 'page' && c.place?.startsWith('pin:') && pinById(c.place.slice(4))?.pageId === id));

function cacheRow(c) {
  const place = placeOf(c.place);
  return h('li', { class: 'cache-row' },
    h('div', {},
      h('strong', { text: c.title || 'Hidden loot' }),
      h('small', { text: ` ${place ? `at ${place.label}` : ''} · ${coinText(c.coins)}${c.lines?.length ? ` + ${c.lines.length} item${c.lines.length === 1 ? '' : 's'}` : ''}` })),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', text: 'Reveal to party', onclick: async () => {
        if (!confirm(`The party found "${c.title || 'the hidden loot'}"? It goes into Loot.`)) return;
        try { await giveLoot(c, placeOf(c.place)?.label || c.title || ''); await S.store.deleteCache(c.id); toast('Added to the party’s Loot.'); }
        catch (e) { toast('Could not reveal: ' + e.message); }
      } }),
      h('button', { class: 'linklike', text: 'view', onclick: () => { S.panel = { type: 'lootGen', id: c.place, draft: { ...c.draftOpts, seed: c.seed, coins: c.coins, lines: c.lines }, cacheId: c.id, title: c.title }; renderPanel(); } }),
      h('button', { class: 'linklike', text: 'discard', onclick: () => confirm('Throw this cache away?') && S.store.deleteCache(c.id).catch((e) => toast(e.message)) })));
}

function cachesHere(list, ref) {
  if (!isDM()) return null;
  return h('section', { class: 'people-here dm-cache' },
    h('h3', { class: 'notes-title', text: `Hidden loot here${list.length ? ` (${list.length})` : ''} · DM only` }),
    list.length ? h('ul', { class: 'cache-list' }, list.map(cacheRow)) : null,
    h('button', { class: 'btn small ghost', text: '+ Generate loot here', onclick: () => openLootGen(ref) }));
}

// ── the generator (DM) ──────────────────────────────────────────────
function openLootGen(ref) {
  const opts = { level: Number(lsGet('atlas-loot-level')) || 3, mode: 'individual', setting: 'lair', homebrewMode: 'mix' };
  S.panel = { type: 'lootGen', id: ref || '', draft: { ...opts, ...generateLoot({ ...opts, homebrew: S.magicItems }) } };
  renderPanel();
}

function lootGenView() {
  const d = S.panel.draft, ref = S.panel.id;
  const optsOf = () => ({ level: d.level, mode: d.mode, setting: d.setting, homebrewMode: d.homebrewMode, homebrew: S.magicItems });
  const reroll = () => { Object.assign(d, generateLoot(optsOf())); renderPanel(); };
  const setOpt = (k, v) => { d[k] = v; if (k === 'level') lsSet('atlas-loot-level', String(v)); reroll(); };
  const level = h('input', { type: 'number', min: 1, max: 20, value: d.level, onchange: (e) => setOpt('level', Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1))) });
  const mode = h('select', { onchange: (e) => setOpt('mode', e.target.value) }, Object.entries(MODES).map(([k, v]) => h('option', { value: k, selected: k === d.mode, text: v })));
  const setting = h('select', { onchange: (e) => setOpt('setting', e.target.value) }, Object.entries(SETTINGS).map(([k, v]) => h('option', { value: k, selected: k === d.setting, text: v.label })));
  const hb = S.magicItems.length ? h('select', { onchange: (e) => setOpt('homebrewMode', e.target.value) },
    [['mix', 'Mix in my homebrew'], ['prefer', 'Prefer my homebrew'], ['only', 'Only my homebrew']].map(([k, v]) => h('option', { value: k, selected: k === d.homebrewMode, text: v }))) : null;
  const coinInputs = COIN_KEYS.map((k) => h('label', { class: 'coin-input' }, h('input', { type: 'number', min: 0, value: d.coins[k] || 0, onchange: (e) => { d.coins[k] = Math.max(0, parseInt(e.target.value, 10) || 0); } }), ` ${k}`));
  const kindLabel = { gem: 'gem', art: 'art', gear: 'item', hook: 'story hook', magic: 'magic' };
  // split some of a stack off into its own line, so it can go to someone else
  const splitLine = (i) => {
    const l = d.lines[i], have = l.qty || 1;
    const n = parseInt(prompt(`Split how many off the ${have}?`, '1'), 10);
    if (!(n >= 1 && n < have)) return;
    l.qty = have - n;
    d.lines.splice(i + 1, 0, { ...l, qty: n, id: `split-${Date.now()}` });
    renderPanel();
  };
  const lines = h('ol', { class: 'gen-lines' }, d.lines.map((l, i) => h('li', { class: `gen-line ${l.kind}` },
    h('span', { class: `grade ${l.kind === 'magic' ? 'rare' : l.kind === 'hook' ? 'house' : 'fine'}`, text: kindLabel[l.kind] || l.kind }),
    h('input', { type: 'number', class: 'gl-qty', min: 1, value: l.qty || 1, title: 'How many', onchange: (e) => { l.qty = Math.max(1, parseInt(e.target.value, 10) || 1); } }),
    h('div', { class: 'gl-main' },
      l.kind === 'magic'
        ? h('div', {},
          h('strong', { text: l.magic.name }), ` (${l.magic.rarity}${l.magic.homebrewId ? ', homebrew' : ''}, ${formatPrice(l.magic.value || 0)})`,
          h('small', { text: `Players will see: “${l.magic.label}. ${l.magic.unidentified}”` }))
        : h('input', { type: 'text', value: l.name, onchange: (e) => { l.name = e.target.value; } }),
      l.kind !== 'magic' && l.kind !== 'hook' && l.kind !== 'gear' ? h('small', { text: `${formatPrice(l.value || 0)} each` }) : null,
      // who gets it: a character, or the party's Loot (blank follows the choice at the foot)
      S.backpacks.length ? h('div', { class: 'gl-assign' },
        recipientSelect(l.to || '', 'As chosen below', (v) => { l.to = v; renderPanel(); }),
        (l.qty || 1) > 1 ? h('button', { class: 'linklike', type: 'button', text: 'split\u2026', title: 'Split some of this stack off, to give to someone else', onclick: () => splitLine(i) }) : null) : null),
    h('button', { class: 'linklike', type: 'button', text: '↻', title: 'Reroll this line', onclick: () => { d.lines[i] = { ...rerollLine(l, optsOf()), ...(l.to ? { to: l.to } : {}) }; renderPanel(); } }),
    h('button', { class: 'linklike', type: 'button', text: '×', title: 'Remove', onclick: () => { d.lines.splice(i, 1); renderPanel(); } }))));
  const addMagic = h('select', { onchange: (e) => {
    const [src, key] = e.target.value.split(':');
    if (!key) return;
    const m = src === 'hb' ? S.magicItems.find((x) => x.id === key) : SRD_MAGIC.find((x) => x.name === key);
    if (m) d.lines.push({ id: `add-${Date.now()}`, kind: 'magic', qty: 1, name: m.name, value: Number(m.value) || 0,
      magic: { name: m.name, rarity: m.rarity, type: m.type || 'wondrous', label: m.label || 'A curious item', unidentified: m.unidentified || '', detail: m.detail || '', value: Number(m.value) || 0, homebrewId: src === 'hb' ? m.id : '' } });
    renderPanel();
  } },
  h('option', { value: '', text: '+ Add a specific magic item…' }),
  S.magicItems.length ? h('optgroup', { label: 'My homebrew' }, S.magicItems.map((m) => h('option', { value: `hb:${m.id}`, text: `${m.name} (${m.rarity})` }))) : null,
  h('optgroup', { label: 'SRD' }, SRD_MAGIC.map((m) => h('option', { value: `srd:${m.name}`, text: `${m.name} (${m.rarity})` }))));
  // where it can be hidden: the current map and its pins, or anywhere else
  const places = [
    ...S.pages.map((p) => [`page:${p.id}`, `${' '.repeat(p._depth)}${p.title}`]),
    ...S.pins.filter((p) => p.pageId === S.pageId && p.kind !== 'shop').map((p) => [`pin:${p.id}`, ` • ${p.title} (on this map)`]),
  ];
  const placeSel = h('select', {}, places.map(([v, t]) => h('option', { value: v, selected: v === ref, text: t })));
  const title = h('input', { type: 'text', maxlength: 80, value: S.panel.title || '', placeholder: 'e.g. The bandit captain’s strongbox' });
  const total = coinValue(d.coins) + d.lines.reduce((n, l) => n + (Number(l.value) || 0) * (l.qty || 1), 0);
  const plan = lootPlan(d, S.panel.giveTo || '');
  const recipients = [...plan.keys()].filter(Boolean);
  const giveLabel = recipients.length === 0 ? 'Give to the party now' : recipients.length === 1 && plan.size === 1 ? `Give to ${backpackOf(recipients[0]).owner}` : 'Give it out now';
  const pile = () => ({ coins: { ...d.coins }, lines: d.lines.map(({ to, ...l }) => ({ ...l })) });   // (a hidden cache keeps no assignments)
  const giveTo = h('select', { id: 'giveTo', onchange: (e) => { S.panel.giveTo = e.target.value; renderPanel(); } },
    [h('option', { value: '', text: 'The party’s Loot (shared)' }), ...[...S.backpacks].sort((a, b) => (a.owner || '').localeCompare(b.owner || '')).map((b) => h('option', { value: b.uid, selected: S.panel.giveTo === b.uid, text: `${b.owner || 'A player'}’s backpack` }))]);
  return h('div', { class: 'codex editor' },
    h('button', { class: 'linklike back', text: '← Loot', onclick: () => openMarket('loot') }),
    h('h2', { class: 'codex-title', text: S.panel.cacheId ? 'Hidden cache' : 'Generate loot' }),
    h('div', { class: 'row gen-pickers' }, field('Party level', level), field('How much', mode)),
    h('div', { class: 'row gen-pickers' }, field('Where it’s found', setting), hb ? field('Magic items', hb) : null),
    h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', text: '↻ Reroll everything', onclick: reroll })),
    h('div', { class: 'field' }, h('span', { text: 'Coins' }), h('div', { class: 'row coin-row' }, coinInputs),
      S.backpacks.length ? h('div', { class: 'coin-dest' },
        recipientSelect(d.coinsTo || '', 'As chosen below', (v) => { d.coinsTo = v; if (v === 'split' && !d.splitAmong) d.splitAmong = S.backpacks.map((b) => b.uid); renderPanel(); },
          [h('option', { value: 'split', selected: d.coinsTo === 'split', text: 'Shared evenly between\u2026' })]),
        d.coinsTo === 'split' ? h('div', { class: 'split-who' }, sortedBackpacks().map((b) => h('label', { class: 'check' },
          h('input', { type: 'checkbox', checked: (d.splitAmong || []).includes(b.uid), onchange: (e) => { const set = new Set(d.splitAmong || []); if (e.target.checked) set.add(b.uid); else set.delete(b.uid); d.splitAmong = [...set]; renderPanel(); } }),
          ` ${b.owner || 'A player'}`))) : null) : null),
    h('div', { class: 'field' }, h('span', { text: `Items (${d.lines.length})` }), lines,
      h('div', { class: 'row' },
        h('button', { class: 'btn small ghost', type: 'button', text: '+ Add a line', onclick: () => { d.lines.push({ id: `add-${Date.now()}`, kind: 'gear', qty: 1, name: '', value: 0 }); renderPanel(); } }),
        addMagic)),
    h('p', { class: 'muted', text: `Worth about ${formatPrice(total)} (magic items at their listed value).` }),
    h('div', { class: 'gen-actions' },
      // who gets it: the party's shared stash, or straight into one character's backpack
      S.backpacks.length ? field('Everything goes to', giveTo, 'Anything you do not choose for above goes here.') : null,
      // who gets what, before you press the button
      S.backpacks.length ? h('div', { class: 'drop-summary', id: 'dropSummary' },
        h('strong', { text: 'Who gets what' }),
        plan.size ? h('ul', {}, [...plan].map(([key, share]) => h('li', {},
          h('b', { text: key ? backpackOf(key).owner : 'The party\u2019s Loot' }), ': ',
          [cpOf(share.coins) ? coinText(share.coins) : '', ...share.lines.map(lootLineName)].filter(Boolean).join(', ')))) : h('p', { class: 'muted', text: 'Nothing to give out.' })) : null,
      h('button', { class: 'btn', id: 'giveLootBtn', type: 'button', text: giveLabel, onclick: async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
          await dropLoot(lootPlan(d, S.panel.giveTo || ''), placeOf(placeSel.value)?.label || title.value.trim() || '');
          if (S.panel.cacheId) await S.store.deleteCache(S.panel.cacheId);
          toast(plan.size === 1 && [...plan.keys()][0] ? `Added to ${backpackOf([...plan.keys()][0]).owner}\u2019s backpack.` : plan.size > 1 || [...plan.keys()].some(Boolean) ? 'Handed out: ' + [...plan.keys()].map((k) => (k ? backpackOf(k).owner : 'the party\u2019s Loot')).join(', ') + '.' : 'Added to the party\u2019s Loot.');
          openMarket('loot');
        } catch (err) { toast('Could not give it out: ' + err.message); btn.disabled = false; }
      } }),
      h('div', { class: 'row' },
        placeSel, title,
        h('button', { class: 'btn ghost', type: 'button', text: S.panel.cacheId ? 'Save cache' : 'Hide it here', onclick: async () => {
          try {
            await S.store.saveCache({ place: placeSel.value, title: title.value.trim(), seed: d.seed, ...pile(),
              draftOpts: { level: d.level, mode: d.mode, setting: d.setting, homebrewMode: d.homebrewMode }, createdAt: Date.now() }, S.panel.cacheId);
            toast('Hidden. Reveal it from that place (or Loot) when the party finds it.');
            openMarket('loot');
          } catch (err) { toast('Could not hide it: ' + err.message); }
        } })),
      h('small', { class: 'muted', text: 'A hidden cache is only visible to you until you Reveal it.' })));
}

// ── homebrew magic items (DM) ───────────────────────────────────────
function magicLibView() {
  const items = [...S.magicItems].sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || a.name.localeCompare(b.name));
  return h('div', { class: 'codex' },
    h('button', { class: 'linklike back', text: '← Loot', onclick: () => openMarket('loot') }),
    h('div', { class: 'codex-kind', html: '<span>DM only</span>' }),
    h('h2', { class: 'codex-title', text: 'My magic items' }),
    h('p', { class: 'codex-sub', text: 'Your homebrew. They’re mixed into loot by rarity, and can appear under the counter in big-city shops.' }),
    h('div', { class: 'codex-actions' }, h('button', { class: 'btn', text: '+ New magic item', onclick: () => { S.panel = { type: 'magicEdit', id: 'new' }; renderPanel(); } })),
    items.length ? h('ol', { class: 'loot-list' }, items.map((m) => h('li', { class: 'loot-item magic' },
      h('div', { class: 'loot-main' },
        h('strong', { text: m.name }), h('span', { class: 'grade rare', text: m.rarity }),
        m.inShops ? h('span', { class: 'grade fine', text: 'in shops' }) : null,
        h('span', { class: 'loot-value', text: m.value ? formatPrice(m.value) : '' })),
      m.detail ? h('div', { class: 'loot-detail', text: m.detail }) : null,
      h('div', { class: 'loot-meta', text: `Unidentified: “${m.label || ''}. ${m.unidentified || ''}”` }),
      h('div', { class: 'loot-actions' }, h('button', { class: 'linklike', text: 'edit', onclick: () => { S.panel = { type: 'magicEdit', id: m.id }; renderPanel(); } })))))
      : h('p', { class: 'muted', text: 'No homebrew yet.' }));
}

function magicEditView() {
  const isNew = S.panel.id === 'new';
  const m = isNew ? { name: '', rarity: 'uncommon', type: 'wondrous', label: '', unidentified: '', detail: '', value: '', inLoot: true, inShops: false } : S.magicItems.find((x) => x.id === S.panel.id);
  if (!m) return h('p', { text: 'That item no longer exists.' });
  const f = {
    name: h('input', { type: 'text', maxlength: 80, value: m.name, required: true }),
    rarity: h('select', {}, RARITIES.map((r) => h('option', { value: r, selected: r === m.rarity, text: r }))),
    type: h('select', {}, ['wondrous', 'weapon', 'armor', 'ring', 'potion', 'scroll', 'wand', 'staff', 'rod'].map((t) => h('option', { value: t, selected: t === m.type, text: t }))),
    value: h('input', { type: 'number', min: 0, step: 1, value: m.value ?? '' }),
    label: h('input', { type: 'text', maxlength: 80, value: m.label || '', placeholder: 'e.g. A silver ring shaped like a coiled serpent' }),
    unidentified: h('textarea', { rows: 2, placeholder: 'What players notice before it’s identified' }),
    detail: h('textarea', { rows: 4, placeholder: 'What it actually does' }),
    inLoot: h('input', { type: 'checkbox', checked: m.inLoot !== false }),
    inShops: h('input', { type: 'checkbox', checked: !!m.inShops }),
  };
  f.unidentified.value = m.unidentified || '';
  f.detail.value = m.detail || '';
  return h('div', { class: 'codex editor' },
    h('button', { class: 'linklike back', text: '← My magic items', onclick: () => { S.panel = { type: 'magicLib', id: 'all' }; renderPanel(); } }),
    h('h2', { class: 'codex-title', text: isNew ? 'New magic item' : 'Edit magic item' }),
    field('Name', f.name),
    h('div', { class: 'row gen-pickers' }, field('Rarity', f.rarity), field('Type', f.type), field('Value (gp)', f.value)),
    field('What it does', f.detail),
    field('Unidentified: what it looks like', f.label, 'A short name players see, e.g. “A silver ring shaped like a coiled serpent”.'),
    field('Unidentified: what they notice', f.unidentified),
    h('label', { class: 'check' }, f.inLoot, ' Can turn up in generated loot'),
    h('label', { class: 'check' }, f.inShops, ' Can appear under the counter in big-city Arcane Curios, Exotic Imports and Black Markets'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', text: 'Save', onclick: async () => {
        if (!f.name.value.trim()) { f.name.focus(); return; }
        const data = { name: f.name.value.trim(), rarity: f.rarity.value, type: f.type.value, value: Math.max(0, parseFloat(f.value.value) || 0),
          label: f.label.value.trim() || `A curious ${f.type.value === 'wondrous' ? 'item' : f.type.value}`, unidentified: f.unidentified.value.trim(),
          detail: f.detail.value.trim(), inLoot: f.inLoot.checked, inShops: f.inShops.checked };
        try { await S.store.saveMagicItem(data, isNew ? null : m.id); S.panel = { type: 'magicLib', id: 'all' }; renderPanel(); }
        catch (e) { toast('Could not save: ' + e.message); }
      } }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => { S.panel = { type: 'magicLib', id: 'all' }; renderPanel(); } }),
      !isNew ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Delete "${m.name}" from your library? Copies already in Loot stay.`)) return;
        await S.store.deleteMagicItem(m.id).catch((e) => toast(e.message));
        S.panel = { type: 'magicLib', id: 'all' }; renderPanel();
      } }) : null));
}

// ── the DM's own shop and loot items ────────────────────────────────
const ITEM_KINDS = [['', 'Ordinary stock'], ['c', 'Consumable (sold in quantity)'], ['r', 'Rare (held back for good standing)'], ['s', 'Service (never runs out)']];
const itemBack = () => openMarket(S.panel?.back || 'shops');

function itemLibView() {
  const items = [...S.customItems].sort((a, b) => a.name.localeCompare(b.name));
  const where = (x) => [
    x.shop ? `Sold at ${x.shop.types.map((t) => SHOP_TYPES[t]?.label || t).join(', ')} for ${formatPrice(x.shop.price)}` : '',
    x.loot ? `Loot: ${(x.loot.settings || []).length ? x.loot.settings.map((k) => SETTINGS[k]?.label || k).join(', ') : 'anywhere'}` : '',
  ].filter(Boolean).join(' · ');
  return h('div', { class: 'codex' },
    h('button', { class: 'linklike back', text: S.panel.back === 'loot' ? '← Loot' : '← Shops', onclick: itemBack }),
    h('div', { class: 'codex-kind', html: '<span>DM only</span>' }),
    h('h2', { class: 'codex-title', text: 'Custom items' }),
    h('p', { class: 'codex-sub', text: 'Your own everyday items. Choose which shops stock them and which kinds of places they turn up in. Magic items have their own list under Loot.' }),
    h('div', { class: 'codex-actions' }, h('button', { class: 'btn', text: '+ New item', onclick: () => { S.panel = { type: 'itemEdit', id: 'new', back: S.panel.back }; renderPanel(); } })),
    items.length ? h('ol', { class: 'loot-list' }, items.map((x) => h('li', { class: 'loot-item' },
      h('div', { class: 'loot-main' }, h('strong', { text: x.name }), x.shop?.flags ? h('span', { class: 'grade fine', text: ITEM_KINDS.find((k) => k[0] === x.shop.flags)?.[1].split(' (')[0] || '' }) : null),
      h('div', { class: 'loot-meta', text: where(x) }),
      h('div', { class: 'loot-actions' }, h('button', { class: 'linklike', text: 'edit', onclick: () => { S.panel = { type: 'itemEdit', id: x.id, back: S.panel.back }; renderPanel(); } })))))
      : h('p', { class: 'muted', text: 'No custom items yet.' }));
}

function itemEditView() {
  const isNew = S.panel.id === 'new', back = S.panel.back;
  const x = isNew ? { name: '', shop: { types: [], price: '', min: 1, flags: '' }, loot: null } : S.customItems.find((i) => i.id === S.panel.id);
  if (!x) return h('p', { text: 'That item no longer exists.' });
  const toLib = () => { S.panel = { type: 'itemLib', id: 'all', back }; renderPanel(); };
  const typeBoxes = Object.entries(SHOP_TYPES).filter(([, t]) => !t.fixedName).map(([k, t]) =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', value: k, checked: !!x.shop?.types.includes(k) }), ' ' + t.label));
  const settingBoxes = Object.entries(SETTINGS).map(([k, t]) =>
    h('label', { class: 'check' }, h('input', { type: 'checkbox', value: k, checked: !!x.loot?.settings?.includes(k) }), ' ' + t.label));
  const f = {
    name: h('input', { type: 'text', maxlength: 80, value: x.name, required: true }),
    inShops: h('input', { type: 'checkbox', checked: !!x.shop }),
    price: h('input', { type: 'number', min: 0, step: '0.01', value: x.shop?.price ?? '' }),
    min: h('select', {}, SIZES.map((z) => h('option', { value: z.id, selected: z.id === (x.shop?.min || 1), text: `${z.name} (size ${z.id}) and larger` }))),
    flags: h('select', {}, ITEM_KINDS.map(([k, v]) => h('option', { value: k, selected: k === (x.shop?.flags || ''), text: v }))),
    inLoot: h('input', { type: 'checkbox', checked: !!x.loot }),
  };
  return h('div', { class: 'codex editor' },
    h('button', { class: 'linklike back', text: '← Custom items', onclick: toLib }),
    h('h2', { class: 'codex-title', text: isNew ? 'New custom item' : 'Edit custom item' }),
    field('Name', f.name),
    h('label', { class: 'check' }, f.inShops, ' Sold in shops'),
    h('div', { class: 'row gen-pickers' }, field('Price (gp)', f.price), field('Smallest settlement that stocks it', f.min), field('Kind of stock', f.flags)),
    h('p', { class: 'muted', text: 'Which shops stock it:' }), h('div', { class: 'check-grid' }, typeBoxes),
    h('label', { class: 'check' }, f.inLoot, ' Turns up in generated loot (as gear)'),
    h('p', { class: 'muted', text: 'Where it turns up (leave all unticked for anywhere):' }), h('div', { class: 'check-grid' }, settingBoxes),
    h('p', { class: 'muted', text: 'Changing a shop item re-draws the current week’s stock, since stock is drawn from the whole list.' }),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', text: 'Save', onclick: async () => {
        if (!f.name.value.trim()) { f.name.focus(); return; }
        const ticked = (boxes) => boxes.map((b) => b.querySelector('input')).filter((i) => i.checked).map((i) => i.value);
        const types = ticked(typeBoxes);
        if (f.inShops.checked && !types.length) { toast('Tick at least one shop type, or untick "Sold in shops".'); return; }
        if (!f.inShops.checked && !f.inLoot.checked) { toast('Choose shops, loot, or both.'); return; }
        const data = { name: f.name.value.trim(),
          shop: f.inShops.checked ? { types, price: Math.max(0, parseFloat(f.price.value) || 0), min: Number(f.min.value) || 1, flags: f.flags.value } : null,
          loot: f.inLoot.checked ? { settings: ticked(settingBoxes) } : null };
        try { await S.store.saveCustomItem(data, isNew ? null : x.id); toLib(); }
        catch (e) { toast('Could not save: ' + e.message); }
      } }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: toLib }),
      !isNew ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Delete "${x.name}" from your custom items? Copies already in Loot stay.`)) return;
        await S.store.deleteCustomItem(x.id).catch((e) => toast(e.message));
        toLib();
      } }) : null));
}

// ── identification, bought at a shop ────────────────────────────────
async function buyIdentification(shop, st, item) {
  // same order as the Loot list: unclaimed first, newest first
  const candidates = S.loot.filter((x) => x.status === 'unidentified')
    .sort((a, b) => !!a.claimedBy - !!b.claimedBy || (b.foundAt || 0) - (a.foundAt || 0));
  if (!candidates.length) { toast('Nothing in the party’s Loot needs identifying.'); return; }
  const answer = prompt(`Which item should ${shop.proprietor?.name || 'the shopkeeper'} identify? (${formatPrice(item.cost)})\n\n`
    + candidates.map((x, i) => `${i + 1}. ${x.name}${x.claimedBy ? ` (${x.claimedBy}’s)` : ''}`).join('\n'), '1');
  if (answer == null) return;
  const chosen = candidates[parseInt(answer, 10) - 1];
  if (!chosen) { toast(`Enter a number from 1 to ${candidates.length}.`); return; }
  const pack = usingBackpack();
  if (!confirm(`Pay ${formatPrice(item.cost)} to have "${chosen.name}" identified at ${shop.name}?\n\n${pack ? `It comes out of your backpack (you have ${coinText(myPurse())}).` : 'It goes on the ledger; settle the gold with your DM.'}`)) return;
  const buyer = myName() || S.store.displayName || 'A party member';
  const where = placeOf(shop.location)?.label || shop.name;
  try {
    const extra = st.myHaggle && st.myHaggle.mult !== 1 ? { haggle: st.myHaggle.mult } : {};
    const record = { shopId: shop.id, week: st.week, itemKey: item.key, itemName: `Identify: ${chosen.name}`, qty: 1, unitPrice: item.cost, total: item.cost, buyer, ...extra };
    const study = { pendingBy: buyer, pendingAt: Date.now(), pendingIn: where };
    if (pack) {
      await spend(gpToCp(item.cost), { kind: 'identify', text: `Identified ${chosen.name} at ${shop.name}`, ref: (t) => t.newId('purchases') }, (t, logId, purchaseId) => {
        t.set('purchases', purchaseId, { ...record, buyerUid: myUid(), at: Date.now(), settled: true, paid: 'backpack', logId });
        t.update('loot', chosen.id, { status: 'pending', ...study });
      });
    } else {
      await S.store.addPurchase(record);
      await S.store.requestIdentify(chosen.id, study);
    }
    if (isDM()) await processIdentifications();
    toast(isDM() ? 'Identified.' : `${shop.proprietor?.name || 'The sage'} takes it away to study. It’ll be identified soon.`);
  } catch (e) { toast('Could not arrange it: ' + e.message); }
}

// ─── notes ──────────────────────────────────────────────────────────
function notesSection(type, id) {
  const sec = h('section', { class: 'notes', 'data-target': `${type}:${id}` },
    h('h3', { class: 'notes-title' }, 'Party notes ', h('span', { class: 'notes-count' })),
    h('div', { class: 'notes-list' }),
    composer(type, id));
  fillNotes(sec);
  return sec;
}

function fillNotes(sec) {
  const [type, id] = sec.dataset.target.split(':');
  const list = notesFor(type, id);
  $('.notes-count', sec).textContent = list.length ? `(${list.length})` : '';
  const box = $('.notes-list', sec);
  if (box.querySelector('.note.editing')) return; // don't clobber an in-progress edit
  box.replaceChildren(...(list.length ? list.map(noteView) : [h('p', { class: 'muted', text: 'No notes yet. Be the first to write one.' })]));
}

function noteView(n) {
  const mine = n.uid === S.store.uid;
  const art = h('article', { class: `note${n.private ? ' private' : ''}${mine ? ' mine' : ''}` });
  const text = h('div', { class: 'note-text', text: n.text });
  const actions = h('span', { class: 'note-actions' },
    mine ? h('button', { text: 'edit', onclick: () => editNote(art, n) }) : null,
    mine || isDM() ? h('button', {
      text: 'delete', onclick: async () => {
        if (!confirm('Delete this note?')) return;
        try { await S.store.deleteNote(n.id); } catch (e) { toast('Could not delete: ' + e.message); }
      },
    }) : null);
  art.append(
    h('header', {},
      h('strong', { text: n.author || 'Someone' }),
      n.private ? h('span', { class: 'tag', text: 'only you' }) : null,
      h('time', { text: ago(n.createdAt) + (n.editedAt ? ' · edited' : ''), title: new Date(n.createdAt).toLocaleString() }),
      actions),
    text);
  return art;
}

function editNote(art, n) {
  art.classList.add('editing');
  const ta = h('textarea', { rows: 3 }); ta.value = n.text;
  const done = () => { art.classList.remove('editing'); $$('.notes[data-target]').forEach(fillNotes); };
  art.querySelector('.note-text').replaceWith(h('div', { class: 'note-edit' }, ta,
    h('div', { class: 'row' },
      h('button', { class: 'btn small', text: 'Save', onclick: async () => {
        const text = ta.value.trim();
        if (text) await S.store.updateNote(n.id, text).catch((e) => toast(e.message));
        done();
      } }),
      h('button', { class: 'btn small ghost', text: 'Cancel', onclick: done }))));
  ta.focus();
}

function composer(type, id) {
  const ta = h('textarea', { rows: 3, maxlength: 4000, placeholder: 'Add a note: rumors, suspicions, loot…' });
  const nameInput = h('input', { type: 'text', maxlength: 60, placeholder: 'Your name or character', value: myName() });
  const priv = h('input', { type: 'checkbox' });
  const who = h('div', { class: 'who' });
  const drawWho = (editing) => {
    who.replaceChildren();
    if (editing || !myName()) who.append(nameInput);
    else who.append('Writing as ', h('strong', { text: myName() }), ' · ',
      h('button', { class: 'linklike', type: 'button', text: 'change', onclick: () => { drawWho(true); nameInput.focus(); } }));
  };
  drawWho(false);
  const form = h('form', { class: 'composer' }, ta,
    h('div', { class: 'composer-foot' }, who,
      h('label', { class: 'priv', title: 'Only you will see this note' }, priv, ' Private'),
      h('button', { class: 'btn small', type: 'submit', text: 'Add note' })));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    const author = (nameInput.value.trim() || myName()).slice(0, 60);
    if (!author) { drawWho(true); nameInput.focus(); toast('First, tell the atlas who you are.'); return; }
    if (!text) { ta.focus(); return; }
    lsSet('atlas-name', author);
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      await S.store.addNote({ targetType: type, targetId: id, text, author, private: priv.checked });
      ta.value = ''; priv.checked = false; drawWho(false);
    } catch (err) { toast('Could not save your note: ' + err.message); }
    btn.disabled = false;
  });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });
  return form;
}

// ─── documents ──────────────────────────────────────────────────────
function renderDoc(page) {
  const doc = $('#docView');
  const scroll = doc.scrollTop;
  const same = doc.dataset.page === page.id;
  doc.dataset.page = page.id;
  doc.replaceChildren(h('div', { class: 'doc-inner' },
    h('p', { class: 'doc-eyebrow', text: page.hidden ? 'Hidden from players' : `Folio ${roman(S.pages.indexOf(page))}` }),
    h('h1', { class: 'doc-title', text: page.title }),
    page.subtitle ? h('p', { class: 'doc-sub', text: page.subtitle }) : null,
    h('div', { class: 'ornament', 'aria-hidden': 'true' }),
    pictureImg(page, 'doc-img'),
    h('div', { class: 'prose dropcap', html: md(page.body) }),
    secretBox(page.id),
    isDM() ? h('div', { class: 'codex-actions' }, h('button', { class: 'btn ghost', text: 'Edit page', onclick: () => openPageEditor(page.id) })) : null,
    h('div', { class: 'ornament', 'aria-hidden': 'true' }),
    notesSection('page', page.id)));
  if (same) doc.scrollTop = scroll;
}

// ─── the combat tracker (DM) ────────────────────────────────────────
// A dock down the left of the page that stays open as the DM turns from map to map, so the fight runs alongside whatever
// is on show. The fight lives in the database (combat/current), so a refresh does not lose it, and the same tracker can
// be opened in a window of its own (?tracker) for a second screen. Only the DM can see any of it, except the turn order the
// DM chooses to show the players (turnorder/current: names, order, and a word for health, nothing else).
const CB = {
  open: false, tab: 'fight', adding: false, sel: new Set(), expanded: new Set(), picker: null, edit: null, rolled: [], query: '', starterOpen: null,
  undo: [], cond: null, useForm: null, optsOpen: false, published: null, lastTurn: null, turnStart: Date.now(), keys: false, seen: false,
  pubStatus: null, rollHp: lsGet('atlas-combat-rollhp') === '1', timerOn: lsGet('atlas-combat-timer') === '1',
  timerSecs: Math.max(5, Math.min(600, Number(lsGet('atlas-combat-secs')) || 60)),
  prep: null, pvPick: null, pendingInit: new Map(), scrollTurn: false, rotate: lsGet('atlas-combat-rotate') !== '0', folded: new Set((() => { try { return JSON.parse(lsGet('atlas-combat-folded') || '[]'); } catch { return []; } })()), prepStatus: '✓ Saved', lootFor: null, lootOpts: null, lootOpen: null, give: null, pvNames: null, collapsed: lsGet('atlas-combat-collapsed') === '1', defeatedOpen: lsGet('atlas-combat-defeated-open') === '1', addSide: lsGet('atlas-combat-side') === 'ally' ? 'ally' : 'enemy', mineOpen: lsGet('atlas-combat-mine-open') !== '0',
};
const CB_OPEN_KEY = 'atlas-combat-open';
const trackerMode = () => new URLSearchParams(location.search).has('tracker');
const playerNames = () => [...new Map([...S.roster.map((r) => r.name), ...S.backpacks.map((b) => b.owner), ...S.players.map((p) => p.name)]
  .filter(Boolean).map((n) => String(n).trim()).filter(Boolean).map((n) => [n.toLowerCase(), n])).values()].sort((a, b) => a.localeCompare(b));
const inFight = (name) => S.combat.combatants.some((x) => x.kind === 'player' && x.name.toLowerCase() === name.toLowerCase());
const typingNow = () => { const el = document.activeElement; return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable); };
const possessive = (n) => `${n}${/s$/i.test(n) ? '’' : '’s'}`;

function onEnemies(list) {
  S.enemies = [...list].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  if (CB.open && CB.tab !== 'fight') renderCombat(true);
}
function onEncounters(list) {
  S.encounters = list.map((e) => ({ id: e.id, ...CD.normalizeEncounter(e) })).sort((a, b) => a.name.localeCompare(b.name));
  if (CB.open && (CB.tab === 'saved' || CB.tab === 'fight')) renderCombat(true);
}
function onCombat(doc) {
  const first = !CB.seen;
  CB.seen = true;                       // only now is it safe to write answers into the fight
  const next = CD.normalizeCombat(doc);
  if (BK.same(next, S.combat)) { if (first) applyInitiatives(); return; }
  watchTurn(next);
  const before = S.combat;
  S.combat = next;
  try { updateCombatButton(); renderCombat(true); if (battleVisible()) renderBattle(); }
  catch (e) { console.error('The tracker could not be drawn:', e); }
  if (!first) autoTokens(before, next);
  if (CB.published === null) publishTurnOrder();
  if (first) applyInitiatives();
}
// The turn timer starts again whenever the turn (or the round) moves.
function watchTurn(next) {
  const key = next.started ? `${next.round}|${next.turn}` : '';
  if (key !== CB.lastTurn) { CB.lastTurn = key; CB.turnStart = Date.now(); }
}
// Every change goes through here: shown at once, remembered for Undo, then kept in the database.
function saveCombat(next, rolled, { undo = true, quiet = false } = {}) {
  if (undo) { CB.undo.push(JSON.stringify(S.combat)); if (CB.undo.length > 40) CB.undo.shift(); }
  watchTurn(next);
  const before = S.combat;
  S.combat = next;
  if (rolled !== undefined) CB.rolled = rolled;
  // Kept and shown to the players first: a problem drawing the tracker must never stop the fight being saved or the turn order being shared.
  try { Promise.resolve(S.store.saveCombat(next)).catch((e) => toast('Could not save the fight: ' + (e?.message || e))); }
  catch (e) { console.error(e); toast('Could not save the fight: ' + (e?.message || e)); }
  publishTurnOrder();
  try { updateCombatButton(); renderCombat(quiet); if (battleVisible()) renderBattle(); }
  catch (e) { console.error('The tracker could not be drawn:', e); toast('The tracker had trouble drawing itself, but the fight is saved. Reload the page if it looks wrong.'); }
  try { autoTokens(before, next); } catch (e) { console.error(e); }
}
// The fight and the map are tied together: whoever joins the fight gets a token on the battle map that is open (or, if none is open,
// the one on the TV), and a map that is opened or put on the TV while a fight is on, with no tokens yet, gets the whole fight. Only the
// DM's main window does this (the TV and tracker windows would only add the same tokens twice). Tokens taken off a map stay off, and
// the page loading does not add any: only someone joining the fight does. And the other way round: when creatures leave the fight (it is
// ended or cleared, another is run, or one is removed) their tokens come off the map by themselves; tokens that were never the fight's
// (a door, a boulder) stay. "Add the fight" and "Clear the gone" are still there for anything missed.
function autoTokens(before, next, { all = false } = {}) {
  if (!isDM() || tableMode() || trackerMode() || !next) return;
  const m = curMap() || liveMap();
  if (!m) return;
  const had = new Set((before?.combatants || []).map((x) => x.id));
  const who = all ? next.combatants : next.combatants.filter((x) => !had.has(x.id));
  let map = m, removed = 0, added = 0;
  if (!all) { const d = BT.dropGone(map, next); map = d.map; removed = d.removed; }
  if (who.length) { const r = BT.addFromFight(map, { combatants: who }); map = r.map; added = r.added; }
  if (!added && !removed) return;
  setMap(map, ['tokens']);
  const s = (n) => `${n} token${n === 1 ? '' : 's'}`;
  toast([added ? `${s(added)} added to ${m.name}` : '', removed ? `${s(removed)} taken off` : ''].filter(Boolean).join(', ') + '.');
}
// Moving the turn: the list scrolls to whoever has it now, so it is never off the screen.
const stepTurn = (dir) => { CB.scrollTurn = true; saveCombat(CD.advance(S.combat, dir), []); };
function undoCombat() {
  const prev = CB.undo.pop();
  if (!prev) { toast('Nothing to undo.'); return; }
  saveCombat(CD.normalizeCombat(JSON.parse(prev)), [], { undo: false });
  toast('Undone.');
}
// What the players are shown, kept up to date for as long as the DM has it switched on.
function publishTurnOrder() {
  if (!isDM()) return;
  const view = CD.publicView(S.combat), json = JSON.stringify(view);
  if (json === CB.published) return;
  CB.published = json;
  // If it cannot be sent, say so (the players would be left looking at an old turn), and try again with the next change.
  const failed = (e) => { CB.published = null; CB.pubStatus = { err: String(e?.message || e) }; console.error(e); toast('The players’ turn order could not be updated: ' + (e?.message || e)); showShareState(); };
  try { Promise.resolve(S.store.saveTurnOrder?.(view)).then(() => { CB.pubStatus = { at: Date.now() }; showShareState(); }, failed); }
  catch (e) { failed(e); }
}
// A line under the sharing tickbox that says what the players are being shown, and why not when they are not.
function shareState() {
  const s = S.combat;
  if (!s.share) return { text: '', cls: '' };
  if (!s.started) return { text: 'Ticked, but nothing is shown until you press Start combat.', cls: 'wait' };
  if (CB.pubStatus?.err) return { text: `Could not send the order to the players: ${CB.pubStatus.err}`, cls: 'bad' };
  if (CB.pubStatus?.at) return { text: `The players and the TV are being shown the order (sent ${new Date(CB.pubStatus.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}).`, cls: 'ok' };
  return { text: 'Sending the order to the players…', cls: 'wait' };
}
function showShareState() {
  const el = document.getElementById('cbShareState');
  if (!el) return;
  const st = shareState();
  el.textContent = st.text; el.className = `cb-sharestate ${st.cls}`; el.hidden = !st.text;
}
function updateCombatButton() {
  const b = $('#combatBtn');
  if (!b) return;
  b.classList.toggle('on', CB.open);
  b.classList.toggle('cb-live', !!S.combat.started);
  b.title = S.combat.started ? `Combat: round ${S.combat.round}` : 'The combat tracker';
}

// N for the next turn, B to go back, Ctrl+Z to undo, whenever the tracker is open and no box is being typed in.
function setupCombatKeys() {
  if (CB.keys) return;
  CB.keys = true;
  document.addEventListener('keydown', (e) => {
    if (!CB.open || !isDM() || e.altKey || typingNow() || document.querySelector('.modal:not([hidden])')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); undoCombat(); return; }
    if (e.ctrlKey || e.metaKey || !S.combat.started) return;
    if (k === 'n') stepTurn(1);
    else if (k === 'b') stepTurn(-1);
  });
  setInterval(tickClock, 1000);
}
const clock = () => {
  const left = CB.timerSecs - Math.floor((Date.now() - CB.turnStart) / 1000);
  return { left, text: left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Time!', cls: left <= 0 ? 'late' : left <= 10 ? 'low' : '' };
};
function tickClock() {
  const el = $('#cbTimer');
  if (!el) return;
  const c = clock();
  el.textContent = c.text; el.className = `cb-timer ${c.cls}`;
}

function openCombat(tab) {
  if (!isDM()) return;
  CB.open = true;
  if (tab) { CB.tab = tab; CB.collapsed = false; lsSet('atlas-combat-collapsed', '0'); }   // asked for a tab: show it
  $('#combatDock').hidden = false;
  document.body.classList.add('combat-open');
  lsSet(CB_OPEN_KEY, '1');
  updateCombatButton();
  renderCombat();
  setTimeout(() => S.map?.invalidateSize(), 420);
}
function closeCombat() {
  CB.open = false;
  $('#combatDock').hidden = true;
  document.body.classList.remove('combat-open');
  lsSet(CB_OPEN_KEY, '0');
  updateCombatButton();
  setTimeout(() => S.map?.invalidateSize(), 420);
}
// A window of its own, to drag onto a second screen. It shows the same fight, live.
function popOutCombat() {
  const q = new URLSearchParams(location.search);
  q.set('tracker', '1');
  const w = window.open(`${location.pathname}?${q}`, 'atlas-tracker', 'popup=yes,width=520,height=860');
  if (!w) { toast('The browser blocked the new window. Allow pop-ups for this site and try again.'); return; }
  closeCombat();
}

function renderCombat(fromRemote) {
  const dock = $('#combatDock');
  if (!dock || !CB.open) return;
  const el = document.activeElement;
  if (fromRemote && dock.contains(el) && el.matches?.("input:not([type=checkbox]):not([type=radio]), textarea, select")) return;   // do not pull the page out from under typing
  const live = new Set(S.combat.combatants.map((x) => x.id));
  { const keys = new Set(CD.slots(S.combat).map((x) => x.key)); for (const k of [...CB.pendingInit.keys()]) if (!keys.has(k)) CB.pendingInit.delete(k); }
  for (const id of [...CB.sel]) if (!live.has(id)) CB.sel.delete(id);
  if (CB.cond && !live.has(CB.cond)) CB.cond = null;
  if (CB.useForm && !live.has(CB.useForm)) CB.useForm = null;
  const folded = CB.collapsed && !trackerMode();
  dock.classList.toggle('collapsed', folded);
  document.body.classList.toggle('combat-folded', folded);
  if (folded) { dock.replaceChildren(collapsedBar()); return; }
  const scroll = dock.querySelector('.cb-body')?.scrollTop || 0;
  const view = CB.tab === 'enemy' ? enemyEditView() : CB.tab === 'library' ? libraryView() : CB.tab === 'maps' ? mapsView() : CB.tab === 'saved' ? prepView() : CB.tab === 'log' ? logView() : fightView();
  dock.replaceChildren(combatHead(), h('div', { class: 'cb-body' }, view));
  dock.querySelector('.cb-body').scrollTop = scroll;
  if (CB.scrollTurn) {
    CB.scrollTurn = false;
    if (CB.rotate && S.combat.started) dock.querySelector('.cb-body').scrollTop = 0;   // the turn is the first in the list, under the buttons
    else dock.querySelector('.cb-group.current, .cb-row.current:not(.ingroup)')?.scrollIntoView({ block: 'nearest' });
  }
}

// The tracker lies over the map. Folded up it is one small bar (round, whose turn, next turn), so the map under it can be seen and worked on.
function setCombatFolded(on) {
  CB.collapsed = !!on;
  lsSet('atlas-combat-collapsed', on ? '1' : '0');
  renderCombat();
}
function collapsedBar() {
  const s = S.combat, cur = s.started ? CD.slots(s).find((x) => x.key === s.turn) : null;
  return h('header', { class: 'cb-head cb-mini', id: 'cbMini' },
    h('strong', { text: 'Combat' }),
    s.started ? h('span', { class: 'cb-live-tag', text: `Round ${s.round}` }) : null,
    cur ? h('span', { class: 'cb-mini-turn', id: 'cbMiniTurn', text: `${possessive(slotName(cur))} turn` }) : null,
    s.started ? h('button', { class: 'btn small', id: 'cbMiniNext', type: 'button', text: 'Next ▶', title: 'Next turn', onclick: () => stepTurn(1) }) : null,
    h('button', { class: 'icon-btn small', id: 'cbUnfold', type: 'button', title: 'Open the tracker again', 'aria-label': 'Open the tracker', 'aria-expanded': 'false', onclick: () => setCombatFolded(false) }, h('span', { text: '▾' })));
}

function combatHead() {
  const tab = (id, label) => h('button', { class: `cb-tab${CB.tab === id || (id === 'library' && CB.tab === 'enemy') ? ' on' : ''}`, id: `cbTab-${id}`, type: 'button', text: label, onclick: () => { CB.tab = id; CB.edit = null; renderCombat(); } });
  return h('header', { class: 'cb-head' },
    h('div', { class: 'cb-title' }, h('strong', { text: 'Combat' }), S.combat.started ? h('span', { class: 'cb-live-tag', text: `Round ${S.combat.round}` }) : null,
      S.combat.started && S.combat.share ? h('span', { class: 'cb-share-tag', id: 'cbShareTag', title: 'The players can see the turn order', text: 'players can see' }) : null),
    h('div', { class: 'cb-tabs' }, tab('fight', 'Fight'), tab('library', 'Creatures'), tab('saved', 'Prep'), tab('maps', 'Maps'), tab('log', 'Log')),
    trackerMode() ? null : h('button', { class: 'icon-btn small', id: 'cbFold', type: 'button', title: 'Fold the tracker up to a small bar, to see more of the map', 'aria-label': 'Fold the tracker up', 'aria-expanded': 'true', onclick: () => setCombatFolded(true) }, h('span', { text: '▴' })),
    trackerMode() ? null : h('button', { class: 'icon-btn small', id: 'cbPop', type: 'button', title: 'Open the tracker in a window of its own, for a second screen', 'aria-label': 'Open in its own window', onclick: popOutCombat }, h('span', { text: '⧉' })),
    trackerMode() ? null : h('button', { class: 'icon-btn small', id: 'cbClose', type: 'button', title: 'Put the tracker away (the fight is kept)', 'aria-label': 'Close the tracker', onclick: closeCombat },
      h('span', { text: '✕' })));
}

// ── the fight ───────────────────────────────────────────────────────
function fightView() {
  const s = S.combat, order = CD.slots(s), wrap = h('div', { class: 'cb-fight' });
  const choose = () => { CB.tab = 'saved'; CB.prep = null; renderCombat(); };
  // The Fight tab only runs the fight picked on the Prep tab. With nothing in it there is only a way to pick one.
  if (!s.combatants.length && !s.fight) {
    wrap.append(h('div', { class: 'cb-nofight', id: 'cbNoFight' },
      h('p', { class: 'cb-nofight-title', text: 'No fight is running.' }),
      h('p', { class: 'muted', text: 'Fights are made on the Prep tab. Pick one there and press Run, and it comes here.' }),
      h('button', { class: 'btn gold', id: 'cbChoose', type: 'button', text: 'Choose a prepared fight', onclick: choose })));
    const lb0 = lootBar();
    if (lb0) wrap.prepend(lb0);
    return wrap;
  }
  const clear = () => {
    if (S.combat.started && !confirm('The fight is still going. Clear the Fight tab anyway? Everyone is taken out. Your prepared fights are not changed.')) return;
    saveCombat(CD.endCombat(S.combat, { keepPlayers: false }), []);
  };
  wrap.append(h('div', { class: 'cb-running', id: 'cbRunning' },
    h('span', {}, s.fight ? ['Running: ', h('b', { text: s.fight.name })] : 'No fight chosen'),
    h('span', { class: 'cb-running-btns' },
      h('button', { class: 'btn small ghost', id: 'cbClear', type: 'button', text: 'Clear', title: 'Empty the Fight tab. Your prepared fights are not changed.', onclick: clear }),
      h('button', { class: 'linklike', id: 'cbChoose', type: 'button', text: 'choose another fight', onclick: choose }),
      h('button', { class: 'linklike', id: 'cbTv', type: 'button', text: 'TV window', title: 'A window for the TV: the turn order (and the map, if you put one on). Drag it onto the TV.', onclick: popOutTable }))));
  const lb = lootBar();
  if (lb) wrap.append(lb);
  wrap.append(roundBar(s, order));
  if (CB.rolled.length) wrap.append(h('p', { class: 'cb-rolled', id: 'cbRolled', text: 'Rolled: ' + CB.rolled.map((r) => `${r.name} ${r.total} (${r.roll}${r.mod ? CD.modText(r.mod) : ''})`).join('; ') }));
  wrap.append(optionsBox());
  const diff = diffLine();
  if (diff) wrap.append(diff);

  const picked = [...CB.sel].filter((id) => s.combatants.some((x) => x.id === id && !x.group));
  if (picked.length >= 2) {
    const names = picked.map((id) => s.combatants.find((x) => x.id === id).name.replace(/\s+\d+$/, ''));
    const guess = new Set(names).size === 1 ? `${names[0]}s` : 'Group';
    const nameIn = h('input', { type: 'text', id: 'cbGroupName', maxlength: 60, placeholder: guess, 'aria-label': 'Group name' });
    wrap.append(h('div', { class: 'cb-groupbar' },
      nameIn,
      h('button', { class: 'btn small', id: 'cbGroupBtn', type: 'button', text: `Group the ${picked.length} ticked`, onclick: () => { CB.sel.clear(); saveCombat(CD.makeGroup(S.combat, picked, nameIn.value.trim() || guess)); } }),
      h('button', { class: 'linklike', type: 'button', text: 'clear ticks', onclick: () => { CB.sel.clear(); renderCombat(); } })));
  }
  if (s.groups.length) wrap.append(h('div', { class: 'row cb-gtools' },
    h('button', { class: 'btn small ghost', id: 'cbFoldAll', type: 'button', text: 'Fold all groups', title: 'Shrink every group to one line', onclick: () => foldAll(true) }),
    h('button', { class: 'btn small ghost', id: 'cbOpenAll', type: 'button', text: 'Open all groups', onclick: () => foldAll(false) })));
  if (!(picked.length >= 2) && s.combatants.filter((x) => !x.group).length >= 2) {
    wrap.append(h('p', { class: 'muted cb-hint', text: 'Tick two or more to put them under one initiative as a group.' }));
  }
  // While the fight runs, the list starts with whoever has the turn and carries on round to those who have already gone, so the turn is always at
  // the top, beside the Next turn button, and there is no scrolling to find it (Table options can put it back in plain initiative order).
  // Enemies that are down leave the list and wait in a folded list of their own beneath it, so the list is only those still in the fight. (One that
  // goes down on its own turn stays until the turn has passed; one that is healed comes straight back. Downed allies and players stay where they are.)
  const defeated = order.filter((x) => x.down && CD.slotKind(x) === 'enemy' && !(s.started && s.turn === x.key));
  const active = order.filter((x) => !defeated.includes(x));
  const at = s.started && CB.rotate ? active.findIndex((x) => x.key === s.turn) : -1;
  const shown = at > 0 ? [...active.slice(at), ...active.slice(0, at)] : active;
  const cards = shown.map(slotCard);
  if (at > 0 && cards[active.length - at]) cards[active.length - at].classList.add('cb-gone-first');
  wrap.append(h('div', { class: `cb-list${at >= 0 ? ' rotated' : ''}`, id: 'cbList' }, ...cards));
  if (defeated.length) {
    const n = defeated.reduce((t, x) => t + x.members.length, 0);
    const dd = h('details', { class: 'cb-defeated', id: 'cbDefeated', open: CB.defeatedOpen },
      h('summary', { id: 'cbDefeatedSum', text: `Defeated enemies (${n})` }),
      h('div', { class: 'cb-list cb-defeated-list', id: 'cbDefeatedList' }, ...defeated.map(slotCard)));
    dd.addEventListener('toggle', () => { CB.defeatedOpen = dd.open; lsSet('atlas-combat-defeated-open', dd.open ? '1' : '0'); });
    dd.querySelector('summary').addEventListener('click', () => { CB.defeatedOpen = !dd.open; });   // remembered at once, so a change straight after cannot redraw it shut
    wrap.append(dd);
  }
  wrap.append(h('p', { class: 'muted cb-keys', text: 'Keys: N next turn · B back · Ctrl+Z undo' }));
  return wrap;
}

const slotName = (slot) => (slot.group ? slot.group.name : slot.members[0].name);

const restBtn = () => h('button', { class: 'btn small ghost', id: 'cbRest', type: 'button', text: 'Long rest', title: 'Every player back to full hit points, with no conditions or death saves',
  onclick: () => { saveCombat(CD.longRest(S.combat)); toast('The party takes a long rest.'); } });
const undoBtn = () => h('button', { class: 'btn small ghost', id: 'cbUndo', type: 'button', text: '↶ Undo', title: 'Take back the last change (Ctrl+Z)', disabled: !CB.undo.length, onclick: undoCombat });

function roundBar(s, order) {
  const missing = CD.missingInit(s);
  const rollMissing = () => { const r = CD.rollInitiative(S.combat); saveCombat(r.state, r.rolled); };
  if (!s.started) {
    return h('div', { class: 'cb-round' },
      h('div', { class: 'cb-round-top' }, h('div', { class: 'cb-state', text: 'Getting ready' }),
        h('small', { text: missing.length ? `No initiative yet: ${missing.join(', ')}` : order.length ? 'Everyone has an initiative.' : '' })),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', id: 'cbRoll', type: 'button', text: s.combatants.some((x) => x.kind === 'ally') ? 'Roll initiative for enemies and allies' : 'Roll initiative for enemies', disabled: !s.combatants.some((x) => x.kind !== 'player'), onclick: rollMissing }),
        h('button', { class: 'btn small gold', id: 'cbStart', type: 'button', text: 'Start combat', onclick: startFight }),
                undoBtn()),
      h('div', { class: 'row cb-askrow' },
        h('button', { class: `btn small ${askOpen(S.initAsk) ? 'gold' : 'ghost'}`, id: 'cbAsk', type: 'button', text: askOpen(S.initAsk) ? 'Stop asking' : 'Ask players for initiative',
          title: 'Each player gets a box on their own screen to send what they rolled', onclick: () => askInitiative(!askOpen(S.initAsk)) }),
        s.combatants.some((x) => x.kind === 'player') ? restBtn() : null,
        askOpen(S.initAsk) ? h('small', { id: 'cbAskNote', text: CD.waitingFor(s).length ? `Asked. Waiting for: ${CD.waitingFor(s).join(', ')}.` : 'Asked. Players not in the fight yet are added when they answer.' }) : null));
  }
  const cur = order.find((x) => x.key === s.turn), c = clock();
  return h('div', { class: 'cb-round live' },
    h('div', { class: 'cb-round-top' }, h('div', { class: 'cb-round-n' }, 'Round ', h('b', { id: 'cbRoundN', text: String(s.round) })),
      h('div', { class: 'cb-turnbox' },
        h('div', { class: 'cb-turn', id: 'cbTurn', text: cur ? `${possessive(slotName(cur))} turn` : '' }),
        CB.timerOn ? h('span', { class: `cb-timer ${c.cls}`, id: 'cbTimer', title: 'Time on this turn', text: c.text }) : null)),
    h('div', { class: 'row' },
      h('button', { class: 'btn small ghost', id: 'cbPrev', type: 'button', text: '◀ Back', onclick: () => stepTurn(-1) }),
      h('button', { class: 'btn', id: 'cbNext', type: 'button', text: 'Next turn ▶', onclick: () => stepTurn(1) }),
      h('button', { class: 'btn small ghost', id: 'cbEnd', type: 'button', text: 'End combat', onclick: endFight }),
      undoBtn()),
    !s.share ? h('div', { class: 'cb-noshare', id: 'cbNoShare' }, h('span', { text: 'The players and the TV cannot see the turn order yet.' }),
      h('button', { class: 'btn small', id: 'cbShareNow', type: 'button', text: 'Show them', onclick: shareNow })) : null,
    missing.length ? h('div', { class: 'row cb-late' }, h('small', { text: `No initiative yet: ${missing.join(', ')}` }),
      h('button', { class: 'btn small ghost', id: 'cbRollLate', type: 'button', text: s.combatants.some((x) => x.kind === 'ally') ? 'Roll for enemies and allies' : 'Roll for the enemies', onclick: rollMissing })) : null);
}
const shareNow = () => saveCombat(CD.setShare(S.combat, { on: true }));
function startFight() {
  if (CB.pendingInit.size) {
    const names = CD.slots(S.combat).filter((x) => CB.pendingInit.has(x.key)).map(slotName);
    toast(`You have typed an initiative for ${names.join(', ')} but not set it yet. Press Enter or the tick beside it.`);
    return;
  }
  const r = CD.start(S.combat);
  if (r.error) { toast(r.error); return; }
  if (askOpen(S.initAsk)) askInitiative(false);
  saveCombat(r.state, []);
  const first = CD.slots(r.state).find((x) => x.key === r.state.turn);
  toast(`Round 1. ${first ? slotName(first) : 'Someone'} goes first.`);
}
function endFight() {
  const s = S.combat, xp = CD.fightXp(s), pcs = s.combatants.filter((x) => x.kind === 'player').length;
  if (!confirm(`End the fight after ${s.round} round${s.round === 1 ? '' : 's'}? The enemies go; the players stay in the list. The log is kept on the Log tab.`)) return;
  if (askOpen(S.initAsk)) askInitiative(false);
  const enc = s.fight && S.encounters.find((x) => x.id === s.fight.id), ready = enc && !CD.lootEmpty(enc.loot) && !enc.loot.given ? ' The loot is ready to hand out.' : '';
  saveCombat(CD.endCombat(s), []);
  if (xp.rated || ready) toast((xp.rated ? `Fight over. ${xp.earned} XP earned${pcs && xp.earned ? ` (${Math.floor(xp.earned / pcs)} each for ${pcs} player${pcs === 1 ? '' : 's'})` : ''}.` : 'Fight over.') + ready);
}

// Settings for the table: what the players see, the party's level, rolled hit points and the turn timer.
function optionsBox() {
  const s = S.combat;
  const box = (id, label, checked, on, { disabled = false, title = '' } = {}) => h('label', { class: 'cb-opt', title },
    h('input', { type: 'checkbox', id, checked, disabled, onchange: (e) => on(e.target.checked) }), ' ', label);
  const level = h('input', { type: 'number', id: 'cbLevel', class: 'cb-lvl', min: 1, max: 20, value: s.level ?? '', placeholder: '—', 'aria-label': 'Party level' });
  level.addEventListener('change', () => saveCombat(CD.setLevel(S.combat, level.value)));
  const secs = h('input', { type: 'number', id: 'cbTimerSecs', class: 'cb-lvl', min: 5, max: 600, value: CB.timerSecs, 'aria-label': 'Seconds per turn' });
  secs.addEventListener('change', () => { CB.timerSecs = Math.max(5, Math.min(600, Number(secs.value) || 60)); lsSet('atlas-combat-secs', String(CB.timerSecs)); renderCombat(); });
  const d = h('details', { class: 'cb-opts', id: 'cbOpts', open: CB.optsOpen },
    h('summary', { text: 'Table options' }),
    h('div', { class: 'cb-opts-body' },
      box('cbShare', 'Show the players the turn order (their screens and the TV)', s.share, (v) => saveCombat(CD.setShare(S.combat, { on: v })), { title: 'They see names, the order, whose turn it is and conditions. No armor, attacks or notes.' }),
      (() => { const st = shareState(); return h('div', { class: `cb-sharestate ${st.cls}`, id: 'cbShareState', hidden: !st.text, text: st.text }); })(),
      box('cbShareEnemies', 'and show the enemies in the order (otherwise the players do not see when the bad guys go)', s.showEnemies, (v) => saveCombat(CD.setShare(S.combat, { enemies: v })), { disabled: !s.share }),
      box('cbShareHealth', 'with a word for each enemy’s health (Unhurt, Hurt, Bloodied, Down)', s.showHealth, (v) => saveCombat(CD.setShare(S.combat, { health: v })), { disabled: !s.share }),
      h('div', { class: 'cb-opt' }, h('span', { text: 'Party level' }), level, h('small', { text: 'for the difficulty estimate' })),
      box('cbRotate', 'Keep whoever has the turn at the top of the list (the list turns round as the fight goes)', CB.rotate, (v) => { CB.rotate = v; lsSet('atlas-combat-rotate', v ? '1' : '0'); renderCombat(); }),
      box('cbRollHp', 'Roll each new enemy’s hit points from its hit dice', CB.rollHp, (v) => { CB.rollHp = v; lsSet('atlas-combat-rollhp', v ? '1' : '0'); }, { title: 'Where the enemy has hit dice. Otherwise it keeps its average.' }),
      h('div', { class: 'cb-opt' },
        box('cbTimerOn', 'Turn timer', CB.timerOn, (v) => { CB.timerOn = v; lsSet('atlas-combat-timer', v ? '1' : '0'); CB.turnStart = Date.now(); renderCombat(); }),
        secs, h('small', { text: 'seconds' }))));
  d.addEventListener('toggle', () => { CB.optsOpen = d.open; });
  // remembered the moment the summary is pressed, so a change made straight after cannot redraw it shut
  d.querySelector('summary').addEventListener('click', () => { CB.optsOpen = !d.open; });
  return d;
}

// How hard the fight is, by the usual guideline, and the experience it is worth.
function diffLine() {
  const s = S.combat, xp = CD.fightXp(s);
  if (!s.combatants.some((x) => x.kind === 'enemy')) return null;
  const d = CD.difficulty(s), parts = [];
  if (d) parts.push(h('b', { class: `cb-diff ${d.label.toLowerCase()}`, id: 'cbDiff', text: d.label }),
    ` for ${d.players} level ${d.level} player${d.players === 1 ? '' : 's'}: ${d.xp} XP${d.mult !== 1 ? `, ${d.adjusted} for their numbers` : ''} (Deadly from ${d.deadly}).`);
  else if (!s.level) parts.push('Set the party level under Table options to see how hard this is.');
  else if (!s.combatants.some((x) => x.kind === 'player')) parts.push('Add the players to see how hard this is.');
  if (xp.rated) parts.push(` XP earned so far: ${xp.earned} of ${xp.total}.`);
  if (xp.unrated) parts.push(` ${xp.unrated} with no challenge rating ${xp.unrated === 1 ? 'is' : 'are'} not counted.`);
  return parts.length ? h('p', { class: 'cb-xp', id: 'cbXp' }, ...parts) : null;
}

// A place in the turn order: a group with its members, or one combatant alone.
// Groups can be folded away to a single line, so a big fight takes less room. Which are folded is remembered.
const saveFolded = () => lsSet('atlas-combat-folded', JSON.stringify([...CB.folded]));
const toggleFold = (id) => { if (CB.folded.has(id)) CB.folded.delete(id); else CB.folded.add(id); saveFolded(); renderCombat(); };
const foldAll = (on) => { if (on) S.combat.groups.forEach((g) => CB.folded.add(g.id)); else S.combat.groups.forEach((g) => CB.folded.delete(g.id)); saveFolded(); renderCombat(); };
function groupSummary(slot) {
  const up = slot.members.filter((x) => !CD.isDown(x)), hurt = up.filter((x) => x.hp != null && x.max != null && x.hp < x.max).length;
  const conds = [...new Set(slot.members.flatMap((x) => x.conds.map((c) => c.name)))];
  return [`${up.length} of ${slot.members.length} standing`, hurt ? `${hurt} hurt` : '', ...(conds.length ? [conds.join(', ')] : [])].filter(Boolean).join(' · ');
}
function slotCard(slot) {
  const s = S.combat, cur = s.started && s.turn === slot.key;
  if (!slot.group) return memberRow(slot.members[0], { slot, cur });
  const g = slot.group, folded = CB.folded.has(g.id);
  return h('div', { class: `cb-slot cb-group${cur ? ' current' : ''}${slot.down ? ' down' : ''}${folded ? ' folded' : ''}`, style: `--c:${CD.colorHex(g.color)}`, 'data-key': slot.key, 'data-gid': g.id },
    h('div', { class: 'cb-line1 cb-ghead' },
      h('button', { class: 'cb-gtoggle', type: 'button', 'aria-expanded': String(!folded), 'aria-label': `${folded ? 'Show' : 'Fold away'} the group ${g.name}`, title: folded ? 'Show the group' : 'Fold the group away', text: folded ? '▸' : '▾', onclick: () => toggleFold(g.id) }),
      cur ? h('span', { class: 'cb-mark', text: '▶' }) : null,
      h('button', { class: 'cb-name linklike', type: 'button', title: 'Rename the group', text: g.name, onclick: () => { const n = prompt('Name this group', g.name); if (n?.trim()) saveCombat(CD.renameGroup(S.combat, g.id, n)); } }),
      h('small', { class: 'cb-count', text: `${slot.members.length} together` }),
      initBox(slot), rollBtn(slot),
      h('button', { class: 'cb-dot', type: 'button', title: 'Colour of the group', 'aria-label': `Colour of ${g.name}`, onclick: () => { CB.picker = CB.picker === slot.key ? null : slot.key; renderCombat(); } }),
      h('button', { class: 'linklike', type: 'button', text: 'ungroup', title: 'Break the group up; each keeps its initiative', onclick: () => saveCombat(CD.ungroup(S.combat, g.id)) })),
    CB.picker === slot.key ? swatches(g.color, (c) => { CB.picker = null; saveCombat(CD.recolorGroup(S.combat, g.id, c)); }) : null,
    folded ? h('div', { class: 'cb-gsum', text: groupSummary(slot) }) : null,
    ...(folded ? [] : slot.members.map((x) => memberRow(x, { inGroup: true }))));
}

// An initiative is typed in and then set on purpose, with Enter or the tick beside it, so a slip or a click elsewhere never moves anyone
// in the order. What has been typed but not set is kept (and shown) until it is set or Escape is pressed.
const initBox = (slot) => {
  const key = slot.key, typed = CB.pendingInit.get(key), name = slotName(slot);
  const inp = h('input', { type: 'number', class: `cb-init${typed !== undefined ? ' pending' : ''}`, step: 1, value: typed !== undefined ? typed : (slot.init ?? ''), placeholder: '—',
    title: 'Initiative: type it, then press Enter or the tick to set it', 'aria-label': `Initiative for ${name}` });
  const ok = h('button', { class: 'cb-initok', type: 'button', text: '✓', title: 'Set it (or press Enter)', 'aria-label': `Set the initiative for ${name}`, hidden: typed === undefined });
  const same = () => inp.value.trim() === String(slot.init ?? '');
  const show = () => { const pending = CB.pendingInit.has(key); ok.hidden = !pending; inp.classList.toggle('pending', pending); };
  const set = () => { if (!CB.pendingInit.has(key)) return; const v = inp.value; CB.pendingInit.delete(key); saveCombat(CD.setInit(S.combat, key, v)); };
  inp.addEventListener('input', () => { if (same()) CB.pendingInit.delete(key); else CB.pendingInit.set(key, inp.value); show(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); set(); }
    else if (e.key === 'Escape' && CB.pendingInit.has(key)) { e.preventDefault(); e.stopPropagation(); CB.pendingInit.delete(key); inp.value = slot.init ?? ''; show(); }
  });
  ok.addEventListener('click', set);
  return h('span', { class: 'cb-initbox' }, inp, ok);
};
// Roll one place in the order again: a d20 plus the bonus. (Players roll their own dice: their number is typed in.)
const rollBtn = (slot) => (slot.members.some((x) => x.kind === 'player') ? null
  : h('button', { class: 'cb-roll', type: 'button', title: `Roll initiative (d20 ${CD.modText(slot.mod ?? 0)})`, 'aria-label': `Roll initiative for ${slotName(slot)}`, text: '🎲',
    onclick: () => { const roll = CD.d20(), mod = slot.mod ?? 0; saveCombat(CD.setInit(S.combat, slot.key, roll + mod), [{ name: slotName(slot), roll, mod, total: roll + mod }]); } }));
const swatches = (current, pick) => h('div', { class: 'cb-swatches', role: 'group', 'aria-label': 'Colours' },
  ...CD.COLORS.map((c) => h('button', { class: `cb-sw${c.id === current ? ' on' : ''}`, type: 'button', style: `--c:${c.hex}`, title: c.name, 'aria-label': c.name, onclick: () => pick(c.id) })));

// Reaction, and the conditions on this combatant.
function condsLine(x) {
  const react = h('button', { class: `cb-react${x.react ? ' used' : ''}`, type: 'button', 'aria-pressed': String(x.react), text: x.react ? 'Reaction used' : 'Reaction ready',
    title: x.react ? 'The reaction is used. It comes back at the start of their turn (click to ready it now).' : 'Click when the reaction is used. It comes back at the start of their turn.',
    onclick: () => saveCombat(CD.setReaction(S.combat, x.id, !x.react)) });
  const chips = x.conds.map((c) => h('button', { class: `cb-cond${/^concentrat/i.test(c.name) ? ' conc' : ''}`, type: 'button', 'aria-label': `Take ${c.name} off ${x.name}`,
    title: `${c.note ? c.note + '. ' : ''}${c.rounds != null ? `${c.rounds} round${c.rounds === 1 ? '' : 's'} left. ` : ''}Click to take it off.`,
    text: `${c.name}${c.rounds != null ? ` · ${c.rounds}` : ''}`, onclick: () => saveCombat(CD.removeCondition(S.combat, x.id, c.name)) }));
  const add = h('button', { class: 'linklike cb-addcond', type: 'button', text: '+ condition', onclick: () => { CB.cond = CB.cond === x.id ? null : x.id; renderCombat(); } });
  return h('div', { class: 'cb-conds' }, react, ...chips, add);
}
function condForm(x) {
  const pick = h('select', { id: 'cbCondPick', 'aria-label': 'Condition' }, ...CD.CONDITIONS.map((c) => h('option', { value: c, text: c })), h('option', { value: '', text: 'Something else…' }));
  const custom = h('input', { type: 'text', id: 'cbCondCustom', maxlength: 40, placeholder: 'Name', hidden: true, 'aria-label': 'Name of the condition' });
  pick.addEventListener('change', () => { custom.hidden = pick.value !== ''; if (!custom.hidden) custom.focus(); });
  const rounds = h('input', { type: 'number', id: 'cbCondRounds', min: 1, max: 999, placeholder: 'rounds', title: 'How many rounds it lasts (blank: until taken off)', 'aria-label': 'Rounds it lasts' });
  const note = h('input', { type: 'text', id: 'cbCondNote', maxlength: 80, placeholder: 'note (optional)', 'aria-label': 'A note' });
  const add = () => {
    const name = pick.value || custom.value.trim();
    if (!name) { toast('Name the condition.'); return; }
    CB.cond = null;
    saveCombat(CD.addCondition(S.combat, x.id, name, rounds.value, note.value));
  };
  for (const el of [rounds, note, custom]) el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  return h('div', { class: 'cb-form cb-condform' }, pick, custom, rounds, note,
    h('button', { class: 'btn small', id: 'cbCondAdd', type: 'button', text: 'Add', onclick: add }),
    h('button', { class: 'linklike', type: 'button', text: 'cancel', onclick: () => { CB.cond = null; renderCombat(); } }),
    h('small', { text: 'With rounds, it counts down at the end of their turn and clears itself.' }));
}

// Concentration: a check is asked for when damage is taken, and is answered here.
function concLine(x) {
  const c = CD.concentrating(x);
  if (!c) return null;
  if (c.check) return h('div', { class: 'cb-concheck', 'data-conc': x.name },
    h('span', { class: 'cb-conctext', text: `Concentration check: DC ${c.check} Constitution save.` }),
    h('button', { class: 'btn small cb-kept', type: 'button', text: 'Kept it', onclick: () => saveCombat(CD.resolveConcentration(S.combat, x.id, true)) }),
    h('button', { class: 'btn small ghost cb-lost', type: 'button', text: 'Lost it', title: 'The spell ends', onclick: () => saveCombat(CD.resolveConcentration(S.combat, x.id, false)) }));
  const dmg = h('input', { type: 'number', min: 1, class: 'cb-concdmg', placeholder: 'damage', 'aria-label': `Damage taken by ${x.name}, for a concentration check` });
  const go = () => { const n = Math.floor(Number(dmg.value)); if (n > 0) saveCombat(CD.concentrationCheck(S.combat, x.id, n)); };
  dmg.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  return h('div', { class: 'cb-concask' }, h('small', { text: 'Concentrating. Hit for:' }), dmg,
    h('button', { class: 'cb-use-btn cb-concgo', type: 'button', text: 'check', title: 'The save needed for this much damage', onclick: go }));
}

// Death saves: three successes, three failures.
function savesLine(x) {
  const pip = (kind, i) => h('button', { class: `cb-pip ${kind}${x.saves[kind] >= i ? ' on' : ''}`, type: 'button', 'aria-pressed': String(x.saves[kind] >= i),
    title: kind === 'ok' ? 'A success' : 'A failure', 'aria-label': `${kind === 'ok' ? 'Success' : 'Failure'} ${i} for ${x.name}`,
    onclick: () => saveCombat(CD.setSaves(S.combat, x.id, { [kind]: x.saves[kind] === i ? i - 1 : i })) });
  return h('div', { class: 'cb-saves' },
    h('span', { class: 'cb-lbl', text: 'Death saves' }),
    h('span', { class: 'cb-pips ok', title: 'Successes' }, ...[1, 2, 3].map((i) => pip('ok', i))),
    h('span', { class: 'cb-pips bad', title: 'Failures' }, ...[1, 2, 3].map((i) => pip('bad', i))),
    x.saves.ok || x.saves.bad ? h('button', { class: 'linklike', type: 'button', text: 'clear', onclick: () => saveCombat(CD.setSaves(S.combat, x.id, { ok: 0, bad: 0 })) }) : null,
    x.kind !== 'player' ? h('button', { class: 'linklike', type: 'button', text: 'turn off', onclick: () => saveCombat(CD.setSaves(S.combat, x.id, { on: false, ok: 0, bad: 0 })) }) : null);
}

// Abilities with limited uses: legendary actions, "3/Day", and anything that recharges.
function usesLine(x) {
  if (!x.uses.length) return null;
  return h('div', { class: 'cb-uses' }, ...x.uses.map((u) => {
    const left = u.max - u.used, rc = `${u.recharge}${u.recharge < 6 ? '–6' : ''}`;
    return h('div', { class: `cb-use${left === 0 ? ' out' : ''}`, 'data-use': u.name },
      h('span', { class: 'cb-use-name', text: u.name }),
      h('span', { class: 'cb-use-n', text: u.recharge ? (u.used ? 'spent' : 'ready') : `${left}/${u.max}` }),
      h('button', { class: 'cb-use-btn', type: 'button', title: `Use ${u.name}`, 'aria-label': `Use ${u.name} (${x.name})`, disabled: left === 0, text: 'use', onclick: () => saveCombat(CD.spendUse(S.combat, x.id, u.id, 1)) }),
      h('button', { class: 'cb-use-btn', type: 'button', title: 'Give one back', 'aria-label': `Give one ${u.name} back (${x.name})`, disabled: u.used === 0, text: '+', onclick: () => saveCombat(CD.spendUse(S.combat, x.id, u.id, -1)) }),
      u.recharge && u.used ? h('button', { class: 'cb-use-btn roll', type: 'button', title: `Roll a d6: it is back on ${rc}`, 'aria-label': `Roll to recharge ${u.name} (${x.name})`, text: '🎲',
        onclick: () => { const r = CD.rechargeUse(S.combat, x.id, u.id); saveCombat(r.state); toast(`Rolled ${r.roll}: ${u.name} ${r.back ? 'is ready again.' : `is still spent (needs ${u.recharge}).`}`); } }) : null,
      u.reset === 'turn' ? h('small', { class: 'cb-use-note', text: 'back each turn' }) : u.recharge ? h('small', { class: 'cb-use-note', text: `recharge ${rc}` }) : null,
      h('button', { class: 'linklike cb-use-x', type: 'button', text: '×', title: `Take ${u.name} off the list`, 'aria-label': `Remove ${u.name} (${x.name})`, onclick: () => saveCombat(CD.removeUse(S.combat, x.id, u.id)) }));
  }));
}
function useForm(x) {
  const name = h('input', { type: 'text', id: 'cbUseName', maxlength: 60, placeholder: 'e.g. Legendary actions', 'aria-label': 'Name of the ability' });
  const max = h('input', { type: 'number', id: 'cbUseMax', min: 1, max: 99, value: 1, title: 'How many uses', 'aria-label': 'How many uses' });
  const rc = h('select', { id: 'cbUseRecharge', 'aria-label': 'Recharge' }, h('option', { value: '', text: 'no recharge roll' }), ...[6, 5, 4, 3, 2].map((n) => h('option', { value: n, text: `recharge ${n}${n < 6 ? '–6' : ''}` })));
  const turn = h('input', { type: 'checkbox', id: 'cbUseTurn' });
  const add = () => {
    if (!name.value.trim()) { toast('Name the ability.'); return; }
    CB.useForm = null;
    saveCombat(CD.addUse(S.combat, x.id, { name: name.value, max: Number(max.value) || 1, recharge: rc.value ? Number(rc.value) : null, reset: turn.checked ? 'turn' : '' }));
  };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  return h('div', { class: 'cb-form cb-useform' }, name, max, rc, h('label', { class: 'cb-grp' }, turn, ' back each turn'),
    h('button', { class: 'btn small', id: 'cbUseAdd', type: 'button', text: 'Add', onclick: add }),
    h('button', { class: 'linklike', type: 'button', text: 'cancel', onclick: () => { CB.useForm = null; renderCombat(); } }));
}

function memberRow(x, { slot, inGroup, cur } = {}) {
  const hex = CD.colorHex(x.color), down = CD.isDown(x), ko = x.kind === 'player' && CD.isOut(x), open = CB.expanded.has(x.id), detail = x.attacks || x.text, fight = S.combat, dy = CD.dying(x);
  const dmg = h('input', { type: 'number', min: 0, class: 'cb-dmg', placeholder: 'amount', 'aria-label': `Damage or healing for ${x.name}` });
  const apply = (sign) => {
    const n = Math.abs(Math.floor(Number(dmg.value)));
    if (!n) return;
    const next = CD.hit(S.combat, x.id, sign * n);
    saveCombat(next);
    if (sign < 0 && CD.concentrating(x)) {
      const after = next.combatants.find((c) => c.id === x.id), cc = after && CD.concentrating(after);
      toast(cc?.check ? `${x.name} is concentrating: DC ${cc.check} Constitution save.` : `${x.name} loses concentration.`);
    }
  };
  dmg.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(-1); } });
  const hp = h('input', { type: 'number', min: 0, class: 'cb-hp', value: x.hp ?? '', title: 'Hit points now', 'aria-label': `Hit points of ${x.name}` });
  hp.addEventListener('change', () => saveCombat(CD.setHp(S.combat, x.id, hp.value)));
  const max = h('input', { type: 'number', min: 1, class: 'cb-hp cb-hpmax', value: x.max ?? '', title: 'Most hit points', 'aria-label': `Most hit points of ${x.name}` });
  max.addEventListener('change', () => saveCombat(CD.setHp(S.combat, x.id, undefined, max.value)));
  const temp = h('input', { type: 'number', min: 0, class: 'cb-hp cb-temp', value: x.temp || '', placeholder: 'temp', title: 'Temporary hit points: damage comes off these first', 'aria-label': `Temporary hit points of ${x.name}` });
  temp.addEventListener('change', () => saveCombat(CD.setTemp(S.combat, x.id, temp.value)));
  const pick = h('input', { type: 'checkbox', class: 'cb-pick', checked: CB.sel.has(x.id), 'aria-label': `Pick ${x.name} to group`,
    onchange: (e) => { if (e.target.checked) CB.sel.add(x.id); else CB.sel.delete(x.id); renderCombat(); } });
  return h('div', { class: `cb-row${cur ? ' current' : ''}${down ? ' down' : ''}${ko ? ' ko' : ''}${x.kind === 'player' ? ' player' : ''}${x.kind === 'ally' ? ' ally' : ''}${inGroup ? ' ingroup' : ''}${dy === 'dead' ? ' down' : ''}`, style: `--c:${hex}`, 'data-id': x.id },
    h('div', { class: 'cb-line1' },
      inGroup ? null : pick,
      cur && !inGroup ? h('span', { class: 'cb-mark', text: '▶' }) : null,
      h('button', { class: 'cb-name linklike cb-renamable', type: 'button', title: 'Click to give it a name of its own', text: x.name, onclick: () => { const n = prompt('Name', x.name); if (n?.trim()) saveCombat(CD.renameCombatant(S.combat, x.id, n)); } }),
      x.kind === 'player' ? h('span', { class: 'cb-chip pc', text: 'Player' }) : null,
      x.kind === 'ally' ? h('span', { class: 'cb-chip ally', title: 'Fights on the players’ side. You run it.', text: 'Ally' }) : null,
      down || ko ? h('span', { class: 'cb-chip down', text: 'Down' }) : null,
      dy ? h('span', { class: `cb-chip ${dy === 'dead' ? 'down' : dy === 'stable' ? 'ok' : 'dying'}`, text: dy === 'dead' ? 'Dead' : dy === 'stable' ? 'Stable' : 'Dying' }) : null,
      fight.share && x.hidden ? h('span', { class: 'cb-chip hid', title: 'The players cannot see this one', text: 'Hidden' }) : null,
      h('button', { class: 'cb-chip ac', type: 'button', title: 'Armor Class (click to change)', text: x.ac == null ? 'AC —' : `AC ${x.ac}`,
        onclick: () => { const v = prompt(`Armor Class of ${x.name}`, x.ac ?? ''); if (v !== null) saveCombat(CD.setAc(S.combat, x.id, v)); } }),
      inGroup ? null : initBox(slot), inGroup ? null : rollBtn(slot)),
    h('div', { class: 'cb-line2' },
      h('span', { class: 'cb-lbl', text: 'HP' }), hp, h('span', { class: 'cb-sl', text: '/' }), max, temp,
      ...(x.kind === 'player' && x.hp == null
        ? [h('small', { class: 'cb-hphint', text: 'Give their most hit points to keep track of damage.' })]
        : [dmg,
          h('button', { class: 'cb-hit', type: 'button', title: 'Damage', 'aria-label': `Damage ${x.name}`, text: '−', onclick: () => apply(-1) }),
          h('button', { class: 'cb-heal', type: 'button', title: 'Heal', 'aria-label': `Heal ${x.name}`, text: '+', onclick: () => apply(1) })])),
    condsLine(x),
    concLine(x),
    x.saves.on ? savesLine(x) : null,
    usesLine(x),
    h('div', { class: 'cb-line3' },
      detail ? h('button', { class: 'linklike', type: 'button', text: open ? '▾ attacks and notes' : '▸ attacks and notes', onclick: () => { if (open) CB.expanded.delete(x.id); else CB.expanded.add(x.id); renderCombat(); } }) : null,
      h('button', { class: 'cb-dot', type: 'button', title: 'Colour', 'aria-label': `Colour of ${x.name}`, onclick: () => { CB.picker = CB.picker === x.id ? null : x.id; renderCombat(); } }),
      x.kind !== 'player' && !x.saves.on ? h('button', { class: 'linklike cb-dsave', type: 'button', text: 'death saves', title: 'Keep death saves for this one', onclick: () => saveCombat(CD.setSaves(S.combat, x.id, { on: true })) }) : null,
      h('button', { class: 'linklike cb-adduse', type: 'button', text: '+ ability', title: 'Legendary actions, uses per day, or something that recharges', onclick: () => { CB.useForm = CB.useForm === x.id ? null : x.id; renderCombat(); } }),
      fight.share ? h('button', { class: 'linklike cb-vis', type: 'button', text: x.hidden ? 'show to players' : 'hide from players', title: x.hidden ? 'Put them back on the players’ turn order' : 'Keep them off the players’ turn order', onclick: () => saveCombat(CD.setHidden(S.combat, x.id, !x.hidden)) }) : null,
      inGroup ? h('button', { class: 'linklike', type: 'button', text: 'leave group', onclick: () => saveCombat(CD.removeFromGroup(S.combat, x.id)) }) : null,
      h('button', { class: 'linklike cb-del', type: 'button', text: 'remove', title: 'Take them out of the fight', onclick: () => saveCombat(CD.removeCombatant(S.combat, x.id)) })),
    CB.picker === x.id ? swatches(x.color, (c) => { CB.picker = null; saveCombat(CD.recolorCombatant(S.combat, x.id, c)); }) : null,
    CB.cond === x.id ? condForm(x) : null,
    CB.useForm === x.id ? useForm(x) : null,
    open && detail ? h('div', { class: 'cb-detail' },
      x.attacks ? h('div', {}, h('b', { text: 'Attacks' }), h('pre', { text: x.attacks })) : null,
      x.text ? h('div', {}, h('b', { text: 'Notes' }), h('pre', { text: x.text })) : null) : null);
}

// Your own enemies and the starter monsters, with one search for both. manage adds edit and delete to your own.
function enemyBrowser({ manage, onAdd } = {}) {
  const mine = h('div', { class: 'cb-libs', id: 'cbMine' }), starters = h('div', { class: 'cb-libs', id: 'cbStarters' });
  const note = (text) => h('p', { class: 'muted', text });
  const fill = () => {
    const q = CB.query.trim().toLowerCase();
    const own = S.enemies.filter((e) => !q || e.name.toLowerCase().includes(q));
    mine.replaceChildren(...(own.length ? own.map((e) => libraryRow(e, { manage, onAdd })) : [note(S.enemies.length ? 'None of yours has that name.' : 'Your own list is empty. Make a creature, paste in a stat block, or copy a starter monster from below.')]));
    const found = BD.findMonsters(CB.query);
    starters.replaceChildren(...(found.length ? found.map((m) => libraryRow(m, { starter: true, onAdd })) : [note('No starter monster has that name.')]));
  };
  const search = h('input', { type: 'search', id: 'cbSearch', class: 'cb-search', placeholder: 'Find a creature…', value: CB.query, 'aria-label': 'Find a creature' });
  search.addEventListener('input', () => { CB.query = search.value; fill(); });
  const details = h('details', { class: 'cb-starter', id: 'cbStarter', open: CB.starterOpen ?? !S.enemies.length },
    h('summary', { text: `Starter monsters (${BD.BESTIARY.length}), weakest first` }), starters, h('p', { class: 'cb-srd', text: BD.SRD_NOTICE }));
  details.addEventListener('toggle', () => { CB.starterOpen = details.open; });
  const mineBox = h('details', { class: 'cb-starter cb-mine', id: 'cbMineBox', open: CB.mineOpen },
    h('summary', { text: `Your creatures (${S.enemies.length})` }), mine);
  mineBox.addEventListener('toggle', () => { CB.mineOpen = mineBox.open; lsSet('atlas-combat-mine-open', mineBox.open ? '1' : '0'); });
  fill();
  return [search, mineBox, details];
}

// Put a starter monster on your own list, to change however you like.
async function copyStarter(m) {
  if (S.enemies.some((e) => e.name.toLowerCase() === m.name.toLowerCase())) { toast(`${m.name} is already on your list.`); return; }
  const clean = CD.enemyFrom(m);
  if (clean.error) { toast(clean.error); return; }
  try { await S.store.saveEnemy(clean); toast(`${m.name} is on your list. You can change anything about it.`); } catch (e) { toast('Could not save: ' + e.message); }
}

// A line of the enemy list, with how many to add (and whether they share one initiative as a group).
function libraryRow(e, { manage, starter, onAdd } = {}) {
  const count = h('input', { type: 'number', class: 'cb-num', min: 1, max: 40, value: 1, title: 'How many', 'aria-label': `How many ${e.name}` });
  const grp = h('input', { type: 'checkbox', class: 'cb-grp-in', 'aria-label': `Add the ${e.name} as one group` });
  const add = () => {
    const n = Math.max(1, Math.min(40, parseInt(count.value, 10) || 1));
    if (onAdd) { onAdd(e, n, grp.checked); return; }
    const r = CD.addEnemies(S.combat, e, n, { asGroup: grp.checked, rollHp: CB.rollHp });
    saveCombat(r.state, []);
    if (CB.rollHp && e.hpDice) toast(`Hit points rolled: ${r.ids.map((id) => r.state.combatants.find((c) => c.id === id)?.hp).join(', ')}.`);
  };
  const stats = [e.cr !== undefined && e.cr !== '' ? `CR ${e.cr}` : '', e.ac != null ? `AC ${e.ac}` : '', e.hp != null ? `HP ${e.hp}` : '', e.mod ? `Init ${CD.modText(e.mod)}` : ''].filter(Boolean).join(' · ');
  return h('div', { class: `cb-lib${starter ? ' starter' : ''}`, style: `--c:${CD.colorHex(e.color)}`, 'data-id': e.id },
    h('div', { class: 'cb-lib-main' }, h('b', { class: 'cb-name', text: e.name }), h('small', { text: stats })),
    onAdd ? h('div', { class: 'cb-lib-add' }, count,
      h('label', { class: 'cb-grp', title: 'They share one initiative and one turn' }, grp, ' group'),
      h('button', { class: 'btn small cb-add-btn', type: 'button', text: CB.addSide === 'ally' ? 'Add ally' : 'Add', onclick: add })) : null,
    starter ? h('div', { class: 'cb-lib-manage' }, h('small', { class: 'cb-kind', text: e.type }),
      h('button', { class: 'linklike cb-copy', type: 'button', text: 'copy to my list', title: 'Keep it on your own list, to change however you like', onclick: () => copyStarter(e) })) : null,
    manage ? h('div', { class: 'cb-lib-manage' },
      h('button', { class: 'linklike', type: 'button', text: 'edit', onclick: () => { CB.tab = 'enemy'; CB.edit = e.id; renderCombat(); } }),
      h('button', { class: 'linklike cb-del', type: 'button', text: 'delete', onclick: async () => {
        if (!confirm(`Delete ${e.name} from your list? Ones already in the fight stay.`)) return;
        await S.store.deleteEnemy(e.id).catch((err) => toast(err.message));
      } })) : null);
}

// ── the enemy list ──────────────────────────────────────────────────
function libraryView() {
  return h('div', { class: 'cb-library' },
    h('div', { class: 'row' }, h('button', { class: 'btn small', id: 'enNew', type: 'button', text: '+ New creature', onclick: () => { CB.tab = 'enemy'; CB.edit = 'new'; renderCombat(); } })),
    ...enemyBrowser({ manage: true }));
}

function enemyEditView() {
  const isNew = CB.edit === 'new', e = isNew ? {} : S.enemies.find((x) => x.id === CB.edit);
  if (!isNew && !e) { CB.tab = 'library'; return libraryView(); }
  let color = e.color || 'grey';
  const f = {
    paste: h('textarea', { id: 'enPaste', rows: 4, placeholder: 'Paste a stat block here (from D&D Beyond, a PDF, or your notes) and press the button.' }),
    name: h('input', { type: 'text', id: 'enName', maxlength: 80, value: e.name || '' }),
    ac: h('input', { type: 'number', id: 'enAc', min: 0, max: 40, value: e.ac ?? '' }),
    hp: h('input', { type: 'number', id: 'enHp', min: 1, max: 9999, value: e.hp ?? '' }),
    mod: h('input', { type: 'number', id: 'enMod', min: -10, max: 30, value: e.mod || '' , placeholder: '0' }),
    cr: h('input', { type: 'text', id: 'enCr', maxlength: 4, value: e.cr || '', placeholder: 'e.g. 1/4' }),
    dice: h('input', { type: 'text', id: 'enDice', maxlength: 12, value: e.hpDice || '', placeholder: 'e.g. 2d6+2' }),
    attacks: h('textarea', { id: 'enAttacks', rows: 5, placeholder: 'Scimitar. +4 to hit, 5 ft., 5 (1d6 + 2) slashing.' }),
    text: h('textarea', { id: 'enText', rows: 6, placeholder: 'Traits, tactics, anything you want in front of you.' }),
  };
  f.attacks.value = e.attacks || ''; f.text.value = e.text || '';
  const sw = h('div', { class: 'cb-swatches' });
  const drawSw = () => sw.replaceChildren(...CD.COLORS.map((c) => h('button', { class: `cb-sw${c.id === color ? ' on' : ''}`, type: 'button', style: `--c:${c.hex}`, title: c.name, 'aria-label': c.name, onclick: () => { color = c.id; drawSw(); } })));
  drawSw();
  const fillFromText = () => {
    const p = CD.parseStatBlock(f.paste.value);
    const got = [];
    if (p.name) { f.name.value = p.name; got.push('name'); }
    if (p.ac != null) { f.ac.value = p.ac; got.push('AC'); }
    if (p.hp != null) { f.hp.value = p.hp; got.push('HP'); }
    if (p.hpDice) { f.dice.value = p.hpDice; got.push('hit dice'); }
    if (p.cr) { f.cr.value = p.cr; got.push('challenge rating'); }
    if (p.mod != null) { f.mod.value = p.mod || ''; got.push('initiative bonus'); }
    if (p.attacks) { f.attacks.value = p.attacks; got.push('attacks'); }
    if (p.text) { f.text.value = p.text; got.push('notes'); }
    toast(got.length ? `Filled in: ${got.join(', ')}. Check them over.` : 'I could not find anything to fill in. You can type it in yourself.');
  };
  const save = async () => {
    const clean = CD.enemyFrom({ name: f.name.value, ac: f.ac.value, hp: f.hp.value, mod: f.mod.value, cr: f.cr.value, hpDice: f.dice.value, color, attacks: f.attacks.value, text: f.text.value });
    if (clean.error) { toast(clean.error); return; }
    try { await S.store.saveEnemy(clean, isNew ? undefined : e.id); CB.tab = 'library'; CB.edit = null; renderCombat(); toast(`${clean.name} is on your list.`); }
    catch (err) { toast('Could not save: ' + err.message); }
  };
  return h('form', { class: 'editor cb-edit', onsubmit: (ev) => { ev.preventDefault(); save(); } },
    h('h2', { class: 'codex-title', text: isNew ? 'New creature' : 'Edit creature' }),
    field('Paste a stat block (optional)', f.paste, 'It fills in what it can find. You can fix anything after.'),
    h('button', { class: 'btn small ghost', id: 'enFill', type: 'button', text: 'Fill in from the text', onclick: fillFromText }),
    field('Name', f.name),
    h('div', { class: 'row gen-pickers' }, field('Armor Class', f.ac), field('Hit points', f.hp), field('Initiative bonus', f.mod)),
    h('div', { class: 'row gen-pickers' }, field('Challenge rating', f.cr, 'For the XP and the difficulty.'), field('Hit dice', f.dice, 'To roll hit points.')),
    field('Colour', sw),
    field('Attacks', f.attacks),
    field('Text', f.text, 'Legendary actions, “(3/Day)” and “(Recharge 5–6)” are picked up and tracked for you.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', id: 'enSave', type: 'submit', text: 'Save' }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => { CB.tab = 'library'; CB.edit = null; renderCombat(); } })));
}

// ── loot on a prepared fight ────────────────────────────────────────
// Loot is made while preparing a fight (rolled with the same generator as the Loot tab, built by hand, or both) and kept with it. When the
// fight is over the Fight tab offers it, and one press puts it in the party's Loot or in the characters' backpacks, without leaving the
// tracker. Nothing reaches the players until then, and magic items go out unidentified, as everywhere else.
const lootBlank = () => ({ coins: { cp: 0, sp: 0, gp: 0, pp: 0 }, lines: [], seed: '', given: null });
const lootOptsNow = () => (CB.lootOpts ||= { level: S.combat.level || Number(lsGet('atlas-loot-level')) || 3, mode: 'individual', setting: 'lair', homebrewMode: 'mix' });
const lootKindLabel = { gem: 'gem', art: 'art', gear: 'item', hook: 'story hook', magic: 'magic' };

// The editor in the Prep tab: how it is rolled, the coins, and every line (change, reroll or take out), saved as each change is made.
function lootEditor(enc, cur) {
  if (CB.lootFor !== enc.id) { CB.lootFor = enc.id; CB.lootOpts = enc.loot ? { ...enc.loot.opts } : null; }
  const o = lootOptsNow(), pile = () => cur().loot || lootBlank(), p = enc.loot || lootBlank();
  const write = (change) => savePrep(CD.encounterSetLoot(cur(), { ...pile(), opts: { ...lootOptsNow() }, ...change, given: null }), enc.id);
  const optsOf = () => ({ ...lootOptsNow(), homebrew: S.magicItems });
  const level = h('input', { type: 'number', id: 'lvLevel', min: 1, max: 20, value: o.level, 'aria-label': 'Party level for the loot',
    onchange: (e) => { o.level = Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)); lsSet('atlas-loot-level', String(o.level)); e.target.value = o.level; } });
  const mode = h('select', { id: 'lvMode', 'aria-label': 'How much loot', onchange: (e) => { o.mode = e.target.value; } },
    Object.entries(MODES).map(([k, v]) => h('option', { value: k, selected: k === o.mode, text: v })));
  const setting = h('select', { id: 'lvSetting', 'aria-label': 'Where it is found', onchange: (e) => { o.setting = e.target.value; } },
    Object.entries(SETTINGS).map(([k, v]) => h('option', { value: k, selected: k === o.setting, text: v.label })));
  const hb = S.magicItems.length ? h('select', { id: 'lvHb', 'aria-label': 'Homebrew magic items', onchange: (e) => { o.homebrewMode = e.target.value; } },
    [['mix', 'Mix in my homebrew'], ['prefer', 'Prefer my homebrew'], ['only', 'Only my homebrew']].map(([k, v]) => h('option', { value: k, selected: k === o.homebrewMode, text: v }))) : null;
  const roll = () => {
    if (!CD.lootEmpty(enc.loot) && !confirm('Roll new loot in place of what is here? Any changes you made to it are lost.')) return;
    const g = generateLoot(optsOf());
    write({ coins: g.coins, lines: g.lines, seed: g.seed });
  };
  const coins = COIN_KEYS.map((k) => h('label', { class: 'coin-input' },
    h('input', { type: 'number', id: `lvCoin-${k}`, min: 0, value: p.coins[k] || 0, 'aria-label': `${k} in the loot`,
      onchange: (e) => write({ coins: { ...pile().coins, [k]: Math.max(0, parseInt(e.target.value, 10) || 0) } }) }), ` ${k}`));
  const setLine = (i, change) => write({ lines: pile().lines.map((l, k) => (k === i ? { ...l, ...change } : l)) });
  const list = h('ol', { class: 'gen-lines', id: 'lvLines' }, p.lines.map((l, i) => h('li', { class: `gen-line ${l.kind}`, 'data-i': String(i) },
    h('span', { class: `grade ${l.kind === 'magic' ? 'rare' : l.kind === 'hook' ? 'house' : 'fine'}`, text: lootKindLabel[l.kind] || l.kind }),
    h('input', { type: 'number', class: 'gl-qty', min: 1, value: l.qty || 1, title: 'How many', 'aria-label': 'How many', onchange: (e) => setLine(i, { qty: Math.max(1, parseInt(e.target.value, 10) || 1) }) }),
    h('div', { class: 'gl-main' },
      l.kind === 'magic' && l.magic
        ? h('div', {}, h('strong', { text: l.magic.name }), ` (${l.magic.rarity}${l.magic.homebrewId ? ', homebrew' : ''}, ${formatPrice(l.magic.value || 0)})`,
          h('small', { text: `Players will see: “${l.magic.label}. ${l.magic.unidentified}”` }))
        : h('input', { type: 'text', class: 'lv-name', value: l.name, maxlength: 120, placeholder: 'What is it?', 'aria-label': 'What it is', onchange: (e) => setLine(i, { name: e.target.value }) }),
      l.kind === 'gem' || l.kind === 'art' ? h('small', { text: `${formatPrice(l.value || 0)} each` }) : null),
    h('button', { class: 'linklike', type: 'button', text: '↻', title: 'Reroll this line', onclick: () => write({ lines: pile().lines.map((x, k) => (k === i ? { ...rerollLine(x, optsOf()), id: x.id } : x)) }) }),
    h('button', { class: 'linklike lv-del', type: 'button', text: '×', title: 'Take it out', onclick: () => write({ lines: pile().lines.filter((_, k) => k !== i) }) }))));
  const addMagic = h('select', { id: 'lvAddMagic', 'aria-label': 'Add a specific magic item', onchange: (e) => {
    const [src, key] = e.target.value.split(':');
    if (!key) return;
    const m = src === 'hb' ? S.magicItems.find((x) => x.id === key) : SRD_MAGIC.find((x) => x.name === key);
    if (m) write({ lines: [...pile().lines, { id: `add-${Date.now()}`, kind: 'magic', qty: 1, name: m.name, value: Number(m.value) || 0,
      magic: { name: m.name, rarity: m.rarity, type: m.type || 'wondrous', label: m.label || 'A curious item', unidentified: m.unidentified || '', detail: m.detail || '', value: Number(m.value) || 0, homebrewId: src === 'hb' ? m.id : '' } }] });
  } },
  h('option', { value: '', text: '+ Add a specific magic item…' }),
  S.magicItems.length ? h('optgroup', { label: 'My homebrew' }, S.magicItems.map((m) => h('option', { value: `hb:${m.id}`, text: `${m.name} (${m.rarity})` }))) : null,
  h('optgroup', { label: 'SRD' }, SRD_MAGIC.map((m) => h('option', { value: `srd:${m.name}`, text: `${m.name} (${m.rarity})` }))));
  const total = coinValue(p.coins) + p.lines.reduce((n, l) => n + (Number(l.value) || 0) * (l.qty || 1), 0);
  return h('div', { class: 'cb-loot', id: 'pvLoot' },
    h('p', { class: 'muted', text: 'What the party finds when this fight is won. Roll it, build it by hand, or both. It stays hidden until you hand it out from the Fight tab.' }),
    h('div', { class: 'row gen-pickers' }, field('Party level', level), field('How much', mode)),
    h('div', { class: 'row gen-pickers' }, field('Where it’s found', setting), hb ? field('Magic items', hb) : null),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', id: 'lvRoll', type: 'button', text: enc.loot ? '↻ Roll it again' : 'Roll loot', onclick: roll }),
      enc.loot ? h('button', { class: 'linklike', id: 'lvClear', type: 'button', text: 'take the loot away', onclick: () => { if (confirm('Take all the loot off this fight?')) savePrep(CD.encounterClearLoot(cur()), enc.id); } }) : null),
    h('div', { class: 'field' }, h('span', { text: 'Coins' }), h('div', { class: 'row coin-row' }, coins)),
    h('div', { class: 'field' }, h('span', { text: `Items (${p.lines.length})` }), list,
      h('div', { class: 'row' }, h('button', { class: 'btn small ghost', id: 'lvAddLine', type: 'button', text: '+ Add a line',
        onclick: () => write({ lines: [...pile().lines, { id: `add-${Date.now()}`, kind: 'gear', qty: 1, name: '', value: 0 }] }) }), addMagic)),
    CD.lootEmpty(enc.loot) ? null : h('p', { class: 'muted', id: 'lvWorth', text: `Worth about ${formatPrice(total)} (magic items at their listed value).` }),
    enc.loot?.given ? h('p', { class: 'cb-lootgiven', id: 'lvGiven' }, `Handed out on ${new Date(enc.loot.given).toLocaleDateString()}. `,
      h('button', { class: 'linklike', id: 'lvUngive', type: 'button', text: 'mark it as not handed out', onclick: () => savePrep(CD.encounterLootUngiven(cur()), enc.id) })) : null,
    lootHandoutBox(enc));
}

// Handing it out: who gets what, then one press. The same choices as the loot generator: the party's Loot, one character, or each thing to
// someone different, with the coins shared evenly if you like. Everything goes in one all-or-nothing step.
function lootHandoutBox(enc) {
  if (CD.lootEmpty(enc.loot)) return null;
  if (CB.lootOpen !== enc.id) {
    return h('button', { class: 'btn small gold', id: 'cbLootOpen', type: 'button', text: 'Hand out the loot',
      onclick: () => { CB.lootOpen = enc.id; CB.give = { to: '', coinsTo: '', splitAmong: null, lineTo: {} }; renderCombat(); } });
  }
  const g = (CB.give ||= { to: '', coinsTo: '', splitAmong: null, lineTo: {} }), pile = enc.loot, people = S.backpacks.length > 0;
  const lines = CD.lootLines(pile);
  const d = { coins: pile.coins, coinsTo: g.coinsTo, splitAmong: g.splitAmong, lines: lines.map((l) => ({ ...l, to: g.lineTo[l.id] || '' })) };
  const plan = lootPlan(d, g.to);
  const toAll = h('select', { id: 'hoTo', 'aria-label': 'Everything goes to', onchange: (e) => { g.to = e.target.value; renderCombat(); } },
    [h('option', { value: '', text: 'The party’s Loot (shared)' }), ...sortedBackpacks().map((b) => h('option', { value: b.uid, selected: g.to === b.uid, text: `${b.owner || 'A player'}’s backpack` }))]);
  const hasCoins = cpOf(pile.coins) > 0;
  const give = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await dropLoot(lootPlan(d, g.to), enc.name);
      const keys = [...plan.keys()];
      toast(keys.length === 1 && keys[0] ? `Added to ${backpackOf(keys[0]).owner}’s backpack.` : keys.some(Boolean) ? 'Handed out: ' + keys.map((k) => (k ? backpackOf(k).owner : 'the party’s Loot')).join(', ') + '.' : 'Added to the party’s Loot.');
      CB.lootOpen = null; CB.give = null;
      await savePrep(CD.encounterLootGiven(S.encounters.find((x) => x.id === enc.id) || enc), enc.id);
    } catch (err) { toast('Could not give it out: ' + err.message); btn.disabled = false; }
  };
  return h('div', { class: 'cb-handout', id: 'cbHandout' },
    h('strong', { text: `Hand out the loot from “${enc.name}”` }),
    people ? h('div', { class: 'cb-ho-row' }, h('span', { text: 'Everything goes to' }), toAll) : null,
    people && hasCoins ? h('div', { class: 'cb-ho-row' }, h('span', { text: `The coins (${coinText(pile.coins)}) go to` }),
      recipientSelect(g.coinsTo, 'As chosen above', (v) => { g.coinsTo = v; if (v === 'split' && !g.splitAmong) g.splitAmong = S.backpacks.map((b) => b.uid); renderCombat(); },
        [h('option', { value: 'split', selected: g.coinsTo === 'split', text: 'Shared evenly between…' })])) : null,
    people && hasCoins && g.coinsTo === 'split' ? h('div', { class: 'split-who' }, sortedBackpacks().map((b) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: (g.splitAmong || []).includes(b.uid), onchange: (e) => { const set = new Set(g.splitAmong || []); if (e.target.checked) set.add(b.uid); else set.delete(b.uid); g.splitAmong = [...set]; renderCombat(); } }),
      ` ${b.owner || 'A player'}`))) : null,
    people && lines.length ? h('ul', { class: 'cb-ho-lines' }, lines.map((l) => h('li', { class: 'cb-ho-line' },
      h('span', { text: lootLineName(l) }),
      recipientSelect(g.lineTo[l.id] || '', 'As chosen above', (v) => { g.lineTo[l.id] = v; renderCombat(); })))) : null,
    h('div', { class: 'drop-summary', id: 'hoSummary' }, h('strong', { text: 'Who gets what' }),
      plan.size ? h('ul', {}, [...plan].map(([key, share]) => h('li', {}, h('b', { text: key ? backpackOf(key).owner : 'The party’s Loot' }), ': ',
        [cpOf(share.coins) ? coinText(share.coins) : '', ...share.lines.map(lootLineName)].filter(Boolean).join(', ')))) : h('p', { class: 'muted', text: 'Nothing to give out.' })),
    h('div', { class: 'row' },
      h('button', { class: 'btn gold', id: 'cbLootGive', type: 'button', text: plan.size > 1 || [...plan.keys()].some(Boolean) ? 'Give it out now' : 'Give to the party now', disabled: !plan.size, onclick: give }),
      h('button', { class: 'btn small ghost', id: 'cbLootCancel', type: 'button', text: 'Not yet', onclick: () => { CB.lootOpen = null; CB.give = null; renderCombat(); } })));
}

// On the Fight tab: the loot of the fight being run, or the one that has just ended, with the button to hand it out.
function lootBar() {
  const s = S.combat, ref = s.fight || s.over, enc = ref && S.encounters.find((x) => x.id === ref.id);
  if (!enc || CD.lootEmpty(enc.loot)) return null;
  const done = !!enc.loot.given, over = !s.fight, brief = CD.lootBrief(enc.loot);
  return h('div', { class: `cb-lootbar${over ? ' over' : ''}${done ? ' done' : ''}`, id: 'cbLootBar' },
    h('div', { class: 'cb-lootline' },
      h('b', { text: done ? 'The loot is handed out.' : over ? `The fight is over. Loot from “${enc.name}”:` : 'Loot for this fight:' }),
      done ? null : h('span', { id: 'cbLootBrief', text: brief }),
      done ? h('button', { class: 'linklike', id: 'cbLootAgain', type: 'button', text: 'hand it out again', onclick: () => savePrep(CD.encounterLootUngiven(enc), enc.id) }) : null),
    done ? null : lootHandoutBox(enc));
}

// ── preparing fights (the Prep tab) ─────────────────────────────────
// Fights are made and kept here, as many as the session needs: their name, their players and their enemies. The Fight tab only runs
// the one you pick (Run), and Clear empties it again without touching any of these. Every change is kept as it is made.
const prepSorted = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
const prepEnc = () => S.encounters.find((x) => x.id === CB.prep) || null;
const setPrepStatus = (text) => { CB.prepStatus = text; const el = document.getElementById('pvStatus'); if (el) el.textContent = text; };
function savePrep(next, id) {
  S.encounters = prepSorted(S.encounters.map((x) => (x.id === id ? { id, ...next } : x)));
  setPrepStatus('Saving…');
  renderCombat();
  return S.store.saveEncounter({ name: next.name, players: next.players || [], groups: next.groups, items: next.items, loot: next.loot || null }, id)
    .then(() => setPrepStatus('✓ Saved'))
    .catch((e) => { setPrepStatus('Not saved'); toast('Could not save: ' + e.message); });
}
// A new fight starts with the whole party in it (take out whoever is away).
async function newPrep() {
  const n = prompt('Name the new fight', '');
  if (!n || !n.trim()) return;
  const enc = CD.newEncounter(n, playerNames());
  try {
    const id = await S.store.saveEncounter(enc);
    S.encounters = prepSorted([...S.encounters.filter((x) => x.id !== id), { id, ...enc }]);
    CB.prep = id; CB.prepStatus = '✓ Saved'; renderCombat();
  } catch (e) { toast('Could not make it: ' + e.message); }
}
// Put a prepared fight in the Fight tab, in place of whatever is there.
function runPrepared(enc) {
  const s = S.combat, hasEnemies = s.combatants.some((x) => x.kind !== 'player');
  if (hasEnemies && !confirm(s.started ? `A fight is running (round ${s.round}). End it and run “${enc.name}” instead?` : `Replace what is in the Fight tab with “${enc.name}”?`)) return;
  const next = CD.runEncounter(s, enc, { rollHp: CB.rollHp });
  saveCombat(next, []);
  CB.tab = 'fight'; renderCombat();
  const dice = CB.rollHp && next.combatants.some((x) => x.kind !== 'player') && enc.items.some((i) => i.hpDice);
  toast(dice ? `Hit points rolled: ${next.combatants.filter((x) => x.kind !== 'player').map((x) => x.hp).join(', ')}.` : `“${enc.name}” is ready to run.`);
}
const encLine = (enc) => {
  const rows = CD.encounterSummary(enc), xp = CD.encounterXp(enc), pl = enc.players?.length || 0;
  const foes = rows.filter((r) => r.side === 'enemy'), al = rows.filter((r) => r.side === 'ally').reduce((t, r) => t + r.count, 0);
  const body = foes.length ? `${foes.map((r) => (r.count > 1 ? `${r.count} ${r.base}` : r.base)).join(', ')}${xp ? ` · ${xp} XP` : ''}` : 'No enemies yet';
  const loot = CD.lootBrief(enc.loot);
  return `${body} · ${pl} player${pl === 1 ? '' : 's'}${al ? ` · ${al} ${al === 1 ? 'ally' : 'allies'}` : ''}${loot ? ` · loot: ${enc.loot.given ? 'handed out' : loot}` : ''}`;
};
const deletePrep = async (enc) => {
  if (!confirm(`Delete “${enc.name}”? This cannot be undone.`)) return;
  if (CB.prep === enc.id) CB.prep = null;
  S.encounters = S.encounters.filter((x) => x.id !== enc.id);
  renderCombat();
  await S.store.deleteEncounter(enc.id).catch((err) => toast(err.message));
};

function prepView() {
  const enc = prepEnc();
  return enc ? prepBuilder(enc) : prepList();
}

// All the fights, to open or run.
function prepList() {
  const running = S.combat.fight?.id;
  const row = (enc) => h('div', { class: 'cb-lib cb-saved', 'data-id': enc.id, 'data-name': enc.name },
    h('div', { class: 'cb-lib-main' }, h('b', { class: 'cb-name', text: enc.name }), running === enc.id ? h('span', { class: 'cb-chip pc', text: 'In the Fight tab' }) : null, h('small', { text: encLine(enc) })),
    h('div', { class: 'cb-lib-add' },
      h('button', { class: 'btn small cb-open', type: 'button', text: 'Open', title: 'Change its players, allies and enemies', onclick: () => { CB.prep = enc.id; CB.prepStatus = '✓ Saved'; renderCombat(); } }),
      h('button', { class: 'btn small gold cb-run', type: 'button', text: 'Run', title: 'Put it in the Fight tab and run it', onclick: () => runPrepared(enc) })),
    h('div', { class: 'cb-lib-manage' }, h('button', { class: 'linklike cb-del', type: 'button', text: 'delete', onclick: () => deletePrep(enc) })));
  return h('div', { class: 'cb-saved-view cb-prep' },
    h('p', { class: 'muted', text: 'Make the fights for a session here: who is in each, and what they fight. Run one to put it in the Fight tab. Nothing here changes what is in the Fight tab until you press Run.' }),
    h('div', { class: 'row' }, h('button', { class: 'btn small', id: 'pvNew', type: 'button', text: '+ New fight', onclick: newPrep })),
    h('div', { class: 'cb-libs', id: 'svList' }, ...(S.encounters.length ? S.encounters.map(row) : [h('p', { class: 'muted', text: 'No fights yet. Press “+ New fight”.' })])));
}

// One fight, open for building: its players, its enemies with how many, and the lists to add more from.
function prepBuilder(enc) {
  const cur = () => prepEnc() || enc;
  const name = h('input', { type: 'text', id: 'pvName', maxlength: 60, value: enc.name, 'aria-label': 'Name of the fight' });
  name.addEventListener('change', () => { if (name.value.trim()) savePrep(CD.encounterRename(cur(), name.value), enc.id); else name.value = cur().name; });
  const rows = CD.encounterSummary(enc), xp = CD.encounterXp(enc);
  const foes = rows.filter((r) => r.side === 'enemy'), friends = rows.filter((r) => r.side === 'ally');
  const d = CD.encounterDifficulty(enc, { level: S.combat.level, players: enc.players.length });
  const verdict = !foes.length ? null : h('p', { class: 'cb-xp', id: 'pvXp' },
    ...(d ? [h('b', { class: `cb-diff ${d.label.toLowerCase()}`, text: d.label }), ` for ${d.players} level ${d.level} player${d.players === 1 ? '' : 's'}: ${d.xp} XP${d.adjusted !== d.xp ? `, ${d.adjusted} for their numbers` : ''}.`]
      : [xp ? `${xp} XP. ` : 'No challenge ratings to add up. ', S.combat.level ? 'Add players to see how hard it is.' : 'Set the party level (Fight tab, Table options) to see how hard it is.']), friends.length ? ' Allies are not counted.' : '');

  // players
  const taken = new Set(enc.players.map((n) => n.toLowerCase()));
  const missing = playerNames().filter((n) => !taken.has(n.toLowerCase()));
  const addPlayer = (n) => { if (n && n.trim()) savePrep(CD.encounterAddPlayer(cur(), n), enc.id); };
  const chip = (n) => h('span', { class: 'cb-pchip', 'data-name': n }, n,
    h('button', { class: 'cb-pchip-x', type: 'button', title: `Take ${n} out of this fight`, 'aria-label': `Take ${n} out`, text: '×', onclick: () => savePrep(CD.encounterRemovePlayer(cur(), n), enc.id) }));
  const other = h('input', { type: 'text', id: 'pvOtherName', maxlength: 80, placeholder: 'Someone else (a name)', 'aria-label': 'A name to add' });
  other.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addPlayer(other.value); } });
  const players = h('div', { class: 'cb-prepplayers' },
    enc.players.length ? h('div', { class: 'cb-pchips', id: 'pvPlayers' }, ...enc.players.map(chip)) : h('p', { class: 'muted', id: 'pvNoPlayers', text: 'No players in this fight yet. Add them below.' }),
    ...missing.map((n) => {
      const mem = S.combat.sheet.find((e) => e.name.toLowerCase() === n.toLowerCase());
      return h('div', { class: 'cb-addrow' }, h('span', { class: 'cb-addname' }, n,
        mem ? h('small', { class: 'cb-mem', text: ` ${mem.hp ?? mem.max ?? '?'}/${mem.max ?? '?'} HP${mem.ac != null ? `, AC ${mem.ac}` : ''} ` }) : null,
        mem ? h('button', { class: 'linklike cb-forget', type: 'button', text: 'forget', title: 'Forget their hit points and armor', onclick: () => saveCombat(CD.forgetPlayer(S.combat, n)) }) : null),
        h('button', { class: 'btn small cb-add-player', type: 'button', 'aria-label': `Add ${n}`, text: 'Add', onclick: () => addPlayer(n) }));
    }),
    missing.length > 1 ? h('button', { class: 'btn small ghost', id: 'pvAddAll', type: 'button', text: 'Add everyone', onclick: () => savePrep(missing.reduce((t, n) => CD.encounterAddPlayer(t, n), cur()), enc.id) }) : null,
    h('div', { class: 'cb-addrow' }, other, h('button', { class: 'btn small ghost', id: 'pvAddOther', type: 'button', text: 'Add', onclick: () => addPlayer(other.value) })));

  // enemies
  const line = (r) => {
    const key = `${r.side}:${r.base}`;
    const mine = enc.items.map((it, i) => ({ it, i })).filter(({ it }) => it.side === r.side && CD.baseName(it.name) === r.base);
    const row = h('div', { class: `cb-prepline${r.side === 'ally' ? ' ally' : ''}`, 'data-base': r.base, 'data-side': r.side, style: `--c:${CD.colorHex(r.color)}` },
      r.gid ? null : h('button', { class: 'cb-dot pv-dot', type: 'button', title: 'Colour', 'aria-label': `Colour of ${r.base}`, onclick: () => { CB.pvPick = CB.pvPick === key ? null : key; renderCombat(); } }),
      h('b', { class: 'cb-name', text: r.base }), h('span', { class: 'cb-count', text: `× ${r.count}` }), r.group ? h('small', { class: 'cb-grpname', text: `group: ${r.group}` }) : null,
      h('span', { class: 'cb-prepbtns' },
        !r.gid && r.count > 1 ? h('button', { class: 'linklike pv-group', type: 'button', text: 'group them', title: 'One initiative and one turn for all of them', onclick: () => savePrep(CD.encounterGroupBase(cur(), r.base, r.side), enc.id) }) : null,
        h('button', { class: 'linklike pv-rename', type: 'button', text: 'rename', title: 'Give it a name of its own (a captain, a villain with a real name)', 'aria-expanded': String(CB.pvNames === key),
          onclick: () => { CB.pvNames = CB.pvNames === key ? null : key; renderCombat(); } }),
        h('button', { class: 'cb-use-btn pv-less', type: 'button', title: 'One fewer', 'aria-label': `One fewer ${r.base}`, text: '−', onclick: () => savePrep(CD.encounterAdjust(cur(), r.base, -1, r.side), enc.id) }),
        h('button', { class: 'cb-use-btn pv-more', type: 'button', title: 'One more', 'aria-label': `One more ${r.base}`, text: '+', onclick: () => savePrep(CD.encounterAdjust(cur(), r.base, 1, r.side), enc.id) }),
        h('button', { class: 'linklike pv-remove', type: 'button', text: 'remove', onclick: () => savePrep(CD.encounterRemove(cur(), r.base, r.side), enc.id) })));
    const names = CB.pvNames !== key ? null : h('div', { class: 'cb-pvnames', id: 'pvNames' }, mine.map(({ it, i }) => {
      const nm = h('input', { type: 'text', class: 'pv-nm', maxlength: 80, value: it.name, 'aria-label': `Name of ${it.name}` });
      nm.addEventListener('change', () => {
        const v = nm.value.trim(), err = v === it.name ? '' : CD.encounterNameError(cur(), i, v);
        if (!v || v === it.name) { nm.value = it.name; return; }
        if (err) { toast(err); nm.value = it.name; return; }
        CB.pvNames = `${r.side}:${CD.baseName(v)}`;   // it becomes a line of its own: keep its box open there
        savePrep(CD.encounterRenameItem(cur(), i, v), enc.id);
      });
      return nm;
    }));
    return h('div', { class: 'cb-prepitem' }, row, names, CB.pvPick === key ? swatches(r.color, (c) => { CB.pvPick = null; savePrep(CD.encounterRecolorBase(cur(), r.base, r.side, c), enc.id); }) : null);
  };
  const groupLine = (g) => {
    const n = enc.items.filter((i) => i.group === g.id).length, key = `g:${g.id}`;
    const nm = h('input', { type: 'text', class: 'cb-gname', maxlength: 60, value: g.name, 'aria-label': `Name of the group ${g.name}` });
    nm.addEventListener('change', () => { if (nm.value.trim()) savePrep(CD.encounterRenameGroup(cur(), g.id, nm.value), enc.id); else nm.value = g.name; });
    return h('div', { class: 'cb-prepitem' },
      h('div', { class: 'cb-prepline cb-pgroup', 'data-gid': g.id, style: `--c:${CD.colorHex(g.color)}` },
        h('button', { class: 'cb-dot pv-gdot', type: 'button', title: 'Colour of the group', 'aria-label': `Colour of the group ${g.name}`, onclick: () => { CB.pvPick = CB.pvPick === key ? null : key; renderCombat(); } }),
        nm, h('span', { class: 'cb-count', text: `${n} together` }),
        h('span', { class: 'cb-prepbtns' }, h('button', { class: 'linklike pv-ungroup', type: 'button', text: 'ungroup', title: 'Break the group up: each one is on its own', onclick: () => savePrep(CD.encounterUngroup(cur(), g.id), enc.id) }))),
      CB.pvPick === key ? swatches(g.color, (c) => { CB.pvPick = null; savePrep(CD.encounterRecolorGroup(cur(), g.id, c), enc.id); }) : null);
  };
  const add = (e, n, asGroup) => { const side = CB.addSide; savePrep(CD.encounterAddEnemy(cur(), e, n, { asGroup, side }), enc.id); toast(`${n} ${e.name}${n === 1 ? '' : 's'} added to “${cur().name}”${side === 'ally' ? ' as allies' : ''}.`); };
  const sideBtn = (v, label, title) => h('button', { class: `btn small${CB.addSide === v ? ' on' : ' ghost'}`, id: `pvSide-${v}`, type: 'button', 'aria-pressed': String(CB.addSide === v), title, text: label,
    onclick: () => { CB.addSide = v; lsSet('atlas-combat-side', v); renderCombat(); } });
  const sideSw = h('div', { class: 'cb-sideswitch', id: 'pvSide', role: 'group', 'aria-label': 'Add as' }, h('span', { text: 'Add as:' }),
    sideBtn('enemy', 'Enemy', 'They fight the players'), sideBtn('ally', 'Ally', 'They fight on the players’ side. You run them.'));
  const f = {
    name: h('input', { type: 'text', id: 'qkName', maxlength: 80, placeholder: 'Name', 'aria-label': 'Name' }),
    ac: h('input', { type: 'number', id: 'qkAc', min: 0, max: 40, placeholder: 'AC', 'aria-label': 'Armor Class' }),
    hp: h('input', { type: 'number', id: 'qkHp', min: 1, placeholder: 'HP', 'aria-label': 'Hit points' }),
    mod: h('input', { type: 'number', id: 'qkMod', placeholder: 'Init +', 'aria-label': 'Initiative bonus' }),
    n: h('input', { type: 'number', id: 'qkCount', min: 1, max: 40, value: 1, 'aria-label': 'How many' }),
  };
  const quick = h('details', { class: 'cb-quick' }, h('summary', { text: 'Quick creature (not saved to your list)' }),
    h('div', { class: 'cb-quickrow' }, f.name, f.ac, f.hp, f.mod, f.n,
      h('button', { class: 'btn small', id: 'qkAdd', type: 'button', text: 'Add', onclick: () => {
        const e = CD.enemyFrom({ name: f.name.value, ac: f.ac.value, hp: f.hp.value, mod: f.mod.value, color: 'grey' });
        if (e.error) { toast(e.error); return; }
        add(e, Number(f.n.value) || 1, false);
      } })));

  return h('div', { class: 'cb-builder', id: 'pvBuilder' },
    h('div', { class: 'cb-builder-head' },
      h('button', { class: 'btn small ghost', id: 'pvBack', type: 'button', text: '← All fights', onclick: () => { CB.prep = null; renderCombat(); } }), name,
      h('button', { class: 'btn small', id: 'pvSave', type: 'button', text: 'Save', title: 'Changes are kept as you make them; this makes sure', onclick: () => { savePrep(cur(), enc.id).then(() => toast(`“${cur().name}” is saved.`)); } })),
    h('p', { class: 'cb-status', id: 'pvStatus', 'aria-live': 'polite', text: CB.prepStatus || '✓ Saved' }),
    verdict,
    h('div', { class: 'row' },
      h('label', { class: 'cb-opt cb-rollhp', title: 'Where an enemy has hit dice. Otherwise it keeps its average.' },
        h('input', { type: 'checkbox', id: 'pvRollHp', checked: CB.rollHp, onchange: (e) => { CB.rollHp = e.target.checked; lsSet('atlas-combat-rollhp', CB.rollHp ? '1' : '0'); } }), ' roll hit points'),
      h('button', { class: 'btn gold', id: 'pvRun', type: 'button', text: 'Run this fight', disabled: !rows.length && !enc.players.length, title: 'Put it in the Fight tab', onclick: () => runPrepared(cur()) }),
      h('button', { class: 'linklike cb-del', id: 'pvDelete', type: 'button', text: 'delete', onclick: () => deletePrep(cur()) })),
    h('h4', { class: 'cb-sub', text: `Players (${enc.players.length})` }), players,
    h('h4', { class: 'cb-sub', text: 'Enemies in this fight' }),
    foes.length ? h('div', { class: 'cb-preplist', id: 'pvList' }, ...foes.map(line)) : h('p', { class: 'muted', id: 'pvEmpty', text: 'No enemies yet. Add them from the lists below.' }),
    h('h4', { class: 'cb-sub', text: 'Allies in this fight' }),
    friends.length ? h('div', { class: 'cb-preplist', id: 'pvAllies' }, ...friends.map(line)) : h('p', { class: 'muted', id: 'pvNoAllies', text: 'No allies. Guards, a captain, a hired sword, an animal: switch “Add as” to Ally and add them from the lists below. You run them; they fight on the players’ side.' }),
    ...(enc.groups.length ? [h('h4', { class: 'cb-sub', text: 'Groups (name and colour)' }), h('div', { class: 'cb-preplist', id: 'pvGroups' }, ...enc.groups.map(groupLine))] : []),
    h('h4', { class: 'cb-sub', text: 'Loot' }), lootEditor(enc, cur),
    h('h4', { class: 'cb-sub', text: 'Add creatures' }), sideSw,
    ...enemyBrowser({ onAdd: add }), quick);
}

// ── the log ─────────────────────────────────────────────────────────
function logView() {
  const log = S.combat.log;
  const copy = async () => {
    try { await navigator.clipboard.writeText(log.map((l) => `[Round ${l.r}] ${l.t}`).join('\n')); toast('The log is copied.'); } catch { toast('Could not copy it. Select the text and copy by hand.'); }
  };
  return h('div', { class: 'cb-log-view' },
    h('div', { class: 'row' },
      h('button', { class: 'btn small ghost', id: 'cbLogCopy', type: 'button', text: 'Copy the log', disabled: !log.length, onclick: copy }),
      h('button', { class: 'btn small ghost', id: 'cbLogClear', type: 'button', text: 'Clear it', disabled: !log.length, onclick: () => { if (confirm('Clear the log?')) saveCombat(CD.normalizeCombat({ ...S.combat, log: [] })); } })),
    log.length
      ? h('ol', { class: 'cb-log', id: 'cbLog' }, ...[...log].reverse().map((l) => h('li', {}, h('small', { class: 'cb-logr', text: `R${l.r}` }), ' ', l.t)))
      : h('p', { class: 'muted', text: 'Nothing yet. Once the fight starts this fills in: damage, healing, conditions, new rounds and recharge rolls. It stays after the fight ends.' }));
}

// ── asking the players for their initiative ──────────────────────────
// The DM presses a button; each player gets a box to send what they rolled, and it lands in the fight. An ask closes itself
// after four hours, in case it was left open.
const askOpen = (a) => !!a?.open && Date.now() - (Number(a.updatedAt) || Date.now()) < 4 * 3600 * 1000;
function onTurnAsk(doc) {
  S.initAsk = doc || null;
  if (isDM()) { applyInitiatives(); if (CB.open && !S.combat.started) renderCombat(true); } else renderInitBox();
}
function onInitiative(list) { S.initiative = list; applyInitiatives(); }
// Answers to the current ask go into the fight (a player already there has their number set; one who is not is added).
function applyInitiatives() {
  if (!isDM() || !CB.seen || !askOpen(S.initAsk) || S.combat.started) return;
  const r = CD.applyInitiative(S.combat, S.initiative, S.initAsk.id);
  if (!r.changed.length) return;
  saveCombat(r.state, undefined, { undo: false, quiet: true });
  toast(`Initiative in: ${r.changed.map((c) => `${c.name} ${c.value}`).join(', ')}.`);
}
function askInitiative(on) {
  const id = on ? Math.random().toString(36).slice(2, 10) : (S.initAsk?.id || '');
  S.initAsk = { open: on, id, updatedAt: Date.now() };
  S.store.saveInitiativeAsk({ open: on, id }).catch((e) => toast('Could not ask the players: ' + e.message));
  renderCombat();
}
const IB = { ask: null, sent: null };
function renderInitBox() {
  const box = $('#initBox');
  if (!box) return;
  const a = S.initAsk;
  if (isDM() || !askOpen(a)) { box.hidden = true; box.replaceChildren(); return; }
  if (IB.ask !== a.id) { IB.ask = a.id; IB.sent = null; }
  box.hidden = false;
  const input = h('input', { type: 'number', id: 'ibValue', min: -20, max: 60, step: 1, placeholder: 'e.g. 14', 'aria-label': 'What you rolled for initiative', value: IB.sent ?? '' });
  const send = async () => {
    const v = Math.floor(Number(input.value));
    if (input.value === '' || !Number.isFinite(v) || v < -20 || v > 60) { toast('Type your initiative: the total of your d20 and your bonus.'); return; }
    try { await S.store.sendInitiative({ name: String(myName() || '').trim() || 'Player', value: v, ask: a.id }); IB.sent = v; toast(`Sent: ${v}.`); renderInitBox(); }
    catch (e) { toast('Could not send: ' + e.message); }
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  box.replaceChildren(...[
    h('div', { class: 'ib-title', text: 'Roll for initiative!' }),
    h('p', { class: 'ib-lead', text: 'Type the total of your d20 and your bonus.' }),
    h('div', { class: 'ib-row' }, input, h('button', { class: 'btn small', id: 'ibSend', type: 'button', text: IB.sent == null ? 'Send' : 'Send again', onclick: send })),
    IB.sent != null ? h('p', { class: 'ib-sent', id: 'ibSent', text: `The DM has your ${IB.sent}.` }) : null].filter(Boolean));
}

// ── what the players see ────────────────────────────────────────────
// A small card over the map, only while the DM has the turn order switched on.
const TB = { open: lsGet('atlas-turn-open') !== '0' };
function onTurnOrder(doc) {
  S.turnOrder = doc && doc.on ? doc : null;
  renderTurnBox();
}
function renderTurnBox() {
  const box = $('#turnBox');
  if (!box) return;
  const t = S.turnOrder;
  if (!t || isDM()) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false;
  const me = String(myName() || '').trim().toLowerCase();
  const isMe = (r) => r.kind === 'player' && !!me && r.name.toLowerCase() === me;
  const order = t.order || [], at = order.findIndex((r) => r.current);
  const next = at >= 0 ? [...order.slice(at + 1), ...order.slice(0, at)].find((r) => !r.down) : null;
  const cur = order[at];
  const row = (r) => h('li', { class: `tb-row${r.current ? ' current' : ''}${r.down ? ' down' : ''}${r.kind === 'player' ? ' player' : ''}${r.kind === 'ally' ? ' ally' : ''}${isMe(r) ? ' me' : ''}`, style: `--c:${CD.colorHex(r.color)}` },
    h('span', { class: 'tb-init', text: r.init ?? '' }),
    h('span', { class: 'tb-name', text: r.name }),
    r.count ? h('small', { class: 'tb-count', text: `× ${r.count}` }) : null,
    r.health ? h('span', { class: `tb-health ${String(r.health).toLowerCase().split(' ')[0]}`, text: r.health }) : null,
    ...(r.conds || []).map((c) => h('span', { class: 'tb-cond', text: c })));
  box.className = `turn-box${cur && isMe(cur) ? ' mine' : ''}`;
  box.replaceChildren(...[
    h('button', { class: 'tb-head', id: 'tbHead', type: 'button', 'aria-expanded': String(TB.open), title: TB.open ? 'Fold the turn order away' : 'Show the turn order',
      onclick: () => { TB.open = !TB.open; lsSet('atlas-turn-open', TB.open ? '1' : '0'); renderTurnBox(); } },
      h('span', { class: 'tb-round', text: `Round ${t.round}` }),
      h('span', { class: 'tb-turn', id: 'tbTurn', text: cur ? (isMe(cur) ? 'Your turn!' : `${possessive(cur.name)} turn`) : '' }),
      h('span', { class: 'tb-caret', text: TB.open ? '▾' : '▸' })),
    next && TB.open ? h('div', { class: 'tb-next', id: 'tbNext', text: `Up next: ${next.name}` }) : null,
    TB.open ? h('ol', { class: 'tb-list', id: 'tbList' }, ...order.map(row)) : null].filter(Boolean));
}

// ─── handouts ───────────────────────────────────────────────────────
// A letter, a map scrap, a riddle or a picture the DM puts in front of the party, on their own screens. The DM keeps the
// handouts (the Handouts button) and shows each to everyone or to chosen players; it pops up for them at once, and stays in
// their Handouts list afterwards. What a player has already opened is remembered in their browser. Taking one back removes it.
const HO = { seen: (() => { try { return JSON.parse(lsGet('atlas-handouts-seen') || '{}') || {}; } catch { return {}; } })(), known: null, open: null };
const saveSeen = () => lsSet('atlas-handouts-seen', JSON.stringify(HO.seen));
const myReveals = () => HD.visibleTo(S.reveals, S.store?.uid);
const revealsOf = (hid) => S.reveals.filter((r) => r.hid === hid);
const handoutNames = () => Object.fromEntries(S.roster.map((r) => [r.uid || r.id, r.name]));

function onHandouts(list) {
  S.handouts = list.map(HD.normalizeHandout).sort((a, b) => b.createdAt - a.createdAt);
  if (S.panel?.type === 'handouts') renderPanel();
}
function onReveals(list) {
  S.reveals = list.map(HD.normalizeReveal);
  if (!isDM()) {
    const mine = myReveals();
    if (HO.known === null) HO.known = HD.timesOf(mine);                      // the first look: what is there waits in the list, it does not pop up
    else {
      const fresh = HD.arrivals(mine, HO.known);
      HO.known = { ...HO.known, ...HD.timesOf(mine) };
      if (fresh.length) openHandoutModal(fresh[fresh.length - 1]);          // the newest of what has just arrived
    }
    if (HO.open && !mine.some((r) => r.hid === HO.open)) closeHandoutModal(); // taken back while they were reading it
  }
  updateHandoutsButton();
  if (S.panel?.type === 'handouts') renderPanel();
}
function updateHandoutsButton() {
  const b = $('#handoutsBtn');
  if (!b) return;
  const n = isDM() ? 0 : HD.unreadOf(myReveals(), HO.seen).length;
  b.classList.toggle('alert', n > 0);
  b.title = n ? `Handouts (${n} new)` : 'Handouts';
  b.setAttribute('aria-label', n ? `Handouts, ${n} new` : 'Handouts');
}

// What is shown on top of everything: the handout, to read.
function openHandoutModal(r) {
  const m = $('#handoutModal');
  if (!m) return;
  HO.open = r.hid;
  if (!isDM()) { HO.seen[r.hid] = Math.max(Number(HO.seen[r.hid]) || 0, r.at || 0); saveSeen(); updateHandoutsButton(); if (S.panel?.type === 'handouts') renderPanel(); }
  const pic = pictureImg({ id: r.hid, picture: r.picture, pictureAt: r.pictureAt, image: r.image }, 'ho-pic');
  m.replaceChildren(h('div', { class: 'ho-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': r.title },
    h('div', { class: 'ho-kicker', text: isDM() ? 'A handout (as the players see it)' : 'From the DM' }),
    h('h2', { class: 'ho-title', id: 'hoTitle', text: r.title }),
    pic,
    r.body ? h('div', { class: 'prose ho-body', id: 'hoBody', html: md(r.body) }) : null,
    h('div', { class: 'row' }, h('button', { class: 'btn', id: 'hoClose', type: 'button', text: 'Close', onclick: closeHandoutModal }))));
  m.hidden = false;
  $('#hoClose')?.focus();
}
function closeHandoutModal() {
  HO.open = null;
  const m = $('#handoutModal');
  if (m) { m.hidden = true; m.replaceChildren(); }
}
function setupHandoutModal() {
  const m = $('#handoutModal');
  if (!m) return;
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('a.wiki')) closeHandoutModal(); });
}

function openHandouts() {
  S.pinId = null; highlightPin();
  S.panel = { type: 'handouts', id: 'all', pick: null, who: new Set(), everyone: true };
  renderPanel();
}
function openHandoutEditor(id) {
  S.panel = { type: 'handoutEdit', id: id || 'new' };
  renderPanel();
}

function handoutsView() {
  return isDM() ? handoutsDmView() : handoutsPlayerView();
}

// A player's list: everything they have been shown, newest first.
function handoutsPlayerView() {
  const list = myReveals();
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>From the DM</span>' }),
    h('h2', { class: 'codex-title', text: 'Handouts' }),
    h('p', { class: 'codex-sub', text: list.length ? `${list.length} handout${list.length === 1 ? '' : 's'}` : 'Nothing yet' }),
    list.length
      ? h('ul', { class: 'ho-list', id: 'hoList' }, ...list.map((r) => {
        const isNew = HD.isUnread(r, HO.seen);
        return h('li', {}, h('button', { class: `ho-row${isNew ? ' new' : ''}`, type: 'button', 'data-title': r.title, onclick: () => openHandoutModal(r) },
          h('span', { class: 'ho-row-title', text: r.title }),
          isNew ? h('span', { class: 'tag', text: 'new' }) : null,
          h('small', { text: ago(r.at) })));
      }))
      : h('p', { class: 'muted', text: 'When the DM hands you something (a letter, a map, a clue), it appears on your screen and is kept here.' }));
}

// The DM's desk: every handout, who has been shown it, and what can be done with it.
function handoutsDmView() {
  const P = S.panel, names = handoutNames();
  const players = S.roster.filter((r) => r.name && (r.uid || r.id) !== S.store?.uid).sort((a, b) => a.name.localeCompare(b.name));
  const card = (ho) => {
    const out = revealsOf(ho.id), label = HD.sentLabel(out.map((r) => r.to), names), shown = out.length > 0;
    const chooser = P.pick === ho.id ? (() => {
      const every = h('input', { type: 'checkbox', id: 'hoEveryone', checked: P.everyone, onchange: (e) => { P.everyone = e.target.checked; renderPanel(); } });
      const boxes = players.map((r) => h('label', { class: 'check ho-who' },
        h('input', { type: 'checkbox', 'data-uid': r.uid || r.id, checked: P.everyone || P.who.has(r.uid || r.id), disabled: P.everyone,
          onchange: (e) => { if (e.target.checked) P.who.add(r.uid || r.id); else P.who.delete(r.uid || r.id); } }), ' ', r.name));
      return h('div', { class: 'ho-chooser' },
        h('label', { class: 'check' }, every, ' Everyone'),
        players.length ? h('div', { class: 'ho-whos' }, ...boxes) : h('small', { class: 'muted', text: 'No player has opened the atlas yet, so you can only show it to everyone.' }),
        h('div', { class: 'row' },
          h('button', { class: 'btn small', id: 'hoShow', type: 'button', text: shown ? 'Show it' : 'Show it now', onclick: () => { const who = P.everyone ? [HD.ALL] : [...P.who]; if (!who.length) { toast('Choose who sees it, or tick Everyone.'); return; } showHandoutTo(ho, who); } }),
          h('button', { class: 'btn small ghost', type: 'button', text: 'Cancel', onclick: () => { P.pick = null; renderPanel(); } })));
    })() : null;
    return h('li', { class: 'ho-card-dm', 'data-title': ho.title },
      h('div', { class: 'ho-dm-head' },
        h('strong', { class: 'ho-dm-title', text: ho.title }),
        h('span', { class: `tag ho-state${shown ? ' on' : ''}`, text: shown ? `Shown to ${label}` : 'Not shown' })),
      ho.body ? h('p', { class: 'ho-dm-peek', text: ho.body.replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').slice(0, 140) + (ho.body.length > 140 ? '…' : '') }) : (ho.picture || ho.image ? h('p', { class: 'ho-dm-peek muted', text: 'A picture.' }) : null),
      h('div', { class: 'row ho-actions' },
        h('button', { class: 'btn small', type: 'button', 'data-act': 'show', text: shown ? 'Show again…' : 'Show…',
          onclick: () => { P.pick = P.pick === ho.id ? null : ho.id; const now = out.map((r) => r.to); P.everyone = now.length ? now.includes(HD.ALL) : true; P.who = new Set(now.filter((t) => t !== HD.ALL)); renderPanel(); } }),
        shown ? h('button', { class: 'btn small ghost', type: 'button', 'data-act': 'recall', text: 'Take back', title: 'Take it off the players’ screens and lists', onclick: () => showHandoutTo(ho, []) }) : null,
        h('button', { class: 'btn small ghost', type: 'button', 'data-act': 'preview', text: 'Preview', onclick: () => openHandoutModal({ hid: ho.id, title: ho.title, body: ho.body, picture: ho.picture, pictureAt: ho.pictureAt, image: ho.image, at: Date.now() }) }),
        h('button', { class: 'btn small ghost', type: 'button', 'data-act': 'edit', text: 'Edit', onclick: () => openHandoutEditor(ho.id) })),
      chooser);
  };
  return h('div', { class: 'codex' },
    h('div', { class: 'codex-kind', html: '<span>The DM’s desk</span>' }),
    h('h2', { class: 'codex-title', text: 'Handouts' }),
    h('p', { class: 'codex-sub', text: S.handouts.length ? `${S.handouts.length} handout${S.handouts.length === 1 ? '' : 's'}, ${S.handouts.filter((x) => revealsOf(x.id).length).length} shown` : 'Nothing written yet' }),
    h('div', { class: 'codex-actions' }, h('button', { class: 'btn', id: 'hoNew', type: 'button', text: '+ New handout', onclick: () => openHandoutEditor(null) })),
    S.handouts.length ? h('ul', { class: 'ho-dm-list', id: 'hoDmList' }, ...S.handouts.map(card))
      : h('p', { class: 'muted', text: 'A handout is a letter, a note, a riddle, a map scrap or a picture. Write it here, then show it to everyone or to chosen players. It appears on their screens when you press Show, and you can take it back.' }));
}

async function showHandoutTo(ho, who) {
  const plan = HD.revealPlan(ho, who, Date.now(), { again: true, existing: revealsOf(ho.id) });
  try {
    await S.store.showHandout(ho.id, plan);
    if (S.panel?.type === 'handouts') S.panel.pick = null;
    toast(who.length ? `Shown to ${HD.sentLabel(who, handoutNames())}.` : 'Taken back.');
  } catch (e) { toast('Could not do that: ' + e.message); }
}

function handoutEditView() {
  const P = S.panel, isNew = P.id === 'new', ho = isNew ? null : S.handouts.find((x) => x.id === P.id);
  if (!isDM()) return h('p', { class: 'muted', text: 'Only the DM writes handouts.' });
  if (!isNew && !ho) return h('p', { class: 'muted', text: 'That handout no longer exists.' });
  const title = h('input', { type: 'text', id: 'hoTitleIn', maxlength: HD.TITLE_MAX, value: ho?.title || '', placeholder: 'e.g. A letter from the Baroness' });
  const body = h('textarea', { id: 'hoBodyIn', rows: 12, placeholder: 'What the players read. A riddle, a letter, a list of names. Leave it empty for a picture on its own.' });
  body.value = ho?.body || '';
  const pic = pictureField(ho || {}, 'Picture (optional)');
  const out = ho ? revealsOf(ho.id) : [];
  const save = async () => {
    const result = pic.result(), hasPic = result.mode === 'new' || result.mode === 'link' || (result.mode === 'keep' && !!(ho && (ho.picture || ho.image)));
    const r = HD.handoutFrom({ title: title.value, body: body.value }, { hasPicture: hasPic });
    if (r.error) { toast(r.error); return; }
    const data = { title: r.title, body: r.body, ...pictureData(result) };
    try {
      const id = await S.store.saveHandout(data, ho?.id);
      await savePicture(id, 'handout', result, data, !!ho?.picture);
      // already shown: the players' copies catch up quietly (no new pop-up)
      if (ho && out.length) await S.store.showHandout(id, HD.revealPlan({ ...ho, ...data, id }, out.map((x) => x.to), Date.now(), { existing: out }));
      toast(ho && out.length ? 'Saved. The players’ copies are up to date.' : 'Saved.');
      openHandouts();
    } catch (e) { toast('Could not save: ' + e.message); }
  };
  return h('form', { class: 'editor', onsubmit: (ev) => ev.preventDefault() },
    h('h2', { class: 'codex-title', text: isNew ? 'New handout' : 'Edit handout' }),
    field('Title', title),
    field('The words', body, 'Formatting: <b>**bold**</b>, <em>*italic*</em>, <code># Heading</code>, <code>- list item</code>, <code>&gt; quote</code>.'),
    pic,
    h('div', { class: 'row' },
      h('button', { class: 'btn', id: 'hoSave', type: 'button', text: 'Save', onclick: save }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: openHandouts }),
      ho ? h('button', { class: 'btn danger', id: 'hoDelete', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Delete “${ho.title}”${out.length ? ' and take it off the players’ screens' : ''}? This cannot be undone.`)) return;
        try {
          await S.store.deleteHandout(ho.id, [...new Set([...out.map((x) => x.id), ...ho.sentTo.map((w) => HD.revealId(ho.id, w))])]);
          if (ho.picture) await S.store.savePicture(ho.id, 'handout', null).catch(() => {});
          toast('Deleted.');
        } catch (e) { toast('Could not delete: ' + e.message); }
        openHandouts();
      } }) : null));
}

// ─── battle maps ────────────────────────────────────────────────────
// Kept apart from the atlas's own maps: a picture with a square grid, a fog over it and tokens on it. They are the DM's alone
// (the players' screens never receive one). The map for the table is drawn by a window of its own, opened on the TV with the
// DM's own sign-in (?table), which shows only what the players should see: the fog is solid there, and enemies standing in
// fog, tokens switched off, and creatures the DM is hiding are left out. On the DM's own screen the fog is see-through.
const BM = { open: null, tool: 'move', brush: 2, box: false, sel: null, drag: null, aoe: { shape: 'circle', ft: 20, width: 5, color: 'fire' } };
const BV = { key: null, m: null, els: null, ro: null, preview: null };
const tableMode = () => new URLSearchParams(location.search).has('table');
const battleVisible = () => { const v = $('#battleView'); return !!v && !v.hidden; };
const curMap = () => S.battleMaps.find((x) => x.id === BM.open) || null;
const liveMap = () => (S.table?.on ? S.battleMaps.find((x) => x.id === S.table.mapId) || null : null);
const imgCache = new Map();
function mapImage(m) {
  const key = `${m.id}:${m.imgAt}`;
  if (!imgCache.has(key)) {
    imgCache.set(key, Promise.all(Array.from({ length: m.parts }, (_, i) => S.store.getPicture(`${m.id}~${i}`))).then((parts) => {
      if (!parts.length || parts.some((p) => !p)) { imgCache.delete(key); return null; }
      return BT.joinData(parts);
    }));
  }
  return imgCache.get(key);
}

function onBattleMaps(list) {
  if (BM.drag) return;                              // do not pull the map from under a stroke or a drag
  S.battleMaps = list.map(BT.normalizeMap).sort((a, b) => a.name.localeCompare(b.name));
  if (BM.open && !curMap()) BM.open = null;
  renderBattle();
  if (CB.open && CB.tab === 'maps') renderCombat(true);
}
function onTable(doc) {
  S.table = doc ? { mapId: String(doc.mapId || ''), on: !!doc.on, order: doc.order !== false } : null;
  renderBattle();
  if (CB.open && CB.tab === 'maps') renderCombat(true);
}
// A change to one map: shown at once, then kept in the database (only the fields that changed).
function setMap(next, keys) {
  S.battleMaps = S.battleMaps.map((x) => (x.id === next.id ? next : x));
  renderBattle();
  try { Promise.resolve(S.store.saveBattleMap(Object.fromEntries(keys.map((k) => [k, next[k]])), next.id)).catch((e) => toast('Could not save the map: ' + (e?.message || e))); }
  catch (e) { console.error(e); toast('Could not save the map: ' + (e?.message || e)); }
}

function openBattle(id) {
  BM.open = id; BM.sel = null; BM.tool = 'move'; renderBattle();
  const m = curMap();
  if (m && !m.tokens.length) autoTokens(null, S.combat, { all: true });
}
function closeBattleView() { BM.open = null; BM.sel = null; renderBattle(); }
function popOutTable() {
  const w = window.open(`${location.pathname}?table=1`, 'atlas-table', 'popup=yes,width=1280,height=720');
  if (!w) toast('The browser blocked the new window. Allow pop-ups for this site and try again.');
}
const tvOrderOn = () => S.table?.order !== false;
const setTvOrder = (on) => S.store.saveTabletop({ order: !!on }).catch((e) => toast('Could not do that: ' + e.message));
const putOnTv = (id, on) => {
  const m = S.battleMaps.find((x) => x.id === id);
  if (on && m && !m.tokens.length && !curMap() && !tableMode() && !trackerMode() && isDM() && S.combat.combatants.length) {
    const r = BT.addFromFight(m, S.combat);
    if (r.added) { setMap(r.map, ['tokens']); toast(`${r.added} token${r.added === 1 ? '' : 's'} added to ${m.name}.`); }
  }
  return S.store.saveTabletop({ mapId: id, on }).catch((e) => toast('Could not do that: ' + e.message));
};

// Shrink a battle map to a size a TV can use (2560 across at most), and tell how big it came out.
async function shrinkBattle(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    for (const [max, q] of [[2560, 0.82], [2200, 0.74], [1800, 0.66], [1400, 0.6]]) {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let out = c.toDataURL('image/webp', q);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
      if (out.length < 4_500_000) return { data: out, iw: c.width, ih: c.height };
    }
    throw new Error('that picture is too large');
  } finally { URL.revokeObjectURL(url); }
}

// ── the library, in the combat dock ──
function mapsView() {
  const wrap = h('div', { class: 'cb-maps', id: 'cbMaps' });
  wrap.append(h('p', { class: 'muted', text: 'Battle maps are kept apart from the atlas’s maps, and only you can see them. Put one on the TV with its fog and tokens; the players’ own screens never get it.' }));
  const live = liveMap();
  wrap.append(h('div', { class: 'row' },
    h('button', { class: 'btn small', id: 'bmTable', type: 'button', text: 'Open the table window', title: 'A window for the TV: the map when there is one, and the turn order. Drag it onto the TV.', onclick: popOutTable }),
    live ? h('button', { class: 'btn small ghost', id: 'bmBlackout', type: 'button', text: 'Blank the TV', onclick: () => putOnTv(live.id, false) }) : null));
  wrap.append(h('label', { class: 'cb-opt', title: 'While showing the players the turn order is on: the order, how hurt each creature is, and their conditions, down the side of the table window. It works with no map at all, for fights on the table with minis.' },
    h('input', { type: 'checkbox', id: 'bmOrder', checked: tvOrderOn(), onchange: (e) => setTvOrder(e.target.checked) }), ' Turn order on the TV (when showing the players the turn order is on)'));

  const name = h('input', { type: 'text', id: 'bmName', maxlength: 80, placeholder: 'Name, e.g. The crypt, level 1', 'aria-label': 'Name of the map' });
  const file = h('input', { type: 'file', id: 'bmFile', accept: 'image/*', 'aria-label': 'The picture' });
  const cols = h('input', { type: 'number', id: 'bmCols', min: BT.MIN_COLS, max: BT.MAX_COLS, value: 24, title: 'How many squares across the picture', 'aria-label': 'Squares across' });
  const fogged = h('input', { type: 'checkbox', id: 'bmFogged', checked: true });
  const add = h('button', { class: 'btn small', id: 'bmAdd', type: 'button', text: 'Add the map' });
  add.onclick = async () => {
    const f = file.files[0];
    if (!f) { toast('Choose a picture first.'); return; }
    add.disabled = true; add.textContent = 'Working…';
    try {
      const img = await shrinkBattle(f), parts = BT.splitData(img.data);
      const base = BT.normalizeMap({ iw: img.iw, ih: img.ih, cols: Number(cols.value) || 24 });
      const id = await S.store.saveBattleMap({ name: name.value.trim() || f.name.replace(/\.[^.]+$/, '') || 'Battle map', iw: img.iw, ih: img.ih, cols: base.cols, grid: true,
        fog: BT.newFog(base.cols, BT.rowsOf(base), fogged.checked), tokens: [], showTokens: true, parts: 0, imgAt: 0 });
      for (let i = 0; i < parts.length; i++) await S.store.savePicture(`${id}~${i}`, 'battle', parts[i]);
      await S.store.saveBattleMap({ parts: parts.length, imgAt: Date.now() }, id);
      toast('The map is added.');
      openBattle(id);
    } catch (e) { toast('Could not add the map: ' + e.message); }
    add.disabled = false; add.textContent = 'Add the map';
  };
  wrap.append(h('div', { class: 'cb-form cb-mapform' }, h('b', { text: 'A new map' }), name, file,
    h('label', { class: 'cb-opt' }, 'Squares across ', cols), h('label', { class: 'cb-opt' }, fogged, ' start fully fogged'), add,
    h('small', { text: 'Any picture; it is shrunk to fit a TV. Count the squares across it once.' })));

  if (!S.battleMaps.length) wrap.append(h('p', { class: 'muted', text: 'No battle maps yet.' }));
  for (const m of S.battleMaps) {
    const onTv = live && live.id === m.id;
    wrap.append(h('div', { class: `cb-maprow${onTv ? ' ontv' : ''}`, 'data-name': m.name },
      h('div', { class: 'cb-mapname' }, h('strong', { text: m.name }), onTv ? h('span', { class: 'cb-chip pc', text: 'On the TV' }) : null),
      h('small', { text: `${BT.rowsOf(m) * m.cols} squares (${m.cols} × ${BT.rowsOf(m)}), ${m.tokens.length} token${m.tokens.length === 1 ? '' : 's'}` }),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', type: 'button', 'data-act': 'open', text: 'Open', onclick: () => openBattle(m.id) }),
        h('button', { class: 'btn small ghost', type: 'button', 'data-act': 'tv', text: onTv ? 'Take off the TV' : 'Put on the TV', onclick: () => putOnTv(m.id, !onTv) }),
        h('button', { class: 'linklike', type: 'button', 'data-act': 'delete', text: 'delete', onclick: async () => {
          if (!confirm(`Delete “${m.name}”, with its fog and tokens? This cannot be undone.`)) return;
          try { await S.store.deleteBattleMap(m.id, m.parts); if (onTv) await putOnTv(m.id, false); } catch (e) { toast('Could not delete: ' + e.message); }
        } }))));
  }
  return wrap;
}

// ── the map itself, on the DM's screen and on the table's ──
function renderBattle() {
  try { renderBattleView(); } catch (e) { console.error('The map could not be drawn:', e); }
  if (tableMode()) { try { renderTvOrder(); } catch (e) { console.error('The turn order could not be drawn:', e); } }
}
function renderBattleView() {
  const v = $('#battleView');
  if (!v) return;
  const tv = tableMode(), m = tv ? liveMap() : curMap();
  document.body.classList.toggle('battle-open', !!m && !tv);
  if (!m) {
    BV.key = null; BV.ro?.disconnect();
    if (!tv) { v.hidden = true; v.replaceChildren(); return; }
    v.hidden = false; v.className = 'battle-view table';
    v.replaceChildren(h('div', { class: 'bv-wait', id: 'bvWait' }, h('div', { class: 'bv-wait-title', text: CAMPAIGN.title }), h('div', { class: 'bv-wait-sub', text: 'The DM is setting up.' })));
    return;
  }
  v.hidden = false; v.className = `battle-view${tv ? ' table' : ''}`;
  const key = `${m.id}:${m.imgAt}:${tv}`;
  BV.m = m;
  if (BV.key !== key) buildBattle(v, m, tv, key);
  fitBattle();
  if (!tv) syncBar();
}

function buildBattle(v, m, tv, key) {
  BV.ro?.disconnect();
  BV.key = key; BM.drag = null; BV.preview = null;
  const img = h('img', { class: 'bv-img', alt: '', draggable: 'false' });
  const grid = h('canvas', { class: 'bv-grid' }), fog = h('canvas', { class: 'bv-fog' });
  const tokens = h('div', { class: 'bv-tokens' }), loading = h('div', { class: 'bv-loading', text: 'Loading the map…' });
  const aoe = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  aoe.setAttribute('class', 'bv-aoe'); aoe.setAttribute('preserveAspectRatio', 'none');
  const frame = h('div', { class: 'bv-frame', id: 'bvFrame' }, img, grid, aoe, fog, tokens, loading);
  const hud = h('div', { class: 'bv-hud', id: 'bvHud', hidden: true });
  const torch = h('div', { class: `torch bv-torch${S.torch ? ' show' : ''}` });
  const stage = h('div', { class: 'bv-stage' }, frame, hud, torch);
  stage.addEventListener('pointermove', (e) => { if (!S.torch) return; const r = stage.getBoundingClientRect(); torch.style.setProperty('--tx', `${e.clientX - r.left}px`); torch.style.setProperty('--ty', `${e.clientY - r.top}px`); });
  const bar = tv ? null : buildBar();
  v.replaceChildren(...[bar, stage].filter(Boolean));
  BV.els = { img, grid, fog, tokens, loading, frame, stage, hud, bar, torch, aoe };
  BV.ro = new ResizeObserver(() => fitBattle());
  BV.ro.observe(stage);
  mapImage(m).then((src) => {
    if (BV.key !== key) return;
    if (!src) { loading.textContent = 'The picture is missing. Add the map again.'; return; }
    img.onload = () => loading.remove();
    img.src = src;
  });
  if (!tv) wireBattleInput(frame);
}

// Size the picture to the room there is, and draw everything over it.
function fitBattle() {
  const E = BV.els, m = BV.m;
  if (!E || !m) return;
  const W = E.stage.clientWidth, H = E.stage.clientHeight;
  document.documentElement.style.setProperty('--bv-bar-h', `${E.bar ? E.bar.offsetHeight : 0}px`);   // the tracker lies over the map, just under this toolbar
  if (!W || !H) return;
  const k = Math.min(W / m.iw, H / m.ih);
  E.frame.style.width = `${Math.floor(m.iw * k)}px`;
  E.frame.style.height = `${Math.floor(m.ih * k)}px`;
  paintGrid(); paintAoe(); paintFogLayer(); paintTokens(); paintHud();
}
function paintGrid() {
  const E = BV.els, m = BV.m, w = E.frame.clientWidth, hh = E.frame.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  E.grid.width = Math.max(1, Math.round(w * dpr)); E.grid.height = Math.max(1, Math.round(hh * dpr));
  const ctx = E.grid.getContext('2d');
  ctx.clearRect(0, 0, E.grid.width, E.grid.height);
  E.grid.style.display = m.grid ? '' : 'none';
  if (!m.grid) return;
  const rows = BT.rowsOf(m), cw = E.grid.width / m.cols, ch = E.grid.height / rows;
  const lines = (style, width, off) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
    for (let c = 0; c <= m.cols; c++) { const x = Math.round(c * cw) + off; ctx.moveTo(x, 0); ctx.lineTo(x, E.grid.height); }
    for (let r = 0; r <= rows; r++) { const y = Math.round(r * ch) + off; ctx.moveTo(0, y); ctx.lineTo(E.grid.width, y); }
    ctx.stroke();
  };
  lines('rgba(0,0,0,.38)', Math.max(1, dpr), 0);
  lines('rgba(255,255,255,.3)', Math.max(1, dpr * 0.7), Math.max(1, Math.round(dpr)));
}
// The fog: one block for each square, drawn small and blurred so its edge is soft. A margin of a square all round keeps the
// edge of the map from fading.
function paintFogLayer() {
  const E = BV.els, base = BV.preview || BV.m, rows = BT.rowsOf(base), S8 = 8;
  const cv = E.fog;
  cv.width = (base.cols + 2) * S8; cv.height = (rows + 2) * S8;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#090705';
  for (let r = 0; r < rows; r++) for (let c = 0; c < base.cols; c++) {
    if (base.fog[r * base.cols + c] !== '1') continue;
    let x = (c + 1) * S8, y = (r + 1) * S8, w = S8, h2 = S8;
    if (c === 0) { x -= S8; w += S8; } if (c === base.cols - 1) w += S8;
    if (r === 0) { y -= S8; h2 += S8; } if (r === rows - 1) h2 += S8;
    ctx.fillRect(x, y, w, h2);
  }
  const cell = E.frame.clientWidth / base.cols;
  cv.style.left = `${-100 / base.cols}%`; cv.style.top = `${-100 / rows}%`;
  cv.style.width = `${(base.cols + 2) / base.cols * 100}%`; cv.style.height = `${(rows + 2) / rows * 100}%`;
  cv.style.filter = `blur(${Math.max(1, cell * 0.22).toFixed(1)}px)`;
  cv.dataset.fogged = String(BT.fogCount(base));
}
function paintTokens() {
  const E = BV.els, m = BV.m, tv = tableMode();
  E.frame.style.setProperty('--cell', `${E.frame.clientWidth / m.cols}px`);
  const states = BT.tokenStates(m, S.combat), list = tv ? states.filter((s) => s.shown) : states;
  const hitSet = new Set(BT.aoeHits(m, (!tv && BV.aoePrev) || m.aoe));
  // The table only learns whose turn it is, how hurt things are and what conditions they have when the DM has switched on showing the players the turn order.
  const share = !!(S.combat.share && S.combat.started), words = share && S.combat.showHealth;
  const stat = (s) => {
    const bits = [words && s.health ? s.health : '', ...s.conds].filter(Boolean);
    return bits.length ? h('span', { class: `bv-stat${words && s.health ? ` hw-${s.health.toLowerCase().split(' ')[0]}` : ''}`, text: bits.join(' · ') }) : null;
  };
  E.tokens.replaceChildren(...list.map((s) => h('div', {
    class: `bv-token ${s.kind}${s.current && (!tv || (share && (s.kind !== 'enemy' || S.combat.showEnemies))) ? ' current' : ''}${s.down ? ' down' : ''}${!s.shown ? ' off' : ''}${BM.sel === s.id ? ' sel' : ''}${s.gone ? ' gone' : ''}${hitSet.has(s.id) ? ' aoe-hit' : ''}`,
    'data-id': s.id, 'data-name': s.name, style: `left:${s.fx * 100}%;top:${s.fy * 100}%;width:calc(var(--cell) * ${s.size});height:calc(var(--cell) * ${s.size});--c:${s.hex}`,
    title: tv ? '' : `${s.name}${s.shown ? '' : !m.showTokens ? ' (tokens are off)' : !s.on ? ' (switched off for the TV)' : ' (not shown on the TV: in the fog or hidden)'}${s.gone ? ' (no longer in the fight)' : ''}` },
    h('span', { class: 'bv-lab', text: s.down ? '✕' : s.label }), h('span', { class: 'bv-cap', text: s.name }), tv && share ? stat(s) : null)));
}
function paintHud() {
  const E = BV.els;
  if (!tableMode()) { E.hud.hidden = true; return; }
  const c = S.combat, cur = c.started ? CD.slots(c).find((x) => x.key === c.turn) : null;
  const hiddenTurn = !!cur && CD.slotKind(cur) === 'enemy' && !c.showEnemies;   // an enemy's turn is not announced
  E.hud.hidden = !cur || !c.share || tvOrderOn() || hiddenTurn;   // only while the DM has the players' turn order switched on, and not when the turn order panel says the same
  if (cur) E.hud.textContent = `Round ${c.round} · ${possessive(slotName(cur))} turn`;
}

// ── areas of effect ──
const SVGNS = 'http://www.w3.org/2000/svg';
function paintAoe() {
  const E = BV.els, m = BV.m;
  if (!E?.aoe || !m) return;
  const tv = tableMode(), a = (!tv && BV.aoePrev) || m.aoe, rows = BT.rowsOf(m), svg = E.aoe;
  svg.setAttribute('viewBox', `0 0 ${m.cols} ${rows}`);
  svg.replaceChildren();
  const draw = (x, prev) => {
    const sh = BT.aoeShape(m, x), hex = BT.aoeColorHex(x.color);
    const el = document.createElementNS(SVGNS, sh.c ? 'circle' : 'polygon');
    if (sh.c) { el.setAttribute('cx', sh.c[0]); el.setAttribute('cy', sh.c[1]); el.setAttribute('r', sh.r); }
    else el.setAttribute('points', sh.pts.map((p) => p.join(',')).join(' '));
    el.setAttribute('class', `bv-aoe-shape${prev ? ' prev' : ''}`);
    el.setAttribute('style', `fill:${hex};stroke:${hex}`);
    svg.append(el);
  };
  // Moving the mouse about to aim the next circle or cube must not take the placed one (and its dot) away, or the dot could never be reached:
  // the placed shape stays drawn, and the one being aimed is drawn over it. Only aiming a cone or line, or resizing, replaces it.
  const hovering = !tv && !!BV.aoePrev && !BV.resizing && !BV.aiming;
  if (hovering && m.aoe) draw(m.aoe, false);
  if (a) draw(a, !tv && !!BV.aoePrev);
  // the white dot: drag it to make a placed area bigger or smaller (and, for a cone or line, to turn it)
  const placed = BV.resizing ? BV.aoePrev : (BV.aiming ? null : m.aoe);
  if (!tv && BM.tool === 'aoe' && placed) {
    const hd = BT.aoeHandle(m, placed), dot = document.createElementNS(SVGNS, 'circle');
    dot.setAttribute('cx', hd.x); dot.setAttribute('cy', hd.y); dot.setAttribute('r', 9 / Math.max(1, BV.els.frame.clientWidth / m.cols));
    dot.setAttribute('class', 'bv-aoe-handle'); dot.setAttribute('aria-label', 'Drag to resize');
    svg.append(dot);
  }
  if (!tv) paintAoeHits();
}
function paintAoeHits() {
  const m = BV.m, el = BV.els?.bar?.querySelector('#bvAoeHits');
  if (!el || !m) return;
  const a = BV.aoePrev || m.aoe;
  if (!a) { el.textContent = ''; return; }
  const ids = new Set(BT.aoeHits(m, a)), names = BT.tokenStates(m, S.combat).filter((s) => ids.has(s.id)).map((s) => s.name);
  el.textContent = names.length ? `Catches ${names.length}: ${names.join(', ')}` : 'Catches nobody.';
}
function buildAoeRow() {
  const set = (patch) => { Object.assign(BM.aoe, patch); BV.aoePrev = null; syncAoeRow(curMap()); };
  // Picking a shape or a spell is starting a new one: the one that is down is taken away, ready for the next to be put down.
  const startNew = (patch) => { const x = curMap(); if (x?.aoe) setMap({ ...x, aoe: null }, ['aoe']); set(patch); };
  const shapes = h('span', { class: 'bv-aoe-shapes' }, ...BT.AOE_SHAPES.map((s) => h('button', { class: 'btn small bv-tool', type: 'button', 'data-shape': s, text: BT.AOE_SHAPE_NAMES[s], title: 'Put down a new one of these', onclick: () => startNew({ shape: s }) })));
  const ft = h('input', { type: 'number', id: 'bvAoeFt', min: 1, max: 1000, step: 5, title: 'Size in feet (the radius of a circle, the length of a cone or line, the side of a cube)', 'aria-label': 'Size in feet' });
  ft.addEventListener('change', () => { const v = Math.max(1, Math.min(1000, Number(ft.value) || 5)); set({ ft: v }); const x = curMap(); if (x?.aoe) setMap({ ...x, aoe: { ...x.aoe, ft: v } }, ['aoe']); });
  const wd = h('input', { type: 'number', id: 'bvAoeW', min: 1, max: 200, step: 5, title: 'Width of the line in feet', 'aria-label': 'Width in feet' });
  wd.addEventListener('change', () => { const v = Math.max(1, Math.min(200, Number(wd.value) || 5)); set({ width: v }); const x = curMap(); if (x?.aoe) setMap({ ...x, aoe: { ...x.aoe, width: v } }, ['aoe']); });
  // bigger and smaller: the area that is down, or the next one if none is
  const scaleBy = (share) => {
    const x = curMap(), base = x?.aoe || BT.normalizeAoe({ ...BM.aoe, ax: 0.5, ay: 0.5, dx: 0.5, dy: 0.5 });
    const s = BT.aoeScale(base, share);
    set({ ft: s.ft, width: s.width });
    if (x?.aoe) setMap({ ...x, aoe: s }, ['aoe']);
  };
  const smaller = h('button', { class: 'btn small ghost', id: 'bvAoeSmaller', type: 'button', text: 'Smaller', title: 'Ten per cent smaller', onclick: () => scaleBy(-0.1) });
  const bigger = h('button', { class: 'btn small ghost', id: 'bvAoeBigger', type: 'button', text: 'Bigger', title: 'Ten per cent bigger', onclick: () => scaleBy(0.1) });
  const color = h('select', { id: 'bvAoeColor', 'aria-label': 'Colour' }, ...BT.AOE_COLORS.map((c) => h('option', { value: c.id, text: c.name })));
  color.addEventListener('change', () => { set({ color: color.value }); const x = curMap(); if (x?.aoe) setMap({ ...x, aoe: { ...x.aoe, color: color.value } }, ['aoe']); });
  const preset = h('select', { id: 'bvAoePreset', 'aria-label': 'A common spell' }, h('option', { value: '', text: 'A common spell…' }), ...BT.AOE_PRESETS.map((p, i) => h('option', { value: i, text: `${p.name} (${p.ft} ft ${BT.AOE_SHAPE_NAMES[p.shape].toLowerCase()})` })));
  preset.addEventListener('change', () => { const p = BT.AOE_PRESETS[Number(preset.value)]; if (p) startNew({ shape: p.shape, ft: p.ft, width: p.width || 5, color: p.color }); preset.value = ''; });
  const sq = h('input', { type: 'number', id: 'bvFtSq', min: 1, max: 100, title: 'How many feet one square of the grid is', 'aria-label': 'Feet per square' });
  sq.addEventListener('change', () => { const x = curMap(); if (x) setMap({ ...x, ft: Math.max(1, Math.min(100, Number(sq.value) || 5)) }, ['ft']); });
  const clear = h('button', { class: 'btn small ghost', id: 'bvAoeClear', type: 'button', text: 'Clear the shape', onclick: () => { const x = curMap(); BV.aoePrev = null; if (x) setMap({ ...x, aoe: null }, ['aoe']); } });
  return h('div', { class: 'bv-row bv-aoe-row', id: 'bvAoeRow', hidden: true },
    shapes, h('label', { class: 'bv-opt' }, 'Feet ', ft), smaller, bigger, h('label', { class: 'bv-opt bv-aoe-w' }, 'Width ', wd), color, preset,
    h('label', { class: 'bv-opt', title: 'How many feet one square of the grid is' }, 'Ft / square ', sq), clear,
    h('small', { class: 'bv-aoe-help', id: 'bvAoeHelp' }), h('small', { class: 'bv-aoe-hits', id: 'bvAoeHits' }));
}
function syncAoeRow(m) {
  const bar = BV.els?.bar;
  if (!bar || !m) return;
  const row = bar.querySelector('#bvAoeRow'), A = BM.aoe, f = document.activeElement;
  row.hidden = BM.tool !== 'aoe';
  if (row.hidden) return;
  for (const b of row.querySelectorAll('[data-shape]')) b.classList.toggle('on', b.dataset.shape === A.shape);
  const put = (sel, v) => { const el = row.querySelector(sel); if (el !== f) el.value = v; };
  put('#bvAoeFt', A.ft); put('#bvAoeW', A.width); put('#bvAoeColor', A.color); put('#bvFtSq', m.ft);
  row.querySelector('.bv-aoe-w').hidden = A.shape !== 'line';
  row.querySelector('#bvAoeHelp').textContent = m.aoe
    ? 'It is down and stays where it is. Drag it to move it. Drag the white dot (or use Bigger and Smaller, or type the feet) to get it the right size for the picture. Pick a shape or a spell to put down another.'
    : (A.shape === 'circle' || A.shape === 'cube' ? 'Click the map to drop it.' : 'Press where it starts (on a token to start from it), drag to aim, let go.');
  paintAoeHits();
}
// Aiming it: a circle or cube follows the mouse and drops on a click; a cone or line starts where you press and aims as you drag.
function wireAoe(frame) {
  const pt = (e) => { const r = frame.getBoundingClientRect(); return { fx: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), fy: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }; };
  const shapeAt = (m, o, p, e) => {
    const A = BM.aoe;
    let dx = p.fx, dy = p.fy;
    if (e && e.shiftKey && (A.shape === 'cone' || A.shape === 'line')) {          // Shift: aim in steps of 15 degrees
      const rows = BT.rowsOf(m), vx = (p.fx - o.ax) * m.cols, vy = (p.fy - o.ay) * rows, len = Math.hypot(vx, vy), ang = Math.round(Math.atan2(vy, vx) / (Math.PI / 12)) * (Math.PI / 12);
      dx = o.ax + Math.cos(ang) * len / m.cols; dy = o.ay + Math.sin(ang) * len / rows;
    }
    return BT.normalizeAoe({ ...A, ax: o.ax, ay: o.ay, dx, dy });
  };
  const originFor = (m, e, p) => {
    const tok = e.target.closest?.('.bv-token');
    const t = tok && m.tokens.find((x) => x.id === tok.dataset.id);
    return t ? { ax: t.fx, ay: t.fy } : BT.snapAoeCorner(m, p.fx, p.fy);
  };
  // Once an area is down it stays as it is: it is not aimed any more. It can be resized (the white dot), moved (drag it by its body) or cleared.
  // The aiming above only happens while there is none down, so putting another one down means picking a shape or a spell, or Clear.
  const inside = (m, a, p) => { const rows = BT.rowsOf(m); return BT.aoeContains(BT.aoeShape(m, a), p.fx * m.cols, p.fy * rows); };
  let drag = null, resize = false, mv = null;
  frame.addEventListener('pointermove', (e) => {
    const m = curMap();
    if (!m || BM.tool !== 'aoe' || S.pingMode) return;
    const p = pt(e), A = BM.aoe;
    if (resize && m.aoe) { BV.aoePrev = BT.aoeResize(m, m.aoe, p.fx, p.fy); paintAoe(); paintTokens(); return; }
    if (mv && m.aoe) { BV.aoePrev = BT.aoeMove(m, mv.a0, p.fx - mv.p0.fx, p.fy - mv.p0.fy); paintAoe(); paintTokens(); return; }
    if (m.aoe) {
      if (BV.aoePrev && !drag) { BV.aoePrev = null; paintAoe(); paintTokens(); }   // nothing follows the mouse once it is down
      frame.classList.toggle('aoe-over', !e.target.closest?.('.bv-aoe-handle') && inside(m, m.aoe, p));
      return;
    }
    if (drag) { BV.aoePrev = shapeAt(m, drag.o, p, e); paintAoe(); paintTokens(); return; }
    if (A.shape === 'circle' || A.shape === 'cube') { BV.aoePrev = shapeAt(m, BT.snapAoeCentre(m, A, p.fx, p.fy), p, e); paintAoe(); paintTokens(); }
  });
  frame.addEventListener('pointerleave', () => { frame.classList.remove('aoe-over'); if (!drag && !resize && !mv && BV.aoePrev) { BV.aoePrev = null; paintAoe(); paintTokens(); } });
  frame.addEventListener('pointerdown', (e) => {
    const m = curMap();
    if (!m || e.button !== 0 || BM.tool !== 'aoe' || S.pingMode) return;
    const p = pt(e), A = BM.aoe;
    if (m.aoe && e.target.closest?.('.bv-aoe-handle')) { resize = true; BV.resizing = true; BV.aoePrev = m.aoe; frame.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    if (m.aoe) {
      if (inside(m, m.aoe, p)) { mv = { p0: p, a0: m.aoe }; BV.resizing = true; BV.aoePrev = m.aoe; frame.classList.add('aoe-moving'); frame.setPointerCapture(e.pointerId); e.preventDefault(); }
      return;
    }
    if (A.shape === 'circle' || A.shape === 'cube') {
      const a = shapeAt(m, BT.snapAoeCentre(m, A, p.fx, p.fy), p, e);
      BV.aoePrev = null; setMap({ ...m, aoe: a }, ['aoe']); e.preventDefault(); return;
    }
    drag = { o: originFor(m, e, p) }; BV.aiming = true;
    BV.aoePrev = shapeAt(m, drag.o, { fx: drag.o.ax + 1 / m.cols, fy: drag.o.ay }, e); paintAoe(); paintTokens();
    frame.setPointerCapture(e.pointerId); e.preventDefault();
  });
  const finish = (e, commit) => {
    if (resize || mv) {
      const m = curMap(), a = BV.aoePrev, moved = !!mv;
      resize = false; mv = null; BV.resizing = false; BV.aoePrev = null; frame.classList.remove('aoe-moving');
      if (m && commit && a) { if (!moved) BM.aoe.ft = a.ft; setMap({ ...m, aoe: a }, ['aoe']); syncAoeRow(curMap()); } else { paintAoe(); paintTokens(); }
      return;
    }
    if (!drag) return;
    const m = curMap(), a = BV.aoePrev;
    drag = null; BV.aiming = false; BV.aoePrev = null;
    if (m && commit && a) setMap({ ...m, aoe: a }, ['aoe']); else { paintAoe(); paintTokens(); }
  };
  frame.addEventListener('pointerup', (e) => finish(e, true));
  frame.addEventListener('pointercancel', (e) => finish(e, false));
}

// ── the turn order on the TV ──
// For fights with miniatures on the table, as well as for maps: with showing the players the turn order switched on, the table window lists
// the order, a word for how hurt each creature is, and its conditions, in just what the players' own screens are shown. It sits beside
// the map, or fills the window when there is no map on the TV.
function renderTvOrder() {
  const box = $('#tvOrder');
  if (!box) return;
  const view = CD.publicView(S.combat), show = isDM() && view.on && tvOrderOn();
  document.body.classList.toggle('tv-order-on', show && !!liveMap());
  box.classList.toggle('solo', show && !liveMap());
  if (!show) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false;
  const cur = view.order.find((r) => r.current);
  box.replaceChildren(
    h('div', { class: 'tvo-head' }, h('span', { class: 'tvo-round', id: 'tvoRound', text: `Round ${view.round}` }), cur ? h('span', { class: 'tvo-turn', id: 'tvoTurn', text: `${possessive(cur.name)} turn` }) : null),
    h('ol', { class: 'tvo-list', id: 'tvoList' }, ...view.order.map((r) => h('li', { class: `tvo-row ${r.kind}${r.current ? ' current' : ''}${r.down ? ' down' : ''}`, 'data-name': r.name, style: `--c:${CD.colorHex(r.color)}` },
      h('span', { class: 'tvo-init', text: r.init ?? '' }),
      h('span', { class: 'tvo-name', text: r.name }),
      r.count ? h('small', { class: 'tvo-count', text: `× ${r.count}` }) : null,
      r.health ? h('span', { class: `tvo-health ${String(r.health).toLowerCase().split(' ')[0]}`, text: r.health }) : null,
      ...(r.conds || []).map((c) => h('span', { class: 'tvo-cond', text: c }))))));
}

// ── the DM's controls ──
function buildBar() {
  const m = () => curMap();
  const b = (id, text, title, onclick, cls = '') => h('button', { class: `btn small ${cls}`, id, type: 'button', text, title, onclick });
  const tool = (id, text, title) => h('button', { class: 'btn small bv-tool', id: `bvTool-${id}`, type: 'button', text, title, onclick: () => { BM.tool = id; syncBar(); } });
  const name = h('input', { type: 'text', id: 'bvName', maxlength: 80, 'aria-label': 'Name of the map' });
  name.addEventListener('change', () => { const x = m(); if (x && name.value.trim()) setMap({ ...x, name: name.value.trim() }, ['name']); });
  const cols = h('input', { type: 'number', id: 'bvCols', min: BT.MIN_COLS, max: BT.MAX_COLS, title: 'Squares across the picture', 'aria-label': 'Squares across' });
  cols.addEventListener('change', () => { const x = m(); if (x) setMap(BT.setCols(x, cols.value), ['cols', 'fog']); });
  const grid = h('input', { type: 'checkbox', id: 'bvGrid' });
  grid.addEventListener('change', () => { const x = m(); if (x) setMap({ ...x, grid: grid.checked }, ['grid']); });
  const brush = h('select', { id: 'bvBrush', title: 'How many squares wide the brush is', 'aria-label': 'Brush size' }, ...[1, 2, 3, 5].map((n) => h('option', { value: n, text: `${n} × ${n}` })));
  brush.addEventListener('change', () => { BM.brush = Number(brush.value); });
  const box = h('input', { type: 'checkbox', id: 'bvBox' });
  box.addEventListener('change', () => { BM.box = box.checked; });
  const ordOn = h('input', { type: 'checkbox', id: 'bvOrder' });
  ordOn.addEventListener('change', () => setTvOrder(ordOn.checked));
  const tokOn = h('input', { type: 'checkbox', id: 'bvTokens' });
  tokOn.addEventListener('change', () => { const x = m(); if (x) setMap({ ...x, showTokens: tokOn.checked }, ['showTokens']); });
  const addFight = b('bvAddFight', 'Add the fight', 'Tokens are added as people join the fight; this adds anyone who is still missing one', () => {
    const x = m(); if (!x) return;
    const r = BT.addFromFight(x, S.combat);
    if (!r.added) { toast(S.combat.combatants.length ? 'Everyone in the fight already has a token.' : 'Nobody is in the fight yet.'); return; }
    setMap(r.map, ['tokens']); toast(`${r.added} token${r.added === 1 ? '' : 's'} added.`);
  });
  const addTok = b('bvAddToken', '+ Token', 'A token for something else: a door, an NPC, a boulder', () => {
    const x = m(); if (!x) return;
    const n = prompt('Name of the token'); if (!n || !n.trim()) return;
    const r = BT.addToken(x, { name: n.trim(), kind: 'other', color: 'blue' });
    if (!r.token) { toast('That is as many tokens as a map can hold.'); return; }
    BM.sel = r.token.id; setMap(r.map, ['tokens']);
  });
  const clearGone = b('bvDropGone', 'Clear the gone', 'Take off the tokens of creatures that have left the fight', () => {
    const x = m(); if (!x) return;
    const r = BT.dropGone(x, S.combat); if (r.removed) setMap(r.map, ['tokens']);
  });
  const tv = b('bvTv', '', '', () => { const x = m(); if (x) putOnTv(x.id, !(liveMap()?.id === x.id)); });
  return h('div', { class: 'bv-bar', id: 'bvBar' },
    h('div', { class: 'bv-row' }, name, h('label', { class: 'bv-opt' }, 'Squares across ', cols), h('label', { class: 'bv-opt' }, grid, ' Grid'), tv,
      b('bvTable', 'Table window', 'A window with only the map, to drag onto the TV', popOutTable, 'ghost'),
      b('bvClose', 'Close', 'Put the map away (it is kept)', closeBattleView, 'ghost')),
    h('div', { class: 'bv-row' }, tool('move', 'Move tokens', 'Drag tokens; click one to change it'), tool('reveal', 'Reveal', 'Paint the fog away'), tool('hide', 'Fog', 'Paint fog back'), tool('aoe', 'Area of effect', 'Lay a spell’s area over the map: circle, cone, line or cube'),
      h('label', { class: 'bv-opt' }, 'Brush ', brush), h('label', { class: 'bv-opt' }, box, ' Box'),
      b('bvRevealAll', 'Reveal all', 'Clear all the fog', () => { const x = m(); if (x) setMap(BT.fogAll(x, false), ['fog']); }, 'ghost'),
      b('bvFogAll', 'Fog all', 'Cover the whole map', () => { const x = m(); if (x) setMap(BT.fogAll(x, true), ['fog']); }, 'ghost')),
    h('div', { class: 'bv-row' }, h('label', { class: 'bv-opt bv-strong' }, tokOn, ' Tokens on the TV'), h('label', { class: 'bv-opt bv-strong', title: 'The order, how hurt each creature is and their conditions, down the side of the TV (when showing the players the turn order is on)' }, ordOn, ' Turn order on the TV'), h('span', { class: 'bv-ordstate', id: 'bvOrderState' }, h('span', { id: 'bvOrderMsg' }), h('button', { class: 'btn small', id: 'bvShareNow', type: 'button', text: 'Show it', onclick: shareNow })), addFight, addTok, clearGone),
    buildAoeRow(),
    h('div', { class: 'bv-row bv-tok', id: 'bvTok' }));
}

function syncBar() {
  const E = BV.els, m = curMap();
  if (!E?.bar || !m) return;
  const $b = (id) => E.bar.querySelector(`#${id}`);
  const focused = document.activeElement;
  const setVal = (el, v) => { if (el !== focused) el.value = v; };
  setVal($b('bvName'), m.name); setVal($b('bvCols'), m.cols);
  { // is the order really on the TV? it needs the fight started and showing the players the order ticked (Table options in the Fight tab)
    const c = S.combat, msg = $b('bvOrderMsg'), btn = $b('bvShareNow'), box = $b('bvOrderState');
    const st = !tvOrderOn() ? '' : !c.combatants.length ? 'No fight is running.' : !c.started ? 'Shows once you press Start combat.' : !c.share ? 'Not showing: the players are not being shown the order.' : 'Showing on the TV.';
    msg.textContent = st; box.hidden = !st; box.className = `bv-ordstate${st.startsWith('Showing') ? ' ok' : st.startsWith('Not') ? ' bad' : ''}`;
    btn.hidden = !(tvOrderOn() && c.started && !c.share);
  }
  $b('bvGrid').checked = m.grid; $b('bvBox').checked = BM.box; $b('bvTokens').checked = m.showTokens; $b('bvOrder').checked = tvOrderOn(); $b('bvBrush').value = String(BM.brush);
  for (const t of ['move', 'reveal', 'hide']) $b(`bvTool-${t}`).classList.toggle('on', BM.tool === t);
  const onTv = liveMap()?.id === m.id;
  const tv = $b('bvTv');
  tv.textContent = onTv ? 'On the TV: blank it' : 'Put on the TV';
  tv.classList.toggle('gold', !onTv); tv.classList.toggle('ghost', onTv);
  tv.title = onTv ? 'The TV shows this map. Press to blank it.' : 'Show this map on the TV';
  $b('bvDropGone').hidden = !BT.tokenStates(m, S.combat).some((s) => s.gone);
  E.frame.classList.toggle('painting', BM.tool !== 'move');
  syncAoeRow(m);
  // the token that is picked, if any
  const box = $b('bvTok'), t = BM.sel ? m.tokens.find((x) => x.id === BM.sel) : null;
  if (box.contains(focused) && t) return;
  if (!t) { box.replaceChildren(); box.hidden = true; return; }
  box.hidden = false;
  const st = BT.tokenStates(m, S.combat).find((s) => s.id === t.id);
  const nm = h('input', { type: 'text', id: 'bvTokName', maxlength: 60, value: t.name, disabled: !!t.cid, title: t.cid ? 'Named after its creature in the fight' : '', 'aria-label': 'Name of the token' });
  nm.addEventListener('change', () => { const x = m && curMap(); if (x && nm.value.trim()) setMap(BT.updateToken(x, t.id, { name: nm.value.trim() }), ['tokens']); });
  const size = h('select', { id: 'bvTokSize', 'aria-label': 'Size of the token' }, ...[[1, 'Medium'], [2, 'Large'], [3, 'Huge'], [4, 'Gargantuan']].map(([n, l]) => h('option', { value: n, text: `${l} (${n} × ${n})`, selected: t.size === n })));
  size.addEventListener('change', () => { const x = curMap(); if (x) setMap(BT.updateToken(x, t.id, { size: Number(size.value) }), ['tokens']); });
  const on = h('input', { type: 'checkbox', id: 'bvTokOn', checked: t.on });
  on.addEventListener('change', () => { const x = curMap(); if (x) setMap(BT.updateToken(x, t.id, { on: on.checked }), ['tokens']); });
  box.replaceChildren(h('b', { text: st?.name || t.name }), nm, size, h('label', { class: 'bv-opt' }, on, ' Show on the TV'),
    t.cid ? null : h('div', { class: 'bv-sw' }, ...CD.COLORS.map((c) => h('button', { class: `cb-sw${c.id === t.color ? ' on' : ''}`, type: 'button', style: `--c:${c.hex}`, title: c.name, 'aria-label': c.name,
      onclick: () => { const x = curMap(); if (x) setMap(BT.updateToken(x, t.id, { color: c.id }), ['tokens']); } }))),
    h('button', { class: 'btn small ghost', id: 'bvTokDel', type: 'button', text: 'Remove', onclick: () => { const x = curMap(); BM.sel = null; if (x) setMap(BT.removeToken(x, t.id), ['tokens']); } }));
}

// Dragging on the map: tokens move, the brush paints fog.
// A ping on the battle map: the spot is kept as a fraction of the picture, so it lands in the same place on the DM's screen and the TV.
function battlePing(fx, fy) {
  const m = curMap();
  if (!m) return;
  setPingMode(false);
  S.store.sendPing({ pageId: `bm:${m.id}`, x: Math.round(fx * 10000) / 10000, y: Math.round(fy * 10000) / 10000, by: myName() || (isDM() ? 'The DM' : 'Someone') })
    .catch((e) => toast('Ping failed: ' + e.message));
}
function showBattleRipple(p) {
  const E = BV.els, m = BV.m;
  if (!E || !m || `bm:${m.id}` !== p.pageId || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  const el = h('div', { class: 'ping-wrap bv-ping', style: `left:${p.x * 100}%;top:${p.y * 100}%`, html: `<div class="ping"><i></i><i></i><i></i><b>${esc(p.by)}</b></div>` });
  E.frame.append(el);
  setTimeout(() => el.remove(), 4200);
}
// Torchlight over the battle map: a dim, flickering pool of light that follows the mouse.
function paintBattleTorch() {
  const E = BV.els;
  if (!E?.torch) return;
  E.torch.classList.toggle('show', !!S.torch);
}
function wireBattleInput(frame) {
  wireAoe(frame);
  frame.addEventListener('contextmenu', (e) => { e.preventDefault(); const r = frame.getBoundingClientRect(); battlePing(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); });
  const pt = (e) => { const r = frame.getBoundingClientRect(); return { fx: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), fy: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }; };
  const strokeCells = (d, m) => {
    if (d.box) return BT.boxCells(m, d.c0, d.r0, d.c, d.r);
    return BT.lineCells(d.pc, d.pr, d.c, d.r).flatMap(([c, r]) => BT.brushCells(m, c, r, BM.brush));
  };
  const preview = (d, m) => { d.work = d.box ? BT.paintFog(d.base, strokeCells(d, m), d.hidden) : BT.paintFog(d.work, strokeCells(d, m), d.hidden); BV.preview = d.work; paintFogLayer(); };
  frame.addEventListener('pointerdown', (e) => {
    const m = curMap();
    if (!m || e.button !== 0) return;
    if (S.pingMode) { const q = pt(e); battlePing(q.fx, q.fy); e.preventDefault(); return; }
    if (BM.tool === 'aoe') return;   // wireAoe handles it
    if (BM.tool === 'move') {
      const el = e.target.closest('.bv-token');
      if (!el) { if (BM.sel) { BM.sel = null; paintTokens(); syncBar(); } return; }
      BM.drag = { kind: 'token', id: el.dataset.id, el, moved: false, x0: e.clientX, y0: e.clientY, at: pt(e) };
    } else {
      const { c, r } = BT.cellOf(m, pt(e).fx, pt(e).fy);
      BM.drag = { kind: 'fog', hidden: BM.tool === 'hide', box: BM.box, base: m, work: m, c0: c, r0: r, c, r, pc: c, pr: r };
      preview(BM.drag, m);
    }
    frame.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  frame.addEventListener('pointermove', (e) => {
    const d = BM.drag, m = curMap();
    if (!d || !m) return;
    const p = pt(e);
    if (d.kind === 'token') {
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
      d.moved = true; d.at = p; d.el.classList.add('drag');
      d.el.style.left = `${p.fx * 100}%`; d.el.style.top = `${p.fy * 100}%`;
    } else {
      const { c, r } = BT.cellOf(m, p.fx, p.fy);
      if (c === d.c && r === d.r) return;
      d.pc = d.c; d.pr = d.r; d.c = c; d.r = r;
      preview(d, m);
    }
  });
  const end = (e, commit) => {
    const d = BM.drag;
    if (!d) return;
    BM.drag = null; BV.preview = null;
    const m = curMap();
    if (m && commit) {
      if (d.kind === 'token') {
        if (d.moved) setMap(BT.moveToken(m, d.id, d.at.fx, d.at.fy), ['tokens']);
        else { BM.sel = BM.sel === d.id ? null : d.id; paintTokens(); syncBar(); }
      } else setMap({ ...m, fog: d.work.fog }, ['fog']);
    } else renderBattle();
  };
  frame.addEventListener('pointerup', (e) => end(e, true));
  frame.addEventListener('pointercancel', (e) => end(e, false));
}

// ─── DM editors ─────────────────────────────────────────────────────
function field(label, input, hint) {
  // A <label> forwards clicks on its text to the first control inside it, which is only
  // safe when the field is a single input. Composite fields (with buttons) get a plain div.
  const single = input.matches?.('input, select, textarea');
  return h(single ? 'label' : 'div', { class: 'field' }, h('span', { text: label }), input, hint ? h('small', { html: hint }) : null);
}

function imageField(value) {
  const input = h('input', { type: 'text', name: 'image', value: value || '', placeholder: 'maps/my-map.png or https://…' });
  const wrap = h('div', { class: 'image-field' }, input);
  if (S.store.canUpload) {
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const btn = h('button', { type: 'button', class: 'btn small ghost', text: 'Upload…', onclick: () => file.click() });
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      btn.disabled = true; btn.textContent = 'Uploading…';
      try { input.value = await S.store.uploadImage(f); toast('Image uploaded.'); }
      catch (e) { toast('Upload failed: ' + e.message); }
      btn.disabled = false; btn.textContent = 'Upload…';
    });
    wrap.append(btn, file);
  }
  return wrap;
}

// ─── pictures for pins and document pages ───────────────────────────
// A pin/page with `picture: true` has its image in the separate pictures store, fetched
// only when shown. `pictureAt` changes whenever it's replaced, so old copies aren't reused.
// (Older pins may still use a plain `image` link; that keeps working.)
const pictureCache = new Map();
function loadPicture(owner) {
  const key = `${owner.id}:${owner.pictureAt || 0}`;
  if (!pictureCache.has(key)) {
    pictureCache.set(key, S.store.getPicture(owner.id).then((src) => {
      if (!src) pictureCache.delete(key); // don't remember a miss; it may just not be saved yet
      return src;
    }));
  }
  return pictureCache.get(key);
}

function pictureImg(owner, cls) {
  if (owner.picture) {
    const img = h('img', { class: `${cls} loading`, alt: '' });
    loadPicture(owner).then((src) => {
      if (src) { img.src = src; img.classList.remove('loading'); } else img.remove();
    });
    return img;
  }
  return safeImg(owner.image) ? h('img', { class: cls, src: owner.image, alt: '' }) : null;
}

// Shrink a picked image to banner size (longest side ~1100px), keeping its shape.
async function shrinkBanner(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    for (const [max, q] of [[1100, 0.8], [900, 0.68], [700, 0.6]]) {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let out = c.toDataURL('image/webp', q);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
      if (out.length < 700_000) return out; // stays well inside a database record's 1 MB limit
    }
    throw new Error('too large');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The click-or-drop picture box for pins and document pages. Read the outcome with .result():
// {mode:'keep'} | {mode:'new', data} | {mode:'remove'} | {mode:'link', link}
function pictureField(owner, label = 'Picture (optional)') {
  let state = { mode: 'keep' };
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const box = h('div', { class: 'picture-drop', tabindex: '0', role: 'button', 'aria-label': 'Choose a picture' });
  const remove = h('button', { type: 'button', class: 'btn small ghost', text: 'Remove picture' });
  const link = h('input', { type: 'text', placeholder: 'or paste an image link', value: owner.picture ? '' : (owner.image || '') });
  const show = (src) => {
    box.replaceChildren(src ? h('img', { src, alt: '' }) : h('span', { html: 'Click or drop a picture here<br><small>a scene, a building, a handout…</small>' }));
    remove.hidden = !src;
  };
  const load = async (f) => {
    if (!f || !f.type.startsWith('image/')) { toast("That file isn't an image."); return; }
    box.classList.add('busy');
    try { const data = await shrinkBanner(f); state = { mode: 'new', data }; link.value = ''; show(data); }
    catch { toast("Couldn't use that image. Try a PNG or JPG."); }
    box.classList.remove('busy');
  };
  box.addEventListener('click', () => file.click());
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
  box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', (e) => { e.preventDefault(); box.classList.remove('over'); load(e.dataTransfer.files[0]); });
  file.addEventListener('change', () => load(file.files[0]));
  remove.addEventListener('click', () => { state = { mode: 'remove' }; link.value = ''; show(''); });
  link.addEventListener('change', () => {
    const v = link.value.trim();
    state = v ? { mode: 'link', link: v } : { mode: 'remove' };
    show(safeImg(v) ? v : '');
  });
  show(owner.picture ? '' : (safeImg(owner.image) ? owner.image : ''));
  if (owner.picture) loadPicture(owner).then((src) => { if (state.mode === 'keep') show(src || ''); });
  const wrap = field(label, h('div', { class: 'picture-field' }, box, h('div', { class: 'row' }, link, remove), file),
    'Shrunk automatically and stored in the atlas. No GitHub upload needed.');
  wrap.result = () => state;
  return wrap;
}

// Fold a pictureField outcome into the record being saved (before the save)…
function pictureData(result) {
  if (result.mode === 'new') return { picture: true, pictureAt: Date.now(), image: '' };
  if (result.mode === 'remove') return { picture: false, image: '' };
  if (result.mode === 'link') return { picture: false, image: result.link };
  return {};
}
// …and store or clear the picture itself once we know the record's id (after the save).
async function savePicture(id, kind, result, data, hadPicture) {
  if (result.mode === 'new') {
    await S.store.savePicture(id, kind, result.data);
    pictureCache.set(`${id}:${data.pictureAt}`, Promise.resolve(result.data));
  } else if ((result.mode === 'remove' || result.mode === 'link') && hadPicture) {
    await S.store.savePicture(id, kind, null);
  }
}

function openPinEditor(id, pos) {
  S.pinId = id;
  highlightPin();
  S.ghost?.remove(); S.ghost = null;
  if (!id && pos) {
    S.ghost = L.marker(toLatLng(pos.x, pos.y), {
      icon: L.divIcon({ className: 'pin-wrap', html: pinHTML({ title: 'New location', kind: 'place' }, 0, 0), iconSize: [44, 56], iconAnchor: [22, 54] }),
      interactive: false,
    }).addTo(S.map);
  }
  S.panel = { type: 'editPin', id: id || 'new', pos };
  renderPanel();
  $('#panelBody input[name=title]')?.focus();
}

function pinEditor() {
  const isNew = S.panel.id === 'new';
  const p = isNew ? { title: '', kind: 'place', body: '', hidden: false } : pinById(S.panel.id);
  if (!p) return h('p', { text: 'This pin no longer exists.' });
  const kind = h('select', { name: 'kind' }, Object.entries(KINDS).map(([k, v]) => h('option', { value: k, selected: k === (p.kind || 'place'), text: v.label })));
  const link = h('select', { name: 'linkPage' }, h('option', { value: '', text: 'None' }),
    S.pages.filter((pg) => pg.id !== S.pageId).map((pg) => h('option', { value: pg.id, selected: pg.id === p.linkPage, text: `${pg.title} (${pg.type})` })));
  const body = h('textarea', { name: 'body', rows: 9 }); body.value = p.body || '';
  const picture = pictureField(p);
  const form = h('form', { class: 'editor' },
    h('h2', { class: 'codex-title', text: isNew ? 'New location' : 'Edit location' }),
    field('Name', h('input', { name: 'title', required: true, maxlength: 120, value: p.title })),
    field('Kind', kind),
    field('Description', body, 'Formatting: **bold**, *italic*, - list items, &gt; quote. Link to another place with [[Its Name]].'),
    picture,
    field('Links to page', link, 'Clicking through opens this page, for example a city map from the world map.'),
    secretField(isNew ? null : p.id),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'noLabel', checked: !!p.noLabel }), ' Hide this pin’s name on the map (the map already has it printed)'),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'hidden', checked: !!p.hidden }), ' Hidden from players (DM only)'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'submit', text: isNew ? 'Place it' : 'Save' }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => (isNew ? closePanel() : openPin(p.id)) }),
      !isNew ? h('button', { class: 'btn danger', type: 'button', text: 'Delete', onclick: async () => {
        if (!confirm(`Delete "${p.title}" and remove it from the map?`)) return;
        await S.store.deletePin(p.id).catch((e) => toast(e.message));
        if (p.picture) S.store.savePicture(p.id, 'pin', null).catch(() => {});
        closePanel();
      } }) : null));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = {
      title: fd.get('title').trim(), kind: fd.get('kind'), body: fd.get('body'),
      linkPage: fd.get('linkPage'), hidden: fd.get('hidden') === 'on', noLabel: fd.get('noLabel') === 'on',
    };
    const pic = picture.result();
    Object.assign(data, pictureData(pic));
    try {
      if (isNew) {
        Object.assign(data, S.panel.pos, { pageId: S.pageId, pageHidden: !!currentPage().hidden });
        S.panel = { type: 'pin', id: null, saving: true };
        const id = await S.store.savePin(data);
        await savePicture(id, 'pin', pic, data, false);
        await saveSecret(id, fd);
        S.ghost?.remove(); S.ghost = null;
        openPin(id);
      } else {
        await S.store.savePin(data, p.id);
        await savePicture(p.id, 'pin', pic, data, !!p.picture);
        await saveSecret(p.id, fd);
        openPin(p.id);
      }
    } catch (err) { toast('Could not save: ' + err.message); }
  });
  return form;
}

function openPageEditor(id) {
  closeTOC();
  S.panel = { type: 'editPage', id: id || 'new' };
  renderPanel();
  $('#panelBody input[name=title]')?.focus();
}

// Where a page sits in Contents. New pages default to nesting under the page you're on.
function parentField(p, isNew) {
  const blocked = new Set(isNew ? [] : [p.id, ...descendantsOf(p.id)]); // no loops
  const current = isNew ? (S.pageId || '') : (p._parent || '');
  const sel = h('select', { name: 'parent' },
    h('option', { value: '', selected: !current, text: '(Top level)' }),
    S.pages.filter((pg) => !blocked.has(pg.id)).map((pg) =>
      h('option', { value: pg.id, selected: pg.id === current, text: `${' '.repeat(pg._depth)}${pg.title}` })));
  return field('Nested under', sel, 'Where this page sits in Contents, e.g. a town map under its dukedom, or an inn under its town.');
}

function pageEditor() {
  const isNew = S.panel.id === 'new';
  const p = isNew ? { type: 'map', title: '', subtitle: '', body: '', image: '', hidden: false } : pageById(S.panel.id);
  if (!p) return h('p', { text: 'This page no longer exists.' });
  const body = h('textarea', { name: 'body', rows: 10 }); body.value = p.body || '';
  const mapImage = field('Map image', imageField(p.type === 'map' ? p.image : ''),
    S.store.canUpload ? 'Upload a PNG, or paste a URL.' : 'Put the PNG in the site\'s <b>maps/</b> folder, commit it, and type its path here.');
  const picture = pictureField(p.type === 'doc' ? p : {}, 'Header picture (optional)');
  const showFor = (type) => { mapImage.hidden = type !== 'map'; picture.hidden = type !== 'doc'; };
  showFor(p.type);
  const typeSel = isNew ? field('Type', h('div', { class: 'seg', onchange: (e) => showFor(e.target.value) },
    h('label', {}, h('input', { type: 'radio', name: 'type', value: 'map', checked: true }), ' Map'),
    h('label', {}, h('input', { type: 'radio', name: 'type', value: 'doc' }), ' Document'))) : null;
  const form = h('form', { class: 'editor' },
    h('h2', { class: 'codex-title', text: isNew ? 'Add a page' : 'Edit page' }),
    typeSel,
    field('Title', h('input', { name: 'title', required: true, maxlength: 120, value: p.title })),
    field('Subtitle', h('input', { name: 'subtitle', maxlength: 160, value: p.subtitle || '' })),
    parentField(p, isNew),
    mapImage,
    picture,
    field(p.type === 'map' && !isNew ? 'About this map' : 'Text', body, 'Formatting: # heading, **bold**, *italic*, - list items, &gt; quote, [[Link to a place]].'),
    secretField(isNew ? null : p.id),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'labels', checked: isNew || !!p.labels }), ' Show pin names on the map (turn off if the map already has names printed on it)'),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'hidden', checked: !!p.hidden }), ' Hidden from players (DM only)'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'submit', text: isNew ? 'Add page' : 'Save' }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => { closePanel(); if (!isNew) renderPage(); } }),
      !isNew ? h('button', { class: 'btn danger', type: 'button', text: 'Delete page', onclick: async () => {
        const kids = childrenOf(p.id);
        const kidNote = kids.length ? ` Its ${kids.length} sub-map${kids.length > 1 ? 's' : ''} will move up a level.` : '';
        if (!confirm(`Delete "${p.title}" and every pin on it?${kidNote} Notes stay in the database but will be orphaned.`)) return;
        const idx = S.pages.indexOf(p);
        const fallback = S.pages[idx - 1] || S.pages[idx + 1];
        closePanel();
        await Promise.all(kids.map((k) => S.store.savePage({ parent: p._parent || '' }, k.id))).catch((e) => toast(e.message));
        await S.store.deletePage(p.id).catch((e) => toast(e.message));
        if (p.picture) S.store.savePicture(p.id, 'page', null).catch(() => {});
        if (fallback) goToPage(fallback.id, { instant: true });
      } }) : null));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = {
      title: fd.get('title').trim(), subtitle: fd.get('subtitle').trim(), body: fd.get('body'),
      hidden: fd.get('hidden') === 'on', labels: fd.get('labels') === 'on',
      parent: fd.get('parent') || '',
    };
    const type = isNew ? fd.get('type') : p.type;
    const pic = type === 'doc' ? picture.result() : { mode: 'keep' };
    if (type === 'map') data.image = (fd.get('image') || '').trim();
    else Object.assign(data, pictureData(pic));
    try {
      if (isNew) {
        data.type = type;
        const sibs = childrenOf(data.parent); // add it after the last page at that level
        data.order = sibs.length ? Math.max(...sibs.map((pg) => pg.order ?? 0)) + 1 : 0;
        if (data.parent) { tocOpen.add(data.parent); lsSet('atlas-toc-open', JSON.stringify([...tocOpen])); }
        closePanel(true);
        const id = await S.store.savePage(data);
        await savePicture(id, 'page', pic, data, false);
        await saveSecret(id, fd);
        if (pageById(id)) goToPage(id); else S.pendingPage = id;
      } else {
        closePanel(true);
        await S.store.savePage(data, p.id);
        await savePicture(p.id, 'page', pic, data, !!p.picture);
        await saveSecret(p.id, fd);
        if (p.id === S.pageId) renderPage();
      }
    } catch (err) { toast('Could not save: ' + err.message); }
  });
  return form;
}

// ─── search ─────────────────────────────────────────────────────────
function openSearch() {
  $('#search').hidden = false;
  const input = $('#searchInput');
  input.value = '';
  runSearch('');
  input.focus();
}
function closeSearch() { $('#search').hidden = true; }

function runSearch(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...fields) => words.every((w) => fields.join(' ').toLowerCase().includes(w));
  const hitTitle = (r) => (words.length && words.every((w) => r.label.toLowerCase().includes(w)) ? 1 : 0);
  const results = [
    ...S.pages.filter((p) => hit(p.title, p.subtitle || '', p.body || '')).map((p) => ({
      label: p.title, sub: p.type === 'map' ? 'Map' : 'Document', icon: '<span class="res-dot"></span>',
      go: () => goToPage(p.id),
    })),
    ...S.people.filter((p) => hit(p.name, p.title || '', p.group || '', p.body || '')).map((p) => ({
      label: p.name, sub: ['Person', p.title, p.group].filter(Boolean).join(' · '), icon: avatarHTML(p, 'res-avatar'),
      go: () => openPerson(p.id),
    })),
    ...S.pins.filter((p) => pageById(p.pageId) && hit(p.title, p.body || '', kindOf(p).label)).map((p) => ({
      label: p.title, sub: `${kindOf(p).label} · ${pageById(p.pageId).title}`, icon: glyph(kindOf(p), 18),
      go: () => openPin(p.id, { fly: true }),
    })),
    ...S.journal.filter((e) => (!e.draft || canWriteJournal()) && hit(e.title, e.body || '', `session ${e.n}`)).map((e) => ({
      label: `Session ${e.n}: ${e.title}`, sub: ['Session journal', fmtJournalDate(e.date), Number.isInteger(e.gameDay) ? CAL.formatDate(e.gameDay, true) : '', e.draft ? 'draft' : ''].filter(Boolean).join(' \u00b7 '),
      icon: '<span class="res-dot"></span>', go: () => openJournal(e.id),
    })),
  ].sort((a, b) => hitTitle(b) - hitTitle(a)).slice(0, 40);
  const ul = $('#searchResults');
  ul.replaceChildren(...results.map((r, i) => h('li', {},
    h('button', { class: `res${i === 0 ? ' sel' : ''}`, onclick: () => { closeSearch(); r.go(); }, html: `${r.icon}<span><strong>${esc(r.label)}</strong><small>${esc(r.sub)}</small></span>` }))));
  if (!results.length) ul.append(h('li', { class: 'muted', text: 'Nothing found in the atlas.' }));
}

// ─── misc chrome ────────────────────────────────────────────────────
let toastTimer;
function toast(msg, actionLabel, action) {
  const t = $('#toast');
  t.replaceChildren(h('span', { text: msg }));
  if (actionLabel) t.append(h('button', { text: actionLabel, onclick: () => { t.classList.remove('show'); action(); } }));
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), actionLabel ? 9000 : 4500);
}

function parseHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  return { p: q.get('p'), pin: q.get('pin'), person: q.get('person') };
}
function updateHash() {
  if (!S.pageId) return;
  const person = S.panel?.type === 'person' ? S.panel.id : null;
  const hash = `#p=${encodeURIComponent(S.pageId)}${S.pinId ? `&pin=${encodeURIComponent(S.pinId)}` : ''}${person ? `&person=${encodeURIComponent(person)}` : ''}`;
  if (location.hash !== hash) history.replaceState(null, '', hash);
}

function setupChrome() {
  $('#tocBtn').onclick = () => (document.body.classList.contains('toc-open') ? closeTOC() : openTOC());
  $('#tocClose').onclick = closeTOC;
  $('#scrim').onclick = closeTOC;
  $('#addPageBtn').onclick = () => openPageEditor(null);
  $('#backupBtn').onclick = () => { closeTOC(); openBackup(); };
  if (isDM() && S.store.importSeed && ['localhost', '127.0.0.1'].includes(location.hostname)) {
    $('#addPageBtn').after(h('button', { class: 'btn ghost', style: 'width:100%;margin-top:8px', text: 'Import new starter content', onclick: syncSeed }));
  }
  $('#prevBtn').onclick = $('#cornerPrev').onclick = () => step(-1);
  $('#nextBtn').onclick = $('#cornerNext').onclick = () => step(1);
  $('#panelClose').onclick = () => closePanel();
  $('#aboutBtn').onclick = openAbout;
  $('#aboutTab').onclick = openAbout;
  $('#searchBtn').onclick = openSearch;
  $('#peopleBtn').onclick = () => (S.panel?.type === 'people' ? closePanel() : openPeople());
  $('#journalBtn').onclick = () => (S.panel?.type === 'journal' ? closePanel() : openJournal());
  $('#renownBtn').onclick = () => (S.panel?.type === 'renown' ? closePanel() : openRenownList());
  $('#marketBtn').onclick = () => (S.panel?.type === 'market' ? closePanel() : openMarket());
  $('#backpackBtn').onclick = () => (S.panel?.type === 'backpack' ? closePanel() : openBackpack());
  $('#handoutsBtn').onclick = () => (S.panel?.type === 'handouts' ? closePanel() : openHandouts());
  setupHandoutModal();
  updateHandoutsButton();
  $('#calendarBtn').onclick = () => (S.panel?.type === 'calendar' ? closePanel() : openCalendar());
  updateCalButton();
  refreshBackpackViews();
  $('#pingBtn').onclick = () => setPingMode(!S.pingMode);
  $('#editBtn').onclick = () => setEdit(!S.edit);
  $('#combatBtn').onclick = () => (CB.open ? closeCombat() : openCombat());
  $('#torchBtn').onclick = () => {
    S.torch = !S.torch;
    $('#torchBtn').classList.toggle('on', S.torch);
    $('#torch').classList.toggle('show', S.torch);
    paintBattleTorch();
    if (BV.els?.torch) { const r = BV.els.stage.getBoundingClientRect(); BV.els.torch.style.setProperty('--tx', `${r.width / 2}px`); BV.els.torch.style.setProperty('--ty', `${r.height / 2}px`); }
    const r = $('#mapWrap').getBoundingClientRect();
    $('#torch').style.setProperty('--tx', `${r.width / 2}px`);
    $('#torch').style.setProperty('--ty', `${r.height / 2}px`);
  };
  $('#resetDemo').onclick = () => { if (confirm('Erase all demo changes and restore the sample atlas?')) S.store.reset(); };

  const dmBtn = $('#dmBtn');
  if (S.store.mode === 'local') {
    // demo: the button just toggles DM mode
    dmBtn.textContent = isDM() ? 'DM ✓' : 'DM';
    dmBtn.title = isDM() ? 'Leave DM mode' : 'Enter DM mode (demo)';
    dmBtn.classList.toggle('on', isDM());
    dmBtn.onclick = () => (isDM() ? S.store.signOut() : S.store.signIn());
  } else {
    // live: everyone is signed in with Google; the button shows who and signs out
    const first = (S.store.displayName || S.store.email).split(/[\s@]/)[0];
    dmBtn.textContent = isDM() ? 'DM ✓' : first;
    dmBtn.title = `Signed in as ${S.store.email}${isDM() ? ' (DM)' : ''}. Click to sign out.`;
    dmBtn.classList.toggle('on', isDM());
    dmBtn.onclick = () => { if (confirm(`Sign out of ${S.store.email}?`)) S.store.signOut(); };
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.wiki');
    if (!a) return;
    e.preventDefault();
    if (a.dataset.kind === 'pin') openPin(a.dataset.id, { fly: true });
    else if (a.dataset.kind === 'person') openPerson(a.dataset.id);
    else goToPage(a.dataset.id);
  });

  $('#search').addEventListener('click', (e) => { if (e.target.id === 'search') closeSearch(); });
  $('#searchInput').addEventListener('input', (e) => runSearch(e.target.value));
  $('#searchInput').addEventListener('keydown', (e) => {
    const items = $$('#searchResults .res');
    let i = items.findIndex((x) => x.classList.contains('sel'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[i]?.classList.remove('sel');
      i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[i]?.classList.add('sel');
      items[i]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { items[Math.max(0, i)]?.click(); }
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (e.key === 'Escape') {
      if (!$('#handoutModal').hidden) closeHandoutModal();
      else if (!$('#search').hidden) closeSearch();
      else if (S.pingMode) setPingMode(false);
      else if (S.placeShop) { const id = S.placeShop; S.placeShop = null; modeHint(); openShop(id); }
      else if (document.body.classList.contains('toc-open')) closeTOC();
      else if (BM.open && !tableMode() && !typing) closeBattleView();
      else if (S.panel && !typing) closePanel();
      return;
    }
    if (typing) return;
    if (e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openSearch(); }
    else if (e.key === 'ArrowRight' && !e.altKey) step(1);
    else if (e.key === 'ArrowLeft' && !e.altKey) step(-1);
  });

  // swipe between pages on documents (maps use drag for panning)
  let sx = null;
  $('#docView').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  $('#docView').addEventListener('touchend', (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 80) step(dx < 0 ? 1 : -1);
    sx = null;
  });
}

// ─── ambient embers ─────────────────────────────────────────────────
function startEmbers() {
  if (reduced) return;
  const c = $('#embers');
  const ctx = c.getContext('2d');
  let w, hgt, dpr;
  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = c.width = innerWidth * dpr; hgt = c.height = innerHeight * dpr;
  };
  resize();
  addEventListener('resize', resize);
  const spawn = (y) => ({ x: Math.random() * w, y: y ?? hgt + 10, r: (Math.random() * 1.6 + 0.6) * dpr, v: (Math.random() * 0.35 + 0.15) * dpr, p: Math.random() * 6.28, life: Math.random() });
  const motes = Array.from({ length: 38 }, () => spawn(Math.random() * hgt));
  const frame = () => {
    if (!document.hidden) {
      ctx.clearRect(0, 0, w, hgt);
      for (const m of motes) {
        m.y -= m.v; m.p += 0.012; m.x += Math.sin(m.p) * 0.3 * dpr;
        if (m.y < -10) Object.assign(m, spawn());
        const a = 0.25 + 0.35 * Math.abs(Math.sin(m.p * 1.7 + m.life * 6));
        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 4);
        g.addColorStop(0, `rgba(255,190,110,${a})`);
        g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 4, 0, 6.283); ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot();
