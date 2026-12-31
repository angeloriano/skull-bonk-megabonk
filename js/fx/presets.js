import { offCooldown, resetBudgets, takeBudget } from './budget.js';
import { fanBurst, jaggedPoints, rnd, sphereBurst, TAU } from './emit.js';
import { fx, n } from './index.js';
import { kickFov } from './punch.js';
import { addShake, addShakeSmall } from './shake.js';
import { F_TWINKLE } from './sprites.js';

export const COLORS = {
  white: [1.6, 1.5, 1.3], gold: [2.2, 1.5, 0.35], red: [2, 0.3, 0.25], green: [0.5, 2, 0.6],
  blue: [0.5, 1.2, 2.4], purple: [1.4, 0.5, 2.2], cyan: [0.4, 1.8, 2.2], orange: [2.2, 0.9, 0.2],
  pink: [2.2, 0.6, 1.3], bone: [0.95, 0.9, 0.78], dirt: [0.45, 0.33, 0.22],
};
export const FIREWORK_COLORS = [COLORS.gold, COLORS.red, COLORS.green, COLORS.blue, COLORS.purple, COLORS.cyan, COLORS.pink, COLORS.orange];

export const resetFrameBudgets = resetBudgets;

// Impact sparks; (dirX, dirZ) is the push direction and adds a few streaks flying that way.
export function hitSpark(x, y, z, color = COLORS.white, big = false, dirX = 0, dirZ = 0) {
  sphereBurst(fx.glow, x, y, z, n(big ? 5 : 2), big ? 8 : 5.5, 0.22, big ? 0.38 : 0.28, color, { drag: 4 });
  if (!takeBudget('hit', 6)) return;
  fx.glow.emit(x, y, z, 0, 0, 0, 0.08, big ? 0.95 : 0.6, 0.18, [1.3, 1.25, 1.15], { alpha: 0.42 });
  if (dirX || dirZ) fanBurst(fx.glow, x, y, z, Math.atan2(dirX, dirZ), 0.5, n(big ? 3 : 1), 13, 0.15, 0.2, color, { drag: 3 });
}

export function critBurst(x, y, z) {
  sphereBurst(fx.glow, x, y, z, n(8), 9.5, 0.3, 0.42, COLORS.gold, { drag: 5, flags: F_TWINKLE });
  if (takeBudget('critFlare', 2)) fx.flip.play('flare', x, y, z, COLORS.gold, 1.2, { life: 0.24, alpha: 0.6 });
  if (takeBudget('critRing', 1)) fx.rings.ring(x, y - 0.8, z, 1.5, COLORS.gold, 0.22);
  if (!offCooldown('critKick', 220)) return;
  kickFov(0.8);
  fx.post?.punch(0.008);
}

export function dust(x, y, z, count = 6, size = 1, color = [0.55, 0.47, 0.38]) {
  for (let i = 0; i < n(count); i++) {
    const a = Math.random() * TAU, v = 1.5 + Math.random() * 2;
    fx.smoke.emit(x, y + 0.2, z, Math.cos(a) * v, 0.5 + Math.random(), Math.sin(a) * v, 0.7, 0.5 * size, 1.4 * size, color, { alpha: 0.55, drag: 3 });
  }
}

export function dustColumn(x, y, z, r = 2) {
  for (let i = 0; i < n(18); i++) {
    const a = Math.random() * TAU, d = Math.random() * r;
    fx.smoke.emit(x + Math.cos(a) * d, y, z + Math.sin(a) * d, Math.cos(a) * 2, 3 + Math.random() * 4, Math.sin(a) * 2, 1, 0.8, 2.4, [0.6, 0.52, 0.42], { alpha: 0.6, drag: 2 });
  }
  for (let i = 0; i < n(10); i++) fx.chunks.emit(x + rnd(r * 0.5), y + 0.2, z + rnd(r * 0.5), rnd(4), 6 + Math.random() * 6, rnd(4), 1.2, 0.15 + Math.random() * 0.2, COLORS.dirt);
}

export function explosion(x, y, z, radius, color = COLORS.orange) {
  if (!takeBudget('explosion', 3)) return;
  const vr = Math.min(radius, 3.8);
  fx.flip.play('blast', x, y + vr * 0.3, z, color, vr * 0.62, { life: 0.42, rise: 0.6, grow: 1.1, alpha: 0.45 });
  fx.flip.play('flare', x, y + 0.15, z, color, vr * 0.95, { life: 0.3, flat: true, alpha: 0.55 });
  fx.mesh.spawn('burst', x, y + 0.5, z, color, { s0: vr * 0.22, s1: vr * 0.7, life: 0.18, spin: 4, yaw: Math.random() * TAU, alpha: 0.7 });
  fx.mesh.spawn('crown', x, y, z, color, { s0: vr * 0.35, s1: vr * 0.92, h0: vr * 0.45, h1: vr * 0.3, life: 0.26, alpha: 0.4 });
  sphereBurst(fx.glow, x, y + 0.45, z, n(8), vr * 3.5, 0.36, vr * 0.22, color, { drag: 4, up: 2 });
  for (let i = 0; i < n(4); i++) fx.debris.rock.emit(x, y + 0.4, z, rnd(vr * 2.2), 4 + Math.random() * 6, rnd(vr * 2.2), 1.0, 0.16 + Math.random() * 0.12, [0.2, 0.17, 0.16]);
  for (let i = 0; i < n(3); i++) fx.smoke.emit(x + rnd(vr * 0.35), y + 0.5, z + rnd(vr * 0.35), rnd(1.5), 1.8 + Math.random() * 1.5, rnd(1.5), 0.95, vr * 0.3, vr * 0.65, [0.25, 0.22, 0.22], { alpha: 0.35, drag: 1.5 });
  fx.rings.ring(x, y, z, vr * 1.15, color, 0.34);
  fx.decals.add('scorch', x, y, z, vr * 0.8, [0.08, 0.06, 0.06], 4.5, 0.55);
  if (!offCooldown('explCam', 150)) return;
  fx.lights.flash(x, y + 1.5, z, [1, 0.6, 0.25], 28, 0.22, vr * 3.2);
  fx.post?.chroma(0.009);
  if (radius > 2.5) {
    fx.post?.punch(Math.min(0.025, vr * 0.007));
    kickFov(Math.min(2.4, vr * 0.65));
  }
  addShake(0.14);
}

export function gemSparkle(x, y, z, color) {
  fx.glow.emit(x + rnd(0.3), y + rnd(0.3), z + rnd(0.3), 0, 0.6, 0, 0.5, 0.35, 0, color, { flags: F_TWINKLE });
}

export function gemTrail(x, y, z, color) {
  fx.glow.emit(x, y, z, 0, 0, 0, 0.25, 0.3, 0, color);
}

export function gemCollect(x, y, z, color) {
  fx.glow.emit(x, y, z, 0, 0.5, 0, 0.14, 1.4, 0.3, color);
  sphereBurst(fx.glow, x, y, z, n(3), 3, 0.25, 0.25, color, { drag: 4 });
}

export function gemMerge(x, y, z, color) {
  fx.rings.ring(x, y - 0.4, z, 1.6, color, 0.2, 0.35);
  sphereBurst(fx.glow, x, y, z, n(6), 4, 0.3, 0.3, color, { drag: 5, flags: F_TWINKLE });
}

export function hurtBurst(x, y, z) {
  sphereBurst(fx.glow, x, y + 1, z, n(14), 8, 0.4, 0.45, COLORS.red, { drag: 4 });
  for (let i = 0; i < n(6); i++) fx.chunks.emit(x, y + 1, z, rnd(4), 3 + Math.random() * 4, rnd(4), 0.8, 0.12, [0.95, 0.9, 0.8]);
  fx.post?.hurt(0.7);
  fx.post?.chroma(0.03);
  fx.post?.punch(0.02);
  addShake(0.35);
}

// Faint body-shaped glow column left behind when running fast; strength 0..1.
export function speedGhost(x, y, z, strength) {
  const c = [0.35 * strength, 0.9 * strength, 1.4 * strength];
  for (const h of [0.35, 0.9, 1.45]) fx.glow.emit(x + rnd(0.1), y + h, z + rnd(0.1), 0, 0, 0, 0.28, 0.9, 0.3, c, { alpha: 0.5 });
}

export function landing(x, y, z, impact) {
  dust(x, y, z, Math.round(4 + impact * 6), 0.6 + impact * 0.5);
  if (impact < 0.5) return;
  fx.rings.ring(x, y, z, 2 + impact * 1.5, [0.8, 0.7, 0.55], 0.3, 0.4);
  addShakeSmall(0.05 * impact);
}

export function splash(x, y, z) {
  for (let i = 0; i < n(4); i++) {
    fx.glow.emit(x + rnd(0.4), y + 0.05, z + rnd(0.4), rnd(1.5), 2.5 + Math.random() * 2, rnd(1.5), 0.45, 0.25, 0.1,
      [0.6, 0.9, 1.2], { grav: 12, alpha: 0.8 });
  }
  if (Math.random() < 0.5) fx.rings.ring(x, y - 0.1, z, 1.2, [0.35, 0.55, 0.7], 0.5, 0.2);
}

export function spawnPuff(x, y, z, flying) {
  if (flying) { fx.glow.emit(x, y + 1.5, z, 0, 0, 0, 0.4, 1.6, 0, [0.4, 0.3, 0.6]); return; }
  dust(x, y, z, 3, 0.9);
  for (let i = 0; i < n(3); i++) fx.chunks.emit(x, y + 0.1, z, rnd(2), 3 + Math.random() * 3, rnd(2), 0.7, 0.14, COLORS.dirt);
}

export function frostBurst(x, y, z) {
  sphereBurst(fx.glow, x, y + 1, z, n(10), 4, 0.6, 0.4, [0.7, 1.4, 2.2], { drag: 3, flags: F_TWINKLE });
}

export function shockSpark(x, y, z) {
  fx.glow.emit(x + rnd(0.4), y + 0.6 + Math.random(), z + rnd(0.4), rnd(3), rnd(3), rnd(3), 0.12, 0.35, 0, COLORS.cyan);
}

// Jagged bolt between two points, an occasional side fork, and an impact flash at the end.
export function lightning(x0, y0, z0, x1, y1, z1, color = COLORS.cyan, width = 0.22, life = 0.18) {
  const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), jit = Math.min(1.2, len * 0.12);
  const pts = jaggedPoints(x0, y0, z0, x1, y1, z1, 10, jit);
  fx.ribbons.bolt(pts, color, width, life);
  fx.ribbons.bolt(pts, [2.2, 2.2, 2.4], width * 0.35, life * 0.8);
  if (len > 3 && takeBudget('fork', 3)) lightningFork(pts, color, width, life, len);
  sphereBurst(fx.glow, x1, y1, z1, n(5), 5, 0.2, 0.35, color, { drag: 4 });
}

function lightningFork(pts, color, width, life, len) {
  const i = 3 + Math.floor(Math.random() * 4), x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2], reach = len * 0.3;
  const fork = jaggedPoints(x, y, z, x + rnd(reach), y + rnd(reach * 0.5) - 0.5, z + rnd(reach), 6, 0.5);
  fx.ribbons.bolt(fork, color, width * 0.55, life * 0.8);
}
