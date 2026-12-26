const path = require('path');

const NUM = '([-+]?\\d+(?:\\.\\d+)?(?:[eE][-+]?\\d+)?)';

/**
 * Matches Escape from Tarkov screenshot filenames containing player position and quaternion:
 *   YYYY-MM-DD[HH-MM]_X, Y, Z_qx, qy, qz, qw_...png
 * Also tolerates optional seconds in the timestamp and optional trailing metadata before .png.
 */
const TARKOV_FILENAME_REGEX = new RegExp(
  `^(\\d{4}-\\d{2}-\\d{2})\\[(\\d{2}-\\d{2}(?:-\\d{2})?)\\]_\\s*${NUM},\\s*${NUM},\\s*${NUM}_\\s*${NUM},\\s*${NUM},\\s*${NUM},\\s*${NUM}(?:_.*)?\\.png$`,
  'i'
);

/**
 * Convert a Unity left-handed quaternion (qx, qy, qz, qw) into a 0-360 degree yaw angle.
 * 0° = North (+Z), 90° = East (+X), 180° = South (-Z), 270° = West (-X).
 */
function quaternionToYaw(qx, qy, qz, qw) {
  const length = Math.hypot(qx, qy, qz, qw);
  if (!Number.isFinite(length) || length === 0) {
    return 0;
  }

  const x = qx / length;
  const y = qy / length;
  const z = qz / length;
  const w = qw / length;

  // Forward vector obtained by rotating Unity's +Z axis (0, 0, 1) by quaternion q
  const fx = 2 * (x * z + w * y);
  const fz = 1 - 2 * (x * x + y * y);

  const yawRad = Math.atan2(fx, fz);
  const yawDeg = ((yawRad * 180) / Math.PI + 360) % 360;
  const rounded = Number(yawDeg.toFixed(2));
  return rounded >= 360 ? 0 : rounded;
}

/**
 * Convert a Unity quaternion to vertical pitch angle in degrees (-90° down to +90° up).
 */
function quaternionToPitch(qx, qy, qz, qw) {
  const length = Math.hypot(qx, qy, qz, qw);
  if (!Number.isFinite(length) || length === 0) {
    return 0;
  }

  const x = qx / length;
  const y = qy / length;
  const z = qz / length;
  const w = qw / length;

  const fy = Math.max(-1, Math.min(1, 2 * (y * z - w * x)));
  return Number(((Math.asin(fy) * 180) / Math.PI).toFixed(2));
}

/**
 * Convert a 0-360° yaw angle into an 8-point compass heading.
 */
function yawToCardinal(yaw) {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round((((yaw % 360) + 360) % 360) / 45) % 8;
  return directions[index];
}

/**
 * Parse a Tarkov screenshot filename (or full path).
 * Returns null if the filename does not contain valid coordinates (e.g., menu screenshots).
 */
function parseScreenshotFilename(filePathOrName) {
  if (!filePathOrName || typeof filePathOrName !== 'string') {
    return null;
  }

  const filename = path.basename(filePathOrName);
  const match = TARKOV_FILENAME_REGEX.exec(filename);
  if (!match) {
    return null;
  }

  const date = match[1];
  const time = match[2];
  const x = Number(match[3]);
  const y = Number(match[4]);
  const z = Number(match[5]);
  const qx = Number(match[6]);
  const qy = Number(match[7]);
  const qz = Number(match[8]);
  const qw = Number(match[9]);

  if (![x, y, z, qx, qy, qz, qw].every(Number.isFinite)) {
    return null;
  }

  const yaw = quaternionToYaw(qx, qy, qz, qw);
  const pitch = quaternionToPitch(qx, qy, qz, qw);

  return {
    filename,
    date,
    time: time.replace(/-/g, ':'),
    timestamp: `${date} ${time.replace(/-/g, ':')}`,
    position: { x, y, z },
    quaternion: { qx, qy, qz, qw },
    yaw,
    pitch,
    cardinal: yawToCardinal(yaw),
    parsedAt: new Date().toISOString()
  };
}

module.exports = {
  TARKOV_FILENAME_REGEX,
  quaternionToYaw,
  quaternionToPitch,
  yawToCardinal,
  parseScreenshotFilename
};
