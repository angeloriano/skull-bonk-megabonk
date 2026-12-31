import * as THREE from 'three';
import { approach, findClip, splitClip } from './anim.js';
import { cloneHero } from './assets.js';
import { blockSteep } from './climb.js';
import { airJump, footstep, jumpPuff } from './fx/movefx.js';
import { landing, speedGhost, splash } from './fx/presets.js';
import { POSE_NAMES, poseSparkle, rollPose } from './poses.js';
import { settings } from './settings.js';
import { sfx } from './audio/sfx.js';

const UPPER = new Set(['spine', 'chest', 'head', 'jaw', 'upperarmL', 'upperarmR', 'forearmL', 'forearmR', 'handL', 'handR']);
const LOCOMOTION = ['Idle', 'Run', 'Jump'];
const JUMP_VY = [11, 10, 9.5], WADE = 0.62, FAST_FROM = 8.4;
const LEAN = 0.16, TAKEOFF = 0.07, YAW_RATE = 22;
const DASH_CD = 1.4, DASH_DUR = 0.18, DASH_SPD = 25;

const takeoff = t => (t < TAKEOFF ? -1 + 2 * t / TAKEOFF : Math.exp(-(t - TAKEOFF) * 6));

function createAnimator(gltf) {
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const loco = {};
  for (const name of LOCOMOTION) {
    const { upper, lower } = splitClip(findClip(gltf, name), UPPER);
    loco[name] = { up: mixer.clipAction(upper), lo: mixer.clipAction(lower), w: name === 'Idle' ? 1 : 0 };
    loco[name].up.play();
    loco[name].lo.play();
  }
  const once = clip => { const a = mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); return a; };
  const overlays = { Throw: once(findClip(gltf, 'Throw')), Hit: once(splitClip(findClip(gltf, 'Hit'), UPPER).upper) };
  const poses = POSE_NAMES.map(name => { const a = once(findClip(gltf, name)); a.clampWhenFinished = true; return a; });
  let upperW = 1, overlay = null, overlayT = 0, pose = null, poseW = 0, poseOn = false;
  mixer.addEventListener('finished', e => { if (e.action === pose) poseOn = false; });

  return {
    startPose(i) {
      pose?.stop();
      pose = poses[i];
      pose.reset().play();
      poseOn = true;
    },
    endPose() { poseOn = false; },
    restart(name) {
      loco[name].up.reset();
      loco[name].lo.reset();
    },
    overlay(name, duration) {
      if (name === 'Hit') poseOn = false;
      const a = overlays[name];
      a.reset();
      a.timeScale = a.getClip().duration / duration;
      a.play();
      overlay = a;
      overlayT = duration;
    },
    update(dt, state) {
      overlayT -= dt;
      upperW = approach(upperW, overlayT > 0 ? 0 : 1, dt * 14);
      poseW = approach(poseW, poseOn ? 1 : 0, dt * (poseOn ? 12 : 9));
      const free = 1 - poseW;
      for (const name of LOCOMOTION) {
        const L = loco[name];
        L.w = approach(L.w, name === state ? 1 : 0, dt * 10);
        L.lo.setEffectiveWeight(L.w * free);
        L.up.setEffectiveWeight(L.w * upperW * free);
      }
      for (const a of Object.values(overlays)) a.setEffectiveWeight(a === overlay ? (1 - upperW) * free : 0);
      if (pose) {
        pose.setEffectiveWeight(poseW);
        if (!poseOn && poseW === 0) { pose.stop(); pose = null; }
      }
      mixer.update(dt);
    },
  };
}

export function createPlayer(gltf, scene) {
  let root, anim;
  const attachModel = src => {
    if (root) scene.remove(root);
    const cloned = cloneHero(src);
    root = cloned.scene;
    root.rotation.order = 'YXZ';
    scene.add(root);
    anim = createAnimator(cloned);
  };
  attachModel(gltf);

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 10),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const pos = { x: 0, z: 0 };
  let moving = false, squash = 0, jumpT = 9, lean = 0, clock = 0, stepT = 0;
  let yaw = 0, aimYaw = 0, aimT = 0;

  const bounce = (dt, S) => {
    clock += dt; jumpT += dt;
    squash = Math.max(0, squash - dt * 6);
    const breath = S.grounded && !moving ? Math.sin(clock * 3.2) * 0.025 : 0;
    const k = squash * 0.25 - takeoff(jumpT) * 0.2 - breath;
    root.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.6);
    lean = approach(lean, (moving && S.grounded) || S.dashT > 0 ? (S.dashT > 0 ? 0.34 : LEAN) : 0, dt * 1.4);
    root.rotation.x = lean * Math.cos(yaw - S.face);
  };

  const turned = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

  const updateYaw = (dt, face) => {
    aimT -= dt;
    yaw = turned(yaw, aimT > 0 ? aimYaw : face, 1 - Math.exp(-YAW_RATE * dt));
  };

  return {
    setModel: src => attachModel(src),
    playOverlay: (name, duration) => anim.overlay(name, duration),

    dash(S, U, [ix, iy], camYaw) {
      if (S.paused || S.dead || S.dashCd > 0) return false;
      let dx, dz;
      if (Math.hypot(ix, iy) > 0.15) {
        dx = -Math.sin(camYaw) * iy + Math.cos(camYaw) * ix;
        dz = -Math.cos(camYaw) * iy - Math.sin(camYaw) * ix;
        const l = Math.hypot(dx, dz) || 1;
        dx /= l; dz /= l;
      } else {
        dx = Math.sin(S.face); dz = Math.cos(S.face);
      }
      S.dashDx = dx; S.dashDz = dz;
      S.dashT = DASH_DUR;
      S.dashCd = DASH_CD * (U.dashCdMul || 1);
      S.inv = Math.max(S.inv, 0.24);
      S.vy = Math.max(S.vy, 2.2);
      jumpPuff(S.x, S.y + 0.3, S.z);
      sfx('dash');
      return true;
    },

    jump(S, U) {
      if (S.paused) return;
      if (S.grounded) S.jumps = 0;
      if (S.jumps >= 2 + U.extraJumps) return;
      const air = !S.grounded;
      S.vy = JUMP_VY[Math.min(2, S.jumps++)];
      S.grounded = false;
      if (air) airJump(S.x, S.y, S.z); else jumpPuff(S.x, S.y, S.z);
      sfx(air ? 'jump_air' : 'jump');
      anim.restart('Jump');
      jumpT = 0;
      if (S.jumps >= 2) this.tryPose(S, rollPose());
    },

    tryPose(S, index) {
      if (index < 0) return;
      anim.startPose(index);
      poseSparkle(S.x, S.y, S.z);
      sfx('pose');
    },

    move(dt, S, U, [ix, iy], camYaw, map) {
      S.dashCd = Math.max(0, S.dashCd - dt);
      let vx, vz;
      if (S.dashT > 0) {
        S.dashT = Math.max(0, S.dashT - dt);
        vx = S.dashDx * DASH_SPD;
        vz = S.dashDz * DASH_SPD;
        speedGhost(S.x, S.y, S.z, 1);
      } else {
        const wade = S.grounded && map.waterAt(S.x, S.z) !== null ? WADE : 1;
        const geniusSpd = S.geniusT > 0 ? 1.2 : 1;
        vx = (-Math.sin(camYaw) * iy + Math.cos(camYaw) * ix) * U.speed * geniusSpd * wade;
        vz = (-Math.cos(camYaw) * iy - Math.sin(camYaw) * ix) * U.speed * geniusSpd * wade;
      }
      pos.x = S.x + (vx + S.kbx) * dt; pos.z = S.z + (vz + S.kbz) * dt;
      const decay = Math.exp(-8 * dt);
      S.kbx *= decay; S.kbz *= decay;
      map.pushOut(pos, 0.45, S.y);
      blockSteep(map, S, pos);
      map.pushOut(pos, 0.45, S.y);
      S.x = pos.x; S.z = pos.z;
      const g = map.groundAt(S.x, S.z);
      S.vy -= 30 * dt; S.y += S.vy * dt;
      if (S.y <= g) {
        if (!S.grounded) anim.endPose();
        if (!S.grounded && S.vy < -7) { landing(S.x, g, S.z, Math.min(1, -S.vy / 25)); squash = 1; sfx('land'); }
        S.y = g; S.vy = 0; S.grounded = true; S.jumps = 0;
      } else if (S.y - g > 0.05) S.grounded = false;
      moving = Math.hypot(vx, vz) > 0.1;
      const wade = S.grounded && map.waterAt(S.x, S.z) !== null ? WADE : 1;
      if (wade < 1 && moving && Math.random() < dt * 12) splash(S.x, map.waterAt(S.x, S.z) ?? S.y, S.z);
      if (moving) this.turnTo(S, Math.atan2(vx, vz), Math.min(1, dt * 12));
      stepT -= dt;
      if (wade < 1 && moving && stepT <= 0) { stepT = 0.3; sfx('splash'); }
      if (moving && S.grounded && wade === 1 && stepT <= 0) { stepT = 0.2; footstep(S.x, S.y, S.z); sfx('step'); }
      const fast = (U.speed - FAST_FROM) / FAST_FROM;
      if (moving && fast > 0 && Math.random() < dt * 25) speedGhost(S.x, S.y, S.z, Math.min(1, 0.4 + fast * 2));
      S.inv = Math.max(0, S.inv - dt);
    },

    turnTo(S, angle, k) {
      S.face = turned(S.face, angle, k);
    },

    aim(S, angle, hold) {
      aimYaw = angle;
      aimT = hold;
      if (!moving) this.turnTo(S, angle, 1);
    },

    sync(dt, S, now, groundAt) {
      anim.update(dt, !S.grounded ? 'Jump' : moving ? 'Run' : 'Idle');
      root.position.set(S.x, S.y, S.z);
      updateYaw(dt, S.face);
      root.rotation.y = yaw;
      bounce(dt, S);
      root.visible = !(S.inv > 0 && !settings.calm && Math.floor(now / 170) % 2);
      const g = groundAt(S.x, S.z);
      shadow.position.set(S.x, g + 0.06, S.z);
      shadow.scale.setScalar(Math.max(0.4, 1 - (S.y - g) * 0.08));
    },
  };
}
