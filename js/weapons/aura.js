import { hitBoss, hitEnemy } from '../combat.js';
import { auraMote, auraPulse, auraSigil } from '../fx/areafx.js';
import { eachInRadius, lv } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const RADIUS = [2.5, 3, 3.5, 4, 4.5], DMG = [5, 7, 9, 11, 14], TICK = 0.5;
const PURPLE = [1.3, 0.5, 2.2], GOLD = [1.6, 0.9, 2.4];

export const aura = {
  id: 'aura', icon: 'aura',
  levels: { dmg: DMG, radius: RADIUS },
  evo: { item: 'shroom' },
  create({ enemies, boss, S, U, map }) {
    let tick = 0, pulse = 0, hits = 0;
    const radius = w => lv(RADIUS, w.lv) * U.area * (w.evo ? 1.4 : 1);

    return {
      clear() { tick = 0; pulse = 0; hits = 0; },
      update(dt, w) {
        const r = radius(w);
        eachInRadius(enemies, S.x, S.z, r, k => { enemies.slow[k] = w.evo ? 0.5 : 0.3; });
        if ((tick -= dt) > 0) return;
        tick = (w.evo ? TICK * 0.72 : TICK) / U.rate;
        pulse = 1;
        auraPulse(S.x, map.groundAt(S.x, S.z) + 0.2, S.z, r);
        sfx('aura', { rate: w.evo ? 0.85 : 1 });
        const dmg = lv(DMG, w.lv) * (w.evo ? 1.35 : 1);
        const col = w.evo ? GOLD : PURPLE;
        eachInRadius(enemies, S.x, S.z, r, k => {
          hitEnemy(enemies, k, dmg, { src: 'aura', fx: col, knock: 0, noNumber: true });
          if (w.evo && ++hits % 12 === 0) S.hp = Math.min(S.maxHp, S.hp + 1);
        });
        if (boss.on && Math.hypot(boss.x - S.x, boss.z - S.z) < r + 1) hitBoss(boss, dmg, 'aura', col);
      },
      sync(dt, time, w) {
        const r = radius(w), y = map.groundAt(S.x, S.z) + 0.12;
        pulse = Math.max(0, pulse - dt * 5);
        auraSigil(S.x, y, S.z, r, time, pulse);
        if (dt > 0 && Math.random() < (w.evo ? 0.3 : 0.18)) {
          const a = Math.random() * Math.PI * 2, d = Math.random() * Math.min(r, 5.5);
          auraMote(S.x + Math.cos(a) * d, y + 0.1, S.z + Math.sin(a) * d);
        }
      },
    };
  },
};
