import * as THREE from 'three';
import { findClip } from './anim.js';
import { hpScaleAt } from './enemies/index.js';
import { fx } from './fx/index.js';
import { COLORS, explosion } from './fx/presets.js';
import { settings } from './settings.js';
import { bossArrive, bossSlam } from './fx/eventfx.js';
import { sfx } from './audio/sfx.js';

const SCALE = 0.8, FINAL_SCALE = 1.14;
const ROAR_TIME = 1.6, ATTACK_TIME = 1.15, SLAM_AT = 0.58, DEATH_LINGER = 2.6, SLAM_R = 3.8, SUMMON_EVERY = 8;
const FLASH = new THREE.Color(0xffffff), RAGE = new THREE.Color(0xff2a10), CURSE_TINT = new THREE.Color(0x9a18ff);
const RECOVER_TIME = 0.7, HIT_WEIGHT = 0.6, HIT_EVERY = 1.1;
// Rapid hits must not strobe a model this large (photosensitivity).
const FLASH_TIME = 0.08, FLASH_EVERY = 0.4;

function bossMaterials(root) {
  const mats = new Set();
  root.traverse(o => { if (o.isMesh) mats.add(o.material); });
  return [...mats].map(m => ({ m, emissive: m.emissive.clone(), intensity: m.emissiveIntensity }));
}

function makeVariant(gltf, scene) {
  const root = gltf.scene;
  root.visible = false;
  scene.add(root);
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const name of ['Walk', 'Idle', 'Attack', 'Roar', 'Death', 'Hit']) {
    const a = mixer.clipAction(findClip(gltf, name));
    if (name !== 'Walk' && name !== 'Idle') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = name !== 'Hit'; }
    actions[name] = a;
  }
  return { root, mixer, actions, mats: bossMaterials(root) };
}

// Exclusive Megabonk map bosses: Goblin King (valley), Pharaoh Anubis (desert), Infernal Overlord (volcano).
export function createBoss(models, scene) {
  const srcMap = models?.king ? models : { king: models };
  const variants = {};
  for (const [k, gltf] of Object.entries(srcMap)) {
    if (gltf) variants[k] = makeVariant(gltf, scene);
  }
  let active = variants.king;
  let current = null, hitW = 0, hitCool = 0, flashCool = 0;
  const hazards = [];

  const B = { on: false, kind: 'king', x: 0, z: 0, y: 0, hp: 0, max: 0, n: 0, flash: 0, state: 'gone', t: 0,
    slammed: false, final: false, cursed: false, phase2: false, stun: 0, slams: 0, summonT: 0, specialT: 4, onSummon: null, onPhase2: null };

  const play = name => {
    const a = active.actions[name];
    a.reset().play();
    if (current && current !== a) current.crossFadeTo(a, 0.15, false);
    current = a;
  };
  const enter = state => { B.state = state; B.t = 0; };

  const flinch = () => {
    if (hitCool > 0 || (B.state !== 'walk' && B.state !== 'recover')) return;
    active.actions.Hit.reset().play();
    hitW = HIT_WEIGHT; hitCool = HIT_EVERY;
  };
  const fadeHit = dt => {
    hitCool -= dt;
    hitW = Math.max(0, hitW - dt * 0.9);
    active.actions.Hit.setEffectiveWeight(hitW);
  };
  const scale = () => (B.final ? FINAL_SCALE : SCALE) * (B.cursed ? 1.1 : 1);

  B.resetStage = () => {
    B.on = false; B.final = false; B.cursed = false; B.phase2 = false; B.stun = 0;
    hazards.length = 0;
    enter('gone');
    for (const v of Object.values(variants)) v.root.visible = false;
  };

  B.clear = () => {
    B.n = 0;
    B.resetStage();
  };

  B.spawn = (S, lim, final = false, kind = 'king', spawnAt = null) => {
    for (const v of Object.values(variants)) v.root.visible = false;
    B.kind = variants[kind] ? kind : 'king';
    active = variants[B.kind];
    current = null; hitW = 0; hitCool = 0;
    B.n++;
    B.on = true;
    B.final = final;
    B.cursed = (S.bossCurse || 0) > 0;
    B.phase2 = false;
    B.stun = 0;
    hazards.length = 0;
    const curseHp = 1 + 0.55 * (S.bossCurse || 0);
    B.max = B.hp = 2400 * Math.max(1, B.n) * hpScaleAt(S.t) * (S.enemyHpMul ?? 1) * (final ? 2.6 : 1.5) * curseHp;
    if (spawnAt) {
      const a = Math.random() * 6.283;
      B.x = Math.max(-lim, Math.min(lim, spawnAt[0] + Math.cos(a) * 9));
      B.z = Math.max(-lim, Math.min(lim, spawnAt[1] + Math.sin(a) * 9));
    } else {
      const a = Math.random() * 6.283;
      B.x = Math.max(-lim, Math.min(lim, S.x + Math.cos(a) * 22));
      B.z = Math.max(-lim, Math.min(lim, S.z + Math.sin(a) * 22));
    }
    active.root.scale.setScalar(scale());
    active.root.visible = true;
    B.summonT = SUMMON_EVERY;
    B.specialT = final ? 3.5 : 5.2;
    enter('roar');
    play('Roar');
    bossArrive(B.x, fx.groundAt(B.x, B.z), B.z);
    sfx('boss_arrive');
  };

  B.damage = dmg => {
    if (!B.on) return;
    B.hp -= dmg;
    if (flashCool <= 0) { B.flash = FLASH_TIME; flashCool = FLASH_EVERY; }
    flinch();
  };

  B.kill = () => {
    B.on = false;
    hazards.length = 0;
    enter('dying');
    play('Death');
  };

  const startAttack = () => {
    enter('attack'); B.slammed = false; play('Attack');
    sfx('boss_windup', { x: B.x, z: B.z });
    fx.rings.telegraph(B.x, B.y, B.z, SLAM_R * scale() / SCALE, [1, 0.2, 0.15], SLAM_AT);
  };

  const queueHazard = (x, z, groundAt, radius, delay, dmg, color) => {
    const y = groundAt(x, z);
    hazards.push({ x, y, z, r: radius, t: 0, delay, dmg, color });
    fx.rings.telegraph(x, y, z, radius, color, delay);
  };

  const castSpecial = (S, groundAt, shots) => {
    const curseDmg = 1 + 0.22 * (S.bossCurse || 0);
    if (B.kind === 'anubis') {
      if (shots) {
        const count = B.final || B.phase2 ? 5 : 3;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 0.22;
          shots.fire(B.x, B.y + 2.4, B.z, S, 16 * curseDmg, {
            speed: 12.5, color: COLORS.gold, scale: 1.25, src: 'shot', spread, force: true,
          });
        }
      }
      if (B.final || B.phase2) {
        const zones = B.phase2 ? 4 : 3;
        for (let i = 0; i < zones; i++) {
          const a = (i / zones) * Math.PI * 2 + Math.random() * 0.4;
          const dist = i === 0 ? 1.5 : 4.5 + Math.random() * 3;
          queueHazard(S.x + Math.cos(a) * dist, S.z + Math.sin(a) * dist, groundAt, 3.0, 1.2, 22 * curseDmg, [1, 0.82, 0.22]);
        }
      }
      sfx('boss_windup', { x: B.x, z: B.z });
    } else if (B.kind === 'infernal') {
      const meteors = B.final || B.phase2 ? 5 : 3;
      for (let i = 0; i < meteors; i++) {
        const a = Math.random() * Math.PI * 2, dist = i === 0 ? 1.2 : 3.5 + Math.random() * 5.5;
        queueHazard(S.x + Math.cos(a) * dist, S.z + Math.sin(a) * dist, groundAt, 3.2, 1.15, 24 * curseDmg, [1, 0.35, 0.12]);
      }
      if (shots && (B.final || B.phase2)) {
        for (let i = 0; i < 8; i++) {
          shots.fire(B.x, B.y + 2.2, B.z, S, 15 * curseDmg, {
            speed: 10.5, color: COLORS.orange, scale: 1.3, src: 'shot', angle: (i / 8) * Math.PI * 2, force: true,
          });
        }
      }
      sfx('boss_windup', { x: B.x, z: B.z });
    } else {
      fx.rings.ring(B.x, B.y, B.z, 8.5, COLORS.orange, 0.55);
      bossSlam(B.x, B.y, B.z);
      sfx('boss_slam', { x: B.x, z: B.z });
      if (Math.hypot(S.x - B.x, S.z - B.z) < 7.5 && Math.abs(B.y - S.y) < 3.5) {
        fx.post?.punch(0.03);
      }
      if (shots && (B.final || B.phase2)) {
        for (let i = -1; i <= 1; i++) {
          shots.fire(B.x, B.y + 2.0, B.z, S, 14 * curseDmg, {
            speed: 11, color: COLORS.red, scale: 1.2, src: 'shot', spread: i * 0.28, force: true,
          });
        }
      }
    }
  };

  B.update = (dt, S, groundAt, hurtPlayer, shots) => {
    // Tick ground hazard zones (Anubis solar pillars & Infernal meteors)
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      h.t += dt;
      if (h.t >= h.delay) {
        explosion(h.x, h.y, h.z, h.r, h.color);
        fx.rings.pillar(h.x, h.y, h.z, h.r * 0.55, 11, h.color, 0.55);
        sfx('explosion', { x: h.x, z: h.z });
        if (Math.hypot(S.x - h.x, S.z - h.z) < h.r && Math.abs(S.y - h.y) < 3.5) {
          hurtPlayer(h.dmg, h.x, h.z);
        }
        hazards.splice(i, 1);
      }
    }

    if (B.state === 'gone') return;
    B.t += dt;
    const dx = S.x - B.x, dz = S.z - B.z, d = Math.hypot(dx, dz) || 1, reach = scale() / SCALE;
    if (B.state === 'dying') {
      if (B.t > DEATH_LINGER) { enter('gone'); active.root.visible = false; }
      return;
    }
    if (B.stun > 0) {
      B.stun = Math.max(0, B.stun - dt);
      B.y = groundAt(B.x, B.z);
      B.flash = Math.max(0, B.flash - dt);
      flashCool -= dt;
      return;
    }
    if (!B.phase2 && B.hp > 0 && B.hp / B.max <= 0.6) {
      B.phase2 = true;
      fx.rings.ring(B.x, B.y, B.z, 9.5, [1, 0.35, 0.15], 0.65);
      sfx('boss_arrive');
      B.specialT = 0.8;
      B.onPhase2?.();
    }
    if (B.final && (B.summonT -= dt) <= 0) { B.summonT = SUMMON_EVERY; B.onSummon?.(B.x, B.z); }
    if (B.state === 'roar' && B.t > ROAR_TIME) { enter('walk'); play('Walk'); }
    if (B.state === 'walk') {
      if ((B.specialT -= dt) <= 0) {
        B.specialT = B.final || B.phase2 ? 4.4 : 6.0;
        castSpecial(S, groundAt, shots);
      }
      const speed = (B.final ? 3.5 : 2.75) * (B.phase2 ? 1.15 : 1);
      if (d > 2.4 * reach) { B.x += dx / d * speed * dt; B.z += dz / d * speed * dt; }
      if (d < 3.4 * reach) { B.slams = B.final || B.phase2 ? 3 : 1; startAttack(); }
    }
    if (B.state === 'attack') {
      if (!B.slammed && B.t > SLAM_AT) {
        B.slammed = true;
        bossSlam(B.x, B.y, B.z);
        sfx('boss_slam', { x: B.x, z: B.z });
        const dmgBase = (B.final ? 28 : 22) * (1 + 0.2 * (S.bossCurse || 0));
        if (d < SLAM_R * reach && Math.abs(B.y - S.y) < 3) hurtPlayer(dmgBase, B.x, B.z);
      }
      if (B.t > ATTACK_TIME) {
        if (--B.slams > 0) startAttack(); else { enter('recover'); play('Idle'); }
      }
    }
    if (B.state === 'recover' && B.t > RECOVER_TIME * (B.final || B.phase2 ? 0.5 : 1)) { enter('walk'); play('Walk'); }
    if (d < 1.8 * reach && Math.abs(B.y - S.y) < 3) hurtPlayer(10, B.x, B.z);
    B.y = groundAt(B.x, B.z);
    B.flash = Math.max(0, B.flash - dt);
    flashCool -= dt;
  };

  B.sync = (dt, S) => {
    if (!active.root.visible) return;
    active.root.position.set(B.x, B.y, B.z);
    if (B.state !== 'dying') active.root.rotation.y = Math.atan2(S.x - B.x, S.z - B.z);
    for (const { m, emissive, intensity } of active.mats) {
      if (B.flash > 0) { m.emissive.copy(FLASH); m.emissiveIntensity = settings.calm ? 0.12 : 0.35; }
      else if (B.cursed) { m.emissive.copy(CURSE_TINT); m.emissiveIntensity = 0.28 + 0.12 * Math.sin(S.t * 7); }
      else if (B.final || B.phase2) { m.emissive.copy(RAGE); m.emissiveIntensity = 0.25 + 0.1 * Math.sin(S.t * 6); }
      else { m.emissive.copy(emissive); m.emissiveIntensity = intensity; }
    }
    fadeHit(dt);
    active.mixer.update(dt);
  };

  return B;
}
