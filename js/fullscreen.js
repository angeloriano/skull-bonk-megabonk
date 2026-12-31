// Automatic fullscreen helper for browser / mobile web (native PC starts fullscreen via Electron).
let disabledByUser = false;

export function setAutoFullscreen(enabled) {
  disabledByUser = !enabled;
}

export function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export function enterFullscreen() {
  if (disabledByUser || window.desktopApi || isFullscreen()) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try {
    const res = req.call(el, { navigationUI: 'hide' });
    if (res && typeof res.catch === 'function') res.catch(() => {});
  } catch { /* ignore browsers blocking fullscreen */ }
}

export function toggleFullscreen() {
  if (window.desktopApi?.toggleFullscreen) {
    window.desktopApi.toggleFullscreen();
    return;
  }
  if (isFullscreen()) {
    disabledByUser = true;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    try { exit?.call(document)?.catch?.(() => {}); } catch { /* ignore */ }
  } else {
    disabledByUser = false;
    enterFullscreen();
  }
}
