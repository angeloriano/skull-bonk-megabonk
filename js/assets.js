import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CHARACTERS } from './characters.js';
import { MAP_BY_ID } from './maps.js';
import { loadVat } from './vat.js';
import { loadMapData } from './terrain.js';
import { CODEX_MONSTERS, TYPES } from './enemies/types.js';
import { loadFxAssets } from './fx/fxassets.js';
import { toonFrom } from './fx/toon.js';
import { createProgress, fractionOf } from './loadprogress.js';

const BASE = 'assets/models/';
const WEIGHTS = { map: 5, heroes: 3, king: 1, anubis: 1, infernal: 1, portals: 1, pickups: 1, vats: 3, mapData: 1, portraits: 1, fx: 1 };
const MODELS = { king: 'goblin_king.glb', anubis: 'boss_anubis.glb', infernal: 'boss_infernal.glb', portals: 'portals.glb', pickups: 'pickups.glb' };

function toToon(root) {
  const cache = new Map();
  const convert = m => cache.get(m) ?? cache.set(m, toonFrom(m)).get(m);
  root.traverse(o => { if (o.isMesh) o.material = convert(o.material); });
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const mapCache = new Map();

async function loadEnemyVats(progress) {
  const { baked } = await fetch(BASE + 'enemies.json').then(r => r.json());
  const ids = TYPES.filter(t => baked.includes(t.id)).map(t => t.id);
  const vats = {};
  let done = 0;
  await Promise.all(ids.map(async id => {
    vats[id] = await loadVat(loader, `${BASE}enemy_${id}_vat.glb`, `${BASE}enemy_${id}_vat.json`);
    progress.set('vats', ++done / ids.length);
  }));
  progress.set('vats', 1);
  return vats;
}

async function loadPortraits(progress) {
  let done = 0;
  await Promise.all(CODEX_MONSTERS.map(({ id }) => new Promise(resolve => {
    const img = new Image();
    img.onload = img.onerror = () => { progress.set('portraits', ++done / CODEX_MONSTERS.length); resolve(); };
    img.src = `img/monsters/${id}.png`;
  })));
}

async function loadHeroes(progress) {
  const models = [...new Set(CHARACTERS.map(c => c.model))];
  const heroes = {};
  let done = 0;
  await Promise.all(models.map(async name => {
    const gltf = await loader.loadAsync(`${BASE}${name}.glb`);
    toToon(gltf.scene);
    heroes[name] = gltf;
    progress.set('heroes', ++done / models.length);
  }));
  progress.set('heroes', 1);
  return heroes;
}

export async function loadMapPackage(mapId, onProgress) {
  if (mapCache.has(mapId)) return mapCache.get(mapId);
  const def = MAP_BY_ID[mapId] ?? MAP_BY_ID.valley;
  const [map, mapData] = await Promise.all([
    loader.loadAsync(BASE + def.glb, e => onProgress?.(fractionOf(e))),
    loadMapData(BASE + def.json),
  ]);
  toToon(map.scene);
  const pkg = { map, mapData, def };
  mapCache.set(mapId, pkg);
  return pkg;
}

export function cloneHero(gltf) {
  return { scene: cloneSkinned(gltf.scene), animations: gltf.animations };
}

export async function loadAssets(onProgress, initialMap = 'valley') {
  const progress = createProgress(WEIGHTS, onProgress);
  const load = (key, file) => loader.loadAsync(BASE + file, e => progress.set(key, fractionOf(e))).then(g => (progress.set(key, 1), g));

  const entries = Object.entries(MODELS);
  const [gltfs, heroes, vats, initialPkg, effects] = await Promise.all([
    Promise.all(entries.map(([k, f]) => load(k, f))),
    loadHeroes(progress),
    loadEnemyVats(progress),
    loadMapPackage(initialMap, f => progress.set('map', f)).then(p => { progress.set('map', 1); progress.set('mapData', 1); return p; }),
    loadFxAssets(loader).then(a => (progress.set('fx', 1), a)),
    loadPortraits(progress),
  ]);
  const out = { heroes, skeleton: heroes.skeleton, vats, map: initialPkg.map, mapData: initialPkg.mapData, effects };
  entries.forEach(([k], i) => { toToon(gltfs[i].scene); out[k] = gltfs[i]; });
  progress.finish();
  return out;
}
