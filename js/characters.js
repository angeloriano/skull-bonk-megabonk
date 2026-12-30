import { localize } from './i18n/index.js';

export const CHARACTERS = [
  {
    id: 'bonk',
    model: 'skeleton',
    icon: 'skull',
    color: '#FFC85C',
    weapon: 'bone',
    cost: 0,
    stats: { extraJumps: 1 },
    perLevel: (S, U) => { if (S.lvl % 3 === 0) U.rate *= 1.05; },
    mission: { progress: () => [1, 1], done: () => true },
  },
  {
    id: 'ignis',
    model: 'char_ignis',
    icon: 'fireball',
    color: '#FF653F',
    weapon: 'fireball',
    cost: 0,
    stats: { area: 1.2, explodeChance: 0.15 },
    perLevel: (S, U) => { U.might += 0.02; },
    mission: { progress: () => [1, 1], done: () => true },
  },
  {
    id: 'vex',
    model: 'char_vex',
    icon: 'shield',
    color: '#9B92F0',
    weapon: 'shockwave',
    cost: 80,
    stats: { hpBonus: 40, armor: 0.15, thorns: 20 },
    perLevel: S => { S.maxHp += 3; S.hp = Math.min(S.maxHp, S.hp + 3); },
    mission: {
      unit: 's',
      progress: (st, S) => [Math.min(180, Math.floor(Math.max(st.bestTime, S?.t || 0))), 180],
      done: (st, S) => Math.max(st.bestTime, S?.t || 0) >= 180,
    },
  },
  {
    id: 'morte',
    model: 'char_morte',
    icon: 'scythe',
    color: '#C460FF',
    weapon: 'scythe',
    cost: 120,
    stats: { xpMul: 1.2, lifesteal: 0.03 },
    perLevel: (S, U) => { if (S.lvl % 4 === 0) U.lifesteal += 0.005; },
    mission: {
      progress: st => [Math.min(400, st.totalKills), 400],
      done: st => st.totalKills >= 400,
    },
  },
  {
    id: 'volt',
    model: 'char_volt',
    icon: 'lightning',
    color: '#5FE0FF',
    weapon: 'lightning',
    cost: 150,
    stats: { crit: 0.12, speedMul: 1.15 },
    perLevel: (S, U) => { U.crit += 0.006; },
    mission: {
      progress: (st, S) => [Math.min(12, Math.max(st.bestLevel, S?.lvl || 1)), 12],
      done: (st, S) => Math.max(st.bestLevel, S?.lvl || 1) >= 12,
    },
  },
  {
    id: 'kaboom',
    model: 'char_kaboom',
    icon: 'bomb',
    color: '#FFD23A',
    weapon: 'bomb',
    cost: 180,
    stats: { luck: 2, magnetMul: 1.3, rerolls: 2, banishes: 1 },
    perLevel: (S, U) => { if (S.lvl % 5 === 0) U.luck += 0.5; },
    mission: {
      progress: st => [Math.min(15, st.totalUrns), 15],
      done: st => st.totalUrns >= 15,
    },
  },
  {
    id: 'kaze',
    model: 'char_ninja',
    icon: 'katana',
    color: '#E8384F',
    weapon: 'katana',
    cost: 200,
    stats: { speedMul: 1.18, dashCdMul: 0.8 },
    perLevel: (S, U) => { U.rate *= 1.015; },
    mission: {
      progress: st => [Math.min(20, st.totalDashes), 20],
      done: st => st.totalDashes >= 20,
    },
  },
  {
    id: 'glacio',
    model: 'char_gelo',
    icon: 'frostnova',
    color: '#6EF0FF',
    weapon: 'frostnova',
    cost: 240,
    stats: { freezeChance: 0.12, area: 1.15 },
    perLevel: (S, U) => { if (S.lvl % 4 === 0) U.armor = 1 - (1 - U.armor) * 0.96; },
    mission: {
      unit: 's',
      progress: (st, S) => [Math.min(300, Math.floor(Math.max(st.desertTime, S?.mapId === 'desert' ? S.t : 0))), 300],
      done: (st, S) => Math.max(st.desertTime, S?.mapId === 'desert' ? S.t : 0) >= 300,
    },
  },
  {
    id: 'auron',
    model: 'char_paladino',
    icon: 'lance',
    color: '#FFE066',
    weapon: 'lance',
    cost: 280,
    stats: { hpBonus: 25, regen: 1.0, shield: 1 },
    perTick: (dt, S) => {
      if (S.shield < 1) {
        S._auronShield = (S._auronShield || 0) + dt;
        if (S._auronShield >= 25) { S.shield = 1; S._auronShield = 0; }
      }
    },
    mission: {
      progress: st => [Math.min(1, st.evolutions), 1],
      done: st => st.evolutions >= 1,
    },
  },
  {
    id: 'nulo',
    model: 'char_vazio',
    icon: 'voidbolts',
    color: '#B86EFF',
    weapon: 'voidbolts',
    cost: 350,
    stats: { amount: 1, mightMul: 1.15, magnetMul: 1.15 },
    perLevel: (S, U) => { if (S.lvl % 3 === 0) U.area *= 1.04; },
    mission: {
      progress: st => [Math.min(3, st.totalBosses), 3],
      done: st => st.totalBosses >= 3,
    },
  },
];

for (const c of CHARACTERS) localize(c, 'char', ['name', 'title', 'desc', 'unlock']);
export const CHAR_BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

export function applyCharacter(char, S, U) {
  const st = char.stats || {};
  if (st.hpBonus) { S.maxHp += st.hpBonus; S.hp = S.maxHp; }
  if (st.extraJumps) U.extraJumps += st.extraJumps;
  if (st.area) U.area *= st.area;
  if (st.mightMul) U.might *= st.mightMul;
  if (st.explodeChance) U.explodeChance += st.explodeChance;
  if (st.freezeChance) U.freezeChance += st.freezeChance;
  if (st.armor) U.armor = 1 - (1 - U.armor) * (1 - st.armor);
  if (st.thorns) U.thorns += st.thorns;
  if (st.regen) U.regen += st.regen;
  if (st.shield) S.shield = Math.max(S.shield, st.shield);
  if (st.xpMul) U.xpMul *= st.xpMul;
  if (st.lifesteal) U.lifesteal += st.lifesteal;
  if (st.crit) U.crit += st.crit;
  if (st.speedMul) U.speed *= st.speedMul;
  if (st.dashCdMul) U.dashCdMul *= st.dashCdMul;
  if (st.luck) U.luck += st.luck;
  if (st.magnetMul) U.magnet *= st.magnetMul;
  if (st.amount) U.amount += st.amount;
  if (st.rerolls) S.rerolls += st.rerolls;
  if (st.banishes) S.banishes += st.banishes;
  S.weapons = [{ id: char.weapon, lv: 1, evo: false }];
}
