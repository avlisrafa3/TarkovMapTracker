const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseScreenshotFilename,
  quaternionToYaw,
  yawToCardinal
} = require('../src/parser');

function yawToQuat(deg) {
  const half = ((deg * Math.PI) / 180) / 2;
  return { qx: 0, qy: Math.sin(half), qz: 0, qw: Math.cos(half) };
}

test('parses standard Tarkov screenshot filename with coordinates and quaternion', () => {
  const filename =
    '2026-12-26[13-15]_124.53, 2.18, -89.40_0.00000, 0.70711, 0.00000, 0.70711_14.82 (0).png';
  const parsed = parseScreenshotFilename(filename);

  assert.ok(parsed);
  assert.equal(parsed.date, '2026-12-26');
  assert.equal(parsed.time, '13:15');
  assert.equal(parsed.position.x, 124.53);
  assert.equal(parsed.position.y, 2.18);
  assert.equal(parsed.position.z, -89.4);
  assert.ok(Math.abs(parsed.yaw - 90) < 0.05);
  assert.equal(parsed.cardinal, 'E');
});

test('ignores menu screenshots and PNGs without coordinates', () => {
  assert.equal(parseScreenshotFilename('2026-12-26[13-15] (0).png'), null);
  assert.equal(parseScreenshotFilename('menu_stash.png'), null);
  assert.equal(parseScreenshotFilename('2026-12-26[13-15]_invalid.png'), null);
});

test('converts Unity quaternions accurately across 0-360° compass headings', () => {
  const cases = [
    { deg: 0, cardinal: 'N' },
    { deg: 45, cardinal: 'NE' },
    { deg: 90, cardinal: 'E' },
    { deg: 135, cardinal: 'SE' },
    { deg: 180, cardinal: 'S' },
    { deg: 225, cardinal: 'SW' },
    { deg: 270, cardinal: 'W' },
    { deg: 315, cardinal: 'NW' }
  ];

  for (const { deg, cardinal } of cases) {
    const q = yawToQuat(deg);
    const yaw = quaternionToYaw(q.qx, q.qy, q.qz, q.qw);
    assert.ok(Math.abs(yaw - deg) < 0.05, `Expected ${deg}°, got ${yaw}°`);
    assert.equal(yawToCardinal(yaw), cardinal);
  }
});

test('handles scientific notation and full file paths', () => {
  const fullPath =
    'C:\\Users\\Rafael\\Documents\\Escape from Tarkov\\Screenshots\\2026-12-26[14-05]_-1.25e+2, 3.5, 4.2e-1_-1.2e-5, -0.70711, 0.0, 0.70711_11.0.png';
  const parsed = parseScreenshotFilename(fullPath);

  assert.ok(parsed);
  assert.equal(parsed.position.x, -125);
  assert.equal(parsed.position.z, 0.42);
  assert.ok(Math.abs(parsed.yaw - 270) < 0.05);
  assert.equal(parsed.cardinal, 'W');
});
