export const isTouch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);

export const input = {
  keys: {}, camYaw: 0, zoom: 18, joyId: null, joyX: 0, joyY: 0, dragId: null, dragX: 0,
  onJump: () => {},
  onDash: () => {},
};

const DOUBLE_TAP_MS = 300;
const JOY_MAX = 54, JOY_DEAD = 0.12;
let joyBox = null, joyKnob = null;
const camPointers = new Map();
let pinchDist = 0;

export function clearTouch() {
  input.joyId = null;
  input.joyX = input.joyY = 0;
  input.dragId = null;
  camPointers.clear();
  pinchDist = 0;
  if (joyBox) joyBox.style.display = 'none';
  if (joyKnob) joyKnob.style.transform = '';
}

function blockZoom() {
  const stop = e => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, stop, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });
  let lastEnd = 0;
  document.addEventListener('touchend', e => {
    const now = performance.now();
    if (now - lastEnd < DOUBLE_TAP_MS && !e.target.closest('button, input, textarea, a')) e.preventDefault();
    lastEnd = now;
  }, { passive: false });
}

export function initInput(canvas, joyEl, knob, jumpBtn, dashBtn) {
  joyBox = joyEl;
  joyKnob = knob;
  blockZoom();
  addEventListener('keydown', e => {
    input.keys[e.code] = true;
    if (e.code === 'Space') { if (!e.repeat) input.onJump(); e.preventDefault(); }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) { input.onDash(); }
    if (e.code === 'F11' && !e.repeat && window.desktopApi?.toggleFullscreen) {
      e.preventDefault();
      window.desktopApi.toggleFullscreen();
    }
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; });
  addEventListener('blur', () => { input.keys = {}; clearTouch(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTouch(); });

  const camPairDist = () => {
    if (camPointers.size < 2) return 0;
    const [a, b] = [...camPointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.button === 2) { input.onDash(); return; }
    if (e.pointerType === 'touch') document.body.classList.add('touch');
    const r = canvas.getBoundingClientRect();
    const touchLike = e.pointerType !== 'mouse' && (isTouch || document.body.classList.contains('touch'));
    if (touchLike && e.clientX < r.left + r.width * 0.55 && input.joyId === null && camPointers.size === 0) {
      input.joyId = e.pointerId;
      const ox = Math.max(r.left + 64, Math.min(r.left + r.width * 0.52, e.clientX));
      const oy = Math.max(r.top + 80, Math.min(r.bottom - 68, e.clientY));
      input.joyOx = ox; input.joyOy = oy; input.joyX = input.joyY = 0;
      joyEl.style.display = 'block';
      joyEl.style.left = ox + 'px'; joyEl.style.top = oy + 'px';
      knob.style.transform = '';
    } else {
      camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (camPointers.size === 1) {
        input.dragId = e.pointerId;
        input.dragX = e.clientX;
        pinchDist = 0;
      } else if (camPointers.size >= 2) {
        input.dragId = null;
        pinchDist = camPairDist();
      }
    }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === input.joyId) {
      let dx = e.clientX - input.joyOx, dy = e.clientY - input.joyOy;
      const d = Math.hypot(dx, dy);
      if (d > JOY_MAX) { dx *= JOY_MAX / d; dy *= JOY_MAX / d; }
      const norm = Math.min(1, d / JOY_MAX);
      if (norm <= JOY_DEAD) {
        input.joyX = input.joyY = 0;
      } else {
        const scaled = (norm - JOY_DEAD) / (1 - JOY_DEAD);
        input.joyX = (dx / (d || 1)) * scaled;
        input.joyY = -(dy / (d || 1)) * scaled;
      }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (camPointers.has(e.pointerId)) {
      camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (camPointers.size >= 2) {
        const dist = camPairDist();
        if (pinchDist > 0 && dist > 0) {
          input.zoom = Math.max(11, Math.min(26, input.zoom - (dist - pinchDist) * 0.045));
        }
        pinchDist = dist;
      } else if (e.pointerId === input.dragId) {
        input.camYaw -= (e.clientX - input.dragX) * 0.0085;
        input.dragX = e.clientX;
      }
    }
  });
  const end = e => {
    if (e.pointerId === input.joyId) {
      input.joyId = null; input.joyX = input.joyY = 0;
      joyEl.style.display = 'none'; knob.style.transform = '';
    }
    if (camPointers.has(e.pointerId)) {
      camPointers.delete(e.pointerId);
      pinchDist = camPairDist();
      if (camPointers.size === 1) {
        const [id, pt] = camPointers.entries().next().value;
        input.dragId = id; input.dragX = pt.x;
      } else if (camPointers.size === 0) {
        input.dragId = null;
      }
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);
  canvas.addEventListener('wheel', e => {
    input.zoom = Math.max(11, Math.min(26, input.zoom + e.deltaY * 0.01));
    e.preventDefault();
  }, { passive: false });
  jumpBtn?.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); input.onJump(); });
  dashBtn?.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); input.onDash(); });
}

const move = [0, 0];

// Returns the shared move vector in camera space (x right, y forward), length <= 1.
export function readMove(dt) {
  const k = input.keys;
  if (k.KeyQ) input.camYaw += dt * 2.4;
  if (k.KeyE) input.camYaw -= dt * 2.4;
  let ix = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
  let iy = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
  if (input.joyId !== null) { ix = input.joyX; iy = input.joyY; }
  const l = Math.hypot(ix, iy);
  if (l > 1) { ix /= l; iy /= l; }
  move[0] = ix; move[1] = iy;
  return move;
}
