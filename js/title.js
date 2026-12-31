import { CHARACTERS } from './characters.js';
import { arrowFocus, focusInitial } from './focus.js';
import { enterFullscreen } from './fullscreen.js';
import { $, fmt } from './hud.js';
import { icon } from './icons.js';
import { getLang, LANGS, t } from './i18n/index.js';
import { MAPS, TIERS } from './maps.js';
import { MATH_GRADES } from './mathquiz.js';
import { altarLevel, buyCharacter, charProgress, getMeta, isCharUnlocked, saveMeta } from './meta.js';
import { refreshSouls } from './metaui.js';
import { bestRecord } from './results.js';
import { anyOpen, closeScreen, openScreen, registerScreen } from './screens.js';
import { openSettings } from './settingsui.js';
import { needsTutorial, openTutorial } from './tutorial.js';
import { WEAPON_BY_ID, WEAPONS } from './weapons/index.js';
import { sfx } from './audio/sfx.js';

function refreshTitle() {
  const best = bestRecord();
  $('bestText').textContent = best.t > 0 ? t('ui.best', { t: fmt(best.t), k: best.kills }) : t('ui.bestNone');
  $('langName').textContent = LANGS.find(l => l.id === getLang())?.label ?? '';
  const mg = getMeta().mathGrade || 'ef6';
  if ($('mathChipName')) $('mathChipName').textContent = t(`math.grade.${mg}.name`);
  refreshSouls();
}

function renderPrepare() {
  const meta = getMeta();
  const souls = meta.souls;
  $('prepareSouls').textContent = souls;

  // 1. Character cards (10 playable characters with Megabonk unlock missions + progress bars)
  $('charList').innerHTML = CHARACTERS.map(c => {
    const unlocked = isCharUnlocked(c.id);
    const active = meta.charId === c.id;
    const wp = WEAPON_BY_ID[c.weapon];
    const canBuy = !unlocked && souls >= c.cost;
    const [cur, max] = charProgress(c);
    const pct = Math.min(100, Math.round((cur / Math.max(1, max)) * 100));
    const unit = c.mission?.unit ?? '';
    const body = unlocked
      ? `<span class="d">${c.desc}</span><span class="badge-wp">${icon(wp.icon)} ${wp.name}</span>`
      : `<span class="d mission-txt">${icon('lock', 1) || ''} ${c.unlock}</span>
         <div class="unlock-prog"><i style="width:${pct}%"></i><span>${cur}${unit} / ${max}${unit}</span></div>
         <span class="badge-lock${canBuy ? ' can' : ''}">${icon('soul')} ${t('prepare.unlockEarly', { n: c.cost })}</span>`;
    return `<button type="button" class="card charcard${active ? ' on' : ''}${unlocked ? '' : ' locked'}" data-char="${c.id}" style="--rc:${c.color}"${active ? ' data-autofocus' : ''}>
      <span class="ic">${icon(c.icon, 3)}</span>
      <span class="t">${c.name}</span>
      <span class="tag">${c.title}</span>
      ${body}
    </button>`;
  }).join('');

  $('charList').querySelectorAll('[data-char]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.char;
      if (isCharUnlocked(id)) {
        meta.charId = id;
        saveMeta();
        sfx('ui_select');
        dispatchEvent(new CustomEvent('charpreview', { detail: id }));
        renderPrepare();
      } else if (buyCharacter(id)) {
        sfx('ui_buy');
        refreshSouls();
        dispatchEvent(new CustomEvent('charpreview', { detail: id }));
        renderPrepare();
      } else {
        sfx('ui_deny');
      }
    };
  });

  // 2. Map cards
  $('mapList').innerHTML = MAPS.map(m => `
    <button type="button" class="card mapcard${meta.mapId === m.id ? ' on' : ''}" data-map="${m.id}" style="--rc:${m.color}">
      <span class="ic">${icon(m.icon, 2)}</span>
      <span class="t">${m.name}</span>
      <span class="d">${m.desc}</span>
    </button>`).join('');

  $('mapList').querySelectorAll('[data-map]').forEach(b => {
    b.onclick = () => { meta.mapId = b.dataset.map; saveMeta(); sfx('ui_select'); renderPrepare(); };
  });

  // 3. Tier cards
  $('tierList').innerHTML = TIERS.map(tr => `
    <button type="button" class="card tiercard${meta.tier === tr.id ? ' on' : ''}" data-tier="${tr.id}" style="--rc:${tr.color}">
      <span class="ic">${icon(tr.icon, 2)}</span>
      <span class="t">${tr.name}</span>
      <span class="d">${tr.desc}</span>
    </button>`).join('');

  $('tierList').querySelectorAll('[data-tier]').forEach(b => {
    b.onclick = () => { meta.tier = +b.dataset.tier; saveMeta(); sfx('ui_select'); renderPrepare(); };
  });

  // 3b. Math Grade selector (6th EF to 3rd EM)
  const activeGrade = meta.mathGrade || 'off';
  $('mathList').innerHTML = MATH_GRADES.map(g => `
    <button type="button" class="card mathcard${activeGrade === g.id ? ' on' : ''}" data-grade="${g.id}" style="--rc:${g.color}">
      <span class="t">${t(`math.grade.${g.id}.name`)}</span>
      <span class="d">${t(`math.grade.${g.id}.desc`)}</span>
    </button>`).join('');

  $('mathList').querySelectorAll('[data-grade]').forEach(b => {
    b.onclick = () => { meta.mathGrade = b.dataset.grade; saveMeta(); sfx('ui_select'); refreshTitle(); renderPrepare(); };
  });

  // 4. Optional starting weapon override if Altar 'pick' is unlocked
  const pickWrap = $('prepareWeaponWrap');
  if (altarLevel('pick')) {
    pickWrap.classList.remove('hidden');
    $('prepareList').innerHTML = WEAPONS.map(w => `<button type="button" class="card${meta.startWeapon === w.id ? ' on' : ''}" data-id="${w.id}">
      <span class="ic">${icon(w.icon, 2)}</span><span class="t">${w.name}</span><span class="d">${w.desc(1)}</span></button>`).join('');
    $('prepareList').querySelectorAll('.card').forEach(b => {
      b.onclick = () => { meta.startWeapon = b.dataset.id; saveMeta(); sfx('ui_select'); renderPrepare(); };
    });
  } else {
    pickWrap.classList.add('hidden');
  }
}

function openPrepare(onGo) {
  renderPrepare();
  $('prepareGo').onclick = () => { enterFullscreen(); closeScreen('prepare'); onGo(); };
  openScreen('prepare');
}

function startFlow(onStart) {
  const go = () => openPrepare(onStart);
  if (needsTutorial()) openTutorial(go);
  else go();
}

export function showTitle() {
  refreshTitle();
  $('title').classList.remove('hidden');
  document.body.classList.add('on-title');
  if (!anyOpen()) focusInitial($('title'));
}

export function hideTitle() {
  $('title').classList.add('hidden');
  document.body.classList.remove('on-title');
}

export function initTitle(onStart) {
  registerScreen('prepare');
  $('playBtn').onclick = () => { enterFullscreen(); startFlow(onStart); };
  $('titleSettings').onclick = openSettings;
  $('langChip').onclick = openSettings;
  if ($('mathChip')) $('mathChip').onclick = () => openPrepare(onStart);
  const quitBtn = $('quitDesktopBtn');
  if (quitBtn) {
    if (window.desktopApi?.quit) {
      quitBtn.classList.remove('hidden');
      quitBtn.onclick = () => window.desktopApi.quit();
    } else {
      quitBtn.classList.add('hidden');
    }
  }
  addEventListener('keydown', e => {
    if (!$('title').classList.contains('hidden') && !anyOpen()) arrowFocus(e, $('title'));
  });
  addEventListener('langchange', () => { refreshTitle(); if (!$('prepare').classList.contains('hidden')) renderPrepare(); });
  addEventListener('progressreset', refreshTitle);
}
