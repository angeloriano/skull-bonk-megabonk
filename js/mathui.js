import { sfx } from './audio/sfx.js';
import { $, showBanner } from './hud.js';
import { t } from './i18n/index.js';
import { clearTouch } from './input.js';
import { generateQuestion, MATH_GRADE_BY_ID } from './mathquiz.js';
import { closeScreen, isOpen, openScreen, registerScreen } from './screens.js';
import { S } from './state.js';

const QUIZ_SECONDS = 16;
let activeHandler = null;
let timerId = 0;

registerScreen('mathmodal', { closable: false });

const KEY_OPT = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
addEventListener('keydown', e => {
  if (e.repeat || !isOpen('mathmodal') || !(e.code in KEY_OPT) || !activeHandler) return;
  const btn = $('mathOpts')?.children[KEY_OPT[e.code]];
  if (btn && !btn.disabled) btn.click();
});

export function askMathChallenge(reason, onResolve) {
  if (!S.mathGrade || S.mathGrade === 'off' || S.dead || S.ended) {
    onResolve(false);
    return;
  }
  clearInterval(timerId);
  clearTouch();
  S.paused = true;

  const q = generateQuestion(S.mathGrade);
  const gradeColor = MATH_GRADE_BY_ID[S.mathGrade]?.color || '#FFC85C';

  const sheet = $('mathmodal')?.querySelector('.sheet');
  sheet?.classList.remove('ans-ok', 'ans-bad');

  $('mathTopic').textContent = `${t(`math.grade.${S.mathGrade}.short`)} · ${q.topic}`;
  $('mathTopic').style.setProperty('--mc', gradeColor);
  $('mathReward').textContent = t(`math.reward.${reason}`);
  $('mathPrompt').textContent = q.prompt;
  const hintEl = $('mathHint');
  hintEl.textContent = '';
  hintEl.classList.add('hidden');
  hintEl.classList.remove('ok');
  hintEl.onclick = null;
  $('mathStreak').textContent = S.mathStreak > 0 ? t('math.streakChip', { n: S.mathStreak }) : '';

  const optsEl = $('mathOpts');
  optsEl.innerHTML = '';

  let remaining = QUIZ_SECONDS;
  const bar = $('mathTimerFill');
  if (bar) bar.style.transform = 'scaleX(1)';

  let resolved = false;
  let closeTimer = 0;
  const finish = ok => {
    if (resolved) return;
    resolved = true;
    clearInterval(timerId);
    activeHandler = null;
    S.mathAsked = (S.mathAsked || 0) + 1;
    S.mathTopics[q.topic] = (S.mathTopics[q.topic] || 0) + 1;
    if (ok) {
      S.mathCorrect = (S.mathCorrect || 0) + 1;
      S.mathStreak = (S.mathStreak || 0) + 1;
      if (S.mathStreak > (S.mathBestStreak || 0)) S.mathBestStreak = S.mathStreak;
      if (S.mathStreak % 3 === 0) {
        S.geniusT = 30;
        showBanner(t('math.geniusActive'), true);
        sfx('evolve');
      }
    } else {
      S.mathStreak = 0;
    }
    const closeNow = () => {
      if (!closeTimer) return;
      clearTimeout(closeTimer);
      closeTimer = 0;
      hintEl.onclick = null;
      closeScreen('mathmodal');
      onResolve(ok);
    };
    hintEl.onclick = closeNow;
    closeTimer = setTimeout(closeNow, ok ? 750 : 2200);
  };

  activeHandler = idx => {
    if (resolved) return;
    const buttons = [...optsEl.children];
    buttons.forEach(b => { b.disabled = true; });
    const ok = idx === q.answerIdx;
    if (idx >= 0 && buttons[idx]) buttons[idx].classList.add(ok ? 'ok' : 'bad');
    if (!ok && buttons[q.answerIdx]) buttons[q.answerIdx].classList.add('ok');
    sheet?.classList.add(ok ? 'ans-ok' : 'ans-bad');
    hintEl.textContent = ok ? `✓ ${t('math.correctMsg')}` : `✕ ${t('math.wrongMsg')} ${q.hint}`;
    hintEl.classList.remove('hidden');
    hintEl.classList.toggle('ok', ok);
    hintEl.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    sfx(ok ? 'reward_rare' : 'ui_deny');
    finish(ok);
  };

  q.options.forEach((optText, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn math-opt';
    b.innerHTML = `<i class="keycap">${i + 1}</i><span>${optText}</span>`;
    b.onclick = () => activeHandler?.(i);
    optsEl.appendChild(b);
  });

  openScreen('mathmodal');
  timerId = setInterval(() => {
    if (!isOpen('mathmodal')) { clearInterval(timerId); return; }
    remaining = Math.max(0, remaining - 0.1);
    if (bar) bar.style.transform = `scaleX(${(remaining / QUIZ_SECONDS).toFixed(3)})`;
    if (remaining <= 0) activeHandler?.(-1);
  }, 100);
}
