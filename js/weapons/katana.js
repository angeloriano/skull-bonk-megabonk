import { hitBoss, hitEnemy } from '../combat.js';
import { fx } from '../fx/index.js';
import { COLORS } from '../fx/presets.js';
import { InstancedModel } from '../instancing.js';
import { eachInRadius, lv } from './targeting.js';
import { sfx } from '../audio/sfx.js';

const MAX = 10, COOLDOWN = 1.15, LIFE = 0.28;
const DMG = [20, 26, 33, 42, 54], RADIUS = [3.6, 4.1, 4.6, 5.2, 5.8], COUNT = [1, 1, 2, 2, 3];
const CYAN = [0.45, 1.5, 2.0], GOLD = [1.8, 1.4, 0.4];

export const katana = {
  id: 'katana', icon: 'katana',
  levels: { dmg: DMG, radius: RADIUS, count: COUNT },
  evo: { item: 'fang' },
  create({ scene, model, enemies, boss, S, U, map }) {
    const mesh = new InstancedModel(model('katana_arc', 'bone'), MAX, scene);
    const slashes = [];
    let timer = 0.5;

    const triggerSlash = (angle, r, dmg, evo) => {
      const col = evo ? GOLD : CYAN;
      const sx = S.x + Math.sin(angle) * (r * 0.45), sz = S.z + Math.cos(angle) * (r * 0.45);
      const sy = map.groundAt(sx, sz) + 1.1;
      slashes.push({ x: sx, y: sy, z: sz, a: angle, r, t: 0, evo });
      fx.rings.ring(sx, sy - 0.5, sz, Math.min(4.8, r * 0.72), col, 0.2);
      eachInRadius(enemies, sx, sz, r * 0.75, k => {
        hitEnemy(enemies, k, dmg, { src: 'katana', fx: col, knock: 1.8, fromX: S.x, fromZ: S.z });
      });
      if (boss.on && Math.hypot(boss.x - sx, boss.z - sz) < r * 0.75 + 1.3) hitBoss(boss, dmg, 'katana', col);
    };

    return {
      clear() { slashes.length = 0; timer = 0.5; mesh.commit(0); },
      update(dt, w) {
        if ((timer -= dt) <= 0) {
          timer = COOLDOWN / U.rate;
          const n = Math.min(5, lv(COUNT, w.lv) + U.amount);
          const r = lv(RADIUS, w.lv) * U.area * (w.evo ? 1.35 : 1);
          const dmg = lv(DMG, w.lv) * (w.evo ? 1.3 : 1);
          sfx('lance', { rate: w.evo ? 1.4 : 1.15 });
          for (let i = 0; i < n; i++) {
            const a = S.face + (i % 2 === 0 ? 0 : Math.PI) + Math.floor(i / 2) * 0.65;
            triggerSlash(a, r, dmg, w.evo);
          }
          if (w.evo) {
            triggerSlash(S.face + Math.PI / 2, r, dmg, true);
            triggerSlash(S.face - Math.PI / 2, r, dmg, true);
          }
        }
        for (let i = slashes.length - 1; i >= 0; i--) {
          if ((slashes[i].t += dt) >= LIFE) slashes.splice(i, 1);
        }
      },
      sync() {
        slashes.forEach((s, i) => {
          const p = s.t / LIFE;
          const sc = Math.min(2.1, s.r * 0.38) * (0.8 + p * 0.45);
          mesh.set(i, s.x, s.y, s.z, s.a + (p - 0.5) * 2.4, sc, sc * 0.7);
        });
        mesh.commit(slashes.length);
      },
    };
  },
};
