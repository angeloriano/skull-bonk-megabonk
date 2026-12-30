import { ATLAS, CELL, COLS, IDS, ROWS } from './iconset/atlas.js';

const debug = typeof location !== 'undefined' && location.search.includes('debug');
const cells = new Map(IDS.map((id, i) => [id, [(i % COLS) * CELL, Math.floor(i / COLS) * CELL]]));

// Custom crisp vector icons for Megabonk expansion items, spells, and mechanics.
const CUSTOM_SVG = {
  scythe: '<path d="M44 12 C24 12 14 24 16 38 L24 32 C24 23 30 19 42 19 Z" fill="#C460FF" stroke="#16115E" stroke-width="3"/><path d="M42 12 L22 54" stroke="#F6EDD4" stroke-width="5" stroke-linecap="round"/><path d="M42 12 L22 54" stroke="#16115E" stroke-width="2" stroke-linecap="round"/>',
  fireball: '<circle cx="32" cy="36" r="18" fill="#FF5A1F" stroke="#16115E" stroke-width="4"/><path d="M32 10 C40 20 46 26 44 36 C42 46 22 46 20 36 C18 26 24 20 32 10 Z" fill="#FFC85C"/><circle cx="32" cy="37" r="7" fill="#FFF3DC"/>',
  frostnova: '<path d="M32 8 L38 24 L56 20 L42 32 L56 44 L38 40 L32 56 L26 40 L8 44 L22 32 L8 20 L26 24 Z" fill="#5FE0FF" stroke="#16115E" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="32" r="6" fill="#FFF3DC"/>',
  voidbolts: '<circle cx="32" cy="32" r="18" fill="#6C30B8" stroke="#16115E" stroke-width="4"/><path d="M16 32 Q32 14 48 32 Q32 50 16 32 Z" fill="#C460FF"/><circle cx="32" cy="32" r="6" fill="#FFF3DC"/>',
  katana: '<path d="M12 48 Q30 18 54 12 Q42 32 16 52 Z" fill="#5FE0FF" stroke="#16115E" stroke-width="3" stroke-linejoin="round"/><path d="M14 48 L22 56" stroke="#FFC85C" stroke-width="5" stroke-linecap="round"/>',
  tornado: '<path d="M14 16 Q32 10 50 16 Q46 24 18 24 Q22 32 44 32 Q40 40 24 40 Q28 48 38 48 Q34 55 30 56" fill="none" stroke="#8AD8F8" stroke-width="6" stroke-linecap="round"/><path d="M14 16 Q32 10 50 16" fill="none" stroke="#FFF3DC" stroke-width="2.5" stroke-linecap="round"/>',
  coin: '<circle cx="32" cy="32" r="21" fill="#FFC85C" stroke="#16115E" stroke-width="4"/><circle cx="32" cy="32" r="14" fill="#F29A48"/><rect x="29" y="22" width="6" height="20" rx="2" fill="#FFF3DC"/>',
  tome: '<rect x="14" y="12" width="36" height="40" rx="5" fill="#6C42B8" stroke="#16115E" stroke-width="4"/><rect x="14" y="12" width="10" height="40" rx="2" fill="#FFC85C" stroke="#16115E" stroke-width="3"/><polygon points="36,24 42,32 36,40 30,32" fill="#5FE0FF"/>',
  dash: '<path d="M10 38 L34 38 L28 24 L54 36 L28 50 L34 42 L10 42 Z" fill="#5FE0FF" stroke="#16115E" stroke-width="3" stroke-linejoin="round"/>',
  lock: '<rect x="16" y="28" width="32" height="24" rx="5" fill="#FFC85C" stroke="#16115E" stroke-width="4"/><path d="M22 28 V20 A10 10 0 0 1 42 20 V28" fill="none" stroke="#FFF3DC" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="40" r="4" fill="#16115E"/>',
};

// size: 1 = 20px, 2 = 32px, 3 = 48px, 4 = 64px.
export function icon(id, size = 1, cls = '') {
  if (CUSTOM_SVG[id]) {
    return `<svg class="i i${size}${cls ? ' ' + cls : ''}" viewBox="0 0 64 64" aria-hidden="true">${CUSTOM_SVG[id]}</svg>`;
  }
  if (debug && !cells.has(id)) console.warn('[icons] unknown icon', id);
  const [x, y] = cells.get(id) ?? [-CELL, -CELL];
  return `<svg class="i i${size}${cls ? ' ' + cls : ''}" viewBox="${x} ${y} ${CELL} ${CELL}" aria-hidden="true"><image href="${ATLAS}" width="${COLS * CELL}" height="${ROWS * CELL}"/></svg>`;
}

let atlas = null;

export function drawIcon(g, id, x, y, size) {
  atlas ??= Object.assign(new Image(), { src: ATLAS });
  const cell = cells.get(id);
  if (cell && atlas.complete) g.drawImage(atlas, cell[0], cell[1], CELL, CELL, x - size / 2, y - size / 2, size, size);
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    el.innerHTML = icon(el.dataset.icon, +(el.dataset.size ?? 1));
  });
}
