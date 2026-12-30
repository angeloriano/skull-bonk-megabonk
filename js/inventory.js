import { $, pop } from './hud.js';
import { icon } from './icons.js';
import { ITEM_BY_ID, RARITY } from './items.js';
import { TOME_BY_ID } from './tomes.js';
import { MAX_SLOTS, WEAPON_BY_ID } from './weapons/index.js';

function weaponSlot(w) {
  const def = WEAPON_BY_ID[w.id];
  return `<div class="slot w${w.evo ? ' evo' : ''}" title="${w.evo ? def.evo.name : def.name}">${icon(def.icon, 2)}<b>${w.evo ? icon('star') : w.lv}</b></div>`;
}

function tomeSlot(tm) {
  const def = TOME_BY_ID[tm.id];
  return `<div class="slot tome" style="--rc:#5FE0FF" title="${def.name}">${icon(def.icon, 2)}<b>${tm.lv}</b></div>`;
}

function itemSlot(id, count) {
  const it = ITEM_BY_ID[id];
  return `<div class="slot" style="--rc:${RARITY[it.rarity].color}" title="${it.name}">${icon(it.icon, 2)}${count > 1 ? `<b>${count}</b>` : ''}</div>`;
}

export function weaponSlots(S, withEmpty = false) {
  const empty = withEmpty ? '<div class="slot empty"></div>'.repeat(Math.max(0, MAX_SLOTS - S.weapons.length)) : '';
  return S.weapons.map(weaponSlot).join('') + empty;
}

export const tomeSlots = S => (S.tomes || []).map(tomeSlot).join('');
export const itemSlots = S => Object.entries(S.items).map(([id, n]) => itemSlot(id, n)).join('');

// Bottom-left HUD: weapon slots, active tomes, and collected relics.
export function renderInventory(S) {
  const tomesHtml = tomeSlots(S);
  const itemsHtml = itemSlots(S);
  $('inv').innerHTML = `<div class="group">${weaponSlots(S, true)}</div>`
    + (tomesHtml ? `<div class="group">${tomesHtml}</div>` : '')
    + (itemsHtml ? `<div class="group">${itemsHtml}</div>` : '');
  pop($('inv'), 200);
}
