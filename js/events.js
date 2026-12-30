import * as THREE from 'three';
import { TAG_CHALLENGE } from './enemies/index.js';
import { unlockedTiers } from './enemies/types.js';
import { shrineUse } from './fx/eventfx.js';
import { fx } from './fx/index.js';
import { COLORS, dust } from './fx/presets.js';
import { fxTexture } from './fx/textures.js';
import { showBanner } from './hud.js';
import { t } from './i18n/index.js';
import { InstancedModel } from './instancing.js';
import { sfx } from './audio/sfx.js';

const TREASURE_EVERY = 90, CHARGE_TIME = 4.5, SHRINE_R = 3.1, CHALLENGE_ELITES = 6, URN_COUNT = 26;
const KINDS = {
  bless: { color: [1.8, 1.5, 0.5] },
  challenge: { color: [2.2, 0.4, 0.3] },
  spring: { color: [0.4, 1.6, 2.2] },
  greed: { color: [1.9, 1.1, 0.2] },
  magnet: { color: [0.6, 1.9, 1.3] },
};

function shrineMesh(scene, color) {
  const g = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 1.4, 6), new THREE.MeshLambertMaterial({ color: 0x8a8296, flatShading: true }));
  stone.position.y = 0.7;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color) }));
  gem.position.y = 2.2;
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(SHRINE_R * 2, SHRINE_R * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: fxTexture('rune'), color: new THREE.Color(...color).multiplyScalar(0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  rune.position.y = 0.1;
  g.add(stone, gem, rune);
  scene.add(g);
  return { g, gem, rune };
}

// Map events: fleeing treasure goblin, shrines, and breakable ancient urns (Megabonk pots!).
export function createEvents(scene, initialMap, enemies, urnModel, hooks) {
  let map = initialMap;
  let shrines = [];
  const urnMesh = new InstancedModel(urnModel, URN_COUNT, scene);
  const urns = [];
  let treasureT = TREASURE_EVERY;

  const buildShrines = () => {
    for (const s of shrines) scene.remove(s.g);
    shrines = (map.meta.shrines || []).map(s => {
      const p = map.pushOut({ x: s.x, z: s.z }, 2);
      const kind = KINDS[s.kind] ? s.kind : 'bless';
      return { ...s, kind, x: p.x, z: p.z, y: map.groundAt(p.x, p.z), used: false, charge: 0, left: 0, ...shrineMesh(scene, KINDS[kind].color) };
    });
  };

  const spawnUrns = () => {
    urns.length = 0;
    const lim = (map.meta.playableBounds || 140) - 10;
    for (let i = 0; i < URN_COUNT; i++) {
      const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * (lim - 16);
      const p = map.pushOut({ x: Math.cos(a) * r, z: Math.sin(a) * r }, 1);
      if (map.waterAt(p.x, p.z) !== null) continue;
      urns.push({ x: p.x, z: p.z, y: map.groundAt(p.x, p.z), rot: Math.random() * 6.28 });
    }
  };

  buildShrines();
  spawnUrns();

  const use = (s, S) => {
    s.used = true;
    shrineUse(s.x, s.y, s.z, KINDS[s.kind].color);
    sfx(`shrine_${KINDS[s.kind] && (s.kind === 'bless' || s.kind === 'challenge' || s.kind === 'spring') ? s.kind : 'bless'}`);
    showBanner(t('banner.shrine', { name: t(`shrine.${s.kind}`) }));
    if (s.kind === 'spring') {
      hooks.heal(S.maxHp * 0.5);
      S.shield = Math.max(S.shield, 1);
    } else if (s.kind === 'bless') {
      hooks.bless(s);
    } else if (s.kind === 'greed') {
      hooks.greed?.(s);
    } else if (s.kind === 'magnet') {
      hooks.magnet?.(s);
    } else if (s.kind === 'challenge') {
      const tier = unlockedTiers(S.t) - 1;
      s.left = 0;
      for (let i = 0; i < CHALLENGE_ELITES; i++) {
        const a = i / CHALLENGE_ELITES * Math.PI * 2;
        const k = enemies.spawn(S, s.x + Math.cos(a) * 9, s.z + Math.sin(a) * 9, Math.max(0, tier - (i % 2)), true);
        if (k < 0) continue;
        enemies.tag[k] = TAG_CHALLENGE;
        enemies.grp[k] = shrines.indexOf(s) + 1;
        s.left++;
      }
      if (s.left === 0) hooks.challengeDone(s);
    }
  };

  return {
    get shrines() { return shrines; },
    setMap(newMap) {
      map = newMap;
      buildShrines();
      spawnUrns();
    },
    clear() {
      treasureT = TREASURE_EVERY;
      for (const s of shrines) { s.used = false; s.charge = 0; s.left = 0; s.g.visible = true; }
      spawnUrns();
    },
    onTaggedDeath(tag, grp) {
      const s = tag === TAG_CHALLENGE ? shrines[grp - 1] : null;
      if (s && s.left > 0 && --s.left === 0) hooks.challengeDone(s);
    },
    update(dt, S) {
      if ((treasureT -= dt) <= 0) { treasureT = TREASURE_EVERY; enemies.spawnTreasure(S); showBanner(t('banner.treasureGoblin')); sfx('treasure'); }
      for (let i = urns.length - 1; i >= 0; i--) {
        const u = urns[i];
        if (Math.hypot(S.x - u.x, S.z - u.z) < 1.35 && Math.abs(S.y - u.y) < 2) {
          dust(u.x, u.y, u.z, 8, 0.9);
          sfx('die_stone', { x: u.x, z: u.z });
          hooks.breakUrn?.(u);
          urns.splice(i, 1);
        }
      }
      for (const s of shrines) {
        if (s.used) continue;
        const inside = Math.hypot(S.x - s.x, S.z - s.z) < SHRINE_R;
        if (s.kind === 'bless' || s.kind === 'greed') {
          const before = Math.floor(s.charge);
          s.charge = inside ? s.charge + dt : Math.max(0, s.charge - dt * 2);
          if (inside && Math.floor(s.charge) > before) sfx('shrine_charge', { rate: 2 ** (Math.floor(s.charge) * 2 / 12) });
          if (inside && Math.random() < dt * 30) {
            const a = Math.random() * Math.PI * 2;
            fx.glow.emit(s.x + Math.cos(a) * SHRINE_R, s.y + 0.2, s.z + Math.sin(a) * SHRINE_R, -Math.cos(a) * 2, 2, -Math.sin(a) * 2, 0.8, 0.4, 0, COLORS.gold);
          }
          if (s.charge >= CHARGE_TIME) use(s, S);
        } else if (inside) use(s, S);
      }
    },
    sync(time) {
      for (const s of shrines) {
        s.g.position.set(s.x, s.y, s.z);
        s.gem.visible = !s.used;
        s.gem.position.y = 2.2 + Math.sin(time * 2) * 0.15;
        s.gem.rotation.y = time;
        s.rune.rotation.y = -time * 0.5;
        s.rune.material.opacity = s.used ? 0.1 : 0.5 + (s.charge / CHARGE_TIME) * 0.5;
        s.rune.scale.setScalar((s.kind === 'bless' || s.kind === 'greed') ? 1 - (s.charge / CHARGE_TIME) * 0.6 : 1);
      }
      urns.forEach((u, i) => urnMesh.set(i, u.x, u.y, u.z, u.rot, 1.15));
      urnMesh.commit(urns.length);
    },
  };
}
