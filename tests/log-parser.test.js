const test = require('node:test');
const assert = require('node:assert/strict');
const { mapInternalNameToId, parseLogLine } = require('../src/log-parser');

test('maps Tarkov internal location names and scene preset names to catalog IDs', () => {
  assert.equal(mapInternalNameToId('bigmap'), 'customs');
  assert.equal(mapInternalNameToId('Shoreline'), 'shoreline');
  assert.equal(mapInternalNameToId('TarkovStreets'), 'streets-of-tarkov');
  assert.equal(mapInternalNameToId('RezervBase'), 'reserve');
  assert.equal(mapInternalNameToId('factory4_day'), 'factory');
  assert.equal(mapInternalNameToId('factory4_night'), 'factory');
  assert.equal(mapInternalNameToId('Sandbox'), 'ground-zero');
  assert.equal(mapInternalNameToId('sandbox_start'), 'ground-zero');
  assert.equal(mapInternalNameToId('Woods'), 'woods');
  assert.equal(mapInternalNameToId('Interchange'), 'interchange');
  assert.equal(mapInternalNameToId('Lighthouse'), 'lighthouse');
  assert.equal(mapInternalNameToId('Terminal'), 'terminal');
});

test('parses real Tarkov 1.4.0.0 scene preset and NetworkGameCreate lines', () => {
  const presetLine =
    '2026-12-26 14:03:19.450|1.4.0.0.49581|Info|application|scene preset path:maps/shoreline_preset.bundle rcid:shoreline.scenespreset.asset';
  const ev1 = parseLogLine(presetLine);
  assert.ok(ev1);
  assert.equal(ev1.type, 'map_loading');
  assert.equal(ev1.mapId, 'shoreline');

  const sandboxLine =
    '2026-12-26 13:16:56.865|1.4.0.0.49581|Info|application|scene preset path:maps/sandbox_start_preset.bundle rcid:Sandbox_SL.ScenesPreset.asset';
  const ev2 = parseLogLine(sandboxLine);
  assert.ok(ev2);
  assert.equal(ev2.type, 'map_loading');
  assert.equal(ev2.mapId, 'ground-zero');

  const netLine =
    "2026-12-26 14:04:27.242|1.4.0.0.49581|Debug|application|TRACE-NetworkGameCreate profileStatus: 'profileId:abc Status: Busy, RaidMode: Online, Port: 17002, Location: bigmap, GameMode: deathmatch'";
  const ev3 = parseLogLine(netLine);
  assert.ok(ev3);
  assert.equal(ev3.type, 'map_loading');
  assert.equal(ev3.mapId, 'customs');
  assert.equal(ev3.raidMode, 'Online');
});

test('parses GameStarted and BEClient exit raid lifecycle events', () => {
  const started = parseLogLine(
    '2026-12-26 14:05:51.533|1.4.0.0.49581|Info|application|GameStarted:129.3(10.6) real:154.47(12) diff:25.16'
  );
  assert.equal(started.type, 'raid_started');

  const ended = parseLogLine(
    '2026-12-26 14:45:31.836|1.4.0.0.49581|Info|application|BEClient exit'
  );
  assert.equal(ended.type, 'raid_ended');

  const pve = parseLogLine('2026-12-26 13:19:15.587|1.4.0.0.49581|Info|application|Session mode: Pve');
  assert.equal(pve.type, 'session_mode');
  assert.equal(pve.mode, 'pve');

  const pvp = parseLogLine('2026-12-26 13:14:52.657|1.4.0.0.49581|Info|application|Session mode: PvpSeason');
  assert.equal(pvp.type, 'session_mode');
  assert.equal(pvp.mode, 'pvp');

  assert.equal(parseLogLine('2026-12-26 14:00:00.000|1.4.0.0|Debug|application|GC::IncrementalSweep'), null);
});
