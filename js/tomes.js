import { localize } from './i18n/index.js';

export const MAX_TOMES = 6;
export const MAX_TOME_LV = 5;

export const TOMES = [
  { id: 'fury', icon: 'fist', apply: (U, S, mult = 1) => { U.might += 0.12 * mult; } },
  { id: 'haste', icon: 'hourglass', apply: (U, S, mult = 1) => { U.rate *= 1 + 0.10 * mult; } },
  { id: 'quantity', icon: 'bones', max: 3, apply: (U) => { U.amount += 1; } },
  { id: 'colossus', icon: 'potion', apply: (U, S, mult = 1) => { U.area *= 1 + 0.14 * mult; } },
  { id: 'wisdom', icon: 'scholar', apply: (U, S, mult = 1) => { U.xpMul *= 1 + 0.15 * mult; } },
  { id: 'fortune', icon: 'clover', apply: (U, S, mult = 1) => { U.luck += 0.8 * mult; U.goldMul += 0.2 * mult; } },
  { id: 'agility', icon: 'boots', apply: (U, S, mult = 1) => { U.speed *= 1 + 0.08 * mult; U.dashCdMul *= 0.92; } },
  { id: 'precision', icon: 'fang', apply: (U, S, mult = 1) => { U.crit += 0.07 * mult; U.critDmg += 0.2 * mult; } },
  { id: 'blood', icon: 'vampfang', apply: (U, S, mult = 1) => { U.lifesteal += 0.012 * mult; U.regen += 0.4 * mult; } },
  { id: 'bastion', icon: 'shield', apply: (U, S, mult = 1) => { U.armor = 1 - (1 - U.armor) * (1 - 0.08 * mult); S.maxHp += Math.round(15 * mult); S.hp = Math.min(S.maxHp, S.hp + Math.round(15 * mult)); } },
];

for (const tm of TOMES) localize(tm, 'tome');
export const TOME_BY_ID = Object.fromEntries(TOMES.map(tm => [tm.id, tm]));

export function ownedTome(S, id) {
  return S.tomes.find(t => t.id === id);
}
