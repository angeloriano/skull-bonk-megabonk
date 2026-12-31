import * as THREE from 'three';
import { TAG_CHALLENGE } from './enemies/index.js';
import { unlockedTiers } from './enemies/types.js';
import { shrineUse } from './fx/eventfx.js';
import { fx } from './fx/index.js';
import { COLORS, dust } from './fx/presets.js';
import { F_TRAIL } from './fx/sprites.js';
import { fxTexture } from './fx/textures.js';
import { fmt, showBanner } from './hud.js';
import { t } from './i18n/index.js';
import { InstancedModel } from './instancing.js';
import { sfx } from './audio/sfx.js';

const TREASURE_EVERY = 90, CHARGE_TIME = 4.5, SHRINE_R = 3.1, CHALLENGE_ELITES = 6, URN_COUNT = 26;
const PORTAL_R = 3.4, PORTAL_CHARGE = 1.8, STAGE_CHARGE = 1.3, CURSE_CHARGE = 1.8;
const KINDS = {
  bless: { color: [1.8, 1.5, 0.5] },
  challenge: { color: [2.2, 0.4, 0.3] },
  spring: { color: [0.4, 1.6, 2.2] },
  greed: { color: [1.9, 1.1, 0.2] },
  magnet: { color: [0.6, 1.9, 1.3] },
};

function portalRune(scene, radius, color) {
  const rune = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: fxTexture('rune'), color: new THREE.Color(...color).multiplyScalar(0.7),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  rune.position.y = 0.12;
  scene.add(rune);
  return rune;
}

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

// Map events: fleeing treasure goblin, shrines, breakable urns, Megabonk Boss Portal + wind compass, Curse Shrine & map secrets.
export function createEvents(scene, initialMap, enemies, urnModel, portalsScene, hooks) {
  let map = initialMap;
  let shrines = [];
  const urnMesh = new InstancedModel(urnModel, URN_COUNT, scene);
  const urns = [];
  let treasureT = TREASURE_EVERY;
  let windT = 0;
  let lockWarnT = 0;

  const cloneProp = (name, scale = 0.85) => {
    const src = portalsScene?.getObjectByName(name);
    const g = src ? src.clone() : new THREE.Group();
    g.scale.setScalar(scale);
    scene.add(g);
    return g;
  };

  const bossPortal = {
    x: 0, z: 0, y: 0, used: false, seen: false, charge: 0,
    mesh: cloneProp('boss_portal', 0.9),
    rune: portalRune(scene, PORTAL_R, [2.2, 0.35, 0.35]),
  };
  const stagePortal = {
    x: 0, z: 0, y: 0, active: false, grace: 0, charge: 0,
    mesh: cloneProp('stage_portal', 0.92),
    rune: portalRune(scene, PORTAL_R, [2.0, 1.65, 0.4]),
  };
  const curseShrine = {
    x: 0, z: 0, y: 0, used: false, seen: false, charge: 0,
    mesh: cloneProp('curse_shrine', 0.9),
    rune: portalRune(scene, SHRINE_R, [2.1, 0.25, 0.55]),
  };
  const secretAltar = {
    x: 0, z: 0, y: 0, used: false, seen: false,
    mesh: cloneProp('secret_altar', 0.95),
    rune: portalRune(scene, 2.5, [0.5, 2.0, 0.8]),
  };

  const pickDrySpot = (minR, maxR, baseAngle = Math.random() * Math.PI * 2) => {
    const lim = (map.meta.playableBounds || 140) - 12;
    for (let i = 0; i < 16; i++) {
      const a = baseAngle + (i * 0.45);
      const r = Math.min(lim, minR + Math.random() * (maxR - minR));
      const p = map.pushOut({ x: Math.cos(a) * r, z: Math.sin(a) * r }, 2.4);
      if (map.waterAt(p.x, p.z) === null) return { x: p.x, z: p.z, y: map.groundAt(p.x, p.z) };
    }
    const p = map.pushOut({ x: Math.cos(baseAngle) * minR, z: Math.sin(baseAngle) * minR }, 2.4);
    return { x: p.x, z: p.z, y: map.groundAt(p.x, p.z) };
  };

  const placeWorldPortals = () => {
    const a0 = Math.random() * Math.PI * 2;
    Object.assign(bossPortal, pickDrySpot(56, 86, a0), { used: false, seen: false, charge: 0 });
    Object.assign(curseShrine, pickDrySpot(42, 72, a0 + Math.PI * 0.95), { used: false, seen: false, charge: 0 });
    Object.assign(secretAltar, pickDrySpot(45, 78, a0 - Math.PI * 0.85), { used: false, seen: false });
    stagePortal.active = false;
    stagePortal.charge = 0;
    stagePortal.grace = 0;
    bossPortal.mesh.rotation.y = Math.atan2(-bossPortal.x, -bossPortal.z);
    bossPortal.mesh.position.set(bossPortal.x, bossPortal.y, bossPortal.z);
    curseShrine.mesh.position.set(curseShrine.x, curseShrine.y, curseShrine.z);
    secretAltar.mesh.position.set(secretAltar.x, secretAltar.y, secretAltar.z);
  };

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
  placeWorldPortals();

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
    get bossPortal() { return bossPortal; },
    get stagePortal() { return stagePortal; },
    get curseShrine() { return curseShrine; },
    get secretAltar() { return secretAltar; },
    consumeBossPortal() { bossPortal.used = true; bossPortal.charge = 0; },
    openStagePortal(x, z) {
      const p = map.pushOut({ x, z }, 2.5);
      stagePortal.x = p.x;
      stagePortal.z = p.z;
      stagePortal.y = map.groundAt(p.x, p.z);
      stagePortal.active = true;
      stagePortal.grace = 1.15;
      stagePortal.charge = 0;
      stagePortal.mesh.position.set(stagePortal.x, stagePortal.y, stagePortal.z);
      stagePortal.mesh.rotation.y = 0;
      shrineUse(stagePortal.x, stagePortal.y, stagePortal.z, [2.2, 1.8, 0.5]);
    },
    setMap(newMap) {
      map = newMap;
      buildShrines();
      spawnUrns();
      placeWorldPortals();
    },
    clear() {
      treasureT = TREASURE_EVERY;
      windT = 0;
      lockWarnT = 0;
      for (const s of shrines) { s.used = false; s.charge = 0; s.left = 0; s.g.visible = true; }
      spawnUrns();
      placeWorldPortals();
    },
    onTaggedDeath(tag, grp, x, z) {
      if (tag === TAG_CHALLENGE) {
        const s = shrines[grp - 1];
        if (s && s.left > 0 && --s.left === 0) hooks.challengeDone(s);
      } else if (tag === 3) {
        hooks.secretDone?.(x, z);
      }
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

      // Megabonk Wind Compass + Portal unlock timer so stages last long enough to level up and practice math
      lockWarnT = Math.max(0, lockWarnT - dt);
      if (!bossPortal.used && !S.stageBossSpawned) {
        if (!S.portalUnlocked && S.stageT >= (S.portalUnlockAt ?? 300)) {
          S.portalUnlocked = true;
          bossPortal.seen = true;
          showBanner(t('banner.bossPortalReady'), true);
          sfx('challenge_done');
          shrineUse(bossPortal.x, bossPortal.y, bossPortal.z, [2.4, 0.35, 0.35]);
        }
        const dx = bossPortal.x - S.x, dz = bossPortal.z - S.z, d = Math.hypot(dx, dz) || 1;
        if (d < 72 || S.stageT >= 45) bossPortal.seen = true;
        if ((windT -= dt) <= 0) {
          windT = 0.16;
          const ux = dx / d, uz = dz / d;
          const near = S.portalUnlocked && d <= 45;
          const wc = near ? [2.5, 0.32, 0.32] : [1.3, 1.85, 2.35];
          for (let i = 0; i < 2; i++) {
            const ox = (Math.random() - 0.5) * 11, oz = (Math.random() - 0.5) * 11;
            fx.glow.emit(S.x + ox, S.y + 1.0 + Math.random() * 1.6, S.z + oz,
              ux * (near ? 18 : 14), 0.15, uz * (near ? 18 : 14), 0.65, 0.34, 0.08, wc, { alpha: 0.72, flags: F_TRAIL });
          }
        }
        const inside = d < PORTAL_R && Math.abs(S.y - bossPortal.y) < 3.5;
        if (!S.portalUnlocked) {
          bossPortal.charge = 0;
          if (inside && lockWarnT <= 0) {
            lockWarnT = 4;
            const rem = Math.max(1, Math.ceil((S.portalUnlockAt ?? 300) - S.stageT));
            showBanner(t('banner.bossPortalLocked', { t: fmt(rem) }));
            sfx('ui_deny');
          }
        } else {
          const before = Math.floor(bossPortal.charge * 2);
          bossPortal.charge = inside ? bossPortal.charge + dt : Math.max(0, bossPortal.charge - dt * 1.5);
          if (inside && Math.floor(bossPortal.charge * 2) > before) sfx('shrine_charge', { rate: 1 + bossPortal.charge * 0.45 });
          if (inside && Math.random() < dt * 28) {
            const a = Math.random() * Math.PI * 2;
            fx.glow.emit(bossPortal.x + Math.cos(a) * PORTAL_R, bossPortal.y + 0.3, bossPortal.z + Math.sin(a) * PORTAL_R,
              -Math.cos(a) * 2.5, 2.5, -Math.sin(a) * 2.5, 0.75, 0.45, 0, [2.4, 0.35, 0.35]);
          }
          if (bossPortal.charge >= PORTAL_CHARGE) {
            bossPortal.used = true;
            shrineUse(bossPortal.x, bossPortal.y, bossPortal.z, [2.4, 0.35, 0.35]);
            hooks.activateBossPortal?.(bossPortal);
          }
        }
      }

      // Boss Curse Shrine (risk-reward extra boss power + extra chests)
      if (!curseShrine.used) {
        const dc = Math.hypot(S.x - curseShrine.x, S.z - curseShrine.z);
        if (dc < 55) curseShrine.seen = true;
        const inside = dc < SHRINE_R && Math.abs(S.y - curseShrine.y) < 3;
        const before = Math.floor(curseShrine.charge * 2);
        curseShrine.charge = inside ? curseShrine.charge + dt : Math.max(0, curseShrine.charge - dt * 1.5);
        if (inside && Math.floor(curseShrine.charge * 2) > before) sfx('shrine_charge', { rate: 0.9 + curseShrine.charge * 0.35 });
        if (curseShrine.charge >= CURSE_CHARGE) {
          curseShrine.used = true;
          shrineUse(curseShrine.x, curseShrine.y, curseShrine.z, [2.2, 0.25, 0.5]);
          sfx('shrine_challenge');
          hooks.curseBoss?.(curseShrine);
        }
      }

      // Secret Map Encounter (Suspicious Bush / Dune Tomb / Obsidian Totem)
      if (!secretAltar.used) {
        const ds = Math.hypot(S.x - secretAltar.x, S.z - secretAltar.z);
        if (ds < 50) secretAltar.seen = true;
        if (ds < 2.6 && Math.abs(S.y - secretAltar.y) < 3) {
          secretAltar.used = true;
          shrineUse(secretAltar.x, secretAltar.y, secretAltar.z, [0.5, 2.2, 0.9]);
          sfx('shrine_challenge');
          hooks.triggerSecret?.(secretAltar);
        }
      }

      // Next-Stage Golden Portal (appears after Stage Boss dies on Tiers 2 & 3)
      if (stagePortal.active) {
        stagePortal.grace = Math.max(0, stagePortal.grace - dt);
        if (Math.random() < dt * 18) {
          const a = Math.random() * Math.PI * 2;
          fx.glow.emit(stagePortal.x + Math.cos(a) * 1.6, stagePortal.y + 0.4, stagePortal.z + Math.sin(a) * 1.6,
            -Math.cos(a) * 1.2, 3.4, -Math.sin(a) * 1.2, 0.8, 0.45, 0, [2.2, 1.85, 0.45]);
        }
        if (stagePortal.grace <= 0) {
          const inside = Math.hypot(S.x - stagePortal.x, S.z - stagePortal.z) < PORTAL_R && Math.abs(S.y - stagePortal.y) < 3.5;
          const before = Math.floor(stagePortal.charge * 2);
          stagePortal.charge = inside ? stagePortal.charge + dt : Math.max(0, stagePortal.charge - dt * 1.5);
          if (inside && Math.floor(stagePortal.charge * 2) > before) sfx('shrine_charge', { rate: 1.2 + stagePortal.charge * 0.5 });
          if (stagePortal.charge >= STAGE_CHARGE) {
            stagePortal.active = false;
            hooks.enterNextStage?.();
          }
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
      bossPortal.mesh.visible = !bossPortal.used;
      bossPortal.rune.visible = !bossPortal.used;
      bossPortal.rune.position.set(bossPortal.x, bossPortal.y + 0.12, bossPortal.z);
      bossPortal.rune.rotation.y = time * 0.8;
      bossPortal.rune.material.opacity = 0.45 + (bossPortal.charge / PORTAL_CHARGE) * 0.55;
      bossPortal.rune.scale.setScalar(1 - (bossPortal.charge / PORTAL_CHARGE) * 0.45);

      curseShrine.mesh.visible = !curseShrine.used;
      curseShrine.rune.visible = !curseShrine.used;
      curseShrine.rune.position.set(curseShrine.x, curseShrine.y + 0.12, curseShrine.z);
      curseShrine.rune.rotation.y = -time * 0.7;
      curseShrine.rune.material.opacity = 0.4 + (curseShrine.charge / CURSE_CHARGE) * 0.6;

      secretAltar.mesh.visible = !secretAltar.used;
      secretAltar.rune.visible = !secretAltar.used;
      secretAltar.rune.position.set(secretAltar.x, secretAltar.y + 0.12, secretAltar.z);
      secretAltar.rune.rotation.y = time * 0.4;
      secretAltar.rune.material.opacity = 0.35 + 0.15 * Math.sin(time * 3);

      stagePortal.mesh.visible = stagePortal.active;
      stagePortal.rune.visible = stagePortal.active;
      if (stagePortal.active) {
        stagePortal.mesh.rotation.y = Math.sin(time * 0.7) * 0.25;
        stagePortal.rune.position.set(stagePortal.x, stagePortal.y + 0.12, stagePortal.z);
        stagePortal.rune.rotation.y = time * 1.4;
        stagePortal.rune.material.opacity = stagePortal.grace > 0 ? 0.35 : 0.65 + (stagePortal.charge / STAGE_CHARGE) * 0.35;
        stagePortal.rune.scale.setScalar(1 - (stagePortal.charge / STAGE_CHARGE) * 0.4);
      }

      urns.forEach((u, i) => urnMesh.set(i, u.x, u.y, u.z, u.rot, 1.15));
      urnMesh.commit(urns.length);
    },
  };
}
