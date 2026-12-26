const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const MAPS_DIR = path.join(ROOT_DIR, 'public', 'maps');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');

const MAPS_JSON_URL =
  'https://raw.githubusercontent.com/the-hideout/tarkov-dev/main/src/data/maps.json';
const API_MAPS_URL = 'https://json.tarkov.dev/regular/maps';
const API_MAPS_LANG_URL = 'https://json.tarkov.dev/regular/maps_en';

const DISPLAY_NAMES = {
  customs: 'Customs',
  shoreline: 'Shoreline',
  woods: 'Woods',
  interchange: 'Interchange',
  reserve: 'Reserve',
  factory: 'Factory',
  lighthouse: 'Lighthouse',
  'streets-of-tarkov': 'Streets of Tarkov',
  'ground-zero': 'Ground Zero',
  'the-lab': 'The Lab',
  terminal: 'Terminal'
};

const ORDER = [
  'customs',
  'shoreline',
  'woods',
  'interchange',
  'reserve',
  'streets-of-tarkov',
  'lighthouse',
  'ground-zero',
  'factory',
  'the-lab',
  'terminal'
];

function extractSvgDimensions(svgText) {
  const vbMatch = svgText.match(
    /viewBox=["']\s*[-+]?[\d.]+\s+[-+]?[\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i
  );
  if (vbMatch) {
    return { width: Number(vbMatch[1]), height: Number(vbMatch[2]) };
  }
  const wMatch = svgText.match(/\bwidth=["']([\d.]+)/i);
  const hMatch = svgText.match(/\bheight=["']([\d.]+)/i);
  if (wMatch && hMatch) {
    return { width: Number(wMatch[1]), height: Number(hMatch[1]) };
  }
  return { width: 1600, height: 1000 };
}

async function fetchSvg(svgUrl, filename) {
  const candidates = [
    svgUrl,
    `https://raw.githubusercontent.com/the-hideout/tarkov-dev-svg-maps/main/${filename}`
  ].filter(Boolean);

  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const text = await res.text();
        if (text.includes('<svg')) {
          return { text, source: url };
        }
      }
    } catch (_) {
      // Try next mirror
    }
  }
  throw new Error(`Failed to fetch SVG for ${filename}`);
}

async function fetchExtractsAndTransits() {
  try {
    const [mapsRes, langRes] = await Promise.all([
      fetch(API_MAPS_URL),
      fetch(API_MAPS_LANG_URL)
    ]);
    if (!mapsRes.ok || !langRes.ok) {
      throw new Error(`HTTP ${mapsRes.status}/${langRes.status}`);
    }
    const [mapsPayload, langPayload] = await Promise.all([mapsRes.json(), langRes.json()]);
    const dict = langPayload.data || {};
    const apiMaps = Object.values(mapsPayload.data?.maps || {});

    const byNormalizedName = new Map();
    for (const m of apiMaps) {
      const extracts = (m.extracts || [])
        .filter((e) => e.position && Number.isFinite(e.position.x) && Number.isFinite(e.position.z))
        .map((e) => ({
          id: e.id,
          name: dict[e.name] || e.name,
          faction: e.faction || 'shared', // 'pmc' | 'scav' | 'shared'
          x: Number(e.position.x.toFixed(2)),
          y: Number((e.position.y || 0).toFixed(2)),
          z: Number(e.position.z.toFixed(2))
        }));

      const transits = (m.transits || [])
        .filter((t) => t.position && Number.isFinite(t.position.x) && Number.isFinite(t.position.z))
        .map((t) => {
          const destName = dict[`${t.map} Name`] || '';
          const rawDesc = dict[t.description] || t.description || '';
          const name = rawDesc || (destName ? `Transit to ${destName}` : 'Transit');
          return {
            id: String(t.id),
            name,
            toMap: destName || name.replace(/^Transit to\s+/i, ''),
            x: Number(t.position.x.toFixed(2)),
            y: Number((t.position.y || 0).toFixed(2)),
            z: Number(t.position.z.toFixed(2))
          };
        });

      byNormalizedName.set(m.normalizedName, { extracts, transits });
    }

    return byNormalizedName;
  } catch (err) {
    console.warn('[sync] Warning: could not fetch extracts/transits API:', err.message);
    return new Map();
  }
}

async function main() {
  fs.mkdirSync(MAPS_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  console.log('[sync] Fetching tarkov.dev maps.json + extracts & transits...');
  const [res, poiByMap] = await Promise.all([
    fetch(MAPS_JSON_URL),
    fetchExtractsAndTransits()
  ]);
  if (!res.ok) {
    throw new Error(`Failed to fetch maps.json: HTTP ${res.status}`);
  }
  const rawGroups = await res.json();
  const catalog = [];

  for (const group of rawGroups) {
    const id = group.normalizedName;
    const interactive = (group.maps || []).find(
      (m) => m.projection === 'interactive' && m.svgPath
    );
    if (!interactive) continue;

    const svgFilename = path.basename(new URL(interactive.svgPath).pathname);
    const localSvgName = `${id}.svg`;
    const localSvgPath = path.join(MAPS_DIR, localSvgName);

    process.stdout.write(`[sync] Downloading ${id} (${svgFilename})... `);
    const { text: svgText, source } = await fetchSvg(interactive.svgPath, svgFilename);
    fs.writeFileSync(localSvgPath, svgText, 'utf8');

    const dims = extractSvgDimensions(svgText);
    const rawBounds = interactive.svgBounds || interactive.bounds;
    const xs = [rawBounds[0][0], rawBounds[1][0]];
    const zs = [rawBounds[0][1], rawBounds[1][1]];
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);

    const layers = [];
    if (interactive.svgLayer) {
      layers.push({ name: 'Ground', svgLayer: interactive.svgLayer, default: true });
    }
    for (const layer of interactive.layers || []) {
      if (layer && layer.svgLayer) {
        layers.push({
          name: layer.name || layer.svgLayer.replace(/_/g, ' '),
          svgLayer: layer.svgLayer,
          default: Boolean(layer.show)
        });
      }
    }

    const labels = (interactive.labels || [])
      .filter((l) => Array.isArray(l.position) && l.position.length >= 2 && l.text)
      .map((l) => ({
        x: l.position[0],
        z: l.position[1],
        text: l.text,
        rotation: l.rotation || 0,
        size: l.size || 70
      }));

    const poi = poiByMap.get(id) || { extracts: [], transits: [] };

    catalog.push({
      id,
      name: DISPLAY_NAMES[id] || id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      image: `/maps/${localSvgName}`,
      isVectorSvg: true,
      width: Number(dims.width.toFixed(2)),
      height: Number(dims.height.toFixed(2)),
      bounds: { minX, maxX, minZ, maxZ },
      coordinateRotation: Number(interactive.coordinateRotation || 0),
      yawOffset: 0,
      defaultLayer: interactive.svgLayer || 'Ground_Level',
      layers,
      labels,
      extracts: poi.extracts,
      transits: poi.transits,
      author: interactive.author || 'tarkov.dev',
      source
    });

    console.log(
      `OK (${Math.round(svgText.length / 1024)} KB, extracts=${poi.extracts.length}, transits=${poi.transits.length})`
    );
  }

  catalog.sort((a, b) => {
    const ia = ORDER.indexOf(a.id);
    const ib = ORDER.indexOf(b.id);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  const outPath = path.join(DATA_DIR, 'tarkov-maps.json');
  fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2), 'utf8');
  console.log(`[sync] Saved ${catalog.length} maps with extracts & transits to ${outPath}`);
}

main().catch((err) => {
  console.error('[sync] Error:', err);
  process.exit(1);
});
