import { focusInitial } from './focus.js';
import { $, showBanner } from './hud.js';
import { icon } from './icons.js';
import { t } from './i18n/index.js';
import { RARITY } from './items.js';
import { askMathChallenge } from './mathui.js';
import { closeScreen, isOpen, openScreen } from './screens.js';
import { S, U } from './state.js';
import { MAX_TOME_LV, MAX_TOMES, ownedTome, TOME_BY_ID, TOMES } from './tomes.js';
import { MAX_LEVEL, MAX_SLOTS, ownedWeapon, WEAPON_BY_ID, WEAPONS } from './weapons/index.js';

const STATS = [
  { id: 'might', icon: 'fist', f: (m = 1) => { U.might += 0.1 * m; } },
  { id: 'rate', icon: 'hourglass', ok: () => U.rate < 4, f: (m = 1) => { U.rate *= 1 + 0.08 * m; } },
  { id: 'speed', icon: 'boots', ok: () => U.speed < 14, f: (m = 1) => { U.speed *= 1 + 0.08 * m; } },
  { id: 'vital', icon: 'heart', f: (m = 1) => { const add = Math.round(20 * m); S.maxHp += add; S.hp = Math.min(S.maxHp, S.hp + add); } },
  { id: 'magnet', icon: 'swirl', ok: () => U.magnet < 15, f: (m = 1) => { U.magnet *= 1 + 0.25 * m; } },
  { id: 'heal', icon: 'milk', ok: () => S.hp < S.maxHp, f: (m = 1) => { S.hp = Math.min(S.maxHp, S.hp + S.maxHp * Math.min(1, 0.5 * m)); } },
];

const CARD_MULTS = [1.0, 1.35, 1.75, 2.25];
const statName = s => t(`stat.${s.id}.name`);
const statDesc = s => t(`stat.${s.id}.desc`);

function rollCardRarity() {
  const luck = U.luck || 0;
  const w = [Math.max(25, 65 - luck * 7), 24 + luck * 3, 9 + luck * 2.5, 2 + luck * 1.5];
  let r = Math.random() * w.reduce((a, b) => a + b, 0), idx = 0;
  while ((r -= w[idx]) > 0 && idx < 3) idx++;
  return idx;
}

function candidates() {
  const list = [];
  for (const w of S.weapons) {
    const def = WEAPON_BY_ID[w.id];
    if (w.lv < MAX_LEVEL) list.push({ key: 'w:' + w.id, weight: 3.1, icon: def.icon, t: def.name, tag: t('levelup.tagLv', { n: w.lv + 1 }), lv: w.lv + 1, max: MAX_LEVEL,
      d: def.desc(w.lv + 1), f: () => { w.lv++; } });
  }
  if (S.weapons.length < MAX_SLOTS) for (const def of WEAPONS) {
    if (ownedWeapon(S, def.id)) continue;
    list.push({ key: 'w:' + def.id, weight: 2.3, icon: def.icon, t: def.name, tag: t('levelup.tagNew'), kind: 'new', lv: 1, max: MAX_LEVEL,
      d: def.desc(1), f: () => { S.weapons.push({ id: def.id, lv: 1, evo: false }); } });
  }
  for (const tm of S.tomes) {
    const def = TOME_BY_ID[tm.id];
    const max = def.max ?? MAX_TOME_LV;
    if (tm.lv < max) {
      const r = rollCardRarity(), mul = CARD_MULTS[r];
      list.push({
        key: 't:' + tm.id, weight: 2.4, icon: def.icon, t: def.name, rarity: r,
        tag: `${t('levelup.tagTome')} · ${RARITY[r].name}`, kind: 'tome', lv: tm.lv + 1, max,
        d: def.desc + (r > 0 ? ` (×${mul.toFixed(2).replace(/\.00$/, '')})` : ''),
        f: () => { tm.lv++; def.apply(U, S, mul); },
      });
    }
  }
  if (S.tomes.length < MAX_TOMES) for (const def of TOMES) {
    if (ownedTome(S, def.id)) continue;
    const r = rollCardRarity(), mul = CARD_MULTS[r];
    list.push({
      key: 't:' + def.id, weight: 1.9, icon: def.icon, t: def.name, rarity: r,
      tag: `${t('levelup.tagTome')} · ${RARITY[r].name}`, kind: 'tome', lv: 1, max: def.max ?? MAX_TOME_LV,
      d: def.desc + (r > 0 ? ` (×${mul.toFixed(2).replace(/\.00$/, '')})` : ''),
      f: () => { S.tomes.push({ id: def.id, lv: 1 }); def.apply(U, S, mul); },
    });
  }
  for (const s of STATS) if (!s.ok || s.ok()) {
    const r = rollCardRarity(), mul = CARD_MULTS[r];
    list.push({
      key: 's:' + s.id, weight: 0.9, icon: s.icon, t: statName(s), rarity: r,
      tag: r > 0 ? `${t('levelup.tagStat')} · ${RARITY[r].name}` : t('levelup.tagStat'),
      kind: 'stat', d: statDesc(s) + (r > 0 ? ` (×${mul.toFixed(2).replace(/\.00$/, '')})` : ''),
      f: () => s.f(mul),
    });
  }
  const open = list.filter(o => !S.banished.has(o.key));
  return open.length ? open : [{ key: 'fallback', weight: 1, icon: STATS[0].icon, t: statName(STATS[0]), tag: t('levelup.tagStat'), kind: 'stat', d: statDesc(STATS[0]), f: () => STATS[0].f(1) }];
}

function pick(list, n) {
  const out = [], pool = [...list];
  while (out.length < n && pool.length) {
    let r = Math.random() * pool.reduce((a, o) => a + o.weight, 0), i = 0;
    while ((r -= pool[i].weight) > 0) i++;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

function pips(lv, max = MAX_LEVEL) {
  if (!lv) return '';
  const cells = Array.from({ length: max }, (_, i) => `<u class="${i < lv - 1 ? 'on' : i === lv - 1 ? 'next' : ''}"></u>`);
  return `<span class="lvpips">${cells.join('')}</span>`;
}

function card(o, index, onChoose) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'card pick ' + (o.kind ?? 'up');
  if (o.rarity) b.style.setProperty('--rc', RARITY[o.rarity].color);
  b.style.animationDelay = index * 0.07 + 's';
  b.innerHTML = `<i class="keycap key">${index + 1}</i><span class="tag">${o.tag}</span><span class="ic">${icon(o.icon, 3)}</span><span class="t">${o.t}</span><span class="d">${o.d}</span>${pips(o.lv, o.max)}`;
  b.onclick = () => onChoose(o);
  return b;
}

const KEY_INDEX = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };

function pickByKey(e) {
  if (e.repeat || !isOpen('levelup') || !(e.code in KEY_INDEX)) return;
  const cardEl = $('cards').children[KEY_INDEX[e.code]];
  if (cardEl) cardEl.click();
}

addEventListener('keydown', pickByKey);

export function showLevelUp(onPick) {
  let banishMode = false;
  const draw = () => {
    const cards = $('cards');
    cards.innerHTML = '';
    cards.classList.toggle('banish', banishMode);
    $('banishHint').classList.toggle('hidden', !banishMode);
    pick(candidates(), 3).forEach((o, i) => cards.appendChild(card(o, i, choose)));
    $('rerollBtn').innerHTML = icon('dice') + t('levelup.reroll', { n: S.rerolls });
    $('rerollBtn').disabled = S.rerolls <= 0;
    $('banishBtn').innerHTML = banishMode ? t('levelup.banishCancel') : icon('ban') + t('levelup.banish', { n: S.banishes });
    $('banishBtn').disabled = S.banishes <= 0 && !banishMode;
    if (isOpen('levelup') && !$('levelup').contains(document.activeElement)) focusInitial($('levelup'));
  };
  const choose = o => {
    if (banishMode) { S.banished.add(o.key); S.banishes--; banishMode = false; draw(); return; }
    o.f();
    closeScreen('levelup');
    if (S.mathGrade && S.mathGrade !== 'off' && S.lvl >= 2 && S.lvl % 2 === 0) {
      askMathChallenge('level', ok => {
        if (ok) {
          o.f();
          S.rerolls++;
          showBanner(t('math.levelBonus'), true);
        }
        onPick();
      });
    } else {
      onPick();
    }
  };
  $('rerollBtn').onclick = () => { if (S.rerolls > 0) { S.rerolls--; banishMode = false; draw(); } };
  $('banishBtn').onclick = () => { banishMode = !banishMode; draw(); };
  draw();
  openScreen('levelup');
}
