import { hitBoss, hitEnemy } from '../combat.js';
import { fx } from '../fx/index.js';
import { InstancedModel } from '../instancing.js';
import { eachInRadius, lv } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const MAX = 6, COOLDOWN = 2.6, LIFE = 3.5;
const DMG = [10, 13, 17, 22, 28], RADIUS = [2.4, 2.8, 3.2, 3.6, 4.2], COUNT = [1, 1, 2, 2, 3];
const WIND = [0.65, 1.35, 1.8];

export const tornado = {
  id: 'tornado', icon: 'tornado',
  levels: { dmg: DMG, radius: RADIUS, count: COUNT },
  evo: { item: 'magnet' },
  create({ scene, model, enemies, boss, S, U, map }) {
    const mesh = new InstancedModel(model('tornado_cone', 'guard_skull'), MAX, scene);
    const list = [];
    let timer = 0.9;

    return {
      clear() { list.length = 0; timer = 0.9; mesh.commit(0); },
      update(dt, w) {
        if ((timer -= dt) <= 0) {
          timer = COOLDOWN / U.rate;
          const n = Math.min(4, lv(COUNT, w.lv) + U.amount);
          const r = lv(RADIUS, w.lv) * U.area * (w.evo ? 1.3 : 1);
          sfx('boomerang', { rate: 0.68 });
          for (let i = 0; i < n && list.length < MAX; i++) {
            const a = S.face + (i / n) * Math.PI * 2 + Math.random() * 0.6;
            list.push({
              x: S.x + Math.sin(a) * 2, z: S.z + Math.cos(a) * 2, y: S.y,
              a, r, t: 0, tick: 0, evo: w.evo,
            });
          }
        }
        const dmg = lv(DMG, w.lv) * (w.evo ? 1.35 : 1);
        for (let i = list.length - 1; i >= 0; i--) {
          const tn = list[i];
          if ((tn.t += dt) >= LIFE) { list.splice(i, 1); continue; }
          tn.a += (Math.sin(tn.t * 2.5 + i) * 1.4) * dt;
          const spd = tn.evo ? 8.5 : 6.2;
          tn.x += Math.sin(tn.a) * spd * dt;
          tn.z += Math.cos(tn.a) * spd * dt;
          tn.y = map.groundAt(tn.x, tn.z);
          if (Math.random() < dt * 6) {
            const ang = Math.random() * Math.PI * 2, rr = Math.min(tn.r, 4) * 0.6;
            fx.glow.emit(tn.x + Math.cos(ang) * rr, tn.y + 0.4 + Math.random() * 1.5, tn.z + Math.sin(ang) * rr,
              -Math.sin(ang) * 2.5, 1.8, Math.cos(ang) * 2.5, 0.42, 0.22, 0, WIND);
          }
          // Gently pull monsters into the vortex
          eachInRadius(enemies, tn.x, tn.z, tn.r * 1.35, k => {
            enemies.kx[k] += (tn.x - enemies.x[k]) * dt * (tn.evo ? 14 : 9);
            enemies.kz[k] += (tn.z - enemies.z[k]) * dt * (tn.evo ? 14 : 9);
          });
          if ((tn.tick -= dt) <= 0) {
            tn.tick = 0.28;
            eachInRadius(enemies, tn.x, tn.z, tn.r, k => {
              hitEnemy(enemies, k, dmg, { src: 'tornado', fx: WIND, knock: 0, noNumber: true });
            });
            if (boss.on && Math.hypot(boss.x - tn.x, boss.z - tn.z) < tn.r + 1.2) hitBoss(boss, dmg, 'tornado', WIND);
          }
        }
      },
      sync(dt, time) {
        list.forEach((tn, i) => {
          const fade = Math.min(1, tn.t / 0.25) * Math.min(1, (LIFE - tn.t) / 0.35);
          const sc = Math.min(1.2, tn.r / 3.0) * fade;
          mesh.set(i, tn.x, tn.y, tn.z, time * 16 + i, sc, sc * 1.2);
        });
        mesh.commit(list.length);
      },
    };
  },
};
