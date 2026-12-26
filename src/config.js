const fs = require('fs');
const os = require('os');
const path = require('path');

const { detectTarkovLogsDir } = require('./log-watcher');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');
const DEFAULT_TEST_DIR = './test-screenshots';
const DEFAULT_TARKOV_DIR = path.join(
  os.homedir(),
  'Documents',
  'Escape from Tarkov',
  'Screenshots'
);

function getDefaultConfig() {
  return {
    watchFolder: DEFAULT_TEST_DIR,
    logsFolder: detectTarkovLogsDir(),
    autoDelete: false,
    autoSwitchMap: true,
    autoClearTrail: true,
    activeMap: 'customs',
    mapOverrides: {}
  };
}

function resolveWatchPath(folderPath) {
  if (!folderPath || !folderPath.trim()) {
    return path.resolve(ROOT_DIR, DEFAULT_TEST_DIR);
  }
  const trimmed = folderPath.trim();
  if (trimmed.startsWith('~')) {
    return path.resolve(os.homedir(), trimmed.slice(1).replace(/^[/\\]+/, ''));
  }
  if (path.isAbsolute(trimmed)) {
    return path.normalize(trimmed);
  }
  return path.resolve(ROOT_DIR, trimmed);
}

function loadConfig() {
  const defaults = getDefaultConfig();
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        mapOverrides: {
          ...(defaults.mapOverrides || {}),
          ...(parsed.mapOverrides || {})
        }
      };
    }
  } catch (err) {
    console.warn('[config] Failed to read config.json, using defaults:', err.message);
  }
  return defaults;
}

function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
  } catch (err) {
    console.error('[config] Failed to persist config.json:', err.message);
  }
}

module.exports = {
  ROOT_DIR,
  CONFIG_PATH,
  DEFAULT_TEST_DIR,
  DEFAULT_TARKOV_DIR,
  getDefaultConfig,
  resolveWatchPath,
  loadConfig,
  saveConfig
};
