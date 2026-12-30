const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const MAPS_DIR = path.join(ROOT_DIR, 'public', 'maps');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');

const MAPS_JSON_URL =
  'https://raw.githubusercontent.com/the-hideout/tarkov-dev/main/src/data/maps.json';
const PVE_MAPS_URL = 'https://json.tarkov.dev/pve/maps';
const PVE_MAPS_LANG_URL = 'https://json.tarkov.dev/pve/maps_en';
const ITEMS_LANG_URL = 'https://json.tarkov.dev/regular/items_en';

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

function humanizeZoneName(raw) {
  if (!raw || typeof raw !== 'string') return 'Spawn Zone';
  return raw
    .replace(/^Zone/i, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim() || raw;
}

function averagePosition(positions) {
  if (!Array.isArray(positions) || positions.length === 0) return null;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let count = 0;
  for (const p of positions) {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      sx += p.x;
      sy += Number.isFinite(p.y) ? p.y : 0;
      sz += p.z;
      count += 1;
    }
  }
  if (!count) return null;
  return {
    x: Number((sx / count).toFixed(2)),
    y: Number((sy / count).toFixed(2)),
    z: Number((sz / count).toFixed(2))
  };
}

async function fetchPveMapDetails() {
  try {
    const [mapsRes, langRes, itemsRes] = await Promise.all([
      fetch(PVE_MAPS_URL),
      fetch(PVE_MAPS_LANG_URL),
      fetch(ITEMS_LANG_URL)
    ]);
    if (!mapsRes.ok || !langRes.ok) {
      throw new Error(`HTTP ${mapsRes.status}/${langRes.status}`);
    }
    const [mapsPayload, langPayload, itemsPayload] = await Promise.all([
      mapsRes.json(),
      langRes.json(),
      itemsRes.ok ? itemsRes.json() : Promise.resolve({ data: {} })
    ]);

    const dict = langPayload.data || {};
    const itemsDict = itemsPayload.data || {};
    const mobs = mapsPayload.data?.mobs || {};
    const apiMaps = Object.values(mapsPayload.data?.maps || {});

    const byNormalizedName = new Map();

    for (const m of apiMaps) {
      const extracts = (m.extracts || [])
        .filter((e) => e.position && Number.isFinite(e.position.x) && Number.isFinite(e.position.z))
        .map((e) => ({
          id: e.id,
          name: dict[e.name] || e.name,
          faction: e.faction || 'shared',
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

      // Deduplicate and aggregate PvE bosses by mob ID
      const bossMap = new Map();
      for (const b of m.bosses || []) {
        const mobDef = mobs[b.mob] || {};
        const name = dict[mobDef.name] || dict[b.mob] || humanizeZoneName(b.mob);
        const chancePct = Math.round((Number(b.spawnChance) || 0) * 100);
        const escorts = (b.escorts || []).map((esc) => {
          const escDef = mobs[esc.mob] || {};
          const escName = dict[escDef.name] || dict[esc.mob] || humanizeZoneName(esc.mob);
          const maxCount = Math.max(0, ...(esc.amount || []).map((a) => a.count || 0));
          return maxCount ? `${escName} (x${maxCount})` : escName;
        });

        const zones = [];
        for (const loc of b.spawnLocations || []) {
          const center = averagePosition(loc.positions);
          if (!center) continue;
          zones.push({
            zone: dict[loc.name] || humanizeZoneName(loc.name),
            chance: Math.round((Number(loc.chance) || 0) * 100),
            x: center.x,
            y: center.y,
            z: center.z
          });
        }

        if (!bossMap.has(b.mob)) {
          bossMap.set(b.mob, {
            id: b.mob,
            name,
            spawnChance: chancePct,
            escorts,
            zones
          });
        } else {
          const existing = bossMap.get(b.mob);
          existing.spawnChance = Math.max(existing.spawnChance, chancePct);
          for (const z of zones) {
            if (!existing.zones.some((ez) => Math.hypot(ez.x - z.x, ez.z - z.z) < 20)) {
              existing.zones.push(z);
            }
          }
        }
      }

      const bosses = Array.from(bossMap.values())
        .filter((b) => b.spawnChance > 0)
        .sort((a, b) => b.spawnChance - a.spawnChance);

      const hazards = (m.hazards || [])
        .filter((h) => h.position && Number.isFinite(h.position.x) && Number.isFinite(h.position.z))
        .map((h) => ({
          id: h.id,
          type: h.hazardType || 'hazard',
          name:
            h.hazardType === 'minefield'
              ? 'Minefield'
              : h.hazardType === 'sniper'
                ? 'Sniper Border'
                : dict[h.name] || 'Hazard',
          x: Number(h.position.x.toFixed(2)),
          z: Number(h.position.z.toFixed(2)),
          outline: Array.isArray(h.outline)
            ? h.outline
                .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z))
                .map((p) => [Number(p.x.toFixed(1)), Number(p.z.toFixed(1))])
            : []
        }));

      const switches = (m.switches || [])
        .filter((s) => s.position && Number.isFinite(s.position.x) && Number.isFinite(s.position.z))
        .map((s) => ({
          id: s.id,
          name: dict[s.name] || humanizeZoneName(s.name),
          x: Number(s.position.x.toFixed(2)),
          y: Number((s.position.y || 0).toFixed(2)),
          z: Number(s.position.z.toFixed(2))
        }));

      const locks = (m.locks || [])
        .filter((l) => l.position && Number.isFinite(l.position.x) && Number.isFinite(l.position.z))
        .map((l) => ({
          id: l.id,
          keyName: itemsDict[`${l.key} Name`] || dict[l.key] || 'Key Required',
          shortName: itemsDict[`${l.key} ShortName`] || 'Key',
          lockType: l.lockType || 'door',
          needsPower: Boolean(l.needsPower),
          x: Number(l.position.x.toFixed(2)),
          y: Number((l.position.y || 0).toFixed(2)),
          z: Number(l.position.z.toFixed(2))
        }));

      byNormalizedName.set(m.normalizedName, {
        raidDuration: Number(m.raidDuration) || 40,
        extracts,
        transits,
        bosses,
        hazards,
        switches,
        locks
      });
    }

    return byNormalizedName;
  } catch (err) {
    console.warn('[sync] Warning: could not fetch PvE map details:', err.message);
    return new Map();
  }
}

async function main() {
  fs.mkdirSync(MAPS_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  console.log('[sync] Fetching tarkov.dev maps.json + PvE bosses, hazards, locks, switches...');
  const [res, pveByMap] = await Promise.all([fetch(MAPS_JSON_URL), fetchPveMapDetails()]);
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
    const tileRawBounds = interactive.bounds;
    const svgRawBounds = interactive.svgBounds || interactive.bounds;
    const xs = [svgRawBounds[0][0], svgRawBounds[1][0]];
    const zs = [svgRawBounds[0][1], svgRawBounds[1][1]];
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

    const pve = pveByMap.get(id) || {
      raidDuration: 40,
      extracts: [],
      transits: [],
      bosses: [],
      hazards: [],
      switches: [],
      locks: []
    };

    catalog.push({
      id,
      name: DISPLAY_NAMES[id] || id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      image: `/maps/${localSvgName}`,
      isVectorSvg: true,
      tilePath: interactive.tilePath || null,
      tileSize: interactive.tileSize || 256,
      minZoom: interactive.minZoom || 1,
      maxZoom: interactive.maxZoom || 6,
      transform: interactive.transform || null,
      tileBounds: tileRawBounds || null,
      svgBoundsRaw: svgRawBounds || null,
      width: Number(dims.width.toFixed(2)),
      height: Number(dims.height.toFixed(2)),
      bounds: { minX, maxX, minZ, maxZ },
      coordinateRotation: Number(interactive.coordinateRotation || 0),
      yawOffset: 0,
      defaultLayer: interactive.svgLayer || 'Ground_Level',
      raidDuration: pve.raidDuration,
      layers,
      labels,
      extracts: pve.extracts,
      transits: pve.transits,
      bosses: pve.bosses,
      hazards: pve.hazards,
      switches: pve.switches,
      locks: pve.locks,
      author: interactive.author || 'tarkov.dev',
      source
    });

    console.log(
      `OK (sat=${Boolean(interactive.tilePath)}, dur=${pve.raidDuration}m, bosses=${pve.bosses.length}, hazards=${pve.hazards.length}, locks=${pve.locks.length}, switches=${pve.switches.length})`
    );
  }

  catalog.sort((a, b) => {
    const ia = ORDER.indexOf(a.id);
    const ib = ORDER.indexOf(b.id);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  const outPath = path.join(DATA_DIR, 'tarkov-maps.json');
  fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2), 'utf8');
  console.log(`[sync] Saved ${catalog.length} PvE-enriched maps to ${outPath}`);
}

main().catch((err) => {
  console.error('[sync] Error:', err);
  process.exit(1);
});
