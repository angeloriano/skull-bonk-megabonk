import { hitBoss, hitEnemy } from '../combat.js';
import { fx } from '../fx/index.js';
import { COLORS, explosion } from '../fx/presets.js';
import { InstancedModel } from '../instancing.js';
import { eachInRadius, lv, nearestEnemy, visScale } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const MAX = 24, SPEED = 21, COOLDOWN = 1.25, LIFE = 1.8;
const DMG = [14, 18, 23, 29, 36], COUNT = [2, 3, 4, 5, 6];
const VOID = [0.95, 0.4, 1.8];

export const voidbolts = {
  id: 'voidbolts', icon: 'voidbolts',
  levels: { dmg: DMG, count: COUNT },
  evo: { item: 'hourglass' },
  create({ scene, model, enemies, boss, S, U, map }) {
    const mesh = new InstancedModel(model('void_bolt', 'guard_skull'), MAX, scene);
    const list = [];
    let timer = 0.6;

    return {
      clear() { list.length = 0; timer = 0.6; mesh.commit(0); },
      update(dt, w) {
        if ((timer -= dt) <= 0) {
          timer = COOLDOWN / U.rate;
          const n = Math.min(8, lv(COUNT, w.lv) + U.amount + (w.evo ? 3 : 0));
          sfx('shot_wisp', { rate: w.evo ? 1.3 : 1.0 });
          for (let i = 0; i < n && list.length < MAX; i++) {
            const a = S.face + (i / n) * Math.PI * 2;
            list.push({
              x: S.x, z: S.z, y: S.y + 1.4, vx: Math.sin(a) * SPEED, vz: Math.cos(a) * SPEED,
              t: 0, evo: w.evo, trail: fx.ribbons.trail(VOID, 0.13),
            });
          }
        }
        const dmg = lv(DMG, w.lv) * (w.evo ? 1.2 : 1);
        for (let i = list.length - 1; i >= 0; i--) {
          const b = list[i];
          b.t += dt;
          // Home toward nearest enemy or boss
          const k = nearestEnemy(enemies, b.x, b.z, 18);
          let tx = null, tz = null;
          if (k !== -1) { tx = enemies.x[k]; tz = enemies.z[k]; }
          else if (boss.on) { tx = boss.x; tz = boss.z; }
          if (tx !== null) {
            const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz) || 1;
            b.vx += (dx / d * SPEED - b.vx) * Math.min(1, dt * 8);
            b.vz += (dz / d * SPEED - b.vz) * Math.min(1, dt * 8);
          }
          b.x += b.vx * dt; b.z += b.vz * dt;
          b.y = map.groundAt(b.x, b.z) + 1.2;
          fx.ribbons.push(b.trail, b.x, b.y, b.z);
          let hit = b.t >= LIFE;
          enemies.forNear(b.x, b.z, 1.2, e => {
            if (enemies.hp[e] <= 0) return;
            if ((enemies.x[e] - b.x) ** 2 + (enemies.z[e] - b.z) ** 2 < 1.1) {
              hitEnemy(enemies, e, dmg, { src: 'voidbolts', fx: VOID, knock: 0.35, fromX: b.x - b.vx, fromZ: b.z - b.vz });
              if (b.evo) {
                explosion(b.x, b.y, b.z, 2.1, VOID);
                eachInRadius(enemies, b.x, b.z, 2.1, j => j !== e && hitEnemy(enemies, j, dmg * 0.6, { src: 'voidbolts', fx: VOID, knock: 0.5 }));
              }
              hit = true;
              return true;
            }
          });
          if (!hit && boss.on && Math.hypot(boss.x - b.x, boss.z - b.z) < 1.8) {
            hitBoss(boss, dmg, 'voidbolts', VOID);
            hit = true;
          }
          if (hit) { fx.ribbons.end(b.trail); list.splice(i, 1); }
        }
      },
      sync(dt, time) {
        const vs = visScale(U.area, 1.22);
        list.forEach((b, i) => mesh.set(i, b.x, b.y, b.z, Math.atan2(b.vx, b.vz), (b.evo ? 1.0 : 0.8) * vs));
        mesh.commit(list.length);
      },
    };
  },
};
