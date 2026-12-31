import { CHAR_BY_ID, CHARACTERS } from './characters.js';
import { t } from './i18n/index.js';

// Persistent progression between runs: soul shards, altar upgrades, lifetime stats, unlocked heroes, codex.
const KEY = 'skullbonk.meta';

export const ALTAR = [
  { id: 'hp', icon: 'heart', val: lv => lv * 10, max: 5, cost: 20, apply: (S, U, lv) => { S.maxHp += lv * 10; S.hp = S.maxHp; } },
  { id: 'might', icon: 'fist', val: lv => lv * 5, max: 5, cost: 25, apply: (S, U, lv) => { U.might *= 1 + lv * 0.05; } },
  { id: 'speed', icon: 'boots', val: lv => lv * 3, max: 5, cost: 20, apply: (S, U, lv) => { U.speed *= 1 + lv * 0.03; } },
  { id: 'magnet', icon: 'swirl', val: lv => lv * 10, max: 3, cost: 15, apply: (S, U, lv) => { U.magnet *= 1 + lv * 0.1; } },
  { id: 'reroll', icon: 'dice', val: lv => lv, max: 3, cost: 30, apply: (S, U, lv) => { S.rerolls += lv; } },
  { id: 'luck', icon: 'clover', val: lv => lv, max: 3, cost: 40, apply: (S, U, lv) => { U.luck += lv; } },
  { id: 'greed', icon: 'trophy', val: lv => lv * 15, max: 4, cost: 25, apply: (S, U, lv) => { U.xpMul *= 1 + lv * 0.05; U.goldMul *= 1 + lv * 0.15; } },
  { id: 'pick', icon: 'dagger', val: () => 0, max: 1, cost: 60, apply: () => {} },
  { id: 'revive', icon: 'sparkle', val: () => 0, max: 1, cost: 100, apply: (S) => { S.revives = 1; } },
];
for (const a of ALTAR) {
  Object.defineProperty(a, 'name', { get: () => t(`altar.${a.id}.name`) });
  a.desc = lv => t(`altar.${a.id}.desc`, { v: a.val(lv) });
}

const freshStats = () => ({
  totalKills: 0,
  totalUrns: 0,
  totalDashes: 0,
  totalGold: 0,
  totalBosses: 0,
  bestTime: 0,
  bestLevel: 1,
  desertTime: 0,
  volcanoTime: 0,
  evolutions: 0,
  wins: 0,
});

const freshMeta = () => ({
  souls: 0,
  up: {},
  codex: { m: [], i: [], w: [], e: [] },
  stats: freshStats(),
  startWeapon: 'bone',
  charId: 'bonk',
  mapId: 'valley',
  tier: 1,
  mathGrade: 'ef6',
  unlockedChars: ['bonk', 'ignis'],
});

function mergeMeta(base, saved) {
  return {
    ...base,
    ...saved,
    mathGrade: saved.mathGrade || base.mathGrade,
    codex: { ...base.codex, ...(saved.codex || {}) },
    stats: { ...base.stats, ...(saved.stats || {}) },
    unlockedChars: Array.isArray(saved.unlockedChars) ? [...new Set([...base.unlockedChars, ...saved.unlockedChars])] : base.unlockedChars,
  };
}

function loadMeta() {
  const fresh = freshMeta();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return mergeMeta(fresh, saved);
  } catch { return fresh; }
}

const meta = loadMeta();

if (typeof window !== 'undefined' && window.desktopApi?.loadSave) {
  window.desktopApi.loadSave().then(data => {
    if (data && typeof data === 'object') {
      Object.assign(meta, mergeMeta(freshMeta(), data));
      try { localStorage.setItem(KEY, JSON.stringify(meta)); } catch { /* ignore */ }
      dispatchEvent(new Event('progressreset'));
    }
  }).catch(() => {});
}

export const getMeta = () => meta;
export const altarLevel = id => meta.up[id] || 0;
export const isCharUnlocked = id => meta.unlockedChars.includes(id) || (CHAR_BY_ID[id]?.cost ?? 0) === 0;

let saveTimer = 0;
export function saveMeta() {
  try { localStorage.setItem(KEY, JSON.stringify(meta)); } catch { /* private mode */ }
  if (typeof window !== 'undefined' && window.desktopApi?.writeSave) {
    window.desktopApi.writeSave(meta);
  }
}

function saveMetaThrottled() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = 0; saveMeta(); }, 2500);
}

export function buyCharacter(id) {
  const c = CHAR_BY_ID[id];
  if (!c || isCharUnlocked(id) || meta.souls < c.cost) return false;
  meta.souls -= c.cost;
  meta.unlockedChars.push(id);
  meta.charId = id;
  saveMeta();
  return true;
}

export function recordStat(key, delta = 1) {
  meta.stats[key] = (meta.stats[key] || 0) + delta;
  saveMetaThrottled();
}

export function syncRunStats(S) {
  const st = meta.stats;
  if (S.t > st.bestTime) st.bestTime = Math.floor(S.t);
  if (S.lvl > st.bestLevel) st.bestLevel = S.lvl;
  if (S.mapId === 'desert' && S.t > st.desertTime) st.desertTime = Math.floor(S.t);
  if (S.mapId === 'volcano' && S.t > st.volcanoTime) st.volcanoTime = Math.floor(S.t);
  if (S.won) st.wins = (st.wins || 0) + 1;
}

// Checks every locked character's Megabonk mission; unlocks and returns newly unlocked IDs.
export function checkCharacterUnlocks(S) {
  if (S) syncRunStats(S);
  const newly = [];
  for (const c of CHARACTERS) {
    if (isCharUnlocked(c.id)) continue;
    if (c.mission?.done(meta.stats, S)) {
      meta.unlockedChars.push(c.id);
      newly.push(c.id);
    }
  }
  if (newly.length) saveMeta();
  return newly;
}

export function charProgress(c, S = null) {
  if (!c.mission) return [1, 1];
  return c.mission.progress(meta.stats, S);
}

export function buyAltar(id) {
  const a = ALTAR.find(x => x.id === id), lv = altarLevel(id), price = a.cost * (lv + 1);
  if (lv >= a.max || meta.souls < price) return false;
  meta.souls -= price;
  meta.up[id] = lv + 1;
  saveMeta();
  return true;
}

export const altarPrice = a => a.cost * (altarLevel(a.id) + 1);

export function applyMeta(S, U) {
  S.revives = 0;
  for (const a of ALTAR) { const lv = altarLevel(a.id); if (lv) a.apply(S, U, lv); }
  if (altarLevel('pick') && meta.startWeapon) S.weapons[0].id = meta.startWeapon;
}

export function soulsFor(S, mapMul = 1, tierMul = 1) {
  const base = S.kills / 20 + S.t / 18 + S.bossKills * 18 + S.gold / 25 + (S.won ? 60 : 0);
  return Math.floor(base * mapMul * tierMul);
}

export function bankSouls(n) { meta.souls += n; saveMeta(); }

export const canAfford = () => ALTAR.some(a => altarLevel(a.id) < a.max && meta.souls >= altarPrice(a));

export function resetMeta() {
  Object.assign(meta, freshMeta());
  saveMeta();
}

export function discover(kind, id) {
  const list = meta.codex[kind];
  if (list.includes(id)) return;
  list.push(id);
  saveMeta();
}
