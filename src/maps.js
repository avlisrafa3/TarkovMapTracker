const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.resolve(__dirname, '..', 'public', 'data', 'tarkov-maps.json');
const SUPPORTED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);

function readBaseCatalog() {
  try {
    if (fs.existsSync(CATALOG_PATH)) {
      const raw = fs.readFileSync(CATALOG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[maps] Failed to read tarkov-maps.json:', err.message);
  }
  return [];
}

/**
 * Returns synced high-detail tarkov.dev vector maps merged with saved bounds overrides,
 * plus any custom map images dropped into public/maps/.
 */
function loadMaps(mapsDir, overrides = {}) {
  const maps = readBaseCatalog().map((m) => ({
    ...m,
    bounds: { ...m.bounds },
    layers: Array.isArray(m.layers) ? m.layers.map((l) => ({ ...l })) : [],
    labels: Array.isArray(m.labels) ? m.labels.map((l) => ({ ...l })) : [],
    extracts: Array.isArray(m.extracts) ? m.extracts.map((e) => ({ ...e })) : [],
    transits: Array.isArray(m.transits) ? m.transits.map((t) => ({ ...t })) : [],
    bosses: Array.isArray(m.bosses) ? m.bosses.map((b) => ({ ...b })) : [],
    hazards: Array.isArray(m.hazards) ? m.hazards.map((h) => ({ ...h })) : [],
    switches: Array.isArray(m.switches) ? m.switches.map((s) => ({ ...s })) : [],
    locks: Array.isArray(m.locks) ? m.locks.map((l) => ({ ...l })) : []
  }));

  const knownFiles = new Set(maps.map((m) => path.basename(m.image).toLowerCase()));

  if (fs.existsSync(mapsDir)) {
    const entries = fs.readdirSync(mapsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(ext)) continue;
      if (knownFiles.has(entry.name.toLowerCase())) continue;

      const base = path.basename(entry.name, ext);
      const id = base.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
      const displayName = base
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

      maps.push({
        id,
        name: `${displayName} (Custom)`,
        image: `/maps/${encodeURIComponent(entry.name)}`,
        isVectorSvg: ext === '.svg',
        width: 1600,
        height: 1000,
        bounds: {
          minX: -500,
          maxX: 500,
          minZ: -500,
          maxZ: 500
        },
        coordinateRotation: 0,
        yawOffset: 0,
        layers: [],
        labels: [],
        author: 'Custom',
        custom: true
      });
    }
  }

  return maps.map((map) => {
    const custom = overrides[map.id];
    if (!custom) return map;
    return {
      ...map,
      bounds: {
        minX: Number.isFinite(custom.minX) ? custom.minX : map.bounds.minX,
        maxX: Number.isFinite(custom.maxX) ? custom.maxX : map.bounds.maxX,
        minZ: Number.isFinite(custom.minZ) ? custom.minZ : map.bounds.minZ,
        maxZ: Number.isFinite(custom.maxZ) ? custom.maxZ : map.bounds.maxZ
      },
      coordinateRotation: Number.isFinite(custom.coordinateRotation)
        ? custom.coordinateRotation
        : map.coordinateRotation || 0,
      yawOffset: Number.isFinite(custom.yawOffset) ? custom.yawOffset : map.yawOffset || 0
    };
  });
}

function getDefaultMapById(mapId) {
  const found = readBaseCatalog().find((m) => m.id === mapId);
  return found ? { ...found, bounds: { ...found.bounds } } : null;
}

module.exports = {
  loadMaps,
  getDefaultMapById
};
