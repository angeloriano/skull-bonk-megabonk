import { CHAR_BY_ID } from './characters.js';
import { chestBurst } from './chests.js';
import { showChestReward } from './chestui.js';
import { hitEnemy } from './combat.js';
import { dmgNum } from './dmgnums.js';
import { TAG_CHALLENGE, TAG_TREASURE } from './enemies/index.js';
import { BOSS, TYPES } from './enemies/types.js';
import { after, fx } from './fx/index.js';
import { bossDeath } from './fx/celebrate.js';
import { deathBurst, eliteDeath } from './fx/deathfx.js';
import { healBurst, levelUp, magnetVortex, shieldBreak } from './fx/eventfx.js';
import { COLORS, explosion, hurtBurst } from './fx/presets.js';
import { kickFov } from './fx/punch.js';
import { addShake } from './fx/shake.js';
import { hitstop, slowmo } from './fx/time.js';
import { bigBannerShowing, bumpCombo, flashXp, healHud, hideBossBar, hurtHud, levelHud, setBossHp, showBanner, showBossBar } from './hud.js';
import { renderInventory } from './inventory.js';
import { logChest, logHurt, logKill, logMark } from './runlog.js';
import { t } from './i18n/index.js';
import { grantItem, rollItem, RARITY } from './items.js';
import { MAP_BY_ID } from './maps.js';
import { askMathChallenge } from './mathui.js';
import { checkCharacterUnlocks, discover, recordStat } from './meta.js';
import { S, U } from './state.js';
import { showLevelUp } from './upgrades.js';
import { eachInRadius } from './weapons/targeting.js';
import { WEAPON_BY_ID } from './weapons/index.js';
import { gemSfx, sfx } from './audio/sfx.js';

const MEAT_CHANCE = 0.004, MAGNET_CHANCE = 0.003, CHEST_CHANCE = 0.0025, COIN_CHANCE = 0.28;
const LEVEL_DELAY = 0.4, CHEST_UI_DELAY = 0.8, WIN_DELAY = 3;
const TAG_SECRET = 3;
const COMBO_STEP = 25;
const MILESTONES = [100, 250, 500, 1000, 2000, 3500, 5000];
const SWARM_AT = [180, 360, 540];

export function createFlow(w, onRunEnd) {
  const { enemies, boss, pickups, player, map } = w;
  const chests = { drop: (x, z) => w.chests.drop(x, z) };
  const groundAt = map.groundAt;
  let swarmIdx = 0;
  let unlockT = 0;

  function checkUnlocks() {
    const newly = checkCharacterUnlocks(S);
    for (const id of newly) {
      if (!S.unlockedThisRun.includes(id)) S.unlockedThisRun.push(id);
      const c = CHAR_BY_ID[id];
      showBanner(t('banner.charUnlocked', { name: c?.name ?? id }), true);
      sfx('challenge_done');
      fx.post?.flash([1, 0.85, 0.3], 0.35);
    }
  }

  function hurtPlayer(dmg, inv, sx, sz, k = -1, src = 'unknown') {
    if (S.inv > 0 || S.god || S.dead || S.winIn > 0) return;
    if (S.shield > 0) {
      S.shield = 0; S.inv = 0.5;
      shieldBreak(S.x, S.y, S.z);
      sfx('shield_break');
      return;
    }
    dmg *= 1 - U.armor;
    S.hp -= dmg;
    S.inv = inv;
    logHurt(S, src, dmg);
    S.combo = 0; S.comboT = 0;
    player.playOverlay('Hit', 0.3);
    const dx = S.x - sx, dz = S.z - sz, d = Math.hypot(dx, dz) || 1;
    S.kbx = dx / d * 9; S.kbz = dz / d * 9;
    hurtBurst(S.x, S.y, S.z);
    sfx('hurt');
    hurtHud();
    hitstop(0.08);
    dmgNum(S.x, S.y + 2.4, S.z, dmg, 'hurt', true);
    if (k >= 0 && U.thorns) hitEnemy(enemies, k, U.thorns, { src: 'thorns', fx: COLORS.green });
  }

  const dmgScale = () => (1 + Math.min(1.5, S.t / 420)) * (S.enemyDmgMul ?? 1);
  const enemyHurt = (dmg, k, src = k >= 0 ? TYPES[enemies.type[k]].id : 'unknown') =>
    hurtPlayer(dmg * dmgScale(), 0.45, k >= 0 ? enemies.x[k] : S.x + 1, k >= 0 ? enemies.z[k] : S.z, k, src);
  const bossHurt = (dmg, x, z) => hurtPlayer(dmg * dmgScale(), 0.8, x, z, -1, 'boss');

  function heal(amount) {
    S.hp = Math.min(S.maxHp, S.hp + amount);
    dmgNum(S.x, S.y + 2.4, S.z, amount, 'heal', true);
    healBurst(S.x, S.y, S.z);
    healHud();
    sfx('heal');
  }

  function dropGems(x, z, xp, pop = 1) {
    for (let i = 0; i < Math.floor(xp / 3); i++) pickups.dropGem(S, x, z, 3, groundAt, pop);
    for (let i = 0; i < xp % 3; i++) pickups.dropGem(S, x, z, 1, groundAt, pop);
  }

  function onEnemyDeath(k) {
    const T = TYPES[enemies.type[k]], x = enemies.x[k], y = enemies.y[k], z = enemies.z[k], elite = enemies.elite[k];
    S.kills++;
    recordStat('totalKills', 1);
    logKill(S.t);
    bumpCombo(S);
    if (S.combo % COMBO_STEP === 0) comboMilestone();
    discover('m', T.id);
    deathBurst(x, y, z, T.debris, enemies.scale[k], T.death, elite ? COLORS.gold : T.glow);
    sfx(elite ? 'die_elite' : `die_${T.death}`, { x, z });
    if (enemies.tag[k] === TAG_TREASURE) {
      dropGems(x, z, 30, 2);
      for (let i = 0; i < 6; i++) pickups.dropCoin(x, z, 5, groundAt);
      chests.drop(x, z);
      showBanner(t('banner.treasureGot'));
      sfx('challenge_done');
    } else if (elite) {
      eliteDeath(x, y, z);
      dropGems(x, z, T.xp * 5, 1.6);
      for (let i = 0; i < 3; i++) pickups.dropCoin(x, z, 3, groundAt);
      if (enemies.tag[k] !== TAG_CHALLENGE) chests.drop(x, z);
    } else {
      dropGems(x, z, T.xp);
      if (Math.random() < COIN_CHANCE) pickups.dropCoin(x, z, 1, groundAt);
    }
    w.events.onTaggedDeath(enemies.tag[k], enemies.grp[k], x, z);
    if (T.deathCloud) { enemies.addCloud(x, z); sfx('spores', { x, z }); }
    const luck = 1 + U.luck * 0.5;
    if (Math.random() < MEAT_CHANCE) pickups.dropMeat(x, z, groundAt);
    if (Math.random() < MAGNET_CHANCE * luck) pickups.dropMagnet(x, z, groundAt);
    if (Math.random() < CHEST_CHANCE * luck) chests.drop(x, z);
    if (Math.random() < U.lifesteal) heal(3);
    if (Math.random() < U.explodeChance) {
      explosion(x, y, z, 2.5, COLORS.red);
      sfx('explosion', { x, z });
      eachInRadius(enemies, x, z, 2.5, j => hitEnemy(enemies, j, 25, { src: 'boomskull', fx: COLORS.red, knock: 2, fromX: x, fromZ: z }));
    }
    if (MILESTONES.includes(S.kills)) { showBanner(t('banner.kills', { n: S.kills }), true); sfx('milestone'); addShake(0.2); fx.post?.flash([1, 0.9, 0.6], 0.25); }
  }

  function comboMilestone() {
    sfx('combo');
    if (!bigBannerShowing()) showBanner(`×${S.combo} ${t('hud.combo')}!`, true);
    fx.post?.flash([1, 0.9, 0.6], 0.2);
    fx.post?.punch(0.025);
    kickFov(3);
    addShake(0.12);
  }

  function onRevive(k) {
    const T = TYPES[enemies.type[k]];
    deathBurst(enemies.x[k], enemies.y[k], enemies.z[k], T.debris, enemies.scale[k], 'smoke', T.glow);
    sfx('zombie_revive', { x: enemies.x[k], z: enemies.z[k] });
  }

  function bossName() {
    const kind = boss.kind || MAP_BY_ID[S.mapId]?.bossKind || 'king';
    if (boss.final) return t(`boss.${S.mapId}Final`) || t('boss.final');
    return t(`boss.stage_${kind}`, { n: S.stage }) || (boss.n > 1 ? t('boss.nameN', { n: boss.n }) : t('boss.name'));
  }

  function spawnStageBoss(portal = null) {
    if (S.stageBossSpawned || boss.on) return;
    S.stageBossSpawned = true;
    const final = S.stage >= S.maxStages;
    if (final) S.finalBoss = true;
    const kind = MAP_BY_ID[S.mapId]?.bossKind ?? 'king';
    w.events.consumeBossPortal();
    boss.spawn(S, map.meta.playableBounds - 8, final, kind, portal ? [portal.x, portal.z] : null);
    if (S.bossCurse > 0) {
      const guards = Math.min(4, 2 + S.bossCurse);
      for (let i = 0; i < guards; i++) {
        const a = (i / guards) * Math.PI * 2;
        enemies.spawn(S, boss.x + Math.cos(a) * 6, boss.z + Math.sin(a) * 6, Math.min(9, 4 + S.stage * 2), true);
      }
    }
    logMark('boss', S.t);
    showBossBar(bossName());
    showBanner(t(final ? 'banner.bossFinal' : 'banner.boss'), true);
  }

  function updateBoss(dt) {
    if (S.endless) {
      if (S.t >= S.nextBoss && boss.state === 'gone') {
        const kind = MAP_BY_ID[S.mapId]?.bossKind ?? 'king';
        boss.spawn(S, map.meta.playableBounds - 8, true, kind);
        logMark('boss', S.t);
        S.nextBoss += 90;
        showBossBar(bossName());
        showBanner(t('banner.boss'), true);
      }
    } else {
      if (!S.finalSwarm && S.stageT >= S.stageLimit) {
        S.finalSwarm = true;
        showBanner(t('banner.finalSwarm'), true);
        sfx('warn');
        fx.post?.flash([1, 0.25, 0.2], 0.45);
      }
      if (!S.stageBossSpawned && S.stageT >= S.stageLimit && boss.state === 'gone') {
        spawnStageBoss(null);
      }
    }
    boss.update(dt, S, groundAt, bossHurt, w.shots);
    if (boss.on && boss.hp <= 0) killBoss();
    if (boss.on) setBossHp(boss.hp / boss.max);
  }

  function killBoss() {
    const final = boss.final;
    boss.kill();
    sfx('boss_death');
    S.kills++; S.bossKills++;
    recordStat('totalKills', 1);
    recordStat('totalBosses', 1);
    discover('m', BOSS.id);
    hideBossBar();
    bossDeath(boss.x, boss.y, boss.z);
    slowmo(0.2, 1);
    dropGems(boss.x, boss.z, 90, 2.5);
    for (let i = 0; i < 8; i++) pickups.dropCoin(boss.x, boss.z, 5, groundAt);
    for (let i = 0; i < 3; i++) pickups.dropMeat(boss.x + (Math.random() - 0.5) * 3, boss.z + (Math.random() - 0.5) * 3, groundAt);
    chests.drop(boss.x + 1.5, boss.z); chests.drop(boss.x - 1.5, boss.z);
    if (S.portalBonus) chests.drop(boss.x, boss.z + 1.6);
    for (let i = 0; i < Math.min(2, S.bossCurse || 0); i++) {
      chests.drop(boss.x + (i ? -1.4 : 1.4), boss.z - 1.5);
    }
    showBanner(t(final ? 'banner.bossFinalDown' : 'banner.bossDown'), true);
    if (S.endless) return;
    if (final && !S.dead) {
      startVictory();
    } else if (S.stage < S.maxStages && !S.dead) {
      S.stagePortalOpen = true;
      w.events.openStagePortal(boss.x, boss.z);
      after(1.3, () => { if (!S.dead && S.stagePortalOpen) showBanner(t('banner.portalStageOpen'), true); });
    }
  }

  function advanceStage() {
    if (S.dead || S.stage >= S.maxStages) return;
    S.stage++;
    S.stageT = 0;
    S.portalUnlockAt = Math.round((S.stageLimit || 480) * 0.5);
    S.portalUnlocked = false;
    S.finalSwarm = false;
    S.stageBossSpawned = false;
    S.stagePortalOpen = false;
    S.portalBonus = false;
    S.bossCurse = 0;
    S.inv = 2.2;
    S.kbx = S.kbz = 0;
    S.x = 0; S.z = 0; S.y = groundAt(0, 0);
    S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * 0.3));
    enemies.clear();
    w.shots.clear();
    pickups.clear();
    w.chests.clear();
    boss.resetStage();
    w.events.clear();
    hideBossBar();
    sfx('levelup');
    fx.post?.flash([1, 0.9, 0.5], 0.45);
    levelUp(S.x, S.y, S.z);
    showBanner(t('banner.stageEnter', { stage: S.stage, max: S.maxStages }), true);
  }

  function triggerSecret(sa) {
    const tp = S.mapId === 'desert' ? 9 : S.mapId === 'volcano' ? 8 : 4;
    const k = enemies.spawn(S, sa.x + 2.5, sa.z + 2.5, tp, true);
    if (k >= 0) {
      enemies.tag[k] = TAG_SECRET;
      enemies.scale[k] *= 1.55;
      enemies.maxHp[k] = enemies.hp[k] = enemies.maxHp[k] * 2.6;
    }
    showBanner(t(`banner.secret_${S.mapId}`), true);
  }

  function secretDone(x, z) {
    chests.drop(x, z);
    dropGems(x, z, 45, 1.8);
    for (let i = 0; i < 8; i++) pickups.dropCoin(x, z, 5, groundAt);
    showBanner(t('banner.secretCleared'), true);
    sfx('challenge_done');
  }

  function startVictory() {
    S.winIn = WIN_DELAY;
    S.hp = Math.max(1, S.hp);
  }

  function tickVictory(dt) {
    if (S.winIn > 0 && (S.winIn -= dt) <= 0) { S.won = true; onRunEnd(true); }
  }

  function checkSwarm() {
    if (swarmIdx < SWARM_AT.length && S.t >= SWARM_AT[swarmIdx]) {
      swarmIdx++;
      showBanner(t('banner.swarm'), true);
      sfx('warn');
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        enemies.spawn(S, S.x + Math.cos(a) * 26, S.z + Math.sin(a) * 26);
      }
    }
  }

  function checkLevel(realDt) {
    if (S.levelPending > 0) {
      if ((S.levelPending -= realDt) <= 0) {
        S.paused = true;
        showLevelUp(() => { renderInventory(S); discoverWeapons(); });
      }
      return;
    }
    if (S.xp < S.next || S.dead) return;
    S.xp -= S.next; S.lvl++;
    CHAR_BY_ID[S.charId]?.perLevel?.(S, U);
    S.next = Math.floor(8 + S.lvl * 6.5 + Math.max(0, S.lvl - 20) ** 2 * 1.4);
    S.levelPending = LEVEL_DELAY;
    logMark('level', S.t);
    slowmo(0.3, LEVEL_DELAY);
    levelUp(S.x, S.y, S.z);
    sfx('levelup');
    levelHud();
    eachInRadius(enemies, S.x, S.z, 7, k => {
      const dx = enemies.x[k] - S.x, dz = enemies.z[k] - S.z, d = Math.hypot(dx, dz) || 1;
      enemies.kx[k] += dx / d * 16; enemies.kz[k] += dz / d * 16;
    });
  }

  function discoverWeapons() {
    for (const wp of S.weapons) { discover('w', wp.id); if (wp.evo) discover('e', wp.id); }
  }

  function chestReward(bonusLuck = 0) {
    for (const wp of S.weapons) {
      const def = WEAPON_BY_ID[wp.id];
      if (def.evo && wp.lv >= 5 && !wp.evo && S.items[def.evo.item]) {
        return { kind: 'evo', rarity: 3, icon: def.icon, name: def.evo.name, desc: def.evo.desc, color: RARITY[3].color, apply: () => { wp.evo = true; } };
      }
    }
    const item = rollItem(S, U.luck + bonusLuck);
    if (!item) return { kind: 'heal', rarity: 0, icon: 'meat', name: t('chest.meat.name'), desc: t('chest.meat.desc'), color: RARITY[0].color, rarityName: RARITY[0].name, apply: () => heal(S.maxHp) };
    return { kind: 'item', rarity: item.rarity, icon: item.icon, name: item.name, desc: item.desc,
      color: RARITY[item.rarity].color, rarityName: RARITY[item.rarity].name, apply: () => { grantItem(S, U, item); discover('i', item.id); } };
  }

  function openChest(c) {
    S.paused = true;
    logChest();
    const runChest = bonusLuck => {
      sfx('chest_open');
      const reward = chestReward(bonusLuck);
      chestBurst(c.x, c.y, c.z, reward.rarity, RARITY[reward.rarity].fx, c.landed);
      after(CHEST_UI_DELAY, () => {
        if (S.dead || S.ended) return;
        S.paused = true;
        showChestReward(reward, () => {
          reward.apply();
          if (reward.kind === 'evo') { showBanner(reward.name + '!', true); discoverWeapons(); recordStat('evolutions', 1); }
          checkUnlocks();
          renderInventory(S);
        });
      });
    };
    if (S.mathGrade && S.mathGrade !== 'off') {
      askMathChallenge('chest', ok => {
        if (S.dead || S.ended) return;
        if (ok) {
          heal(15);
          S.xp += 18;
          showBanner(t('math.chestBonus'), true);
          runChest(2.5);
        } else {
          runChest(0);
        }
      });
    } else {
      runChest(0);
    }
  }

  function checkDeath() {
    if (S.hp > 0 || S.dead) return;
    if (S.revives > 0) {
      S.revives--; S.hp = S.maxHp * 0.5; S.inv = 2;
      levelUp(S.x, S.y, S.z);
      showBanner(t('banner.revive'), true);
      sfx('revive');
      eachInRadius(enemies, S.x, S.z, 10, k => { enemies.kx[k] += (enemies.x[k] - S.x) * 3; enemies.kz[k] += (enemies.z[k] - S.z) * 3; });
      return;
    }
    S.dead = true;
    sfx('death');
    slowmo(0.25, 1.2);
    after(1.2, () => onRunEnd(false));
  }

  function update(dt) {
    if (U.regen && !S.dead) S.hp = Math.min(S.maxHp, S.hp + U.regen * dt);
    if (S.geniusT > 0 && !S.dead) {
      S.geniusT = Math.max(0, S.geniusT - dt);
      if (Math.random() < dt * 10) fx.glow.emit(S.x + (Math.random() - 0.5) * 1.4, S.y + 1.1, S.z + (Math.random() - 0.5) * 1.4, 0, 1.8, 0, 0.55, 0.35, 0, COLORS.gold);
    }
    CHAR_BY_ID[S.charId]?.perTick?.(dt, S, U);
    if ((unlockT -= dt) <= 0) { unlockT = 1; checkUnlocks(); }
    const mapDef = MAP_BY_ID[S.mapId];
    if (mapDef?.lavaDmg && S.grounded && map.waterAt(S.x, S.z) !== null && S.inv <= 0) {
      hurtPlayer(mapDef.lavaDmg, 0.7, S.x, S.z, -1, 'lava');
    }
    checkSwarm();
    tickVictory(dt);
    updateBoss(dt);
    checkDeath();
    const low = S.hp / S.maxHp < 0.25 && !S.dead ? 1 - S.hp / (S.maxHp * 0.25) * 0.6 : 0;
    if (fx.post) fx.post.lowHp += (low - fx.post.lowHp) * Math.min(1, dt * 4);
  }

  addEventListener('langchange', () => { if (boss.on) showBossBar(bossName()); });
  pickups.onGem = () => { gemSfx(); flashXp(0.016); };
  pickups.onGold = gained => { sfx('gem', { rate: 1.4 }); recordStat('totalGold', gained); };
  pickups.onHeal = amount => { sfx('meat'); dmgNum(S.x, S.y + 2.4, S.z, amount, 'heal', true); healBurst(S.x, S.y, S.z); healHud(); };
  pickups.onMagnet = () => { sfx('magnet'); showBanner(t('banner.vortex')); magnetVortex(S.x, S.y, S.z); fx.post?.punch(0.03); kickFov(4); addShake(0.2); };
  boss.onSummon = (x, z) => {
    sfx('boss_summon', { x, z });
    for (let i = 0; i < 8; i++) enemies.spawn(S, x + (Math.random() - 0.5) * 8, z + (Math.random() - 0.5) * 8, 2 + Math.floor(Math.random() * 3));
  };
  boss.onPhase2 = () => {
    if (!S.mathGrade || S.mathGrade === 'off' || S.dead || S.ended) return;
    askMathChallenge('boss', ok => {
      if (!ok || !boss.on || S.dead) return;
      const dmg = Math.max(250, Math.round(boss.hp * 0.22));
      boss.damage(dmg);
      boss.stun = 2.6;
      dmgNum(boss.x, boss.y + 3.8, boss.z, dmg, 'crit', true);
      explosion(boss.x, boss.y + 1.5, boss.z, 5.5, COLORS.gold);
      fx.rings.ring(boss.x, boss.y, boss.z, 8, COLORS.gold, 0.6);
      showBanner(t('math.bossShieldBroken'), true);
      sfx('evolve');
    });
  };

  return {
    reset() { swarmIdx = 0; unlockT = 0; },
    activateBossPortal(bp) { S.portalBonus = true; spawnStageBoss(bp); },
    advanceStage, triggerSecret, secretDone,
    checkUnlocks, hurtPlayer, enemyHurt, onEnemyDeath, onRevive, update, checkLevel, openChest, heal, discoverWeapons,
  };
}
