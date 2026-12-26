#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// Valid 1x1 dark PNG binary payload
const DUMMY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

/**
 * Convert Unity Euler yaw (0° = North +Z, 90° = East +X, 180° = South, 270° = West)
 * and optional pitch into a Unity quaternion (qx, qy, qz, qw).
 */
function yawPitchToQuaternion(yawDeg, pitchDeg = 0) {
  const halfYaw = ((yawDeg * Math.PI) / 180) / 2;
  const halfPitch = ((-pitchDeg * Math.PI) / 180) / 2;

  const cy = Math.cos(halfYaw);
  const sy = Math.sin(halfYaw);
  const cp = Math.cos(halfPitch);
  const sp = Math.sin(halfPitch);

  // q = qYaw * qPitch
  const qx = cy * sp;
  const qy = sy * cp;
  const qz = -sy * sp;
  const qw = cy * cp;

  return { qx, qy, qz, qw };
}

function formatDatePrefix(dateObj) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = dateObj.getFullYear();
  const m = pad(dateObj.getMonth() + 1);
  const d = pad(dateObj.getDate());
  const hh = pad(dateObj.getHours());
  const mm = pad(dateObj.getMinutes());
  return `${y}-${m}-${d}[${hh}-${mm}]`;
}

// Realistic Customs patrol waypoints: Big Red -> Bridge -> Construction -> Crackhouse -> Fortress -> New Gas -> 3-Story Dorms -> ZB-1011
const CUSTOMS_ROUTE = [
  { label: 'Big Red Spawn', x: -260.45, y: 2.15, z: -18.2, yaw: 72.5, pitch: -2.0 },
  { label: 'Crossing Main Bridge', x: -75.1, y: 5.4, z: 14.8, yaw: 88.0, pitch: 0.5 },
  { label: 'Construction Yard', x: 92.35, y: 3.1, z: -48.6, yaw: 145.0, pitch: -4.2 },
  { label: 'Menu Screenshot (Should be Ignored)', ignored: true },
  { label: 'Crackhouse Approach', x: 112.8, y: 2.85, z: -158.4, yaw: 96.4, pitch: 1.5 },
  { label: 'Fortress Perimeter', x: 218.2, y: 6.7, z: -136.9, yaw: 34.0, pitch: 5.0 },
  { label: 'New Gas Station', x: 336.9, y: 3.6, z: 48.2, yaw: 315.5, pitch: -1.8 },
  { label: '3-Story Dorms Courtyard', x: 192.4, y: 12.3, z: 204.5, yaw: 118.2, pitch: -3.5 },
  { label: 'Extraction Approach (ZB-1011)', x: 615.8, y: 1.9, z: -132.4, yaw: 158.0, pitch: 0.0 }
];

function parseArgs(argv) {
  const args = {
    dir: path.resolve(__dirname, '..', 'test-screenshots'),
    interval: 1200,
    clean: false,
    loop: false,
    step: null
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir' && argv[i + 1]) {
      args.dir = path.resolve(argv[++i]);
    } else if (arg === '--interval' && argv[i + 1]) {
      args.interval = Math.max(150, Number(argv[++i]) || 1200);
    } else if (arg === '--clean') {
      args.clean = true;
    } else if (arg === '--loop') {
      args.loop = true;
    } else if (arg === '--step' && argv[i + 1]) {
      args.step = Number(argv[++i]);
    }
  }
  return args;
}

function buildFilename(waypoint, index) {
  const prefix = formatDatePrefix(new Date());
  if (waypoint.ignored) {
    return `${prefix} (${index}).png`;
  }
  const { qx, qy, qz, qw } = yawPitchToQuaternion(waypoint.yaw, waypoint.pitch || 0);
  const f = (n) => n.toFixed(5);
  const pos = `${waypoint.x.toFixed(2)}, ${waypoint.y.toFixed(2)}, ${waypoint.z.toFixed(2)}`;
  const quat = `${f(qx)}, ${f(qy)}, ${f(qz)}, ${f(qw)}`;
  const timeOfDay = (12.4 + index * 0.12).toFixed(2);
  return `${prefix}_${pos}_${quat}_${timeOfDay} (${index}).png`;
}

async function run() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.dir, { recursive: true });

  if (opts.clean) {
    for (const file of fs.readdirSync(opts.dir)) {
      if (file.toLowerCase().endsWith('.png')) {
        fs.unlinkSync(path.join(opts.dir, file));
      }
    }
    console.log(`[sim] Cleaned existing .png files in ${opts.dir}`);
  }

  const dropWaypoint = (waypoint, index) => {
    const filename = buildFilename(waypoint, index);
    const fullPath = path.join(opts.dir, filename);
    fs.writeFileSync(fullPath, DUMMY_PNG_BUFFER);
    if (waypoint.ignored) {
      console.log(`[sim] Dropped NON-COORDINATE screenshot: ${filename}`);
    } else {
      console.log(
        `[sim] #${index + 1} ${waypoint.label} -> X:${waypoint.x} Y:${waypoint.y} Z:${waypoint.z} | Yaw:${waypoint.yaw}° | ${filename}`
      );
    }
  };

  if (Number.isInteger(opts.step)) {
    const wp = CUSTOMS_ROUTE[opts.step % CUSTOMS_ROUTE.length];
    dropWaypoint(wp, opts.step);
    return;
  }

  console.log(`[sim] Dropping ${CUSTOMS_ROUTE.length} Tarkov screenshots into ${opts.dir} every ${opts.interval}ms...`);

  let cycle = 0;
  do {
    for (let i = 0; i < CUSTOMS_ROUTE.length; i += 1) {
      dropWaypoint(CUSTOMS_ROUTE[i], cycle * CUSTOMS_ROUTE.length + i);
      if (i < CUSTOMS_ROUTE.length - 1 || opts.loop) {
        await new Promise((resolve) => setTimeout(resolve, opts.interval));
      }
    }
    cycle += 1;
  } while (opts.loop);

  console.log('[sim] Simulation sequence complete.');
}

run().catch((err) => {
  console.error('[sim] Error:', err);
  process.exit(1);
});
