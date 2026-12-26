const fs = require('fs');
const path = require('path');
const { DEFAULT_MAPS } = require('../src/maps');

const MAPS_DIR = path.resolve(__dirname, '..', 'public', 'maps');
fs.mkdirSync(MAPS_DIR, { recursive: true });

function worldToSvg(map, x, z) {
  const { minX, maxX, minZ, maxZ } = map.bounds;
  const u = (x - minX) / (maxX - minX);
  const v = (z - minZ) / (maxZ - minZ);
  // SVG y=0 is top (+Z / maxZ), y=height is bottom (-Z / minZ)
  return {
    sx: Number((u * map.width).toFixed(1)),
    sy: Number(((1 - v) * map.height).toFixed(1))
  };
}

function buildGrid(map, step) {
  const { minX, maxX, minZ, maxZ } = map.bounds;
  const lines = [];
  const labels = [];

  const startX = Math.ceil(minX / step) * step;
  for (let x = startX; x <= maxX; x += step) {
    const { sx } = worldToSvg(map, x, minZ);
    const isOrigin = x === 0;
    lines.push(
      `<line x1="${sx}" y1="0" x2="${sx}" y2="${map.height}" stroke="${
        isOrigin ? '#d4a34a55' : '#263340'
      }" stroke-width="${isOrigin ? 1.6 : 1}" stroke-dasharray="${isOrigin ? '6 4' : ''}" />`
    );
    labels.push(
      `<text x="${sx + 4}" y="18" fill="#5e7387" font-size="11" font-family="Consolas, monospace">X:${x}</text>`
    );
  }

  const startZ = Math.ceil(minZ / step) * step;
  for (let z = startZ; z <= maxZ; z += step) {
    const { sy } = worldToSvg(map, minX, z);
    const isOrigin = z === 0;
    lines.push(
      `<line x1="0" y1="${sy}" x2="${map.width}" y2="${sy}" stroke="${
        isOrigin ? '#d4a34a55' : '#263340'
      }" stroke-width="${isOrigin ? 1.6 : 1}" stroke-dasharray="${isOrigin ? '6 4' : ''}" />`
    );
    labels.push(
      `<text x="8" y="${sy - 5}" fill="#5e7387" font-size="11" font-family="Consolas, monospace">Z:${z}</text>`
    );
  }

  return `${lines.join('\n')}\n${labels.join('\n')}`;
}

function poly(map, coords, attrs) {
  const pts = coords
    .map(([x, z]) => {
      const p = worldToSvg(map, x, z);
      return `${p.sx},${p.sy}`;
    })
    .join(' ');
  return `<polygon points="${pts}" ${attrs} />`;
}

function polyline(map, coords, attrs) {
  const pts = coords
    .map(([x, z]) => {
      const p = worldToSvg(map, x, z);
      return `${p.sx},${p.sy}`;
    })
    .join(' ');
  return `<polyline points="${pts}" fill="none" ${attrs} />`;
}

function rectWorld(map, x1, z1, x2, z2, attrs) {
  const p1 = worldToSvg(map, x1, z2);
  const p2 = worldToSvg(map, x2, z1);
  const x = Math.min(p1.sx, p2.sx);
  const y = Math.min(p1.sy, p2.sy);
  const w = Math.abs(p2.sx - p1.sx);
  const h = Math.abs(p2.sy - p1.sy);
  return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" ${attrs} />`;
}

function label(map, x, z, text, opts = {}) {
  const p = worldToSvg(map, x, z);
  const color = opts.color || '#cbd5e1';
  const size = opts.size || 13;
  const sub = opts.sub || '';
  const tag = opts.extract
    ? `<circle cx="${p.sx}" cy="${p.sy - 14}" r="6" fill="#10b981" stroke="#06281e" stroke-width="2" />`
    : '';
  const subEl = sub
    ? `<text x="${p.sx}" y="${p.sy + 14}" text-anchor="middle" fill="#7c8ea0" font-size="10" font-family="Consolas, monospace">${sub}</text>`
    : '';
  return `${tag}
  <text x="${p.sx}" y="${p.sy}" text-anchor="middle" fill="${color}" font-size="${size}" font-weight="700" letter-spacing="0.08em" font-family="Consolas, monospace">${text}</text>
  ${subEl}`;
}

function compassAndFrame(map) {
  const cx = map.width - 72;
  const cy = 74;
  return `
  <g transform="translate(${cx}, ${cy})">
    <circle cx="0" cy="0" r="34" fill="#0d131a" fill-opacity="0.86" stroke="#334556" stroke-width="1.5" />
    <circle cx="0" cy="0" r="26" fill="none" stroke="#243240" stroke-width="1" stroke-dasharray="3 3" />
    <polygon points="0,-24 6,-4 0,-9 -6,-4" fill="#ef4444" />
    <polygon points="0,24 6,4 0,9 -6,4" fill="#64748b" />
    <text x="0" y="-28" text-anchor="middle" fill="#ef4444" font-size="11" font-weight="700" font-family="Consolas, monospace">N</text>
    <text x="0" y="39" text-anchor="middle" fill="#64748b" font-size="10" font-family="Consolas, monospace">S</text>
    <text x="31" y="4" text-anchor="middle" fill="#64748b" font-size="10" font-family="Consolas, monospace">E</text>
    <text x="-31" y="4" text-anchor="middle" fill="#64748b" font-size="10" font-family="Consolas, monospace">W</text>
  </g>
  <g transform="translate(22, ${map.height - 26})">
    <rect x="-8" y="-22" width="380" height="30" rx="4" fill="#0b1016" fill-opacity="0.86" stroke="#2a3a4a" />
    <text x="4" y="-3" fill="#d4a34a" font-size="13" font-weight="700" letter-spacing="0.14em" font-family="Consolas, monospace">${map.name.toUpperCase()} // SECTOR GRID (${map.bounds.minX}..${map.bounds.maxX}, ${map.bounds.minZ}..${map.bounds.maxZ})</text>
  </g>`;
}

const MAP_GEOMETRIES = {
  customs: (m) => `
    <!-- River -->
    ${poly(m, [[-110, 280], [-45, 280], [-20, 60], [-55, -140], [-95, -310], [-160, -310], [-120, -130], [-85, 60]], 'fill="#0f2537" stroke="#1d4969" stroke-width="2"')}
    <!-- Main highway & roads -->
    ${polyline(m, [[-340, -10], [-120, 15], [40, 20], [230, 10], [420, -5], [660, -25]], 'stroke="#2b3642" stroke-width="18" stroke-linecap="round"')}
    ${polyline(m, [[-340, -10], [-120, 15], [40, 20], [230, 10], [420, -5], [660, -25]], 'stroke="#475569" stroke-width="1.5" stroke-dasharray="10 8"')}
    ${polyline(m, [[140, 18], [160, 150], [250, 210]], 'stroke="#26313d" stroke-width="10"')}
    ${polyline(m, [[240, 10], [270, -140], [440, -170]], 'stroke="#26313d" stroke-width="10"')}
    <!-- Bridges -->
    ${rectWorld(m, -115, -5, -25, 30, 'fill="#334155" stroke="#64748b" stroke-width="1.5"')}
    ${rectWorld(m, -135, -145, -45, -120, 'fill="#2c3a47" stroke="#526578" stroke-width="1.5"')}
    <!-- Forest North -->
    ${poly(m, [[10, 270], [410, 270], [430, 115], [20, 115]], 'fill="#13221a" fill-opacity="0.7" stroke="#223b2c" stroke-width="1.5"')}
    <!-- Landmarks / Buildings -->
    ${rectWorld(m, -310, -70, -210, 50, 'fill="#2d1f1e" stroke="#a65b4c" stroke-width="2" rx="3"')}
    ${rectWorld(m, -260, 100, -165, 175, 'fill="#1e293b" stroke="#475569" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, 115, 145, 225, 185, 'fill="#262e3a" stroke="#d4a34a" stroke-width="2" rx="2"')}
    ${rectWorld(m, 130, 198, 250, 232, 'fill="#262e3a" stroke="#d4a34a" stroke-width="2" rx="2"')}
    ${rectWorld(m, 45, -95, 150, -20, 'fill="#222a33" stroke="#64748b" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, 165, -185, 255, -110, 'fill="#2a241b" stroke="#c29545" stroke-width="2" rx="2"')}
    ${rectWorld(m, 75, -195, 145, -140, 'fill="#1e2b2b" stroke="#38bdf8" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, 290, 20, 390, 85, 'fill="#242e38" stroke="#64748b" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, 340, -170, 440, -115, 'fill="#242e38" stroke="#64748b" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, 465, -80, 610, 110, 'fill="#1c242e" stroke="#475569" stroke-width="1.5" rx="3"')}
    <!-- Callouts -->
    ${label(m, -260, -10, 'BIG RED', { color: '#f87171', sub: 'Customs Terminal' })}
    ${label(m, -212, 138, 'STORAGE', { size: 11 })}
    ${label(m, -70, 42, 'MAIN BRIDGE', { size: 11, color: '#94a3b8' })}
    ${label(m, 175, 165, '2-STORY DORMS', { color: '#fbbf24', size: 11 })}
    ${label(m, 190, 215, '3-STORY DORMS', { color: '#fbbf24', size: 12 })}
    ${label(m, 95, -58, 'CONSTRUCTION', { size: 12 })}
    ${label(m, 110, -168, 'CRACKHOUSE', { color: '#38bdf8', size: 11 })}
    ${label(m, 210, -148, 'FORTRESS', { color: '#fbbf24', size: 12 })}
    ${label(m, 340, 52, 'NEW GAS', { size: 12 })}
    ${label(m, 390, -142, 'OLD GAS', { size: 11 })}
    ${label(m, 538, 15, 'BOILER / WAREHOUSES', { size: 12 })}
    <!-- Extractions -->
    ${label(m, -325, 225, 'CROSSROADS', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, -325, -245, 'TRAILER PARK', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, 645, -150, 'ZB-1011', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, 45, 245, 'SMUGGLER BOAT', { extract: true, color: '#34d399', size: 10 })}
  `,
  woods: (m) => `
    <!-- Lake -->
    ${poly(m, [[-260, -640], [280, -640], [340, -450], [180, -290], [20, -250], [-140, -320], [-290, -480]], 'fill="#0f2537" stroke="#1d4969" stroke-width="2"')}
    <!-- Forest canopy zones -->
    ${poly(m, [[-580, 560], [560, 560], [560, -120], [360, -320], [-360, -220], [-580, 40]], 'fill="#122119" fill-opacity="0.72" stroke="#1e382a" stroke-width="1.5"')}
    <!-- Roads -->
    ${polyline(m, [[-590, -360], [-320, -180], [-40, -80], [260, -130], [560, -290]], 'stroke="#2c3742" stroke-width="12"')}
    ${polyline(m, [[-40, -80], [20, 220], [260, 460]], 'stroke="#26313c" stroke-width="9"')}
    <!-- Key zones -->
    ${rectWorld(m, -95, -230, 85, -125, 'fill="#29231b" stroke="#d4a34a" stroke-width="2" rx="3"')}
    ${rectWorld(m, -460, 120, -340, 220, 'fill="#1f2c27" stroke="#34d399" stroke-width="1.5" rx="3"')}
    ${rectWorld(m, -80, 30, 80, 150, 'fill="#252c35" stroke="#94a3b8" stroke-width="2" rx="18"')}
    ${rectWorld(m, 340, 240, 480, 380, 'fill="#222a33" stroke="#64748b" stroke-width="1.5" rx="3"')}
    ${rectWorld(m, 360, -240, 470, -130, 'fill="#242e38" stroke="#38bdf8" stroke-width="1.5" rx="3"')}
    ${label(m, -5, -178, 'SAWMILL', { color: '#fbbf24', sub: 'Shturman Sector' })}
    ${label(m, 0, 92, 'SNIPER ROCK', { color: '#f87171', size: 12 })}
    ${label(m, -400, 170, 'USEC CAMP', { color: '#38bdf8', size: 12 })}
    ${label(m, 410, 310, 'VILLAGE', { size: 12 })}
    ${label(m, 415, -185, 'EMERCOM CAMP', { color: '#38bdf8', size: 11 })}
    ${label(m, -540, -450, 'OUTSKIRTS', { extract: true, color: '#34d399', size: 12 })}
    ${label(m, 535, -360, 'UN ROADBLOCK', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, 260, 520, 'CAR EXTRACT', { extract: true, color: '#34d399', size: 11 })}
  `,
  shoreline: (m) => `
    <!-- Coastline / Sea -->
    ${poly(m, [[-600, -440], [520, -440], [520, -290], [180, -260], [-180, -275], [-600, -310]], 'fill="#0e2436" stroke="#1e4d70" stroke-width="2"')}
    <!-- Main Coastal Road -->
    ${polyline(m, [[-560, -250], [-180, -225], [140, -210], [480, -230]], 'stroke="#2c3742" stroke-width="14"')}
    <!-- Resort Complex -->
    ${rectWorld(m, -210, 80, -60, 155, 'fill="#262e3a" stroke="#d4a34a" stroke-width="2" rx="3"')}
    ${rectWorld(m, -45, 130, 45, 195, 'fill="#2d3748" stroke="#d4a34a" stroke-width="2" rx="3"')}
    ${rectWorld(m, 60, 80, 210, 155, 'fill="#262e3a" stroke="#d4a34a" stroke-width="2" rx="3"')}
    <!-- Other POIs -->
    ${rectWorld(m, -40, -75, 45, -15, 'fill="#242e38" stroke="#38bdf8" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, 165, -90, 255, -20, 'fill="#242e38" stroke="#94a3b8" stroke-width="1.5" rx="2"')}
    ${rectWorld(m, -420, -90, -280, 40, 'fill="#1d2924" stroke="#64748b" stroke-width="1.5" rx="3"')}
    ${rectWorld(m, -45, -345, 35, -245, 'fill="#28313b" stroke="#64748b" stroke-width="1.5" rx="2"')}
    ${label(m, -135, 118, 'WEST WING', { color: '#fbbf24', size: 12 })}
    ${label(m, 0, 162, 'ADMIN', { color: '#fbbf24', size: 11 })}
    ${label(m, 135, 118, 'EAST WING', { color: '#fbbf24', size: 12 })}
    ${label(m, 2, -45, 'POWER STATION', { color: '#38bdf8', size: 11 })}
    ${label(m, 210, -55, 'WEATHER STATION', { size: 11 })}
    ${label(m, -350, -25, 'VILLAGE / COTTAGES', { size: 11 })}
    ${label(m, -5, -295, 'PIER', { size: 12 })}
    ${label(m, -530, -210, 'TUNNEL', { extract: true, color: '#34d399', size: 12 })}
    ${label(m, 455, -180, 'ROAD TO CUSTOMS', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, -445, 310, 'PATH TO LIGHTHOUSE', { extract: true, color: '#34d399', size: 11 })}
  `,
  interchange: (m) => `
    <!-- Highway -->
    ${polyline(m, [[-370, -400], [-370, 400]], 'stroke="#2b3642" stroke-width="26"')}
    ${polyline(m, [[-370, -400], [-370, 400]], 'stroke="#475569" stroke-width="1.5" stroke-dasharray="12 8"')}
    <!-- ULTRA Mall Footprint -->
    ${rectWorld(m, -190, -220, 190, 220, 'fill="#1d2530" stroke="#d4a34a" stroke-width="2.5" rx="4"')}
    ${rectWorld(m, -175, 70, 175, 205, 'fill="#1d2c42" stroke="#38bdf8" stroke-width="1.5"')}
    ${rectWorld(m, -175, -205, 175, -70, 'fill="#1b2d26" stroke="#34d399" stroke-width="1.5"')}
    ${rectWorld(m, 45, -60, 175, 60, 'fill="#2e1f22" stroke="#f87171" stroke-width="1.5"')}
    ${rectWorld(m, -175, -60, 35, 60, 'fill="#272c36" stroke="#94a3b8" stroke-width="1.5"')}
    <!-- Power Station -->
    ${rectWorld(m, 250, 250, 350, 350, 'fill="#262e3a" stroke="#fbbf24" stroke-width="1.5" rx="3"')}
    ${label(m, 0, 140, 'IDEA', { color: '#38bdf8', size: 15 })}
    ${label(m, 0, -140, 'OLI', { color: '#34d399', size: 15 })}
    ${label(m, 110, 0, 'GOSHAN', { color: '#f87171', size: 13 })}
    ${label(m, -70, 0, 'CENTRAL ATRIUM', { color: '#fbbf24', size: 12, sub: 'KIBA / Techlight' })}
    ${label(m, 300, 300, 'POWER STATION', { color: '#fbbf24', size: 11 })}
    ${label(m, -300, 350, 'RAILWAY EXFIL', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, 310, -340, 'EMERCOM CHECKPOINT', { extract: true, color: '#34d399', size: 11 })}
  `,
  reserve: (m) => `
    <!-- Base Perimeter -->
    ${rectWorld(m, -260, -240, 260, 240, 'fill="#141c24" stroke="#475569" stroke-width="2" stroke-dasharray="8 6"')}
    <!-- Helipad courtyard -->
    ${rectWorld(m, -70, -60, 70, 50, 'fill="#1d2630" stroke="#64748b" stroke-width="1.5"')}
    ${rectWorld(m, -145, -55, -80, 45, 'fill="#262e3a" stroke="#d4a34a" stroke-width="1.5"')}
    ${rectWorld(m, 80, -55, 145, 45, 'fill="#262e3a" stroke="#d4a34a" stroke-width="1.5"')}
    ${rectWorld(m, -65, 65, 65, 125, 'fill="#262e3a" stroke="#d4a34a" stroke-width="1.5"')}
    ${rectWorld(m, -120, -210, 120, -135, 'fill="#232c36" stroke="#38bdf8" stroke-width="1.5"')}
    ${rectWorld(m, -55, 165, 55, 225, 'fill="#2b2121" stroke="#f87171" stroke-width="2" rx="18"')}
    ${label(m, 0, -5, 'HELIPAD', { size: 12 })}
    ${label(m, -112, -5, 'W. PAWN', { color: '#fbbf24', size: 10 })}
    ${label(m, 112, -5, 'B. BISHOP', { color: '#fbbf24', size: 10 })}
    ${label(m, 0, 95, 'B. PAWN', { color: '#fbbf24', size: 11 })}
    ${label(m, 0, -172, 'TRAIN STATION / K-BLDGS', { color: '#38bdf8', size: 11 })}
    ${label(m, 0, 196, 'RADAR DOME', { color: '#f87171', size: 12 })}
    ${label(m, 0, 245, 'CLIFF DESCENT', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, 215, -185, 'HERMETIC DOOR', { extract: true, color: '#34d399', size: 11 })}
  `,
  factory: (m) => `
    ${rectWorld(m, -68, -58, 68, 58, 'fill="#182029" stroke="#64748b" stroke-width="2.5"')}
    ${rectWorld(m, -28, 12, 32, 48, 'fill="#29231b" stroke="#d4a34a" stroke-width="2"')}
    ${rectWorld(m, -58, -42, -18, 4, 'fill="#212a34" stroke="#38bdf8" stroke-width="1.5"')}
    ${rectWorld(m, 22, -45, 58, 5, 'fill="#232830" stroke="#94a3b8" stroke-width="1.5"')}
    ${label(m, 2, 30, '3-STORY OFFICE', { color: '#fbbf24', size: 13 })}
    ${label(m, -38, -19, 'SILOS / FORKLIFTS', { color: '#38bdf8', size: 11 })}
    ${label(m, 40, -20, 'MED TENT / HALL', { size: 11 })}
    ${label(m, 58, 44, 'GATE 3', { extract: true, color: '#34d399', size: 12 })}
    ${label(m, -56, -48, 'CELLARS', { extract: true, color: '#34d399', size: 11 })}
    ${label(m, -56, 44, 'GATE 0', { extract: true, color: '#34d399', size: 11 })}
  `
};

for (const map of DEFAULT_MAPS) {
  const step = map.id === 'factory' ? 20 : map.id === 'reserve' ? 100 : 150;
  const geom = MAP_GEOMETRIES[map.id] ? MAP_GEOMETRIES[map.id](map) : '';
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${map.width}" height="${map.height}" viewBox="0 0 ${map.width} ${map.height}">
  <defs>
    <radialGradient id="bgGrad" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#141c24" />
      <stop offset="100%" stop-color="#0b1016" />
    </radialGradient>
  </defs>
  <rect width="${map.width}" height="${map.height}" fill="url(#bgGrad)" />
  <g id="grid">${buildGrid(map, step)}</g>
  <g id="terrain">${geom}</g>
  <rect x="1" y="1" width="${map.width - 2}" height="${map.height - 2}" fill="none" stroke="#334556" stroke-width="2" />
  ${compassAndFrame(map)}
</svg>
`;
  const outPath = path.join(MAPS_DIR, `${map.id}.svg`);
  fs.writeFileSync(outPath, svg, 'utf8');
  console.log(`Generated ${outPath}`);
}
