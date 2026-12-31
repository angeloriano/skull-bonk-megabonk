import { CHAR_BY_ID } from './characters.js';
import { damageBySource } from './combat.js';
import { $, fmt } from './hud.js';
import { icon } from './icons.js';
import { t } from './i18n/index.js';
import { itemSlots } from './inventory.js';
import { renderDetail } from './resultsdetail.js';
import { isOpen, openScreen } from './screens.js';
import { WEAPON_BY_ID } from './weapons/index.js';
import { playJingle } from './audio/music.js';
import { sfx } from './audio/sfx.js';

const BEST_KEY = 'skullbonk.best';
const RECORD_DELAY = 2600;

function loadBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || 'null') ?? { t: 0, kills: 0 }; } catch { return { t: 0, kills: 0 }; }
}

function saveBest(S) {
  const best = loadBest();
  const record = S.t > best.t || S.kills > best.kills;
  if (record) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify({ t: Math.max(best.t, S.t), kills: Math.max(best.kills, S.kills) })); } catch { /* ignore */ }
  }
  return record;
}

function statTiles(S, souls) {
  return [
    ['hourglass', 'results.time', fmt(S.t)], ['star', 'results.level', S.lvl], ['skull', 'results.kills', S.kills],
    ['lightning', 'results.combo', S.bestCombo], ['soul', 'results.souls', '+' + souls, 'souls'],
  ].map(([ic, k, v, cls]) => `<div class="${cls ?? ''}">${icon(ic, 2)}<span>${t(k)}</span><b>${v}</b></div>`).join('');
}

function damageBars() {
  const rows = Object.entries(damageBySource).filter(([id]) => WEAPON_BY_ID[id]).sort((a, b) => b[1] - a[1]);
  const top = rows[0]?.[1] || 1;
  return rows.map(([id, dmg]) => {
    const w = WEAPON_BY_ID[id];
    return `<div class="bar"><i style="transform:scaleX(${(dmg / top).toFixed(3)})"></i><span>${icon(w.icon)}${w.name}</span><b>${Math.round(dmg).toLocaleString()}</b></div>`;
  }).join('') || '<p class="sub">—</p>';
}

function renderUnlockedChars(S) {
  const box = $('overUnlocks');
  const ids = S.unlockedThisRun || [];
  box.classList.toggle('hidden', ids.length === 0);
  if (!ids.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<h3>${t('results.unlockedChars')}</h3><div class="unlock-list">${ids.map(id => {
    const c = CHAR_BY_ID[id];
    if (!c) return '';
    return `<div class="unlock-chip" style="--rc:${c.color}">${icon(c.icon, 2)}<div><b>${c.name}</b><small>${c.title}</small></div></div>`;
  }).join('')}</div>`;
}

function renderMathReport(S) {
  const box = $('overMath');
  if (!box) return;
  const active = S.mathGrade && S.mathGrade !== 'off';
  box.classList.toggle('hidden', !active);
  if (!active) { box.innerHTML = ''; return; }
  const asked = S.mathAsked || 0, correct = S.mathCorrect || 0;
  const pct = asked ? Math.round((correct / asked) * 100) : 0;
  const topics = Object.entries(S.mathTopics || {}).map(([k, n]) => `${k} (${n})`).join(' · ') || '—';
  box.innerHTML = `
    <h3>${t('results.mathTitle')} — ${t(`math.grade.${S.mathGrade}.name`)}</h3>
    <div class="math-rep-stats">
      <div><span>${t('results.mathScore')}</span><b>${correct} / ${asked} (${pct}%)</b></div>
      <div><span>${t('results.mathStreak')}</span><b>×${S.mathBestStreak || 0}</b></div>
    </div>
    <p class="math-rep-topics"><b>${t('results.mathTopics')}:</b> ${topics}</p>`;
}

export function showResults(S, outcome, souls) {
  const record = saveBest(S);
  $('overTitle').textContent = t('results.' + outcome);
  $('overTitle').className = outcome;
  $('overRecord').classList.toggle('hidden', !record);
  renderUnlockedChars(S);
  renderMathReport(S);
  $('overStats').innerHTML = statTiles(S, souls);
  $('overDmg').innerHTML = damageBars();
  $('overItems').innerHTML = itemSlots(S) || '<p class="sub">—</p>';
  renderDetail(S, outcome, { cause: $('overCause'), chart: $('overChart'), callText: $('overCall'), highlights: $('overHighlights'), hint: $('overHint') });
  $('continueBtn').classList.toggle('hidden', outcome !== 'win');
  $('overAltarBtn').classList.toggle('hidden', outcome === 'win');
  openScreen('over');
  playJingle(outcome === 'win' ? 'win' : 'lose');
  if (record) setTimeout(() => isOpen('over') && sfx('record'), RECORD_DELAY);
}

export function bestRecord() { return loadBest(); }
