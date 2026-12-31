import { hitBoss, hitEnemy } from '../combat.js';
import { fx } from '../fx/index.js';
import { COLORS, frostBurst } from '../fx/presets.js';
import { InstancedModel } from '../instancing.js';
import { eachInRadius, lv, nearestTarget, visScale } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const MAX = 24, SPEED = 22, COOLDOWN = 1.4, LIFE = 1.0;
const DMG = [12, 16, 20, 25, 32], COUNT = [3, 4, 5, 6, 8], PIERCE = [1, 1, 2, 2, 3];
const ICE = [0.45, 1.4, 2.0];

export const frostnova = {
  id: 'frostnova', icon: 'frostnova',
  levels: { dmg: DMG, count: COUNT, pierce: PIERCE },
  evo: { item: 'scholar' },
  create({ scene, model, enemies, boss, S, U, map }) {
    const mesh = new InstancedModel(model('ice_shard', 'bone'), MAX, scene);
    const list = [];
    let timer = 0.8, novaT = 0;

    return {
      clear() { list.length = 0; timer = 0.8; novaT = 0; mesh.commit(0); },
      update(dt, w) {
        let aimed = null;
        if ((timer -= dt) <= 0) {
          timer = COOLDOWN / U.rate;
          const t = nearestTarget(enemies, boss, S, 20);
          const base = t ? Math.atan2(t[0] - S.x, t[1] - S.z) : S.face;
          if (t) aimed = base;
          const n = Math.min(8, lv(COUNT, w.lv) + U.amount);
          const P = lv(PIERCE, w.lv) + U.pierce;
          sfx('freeze', { rate: 1.35 });
          for (let i = 0; i < n && list.length < MAX; i++) {
            const a = base + (i - (n - 1) / 2) * 0.16;
            list.push({
              x: S.x, z: S.z, y: S.y + 1.2, a, vx: Math.sin(a) * SPEED, vz: Math.cos(a) * SPEED,
              t: 0, pierce: P, hit: new Set(), trail: fx.ribbons.trail(ICE, 0.12),
            });
          }
          if (w.evo && ++novaT % 2 === 0) {
            const r = 6.5 * U.area;
            frostBurst(S.x, map.groundAt(S.x, S.z), S.z);
            fx.rings.ring(S.x, map.groundAt(S.x, S.z), S.z, Math.min(6.5, r), ICE, 0.36);
            eachInRadius(enemies, S.x, S.z, r, k => {
              enemies.freeze[k] = 1.6;
              hitEnemy(enemies, k, lv(DMG, w.lv) * 1.4, { src: 'frostnova', fx: ICE, knock: 1.2 });
            });
          }
        }
        const dmg = lv(DMG, w.lv);
        for (let i = list.length - 1; i >= 0; i--) {
          const b = list[i];
          b.t += dt;
          b.x += b.vx * dt; b.z += b.vz * dt;
          b.y = map.groundAt(b.x, b.z) + 1.05;
          fx.ribbons.push(b.trail, b.x, b.y, b.z);
          let dead = b.t >= LIFE;
          eachInRadius(enemies, b.x, b.z, 1.1 * U.area, k => {
            if (b.hit.has(k)) return;
            b.hit.add(k);
            enemies.slow[k] = 1.8;
            if (Math.random() < (w.evo ? 0.55 : 0.25)) enemies.freeze[k] = Math.max(enemies.freeze[k], 0.9);
            hitEnemy(enemies, k, dmg, { src: 'frostnova', fx: ICE, knock: 0.4, fromX: b.x - b.vx, fromZ: b.z - b.vz });
            if (b.pierce-- <= 0) { dead = true; return true; }
          });
          if (!dead && boss.on && Math.hypot(boss.x - b.x, boss.z - b.z) < 1.8 && !b.hit.has(-2)) {
            b.hit.add(-2);
            hitBoss(boss, dmg, 'frostnova', ICE);
          }
          if (dead) { fx.ribbons.end(b.trail); list.splice(i, 1); }
        }
        return aimed;
      },
      sync(dt, time) {
        const vs = visScale(U.area, 1.22) * 0.88;
        list.forEach((b, i) => mesh.set(i, b.x, b.y, b.z, b.a, vs));
        mesh.commit(list.length);
      },
    };
  },
};
