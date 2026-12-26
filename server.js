const fs = require('fs');
const http = require('http');
const path = require('path');
const express = require('express');
const { WebSocketServer } = require('ws');

const {
  ROOT_DIR,
  DEFAULT_TEST_DIR,
  DEFAULT_TARKOV_DIR,
  loadConfig,
  saveConfig,
  resolveWatchPath
} = require('./src/config');
const { loadMaps, getDefaultMapById } = require('./src/maps');
const { parseScreenshotFilename } = require('./src/parser');
const { ScreenshotWatcher } = require('./src/watcher');
const { TarkovLogWatcher, detectTarkovLogsDir } = require('./src/log-watcher');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const MAPS_DIR = path.join(PUBLIC_DIR, 'maps');
const LEAFLET_DIST_DIR = path.join(ROOT_DIR, 'node_modules', 'leaflet', 'dist');

const app = express();
app.use(express.json());

// Serve Leaflet locally so the app is 100% offline / local
app.use('/vendor/leaflet', express.static(LEAFLET_DIST_DIR));
app.use(express.static(PUBLIC_DIR));

let config = loadConfig();
const watcher = new ScreenshotWatcher();
watcher.setAutoDelete(config.autoDelete);
const logWatcher = new TarkovLogWatcher();

const state = {
  lastPosition: null,
  trail: [],
  recentEvents: []
};

const MAX_TRAIL_POINTS = 250;
const MAX_EVENTS = 60;

function pushEvent(event) {
  state.recentEvents.unshift(event);
  if (state.recentEvents.length > MAX_EVENTS) {
    state.recentEvents.length = MAX_EVENTS;
  }
}

function getClientPayload() {
  const maps = loadMaps(MAPS_DIR, config.mapOverrides);
  const resolvedWatchPath = resolveWatchPath(config.watchFolder);
  const resolvedLogsPath = config.logsFolder ? resolveWatchPath(config.logsFolder) : '';
  return {
    config: {
      watchFolder: config.watchFolder,
      resolvedWatchPath,
      logsFolder: config.logsFolder || '',
      resolvedLogsPath,
      autoDelete: config.autoDelete,
      autoSwitchMap: config.autoSwitchMap !== false,
      autoClearTrail: config.autoClearTrail !== false,
      activeMap: config.activeMap,
      presets: {
        testFolder: DEFAULT_TEST_DIR,
        tarkovDefault: DEFAULT_TARKOV_DIR,
        tarkovLogsDefault: detectTarkovLogsDir()
      }
    },
    watcher: watcher.getStatus(),
    logWatcher: logWatcher.getStatus(),
    maps,
    lastPosition: state.lastPosition,
    trail: state.trail,
    recentEvents: state.recentEvents
  };
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

function broadcast(message) {
  const data = JSON.stringify(message);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(data);
    }
  }
}

watcher.on('position', (entry) => {
  state.lastPosition = entry;
  state.trail.push({
    x: entry.position.x,
    y: entry.position.y,
    z: entry.position.z,
    yaw: entry.yaw,
    timestamp: entry.timestamp,
    filename: entry.filename
  });
  if (state.trail.length > MAX_TRAIL_POINTS) {
    state.trail.shift();
  }

  const logEvent = {
    type: 'position',
    filename: entry.filename,
    summary: `X:${entry.position.x.toFixed(1)} Y:${entry.position.y.toFixed(1)} Z:${entry.position.z.toFixed(1)} | ${entry.yaw.toFixed(1)}° ${entry.cardinal}`,
    deleted: entry.deleted,
    deleteError: entry.deleteError,
    timestamp: entry.parsedAt
  };
  pushEvent(logEvent);

  broadcast({ type: 'position', data: entry, event: logEvent });
});

watcher.on('ignored', (info) => {
  const logEvent = {
    type: 'ignored',
    filename: info.filename,
    summary: info.reason,
    timestamp: info.timestamp
  };
  pushEvent(logEvent);
  broadcast({ type: 'ignored', data: info, event: logEvent });
});

watcher.on('status', (status) => {
  broadcast({ type: 'watcher_status', data: status });
});

logWatcher.on('raid_event', (ev) => {
  const maps = loadMaps(MAPS_DIR, config.mapOverrides);
  let switchedMap = null;
  let clearedTrail = false;

  if (ev.type === 'map_loading' && ev.mapId) {
    const mapExists = maps.some((m) => m.id === ev.mapId);
    if (mapExists && config.autoSwitchMap !== false && config.activeMap !== ev.mapId) {
      config.activeMap = ev.mapId;
      switchedMap = ev.mapId;
      saveConfig(config);
    }
    if (ev.isNewRaid && config.autoClearTrail !== false && state.trail.length > 0) {
      state.trail = [];
      clearedTrail = true;
    }

    const matchedMap = maps.find((m) => m.id === ev.mapId);
    const mapLabel = matchedMap ? matchedMap.name : ev.mapId;
    const modeTag = ev.raidMode ? ` (${ev.raidMode})` : '';
    const logEvent = {
      type: 'raid',
      filename: `LOG // Loading ${mapLabel}${modeTag}`,
      summary: `${switchedMap ? 'Auto-switched map' : 'Map detected'}${clearedTrail ? ' · Cleared old trail' : ''}`,
      timestamp: new Date().toISOString()
    };
    pushEvent(logEvent);
    broadcast({
      type: 'raid_event',
      data: ev,
      switchedMap,
      clearedTrail,
      logWatcher: logWatcher.getStatus(),
      event: logEvent
    });
  } else if (ev.type === 'raid_started') {
    const logEvent = {
      type: 'raid',
      filename: 'LOG // Raid Started',
      summary: `Deployed${ev.raidState?.mapId ? ` on ${ev.raidState.mapId}` : ''} · Tap Screenshot key to ping position`,
      timestamp: new Date().toISOString()
    };
    pushEvent(logEvent);
    broadcast({ type: 'raid_event', data: ev, logWatcher: logWatcher.getStatus(), event: logEvent });
  } else if (ev.type === 'raid_ended') {
    const logEvent = {
      type: 'raid',
      filename: 'LOG // Raid Ended',
      summary: 'Returned to main menu',
      timestamp: new Date().toISOString()
    };
    pushEvent(logEvent);
    broadcast({ type: 'raid_event', data: ev, logWatcher: logWatcher.getStatus(), event: logEvent });
  }
});

logWatcher.on('status', (status) => {
  broadcast({ type: 'log_watcher_status', data: status });
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'init', data: getClientPayload() }));
});

// REST API
app.get('/api/state', (_req, res) => {
  res.json(getClientPayload());
});

app.post('/api/config', async (req, res) => {
  const {
    watchFolder,
    logsFolder,
    autoDelete,
    autoSwitchMap,
    autoClearTrail,
    activeMap,
    createIfMissing
  } = req.body || {};
  let shouldRestartWatcher = false;
  let shouldRestartLogWatcher = false;

  if (typeof watchFolder === 'string' && watchFolder.trim().length > 0) {
    const trimmed = watchFolder.trim();
    if (trimmed !== config.watchFolder || !watcher.getStatus().active) {
      config.watchFolder = trimmed;
      shouldRestartWatcher = true;
    }
  }

  if (typeof logsFolder === 'string') {
    const trimmedLogs = logsFolder.trim();
    if (trimmedLogs !== (config.logsFolder || '') || !logWatcher.getStatus().active) {
      config.logsFolder = trimmedLogs;
      shouldRestartLogWatcher = true;
    }
  }

  if (typeof autoDelete === 'boolean') {
    config.autoDelete = autoDelete;
    watcher.setAutoDelete(autoDelete);
  }

  if (typeof autoSwitchMap === 'boolean') {
    config.autoSwitchMap = autoSwitchMap;
  }

  if (typeof autoClearTrail === 'boolean') {
    config.autoClearTrail = autoClearTrail;
  }

  if (typeof activeMap === 'string' && activeMap.trim().length > 0) {
    config.activeMap = activeMap.trim();
  }

  saveConfig(config);

  if (shouldRestartWatcher) {
    const resolved = resolveWatchPath(config.watchFolder);
    const isDefaultTest =
      path.resolve(ROOT_DIR, DEFAULT_TEST_DIR).toLowerCase() === resolved.toLowerCase();
    await watcher.start(resolved, {
      createIfMissing: Boolean(createIfMissing) || isDefaultTest
    });
  }

  if (shouldRestartLogWatcher) {
    const resolvedLogs = config.logsFolder ? resolveWatchPath(config.logsFolder) : '';
    logWatcher.start(resolvedLogs);
  }

  const payload = getClientPayload();
  broadcast({ type: 'config_updated', data: payload });
  res.json(payload);
});

app.post('/api/maps/:id/bounds', (req, res) => {
  const mapId = req.params.id;
  const { minX, maxX, minZ, maxZ, coordinateRotation, yawOffset, reset } = req.body || {};

  if (reset) {
    delete config.mapOverrides[mapId];
    saveConfig(config);
    const payload = getClientPayload();
    broadcast({ type: 'maps_updated', data: payload.maps });
    return res.json({
      map: payload.maps.find((m) => m.id === mapId) || getDefaultMapById(mapId),
      maps: payload.maps
    });
  }

  const parsedBounds = {
    minX: Number(minX),
    maxX: Number(maxX),
    minZ: Number(minZ),
    maxZ: Number(maxZ),
    coordinateRotation: coordinateRotation !== undefined ? Number(coordinateRotation) : 0,
    yawOffset: yawOffset !== undefined ? Number(yawOffset) : 0
  };

  if (
    !Number.isFinite(parsedBounds.minX) ||
    !Number.isFinite(parsedBounds.maxX) ||
    !Number.isFinite(parsedBounds.minZ) ||
    !Number.isFinite(parsedBounds.maxZ) ||
    !Number.isFinite(parsedBounds.coordinateRotation) ||
    !Number.isFinite(parsedBounds.yawOffset)
  ) {
    return res.status(400).json({ error: 'Bounds and rotation values must be valid finite numbers.' });
  }

  if (parsedBounds.minX === parsedBounds.maxX || parsedBounds.minZ === parsedBounds.maxZ) {
    return res.status(400).json({ error: 'minX/maxX and minZ/maxZ must not be equal.' });
  }

  config.mapOverrides[mapId] = parsedBounds;
  saveConfig(config);

  const payload = getClientPayload();
  broadcast({ type: 'maps_updated', data: payload.maps });
  return res.json({
    map: payload.maps.find((m) => m.id === mapId),
    maps: payload.maps
  });
});

app.post('/api/trail/clear', (_req, res) => {
  state.trail = [];
  broadcast({ type: 'trail_cleared' });
  res.json({ ok: true });
});

function seedLatestScreenshot(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return;
    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.toLowerCase().endsWith('.png'))
      .map((name) => {
        const fullPath = path.join(dirPath, name);
        const stat = fs.statSync(fullPath);
        return { name, fullPath, mtimeMs: stat.mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const file of files) {
      const parsed = parseScreenshotFilename(file.name);
      if (parsed) {
        state.lastPosition = { ...parsed, filePath: file.fullPath, deleted: false };
        state.trail = [
          {
            x: parsed.position.x,
            y: parsed.position.y,
            z: parsed.position.z,
            yaw: parsed.yaw,
            timestamp: parsed.timestamp,
            filename: parsed.filename
          }
        ];
        pushEvent({
          type: 'position',
          filename: parsed.filename,
          summary: `Loaded latest · X:${parsed.position.x.toFixed(1)} Y:${parsed.position.y.toFixed(1)} Z:${parsed.position.z.toFixed(1)} | ${parsed.yaw.toFixed(1)}° ${parsed.cardinal}`,
          deleted: false,
          timestamp: parsed.parsedAt
        });
        break;
      }
    }
  } catch (err) {
    console.warn('[server] Could not scan existing screenshots:', err.message);
  }
}

async function startServer() {
  const resolved = resolveWatchPath(config.watchFolder);
  const isDefaultTest =
    path.resolve(ROOT_DIR, DEFAULT_TEST_DIR).toLowerCase() === resolved.toLowerCase();

  seedLatestScreenshot(resolved);
  await watcher.start(resolved, { createIfMissing: isDefaultTest });

  // Auto-detect Tarkov Logs folder if not configured yet
  if (config.logsFolder === undefined || config.logsFolder === '') {
    const detected = detectTarkovLogsDir();
    if (detected) {
      config.logsFolder = detected;
      saveConfig(config);
    }
  }
  const resolvedLogs = config.logsFolder ? resolveWatchPath(config.logsFolder) : '';
  if (resolvedLogs) {
    logWatcher.start(resolvedLogs);
  }

  server.listen(PORT, HOST, () => {
    console.log(`[server] Tarkov Map Tracker listening on http://${HOST}:${PORT}`);
    console.log(`[watcher] Screenshots: ${resolved} (active=${watcher.getStatus().active})`);
    console.log(`[logs] Tarkov Logs: ${resolvedLogs || '(not configured)'} (active=${logWatcher.getStatus().active})`);
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
