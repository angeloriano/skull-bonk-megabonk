import { hitBoss, hitEnemy } from '../combat.js';
import { fx } from '../fx/index.js';
import { InstancedModel } from '../instancing.js';
import { eachInRadius, lv, nearestTarget, visScale } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const MAX = 16, COOLDOWN = 1.5, LIFE = 1.7, SPEED = 17;
const DMG = [16, 21, 27, 34, 42], COUNT = [1, 1, 2, 2, 3], SIZE = [1, 1.15, 1.3, 1.45, 1.6];
const PURPLE = [0.85, 0.35, 1.4], CRIMSON = [1.5, 0.25, 0.55];

export const scythe = {
  id: 'scythe', icon: 'scythe',
  levels: { dmg: DMG, count: COUNT, size: SIZE },
  evo: { item: 'vamp' },
  create({ scene, model, enemies, boss, S, U, map }) {
    const mesh = new InstancedModel(model('scythe', 'bone'), MAX, scene);
    const list = [];
    let timer = 0.6;

    return {
      clear() { list.length = 0; timer = 0.6; mesh.commit(0); },
      update(dt, w) {
        let aimed = null;
        if ((timer -= dt) <= 0) {
          timer = COOLDOWN / U.rate;
          const t = nearestTarget(enemies, boss, S, 20);
          const base = t ? Math.atan2(t[0] - S.x, t[1] - S.z) : S.face;
          if (t) aimed = base;
          const n = Math.min(6, lv(COUNT, w.lv) + U.amount + (w.evo ? 2 : 0));
          const size = lv(SIZE, w.lv) * U.area * (w.evo ? 1.35 : 1);
          const vs = visScale(size, 1.3);
          sfx('boomerang', { rate: w.evo ? 0.72 : 0.92 });
          for (let i = 0; i < n && list.length < MAX; i++) {
            const a = base + (i - (n - 1) / 2) * 0.42;
            const col = w.evo ? CRIMSON : PURPLE;
            list.push({
              x: S.x, z: S.z, y: S.y + 1.2, a, vx: Math.sin(a) * SPEED, vz: Math.cos(a) * SPEED,
              t: 0, size, hit: new Map(), trail: fx.ribbons.trail(col, 0.2 * vs),
            });
          }
        }
        const dmg = lv(DMG, w.lv) * (w.evo ? 1.25 : 1);
        const col = w.evo ? CRIMSON : PURPLE;
        for (let i = list.length - 1; i >= 0; i--) {
          const b = list[i];
          b.t += dt;
          if (b.t >= LIFE) { fx.ribbons.end(b.trail); list.splice(i, 1); continue; }
          if (b.t > LIFE * 0.45) {
            const dx = S.x - b.x, dz = S.z - b.z, d = Math.hypot(dx, dz) || 1;
            b.vx += (dx / d * SPEED * 1.4 - b.vx) * Math.min(1, dt * 5);
            b.vz += (dz / d * SPEED * 1.4 - b.vz) * Math.min(1, dt * 5);
          } else {
            // Subtle curve
            const c = b.vx;
            b.vx = c * Math.cos(dt * 0.9) - b.vz * Math.sin(dt * 0.9);
            b.vz = c * Math.sin(dt * 0.9) + b.vz * Math.cos(dt * 0.9);
          }
          b.x += b.vx * dt; b.z += b.vz * dt;
          b.y = map.groundAt(b.x, b.z) + 1.15;
          fx.ribbons.push(b.trail, b.x, b.y, b.z);
          eachInRadius(enemies, b.x, b.z, 1.4 * b.size, k => {
            if ((b.hit.get(k) ?? -1) > b.t - 0.32) return;
            b.hit.set(k, b.t);
            const killed = hitEnemy(enemies, k, dmg, { src: 'scythe', fx: col, knock: 0.7, fromX: b.x, fromZ: b.z });
            if (w.evo && killed) S.hp = Math.min(S.maxHp, S.hp + 1);
          });
          if (boss.on && Math.hypot(boss.x - b.x, boss.z - b.z) < 2.2 * b.size && (b.hit.get(-2) ?? -1) < b.t - 0.32) {
            b.hit.set(-2, b.t);
            hitBoss(boss, dmg, 'scythe', col);
          }
        }
        return aimed;
      },
      sync(dt, time) {
        list.forEach((b, i) => mesh.set(i, b.x, b.y, b.z, time * 24 + i, visScale(b.size, 1.3) * 1.1));
        mesh.commit(list.length);
      },
    };
  },
};
