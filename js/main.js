import { initAudio } from './audio/index.js';
import { sfx } from './audio/sfx.js';
import { loadAssets, loadMapPackage } from './assets.js';
import { bootDone, bootFail, bootProgress, hasWebGL } from './boot.js';
import { createAutoQuality } from './autoquality.js';
import { createBoss } from './boss.js';
import { applyCharacter, CHAR_BY_ID } from './characters.js';
import { createChests } from './chests.js';
import { createCountdown } from './countdown.js';
import { updateChestArrows } from './chestui.js';
import { resetCombat, tickCombat } from './combat.js';
import { createEnemies } from './enemies/index.js';
import { createShots } from './enemies/shots.js';
import { createEvents } from './events.js';
import { createFlow } from './flow.js';
import { createAmbient } from './fx/ambient.js';
import { clearFx, fx, initFx, updateFx, warmFx } from './fx/index.js';
import { createPost } from './fx/post.js';
import { initFireworkBurst } from './fx/celebrate.js';
import { resetFrameBudgets } from './fx/presets.js';
import { resetShake } from './fx/shake.js';
import { resetTime, tickTime } from './fx/time.js';
import { $, bigBannerShowing, hideBossBar, refreshHudText, showBanner, tickBanner, updateCombo, updateHud } from './hud.js';
import { t } from './i18n/index.js';
import { clearTouch, initInput, input, isTouch, readMove } from './input.js';
import { renderInventory } from './inventory.js';
import { MAP_BY_ID, TIER_BY_ID } from './maps.js';
import { altarLevel, applyMeta, bankSouls, getMeta, recordStat, saveMeta, soulsFor } from './meta.js';
import { initMetaUi, openAltar, refreshSouls } from './metaui.js';
import { createMinimap } from './minimap.js';
import { initPause } from './pause.js';
import { createPickups } from './pickups.js';
import { createPlayer } from './player.js';
import { resetRunlog, logSample } from './runlog.js';
import { enterFullscreen } from './fullscreen.js';
import { showResults } from './results.js';
import { createView, followCamera, prewarm, snapCamera } from './scene.js';
import { anyOpen, armBack, closeAll, closeScreen, initScreens, isOpen, onStackChange, registerScreen } from './screens.js';
import { initSettingsUi } from './settingsui.js';
import { DEBUG, qualityPreset } from './settings.js';
import { hideTitle, initTitle, showTitle } from './title.js';
import { transit } from './transition/index.js';
import { initTutorial } from './tutorial.js';
import { resetState, S, U } from './state.js';
import { createWaves } from './waves.js';
import { applyWater } from './water.js';
import { hideGroundCover } from './cover.js';
import { createArsenal } from './weapons/index.js';

if (isTouch) document.body.classList.add('touch');
if (!hasWebGL()) { bootFail('webgl'); throw new Error('WebGL2 unavailable'); }

const canvas = $('c');
const view = createView(canvas, $('viewport'), !isTouch);
const quality = qualityPreset(isTouch);
initInput(canvas, $('joy'), $('knob'), $('jump'), $('dashBtn'));
import { clearDmgNums, initDmgNums, resetDmgBudget, updateDmgNums } from './dmgnums.js';
initDmgNums($('dmgs'));

const initialMeta = getMeta();
const initialMapId = MAP_BY_ID[initialMeta.mapId] ? initialMeta.mapId : 'valley';
let A;
try {
  A = await loadAssets(bootProgress, initialMapId);
} catch (err) {
  bootFail('load');
  throw err;
}

let currentMapId = initialMapId;
let currentMapScene = A.map.scene;
let currentMapData = A.mapData;
const mapProxy = {
  get meta() { return currentMapData.meta; },
  groundAt: (x, z) => currentMapData.groundAt(x, z),
  pushOut: (pos, r, y) => currentMapData.pushOut(pos, r, y),
  regionAt: (x, z) => currentMapData.regionAt(x, z),
  waterAt: (x, z) => currentMapData.waterAt(x, z),
};

view.scene.add(currentMapScene);
let tickWater = applyWater(currentMapScene, Boolean(currentMapData.meta.isLava));
if (!quality.cover) hideGroundCover(currentMapScene);

initFx(view.scene, view.camera, mapProxy.groundAt, quality.fx, A.effects);
initFireworkBurst();
view.post = createPost(view.renderer, view.scene, view.camera, quality.bloom, view.antialias ? 4 : 0);
fx.post = view.post;
view.resize();

const model = (name, fallback) => A.pickups.scene.getObjectByName(name) ?? A.pickups.scene.getObjectByName(fallback);
const startChar = CHAR_BY_ID[initialMeta.charId] ?? CHAR_BY_ID.bonk;
let currentHeroModel = startChar.model;
const w = {
  map: mapProxy,
  player: createPlayer(A.heroes[currentHeroModel] ?? A.skeleton, view.scene),
  enemies: createEnemies(A.vats, view.scene, mapProxy),
  shots: createShots(view.scene, model('dullahan_head', 'guard_skull')),
  boss: createBoss({ king: A.king, anubis: A.anubis, infernal: A.infernal }, view.scene),
  pickups: createPickups(view.scene, A.pickups.scene),
};
w.enemies.cap = isTouch ? 400 : 1000;
w.weapons = createArsenal({ scene: view.scene, model, enemies: w.enemies, boss: w.boss, map: mapProxy, S, U });
const flow = createFlow(w, won => endRun(won ? 'win' : 'lose'));
w.chests = createChests(view.scene, model('chest'), mapProxy, c => flow.openChest(c));
w.events = createEvents(view.scene, mapProxy, w.enemies, model('urn', 'chest'), A.portals?.scene, {
  heal: amount => flow.heal(amount),
  bless: s => flow.openChest({ x: s.x, y: s.y, z: s.z }),
  greed: () => { S.greedMul = (S.greedMul || 1) + 0.25; U.xpMul *= 1.2; U.goldMul *= 1.25; },
  magnet: () => { w.pickups.vacuumAll(); sfx('magnet'); showBanner(t('banner.vortex')); },
  activateBossPortal: bp => flow.activateBossPortal(bp),
  enterNextStage: () => transit('iris', () => flow.advanceStage()),
  curseBoss: () => {
    S.bossCurse = (S.bossCurse || 0) + 1;
    showBanner(t('banner.curseActive', { n: S.bossCurse }), true);
    fx.post?.flash([0.85, 0.15, 0.35], 0.35);
  },
  triggerSecret: sa => flow.triggerSecret(sa),
  secretDone: (x, z) => flow.secretDone(x, z),
  breakUrn: u => {
    recordStat('totalUrns', 1);
    flow.checkUnlocks();
    const r = Math.random();
    if (r < 0.55) { for (let i = 0; i < 3; i++) w.pickups.dropCoin(u.x, u.z, 2, mapProxy.groundAt); }
    else if (r < 0.85) { for (let i = 0; i < 4; i++) w.pickups.dropGem(S, u.x, u.z, 2, mapProxy.groundAt, 1.3); }
    else if (r < 0.95) w.pickups.dropMeat(u.x, u.z, mapProxy.groundAt);
    else w.pickups.dropMagnet(u.x, u.z, mapProxy.groundAt);
  },
  challengeDone: s => { sfx('challenge_done'); w.chests.drop(s.x + 1.5, s.z); w.chests.drop(s.x - 1.5, s.z); },
});
w.waves = createWaves(w.enemies);
input.onJump = () => w.player.jump(S, U);
input.onDash = () => { if (w.player.dash(S, U, readMove(0), input.camYaw)) { recordStat('totalDashes', 1); flow.checkUnlocks(); } };
const minimap = createMinimap($('mm'), $('mmName'), mapProxy);
const ambient = createAmbient(view, quality.ambient);
const autoQuality = createAutoQuality(view, isTouch);
initSettingsUi(autoQuality);
initMetaUi();
initTutorial();
const debug = DEBUG
  ? await (await import('./debug/index.js')).initDebug({ S, U, w, view, flow, step: (n, ms = 16) => { for (let i = 0; i < n; i++) frame(last + ms); } })
  : null;

let phase = 'title';
const isPlaying = () => phase === 'play' && !S.dead;

for (const id of ['altar', 'codex']) registerScreen(id, { transition: 'crystals' });
for (const id of ['settings', 'credits']) registerScreen(id);
for (const id of ['levelup', 'chest', 'over']) registerScreen(id, { closable: false });
initScreens();
const countdown = createCountdown($('countdown'), () => { S.paused = anyOpen(); });
let stackWasPause = false;
onStackChange(stack => {
  const leftPause = stackWasPause && !stack.includes('pause');
  stackWasPause = stack.includes('pause');
  if (stack.length > 0) clearTouch();
  if (phase !== 'play') return;
  S.paused = stack.length > 0;
  if (stack.length > 0) countdown.cancel();
  else if (leftPause) { S.paused = true; countdown.start(); }
});
initPause({ isPlaying, onAbandon: () => { closeAll(); endRun('abandon'); } });
initTitle(() => transit('iris', startRun));
addEventListener('charpreview', e => {
  const ch = CHAR_BY_ID[e.detail];
  if (!ch || ch.model === currentHeroModel) return;
  currentHeroModel = ch.model;
  w.player.setModel(A.heroes[currentHeroModel] ?? A.skeleton);
});
addEventListener('langchange', () => { refreshHudText(S); renderInventory(S); });

async function ensureMapAndHero(meta) {
  const targetMap = MAP_BY_ID[meta.mapId] ? meta.mapId : 'valley';
  if (targetMap !== currentMapId) {
    const pkg = await loadMapPackage(targetMap);
    view.scene.remove(currentMapScene);
    currentMapScene = pkg.map.scene;
    currentMapData = pkg.mapData;
    currentMapId = targetMap;
    view.scene.add(currentMapScene);
    tickWater = applyWater(currentMapScene, Boolean(currentMapData.meta.isLava));
    if (!quality.cover) hideGroundCover(currentMapScene);
    w.enemies.setMap(mapProxy);
    w.events.setMap(mapProxy);
    minimap.setMap(mapProxy);
  }
  const ch = CHAR_BY_ID[meta.charId] ?? CHAR_BY_ID.bonk;
  if (ch.model !== currentHeroModel) {
    currentHeroModel = ch.model;
    w.player.setModel(A.heroes[currentHeroModel] ?? A.skeleton);
  }
}

function reset() {
  const meta = getMeta();
  const ch = CHAR_BY_ID[meta.charId] ?? CHAR_BY_ID.bonk;
  const mapDef = MAP_BY_ID[meta.mapId] ?? MAP_BY_ID.valley;
  const tierDef = TIER_BY_ID[meta.tier] ?? TIER_BY_ID[1];
  countdown.cancel();
  autoQuality.restart();
  resetState();
  S.charId = ch.id;
  S.mapId = mapDef.id;
  S.tier = tierDef.id;
  S.mathGrade = meta.mathGrade || 'off';
  S.stage = 1;
  S.maxStages = tierDef.stages ?? 1;
  S.stageLimit = tierDef.stageSec ?? 600;
  S.portalUnlockAt = Math.round(S.stageLimit * 0.5);
  S.portalUnlocked = false;
  S.finalSwarm = false;
  S.stageT = 0;
  S.stageBossSpawned = false;
  S.stagePortalOpen = false;
  S.bossCurse = 0;
  S.portalBonus = false;
  S.enemyHpMul = mapDef.enemyHpMul * tierDef.hpMul;
  S.enemySpdMul = mapDef.enemySpdMul * tierDef.spdMul;
  S.enemyDmgMul = mapDef.enemyDmgMul * tierDef.dmgMul;
  S.spawnMul = tierDef.spawnMul;
  S.greedMul = 1;
  applyCharacter(ch, S, U);
  applyMeta(S, U);
  if (altarLevel('pick') && meta.startWeapon && meta.startWeapon !== ch.weapon) {
    // Keep chosen weapon from Prepare modal if Altar pick is unlocked
    S.weapons[0].id = meta.startWeapon;
  }
  flow.reset();
  resetRunlog(); resetCombat(); resetTime(); resetShake(); clearFx(); clearDmgNums();
  for (const k of ['enemies', 'pickups', 'weapons', 'boss', 'shots', 'chests', 'events', 'waves']) w[k].clear();
  hideBossBar();
  input.camYaw = 0;
  snapCamera(S);
  renderInventory(S);
  flow.discoverWeapons();
  updateHud(S);
}

function endRun(outcome) {
  phase = 'over';
  countdown.cancel();
  S.paused = true;
  S.ended = true;
  flow.checkUnlocks();
  const mapDef = MAP_BY_ID[S.mapId] ?? MAP_BY_ID.valley;
  const tierDef = TIER_BY_ID[S.tier] ?? TIER_BY_ID[1];
  const souls = soulsFor(S, mapDef.soulsMul, tierDef.rewardMul) - S.soulsPaid;
  S.soulsPaid += souls;
  bankSouls(souls);
  saveMeta();
  refreshSouls();
  transit('shatter', () => showResults(S, outcome, souls), { tone: outcome });
}

function trackRegion() {
  const region = mapProxy.regionAt(S.x, S.z);
  const id = region?.id ?? null;
  if (id === S.region) return;
  S.region = id;
  if (region && (!isTouch || !bigBannerShowing())) { showBanner(t(`region.${region.id}`)); sfx('region'); }
}

function update(dt) {
  S.t += dt;
  S.stageT += dt;
  trackRegion();
  w.player.move(dt, S, U, readMove(dt), input.camYaw, mapProxy);
  w.enemies.spawnTick(dt, S);
  w.waves.update(S);
  w.enemies.update(dt, S, flow.enemyHurt, w.shots);
  w.shots.update(dt, S, mapProxy.groundAt, flow.enemyHurt);
  const thrown = w.weapons.update(dt, mapProxy.groundAt);
  if (thrown !== null) {
    w.player.playOverlay('Throw', Math.min(0.4, 0.9 / U.rate));
    w.player.aim(S, thrown, Math.min(0.3, 0.45 / U.rate));
  }
  w.enemies.reap(flow.onEnemyDeath, flow.onRevive);
  w.pickups.update(dt, S, U, mapProxy.groundAt);
  w.chests.update(dt, S);
  w.events.update(dt, S);
  flow.update(dt);
  logSample(dt, S);
  tickCombat(dt);
}

function sync(gameDt, realDt) {
  const animDt = S.paused ? 0 : gameDt, time = worldTime;
  w.player.sync(animDt, S, time * 1000, mapProxy.groundAt);
  w.boss.sync(animDt, S);
  w.shots.sync(time);
  w.pickups.sync(time);
  w.chests.sync(time);
  w.events.sync(time);
  w.weapons.sync(animDt, time);
  tickWater(time);
  followCamera(view.camera, S, input.camYaw, input.zoom, realDt, mapProxy.groundAt);
  w.enemies.sync(S.t, S, view.camera);
}

let last = performance.now();
let direct = () => {};
let worldTime = 0;
const worldFrozen = () => isOpen('levelup') || isOpen('pause');

function loop(now) {
  requestAnimationFrame(loop);
  frame(now);
}

function frame(now) {
  const realDt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  const t0 = performance.now();
  const T = tickTime(realDt);
  resetFrameBudgets(); resetDmgBudget();
  countdown.tick(realDt);
  autoQuality.update(realDt, phase === 'play' && !S.paused);
  if (!S.paused) { update(T.game); updateHud(S); }
  if (!S.dead && !S.paused && !anyOpen()) flow.checkLevel(realDt);
  updateCombo(S, S.paused ? 0 : realDt);
  tickBanner(realDt);
  const frozen = worldFrozen();
  if (!frozen) worldTime += realDt;
  sync(T.game, realDt);
  ambient.update(realDt, S);
  updateFx(frozen ? 0 : T.fx, view.camera, view.height);
  view.post.update(realDt, now * 0.001);
  view.post.render();
  updateDmgNums(S.paused ? 0 : realDt, view.camera, view.cssW, view.cssH);
  const arrowExtras = [];
  if (w.events.stagePortal?.active) arrowExtras.push({ x: w.events.stagePortal.x, y: w.events.stagePortal.y, z: w.events.stagePortal.z, arrowKind: 'portal' });
  else if (w.events.bossPortal && !w.events.bossPortal.used && w.events.bossPortal.seen && !S.stageBossSpawned) {
    arrowExtras.push({ x: w.events.bossPortal.x, y: w.events.bossPortal.y, z: w.events.bossPortal.z, arrowKind: 'bossportal' });
  }
  updateChestArrows(w.chests.list, view.camera, view.cssW, view.cssH, arrowExtras);
  minimap.update(realDt, S, w);
  direct(realDt, phase, S, w.boss, input.camYaw);
  debug?.stats(realDt, performance.now() - t0);
}

function begin() {
  phase = 'play';
  S.paused = anyOpen();
  last = performance.now();
  armBack();
}

function toTitle() {
  closeAll();
  reset();
  phase = 'title';
  showTitle();
}

async function startRun() {
  await ensureMapAndHero(getMeta());
  closeAll();
  hideTitle();
  reset();
  begin();
}

function continueEndless() {
  closeScreen('over', true);
  S.endless = true;
  S.ended = false;
  begin();
}

$('retryBtn').onclick = () => { enterFullscreen(); transit('slash', () => startRun()); };
$('continueBtn').onclick = () => { enterFullscreen(); transit('slash', continueEndless); };
$('menuBtn').onclick = () => transit('jaws', toTitle);
$('overAltarBtn').onclick = () => transit('crystals', () => { toTitle(); openAltar(); });

toTitle();
warmFx(view.renderer);
await prewarm(view);
requestAnimationFrame(loop);
bootDone();
direct = initAudio();
