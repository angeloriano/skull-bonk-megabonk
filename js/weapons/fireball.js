import { hitBoss, hitEnemy } from '../combat.js';
import { fx } from '../fx/index.js';
import { COLORS, explosion } from '../fx/presets.js';
import { InstancedModel } from '../instancing.js';
import { eachInRadius, lv, nearestTarget, visScale } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const MAX = 14, SPEED = 18, COOLDOWN = 1.65, LIFE = 1.25;
const DMG = [22, 28, 36, 45, 56], RADIUS = [2.4, 2.8, 3.2, 3.6, 4.2], COUNT = [1, 1, 2, 2, 3];
const FIRE = [1.8, 0.5, 0.08];

export const fireball = {
  id: 'fireball', icon: 'fireball',
  levels: { dmg: DMG, radius: RADIUS, count: COUNT },
  evo: { item: 'potion' },
  create({ scene, model, enemies, boss, S, U, map }) {
    const mesh = new InstancedModel(model('fireball', 'skull_bomb'), MAX, scene);
    const shots = [], pools = [];
    let timer = 0.7;

    const explode = (x, y, z, r, dmg, evo) => {
      explosion(x, y, z, r, evo ? COLORS.gold : FIRE);
      sfx('explosion', { x, z, rate: evo ? 0.85 : 1.1 });
      eachInRadius(enemies, x, z, r, k => hitEnemy(enemies, k, dmg, { src: 'fireball', fx: COLORS.orange, knock: 1.4, fromX: x, fromZ: z }));
      if (boss.on && Math.hypot(boss.x - x, boss.z - z) < r + 1.2) hitBoss(boss, dmg, 'fireball', COLORS.orange);
      pools.push({ x, y, z, r: r * (evo ? 0.95 : 0.7), dmg: dmg * 0.28, t: evo ? 3.2 : 2.2, tick: 0 });
    };

    return {
      clear() { shots.length = 0; pools.length = 0; timer = 0.7; mesh.commit(0); },
      update(dt, w) {
        let aimed = null;
        if ((timer -= dt) <= 0) {
          timer = COOLDOWN / U.rate;
          const target = nearestTarget(enemies, boss, S, 22);
          const base = target ? Math.atan2(target[0] - S.x, target[1] - S.z) : S.face;
          if (target) aimed = base;
          const n = Math.min(6, lv(COUNT, w.lv) + U.amount + (w.evo ? 1 : 0));
          const r = lv(RADIUS, w.lv) * U.area * (w.evo ? 1.3 : 1);
          const dmg = lv(DMG, w.lv) * (w.evo ? 1.3 : 1);
          sfx('bomb_throw', { rate: 1.25 });
          for (let i = 0; i < n && shots.length < MAX; i++) {
            const a = base + (i - (n - 1) / 2) * 0.24;
            shots.push({
              x: S.x, z: S.z, y: S.y + 1.3, vx: Math.sin(a) * SPEED, vz: Math.cos(a) * SPEED,
              t: 0, r, dmg, evo: w.evo, trail: fx.ribbons.trail(FIRE, 0.18),
            });
          }
        }

        for (let i = shots.length - 1; i >= 0; i--) {
          const b = shots[i];
          b.t += dt;
          b.x += b.vx * dt; b.z += b.vz * dt;
          b.y = map.groundAt(b.x, b.z) + 1.0;
          fx.ribbons.push(b.trail, b.x, b.y, b.z);
          if (Math.random() < 0.25) fx.glow.emit(b.x, b.y, b.z, 0, 1.0, 0, 0.28, 0.24, 0, COLORS.orange);
          let hit = b.t >= LIFE;
          if (!hit) {
            enemies.forNear(b.x, b.z, 1.3, k => {
              if (enemies.hp[k] <= 0) return;
              if ((enemies.x[k] - b.x) ** 2 + (enemies.z[k] - b.z) ** 2 < 1.3) { hit = true; return true; }
            });
          }
          if (!hit && boss.on && Math.hypot(boss.x - b.x, boss.z - b.z) < 2) hit = true;
          if (hit) {
            fx.ribbons.end(b.trail);
            explode(b.x, map.groundAt(b.x, b.z), b.z, b.r, b.dmg, b.evo);
            shots.splice(i, 1);
          }
        }

        for (let i = pools.length - 1; i >= 0; i--) {
          const p = pools[i];
          if ((p.t -= dt) <= 0) { pools.splice(i, 1); continue; }
          if (Math.random() < dt * 5) {
            const a = Math.random() * Math.PI * 2, d = Math.random() * Math.min(p.r, 4.5) * 0.85;
            fx.glow.emit(p.x + Math.cos(a) * d, p.y + 0.15, p.z + Math.sin(a) * d, 0, 1.8, 0, 0.45, 0.24, 0, FIRE);
          }
          if ((p.tick -= dt) <= 0) {
            p.tick = 0.4;
            eachInRadius(enemies, p.x, p.z, p.r, k => hitEnemy(enemies, k, p.dmg, { src: 'fireball', fx: FIRE, knock: 0, noNumber: true }));
            if (boss.on && Math.hypot(boss.x - p.x, boss.z - p.z) < p.r + 1) hitBoss(boss, p.dmg, 'fireball', FIRE);
          }
        }
        return aimed;
      },
      sync(dt, time) {
        const vs = visScale(U.area, 1.25);
        shots.forEach((b, i) => mesh.set(i, b.x, b.y, b.z, time * 12 + i, (b.evo ? 1.05 : 0.82) * vs));
        mesh.commit(shots.length);
      },
    };
  },
};
