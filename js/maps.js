import { localize } from './i18n/index.js';

export const MAPS = [
  {
    id: 'valley',
    glb: 'map.glb',
    json: 'map.json',
    bossKind: 'king',
    icon: 'crown',
    color: '#6CE07A',
    soulsMul: 1,
    enemyHpMul: 1,
    enemySpdMul: 1,
    enemyDmgMul: 1,
    sky: 0x8fd0ff,
    fog: 0x8fd0ff,
    lavaDmg: 0,
  },
  {
    id: 'desert',
    glb: 'map_desert.glb',
    json: 'map_desert.json',
    bossKind: 'anubis',
    icon: 'star',
    color: '#F2B84B',
    soulsMul: 1.25,
    enemyHpMul: 1.1,
    enemySpdMul: 1.15,
    enemyDmgMul: 1.08,
    sky: 0xe8a864,
    fog: 0xd89254,
    lavaDmg: 0,
  },
  {
    id: 'volcano',
    glb: 'map_volcano.glb',
    json: 'map_volcano.json',
    bossKind: 'infernal',
    icon: 'skullbomb',
    color: '#FF5A2A',
    soulsMul: 1.6,
    enemyHpMul: 1.3,
    enemySpdMul: 1.2,
    enemyDmgMul: 1.2,
    sky: 0x2a101c,
    fog: 0x481620,
    lavaDmg: 12,
  },
];

for (const m of MAPS) localize(m, 'map', ['name', 'desc']);
export const MAP_BY_ID = Object.fromEntries(MAPS.map(m => [m.id, m]));

export const TIERS = [
  { id: 1, stages: 1, stageSec: 600, icon: 'sword', color: '#8F8AD6', spawnMul: 1.0, hpMul: 1.0, spdMul: 1.0, dmgMul: 1.0, rewardMul: 1.0 },
  { id: 2, stages: 2, stageSec: 480, icon: 'fist', color: '#FF653F', spawnMul: 1.38, hpMul: 1.35, spdMul: 1.12, dmgMul: 1.18, rewardMul: 1.5 },
  { id: 3, stages: 3, stageSec: 420, icon: 'skull', color: '#FFC85C', spawnMul: 1.85, hpMul: 1.75, spdMul: 1.25, dmgMul: 1.4, rewardMul: 2.2 },
];

for (const tr of TIERS) localize(tr, 'tier', ['name', 'desc']);
export const TIER_BY_ID = Object.fromEntries(TIERS.map(tr => [tr.id, tr]));
