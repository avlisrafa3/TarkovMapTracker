const LOCATION_TO_MAP_ID = {
  bigmap: 'customs',
  customs: 'customs',
  shoreline: 'shoreline',
  woods: 'woods',
  interchange: 'interchange',
  shopping_mall: 'interchange',
  rezervbase: 'reserve',
  rezerv_base: 'reserve',
  reserve: 'reserve',
  factory4_day: 'factory',
  factory4_night: 'factory',
  factory_day: 'factory',
  factory_night: 'factory',
  factory: 'factory',
  lighthouse: 'lighthouse',
  tarkovstreets: 'streets-of-tarkov',
  streets: 'streets-of-tarkov',
  city: 'streets-of-tarkov',
  sandbox: 'ground-zero',
  sandbox_high: 'ground-zero',
  sandbox_start: 'ground-zero',
  groundzero: 'ground-zero',
  laboratory: 'the-lab',
  labs: 'the-lab',
  terminal: 'terminal'
};

const TIMESTAMP_RE = /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?)/;
const SCENE_PRESET_RE = /scene preset path:maps\/([a-z0-9_-]+?)(?:_start)?_preset\.bundle/i;
const LOCATION_RE = /\bLocation:\s*([a-z0-9_-]+)/i;
const RAID_MODE_RE = /\bRaidMode:\s*([a-z0-9_-]+)/i;
const GAME_STARTED_RE = /\|application\|GameStarted:/i;
const RAID_ENDED_RE = /\|application\|(?:BEClient exit\b|GameStopped\b)/i;
const SESSION_MODE_RE = /\|application\|Session mode:\s*([a-z0-9_-]+)/i;

/**
 * Normalize an Escape from Tarkov internal location or scene preset name into our catalog map ID.
 */
function mapInternalNameToId(rawName) {
  if (!rawName || typeof rawName !== 'string') return null;
  const cleaned = rawName
    .trim()
    .toLowerCase()
    .replace(/_preset\.bundle$/i, '')
    .replace(/_start$/i, '');

  if (LOCATION_TO_MAP_ID[cleaned]) {
    return LOCATION_TO_MAP_ID[cleaned];
  }

  // Fallback prefix/substring matching for future variants (e.g. sandbox_high_preset)
  for (const [key, mapId] of Object.entries(LOCATION_TO_MAP_ID)) {
    if (cleaned.startsWith(key)) {
      return mapId;
    }
  }
  return null;
}

/**
 * Parse a single Escape from Tarkov application_*.log line into a raid lifecycle event.
 */
function parseLogLine(line) {
  if (!line || typeof line !== 'string') return null;

  const tsMatch = TIMESTAMP_RE.exec(line);
  const timestamp = tsMatch ? tsMatch[1] : new Date().toISOString();

  // 1. Online/Offline map scene preset load (fires immediately on map load)
  const presetMatch = SCENE_PRESET_RE.exec(line);
  if (presetMatch) {
    const rawLocation = presetMatch[1];
    const mapId = mapInternalNameToId(rawLocation);
    if (mapId) {
      return {
        type: 'map_loading',
        mapId,
        rawLocation,
        source: 'scene_preset',
        timestamp
      };
    }
  }

  // 2. NetworkGameCreate profileStatus with explicit Location & RaidMode
  if (line.includes('TRACE-NetworkGameCreate') || line.includes('Location:')) {
    const locMatch = LOCATION_RE.exec(line);
    if (locMatch) {
      const rawLocation = locMatch[1];
      const mapId = mapInternalNameToId(rawLocation);
      if (mapId) {
        const modeMatch = RAID_MODE_RE.exec(line);
        return {
          type: 'map_loading',
          mapId,
          rawLocation,
          raidMode: modeMatch ? modeMatch[1] : undefined,
          source: 'network_game_create',
          timestamp
        };
      }
    }
  }

  // 3. Raid spawned / started
  if (GAME_STARTED_RE.test(line)) {
    return {
      type: 'raid_started',
      timestamp
    };
  }

  // 4. Raid ended / returned to menu
  if (RAID_ENDED_RE.test(line)) {
    return {
      type: 'raid_ended',
      timestamp
    };
  }

  // 5. Session mode (PvE vs PvP)
  const sessionMatch = SESSION_MODE_RE.exec(line);
  if (sessionMatch) {
    const raw = sessionMatch[1].toLowerCase();
    return {
      type: 'session_mode',
      mode: raw.includes('pve') ? 'pve' : 'pvp',
      rawMode: sessionMatch[1],
      timestamp
    };
  }

  return null;
}

module.exports = {
  LOCATION_TO_MAP_ID,
  mapInternalNameToId,
  parseLogLine
};
