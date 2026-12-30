const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const { parseLogLine } = require('./log-parser');

const DEFAULT_LOG_CANDIDATES = [
  'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Escape from Tarkov\\build\\Logs',
  'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Escape from Tarkov\\Logs',
  'C:\\Battlestate Games\\EFT\\Logs',
  'C:\\Battlestate Games\\Escape from Tarkov\\Logs',
  'C:\\BsgLauncher\\EFT\\Logs',
  'D:\\Battlestate Games\\EFT\\Logs',
  'D:\\Battlestate Games\\Escape from Tarkov\\Logs',
  'D:\\SteamLibrary\\steamapps\\common\\Escape from Tarkov\\build\\Logs',
  'E:\\Battlestate Games\\EFT\\Logs'
];

function detectTarkovLogsDir() {
  for (const candidate of DEFAULT_LOG_CANDIDATES) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
        return candidate;
      }
    } catch (_) {
      // Ignore inaccessible drives
    }
  }
  return '';
}

function findLatestApplicationLog(logsDir) {
  if (!logsDir || !fs.existsSync(logsDir)) return null;

  const entries = fs.readdirSync(logsDir, { withFileTypes: true });

  // Case 1: User pointed directly to a specific log_YYYY... session folder
  const directLogs = entries
    .filter((e) => e.isFile() && /application_\d+\.log$/i.test(e.name))
    .map((e) => {
      const fullPath = path.join(logsDir, e.name);
      return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  if (directLogs.length > 0) {
    return directLogs[0].fullPath;
  }

  // Case 2: Standard Tarkov Logs root containing log_YYYY.MM.DD_... session folders
  const sessionDirs = entries
    .filter((e) => e.isDirectory() && e.name.toLowerCase().startsWith('log_'))
    .map((e) => {
      const fullPath = path.join(logsDir, e.name);
      return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const dir of sessionDirs.slice(0, 4)) {
    try {
      const files = fs
        .readdirSync(dir.fullPath, { withFileTypes: true })
        .filter((e) => e.isFile() && /application_\d+\.log$/i.test(e.name))
        .map((e) => {
          const fullPath = path.join(dir.fullPath, e.name);
          return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);

      if (files.length > 0) {
        return files[0].fullPath;
      }
    } catch (_) {
      // Skip unreadable directory
    }
  }

  return null;
}

class TarkovLogWatcher extends EventEmitter {
  constructor() {
    super();
    this.logsDir = null;
    this.activeFile = null;
    this.fileOffset = 0;
    this.partialLine = '';
    this.pollTimer = null;
    this.lastMapSignalAt = 0;
    this.raidState = {
      phase: 'menu', // 'menu' | 'loading' | 'in_raid'
      sessionMode: null, // 'pve' | 'pvp' | null
      mapId: null,
      rawLocation: null,
      raidMode: null,
      startedAtMs: null,
      updatedAt: null
    };
    this.status = {
      active: false,
      logsDir: null,
      activeFile: null,
      exists: false,
      error: null
    };
  }

  start(logsDir) {
    this.stop();
    this.logsDir = logsDir || '';

    if (!this.logsDir) {
      this.status = {
        active: false,
        logsDir: '',
        activeFile: null,
        exists: false,
        error: null
      };
      this.emit('status', this.getStatus());
      return this.getStatus();
    }

    if (!fs.existsSync(this.logsDir)) {
      this.status = {
        active: false,
        logsDir: this.logsDir,
        activeFile: null,
        exists: false,
        error: `Logs folder not found: ${this.logsDir}`
      };
      this.emit('status', this.getStatus());
      return this.getStatus();
    }

    try {
      if (!fs.statSync(this.logsDir).isDirectory()) {
        this.status = {
          active: false,
          logsDir: this.logsDir,
          activeFile: null,
          exists: false,
          error: `Path is not a directory: ${this.logsDir}`
        };
        this.emit('status', this.getStatus());
        return this.getStatus();
      }
    } catch (err) {
      this.status = {
        active: false,
        logsDir: this.logsDir,
        activeFile: null,
        exists: false,
        error: err.message
      };
      this.emit('status', this.getStatus());
      return this.getStatus();
    }

    this.status = {
      active: true,
      logsDir: this.logsDir,
      activeFile: null,
      exists: true,
      error: null
    };

    // Initial scan to seed raid state from the latest application log without triggering a trail reset
    this._checkLatestFile(true);
    this.emit('status', this.getStatus());

    this.pollTimer = setInterval(() => {
      this._checkLatestFile(false);
    }, 1000);

    return this.getStatus();
  }

  stop() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.activeFile = null;
    this.fileOffset = 0;
    this.partialLine = '';
    this.status.active = false;
  }

  getStatus() {
    return {
      ...this.status,
      raidState: { ...this.raidState }
    };
  }

  _checkLatestFile(isInitialSeed) {
    if (!this.logsDir) return;
    try {
      const latest = findLatestApplicationLog(this.logsDir);
      if (!latest) return;

      if (latest !== this.activeFile) {
        this.activeFile = latest;
        this.status.activeFile = path.basename(latest);
        this.partialLine = '';

        const stat = fs.statSync(latest);
        if (isInitialSeed) {
          // Read entire latest log (or last 128 KB) to determine current raid state cleanly
          const start = Math.max(0, stat.size - 131072);
          this._readRange(latest, start, stat.size, true);
          this.fileOffset = stat.size;
        } else {
          // New game session log appeared while running: parse from start
          this.fileOffset = 0;
          this._readRange(latest, 0, stat.size, false);
          this.fileOffset = stat.size;
        }
        this.emit('status', this.getStatus());
        return;
      }

      const stat = fs.statSync(latest);
      if (stat.size < this.fileOffset) {
        this.fileOffset = 0;
        this.partialLine = '';
      }
      if (stat.size > this.fileOffset) {
        this._readRange(latest, this.fileOffset, stat.size, false);
        this.fileOffset = stat.size;
      }
    } catch (err) {
      this.status.error = err.message;
      this.emit('status', this.getStatus());
    }
  }

  _readRange(filePath, start, end, isSeed) {
    const length = end - start;
    if (length <= 0) return;

    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(length);
      fs.readSync(fd, buf, 0, length, start);
      const chunk = this.partialLine + buf.toString('utf8');
      const lines = chunk.split(/\r?\n/);
      this.partialLine = lines.pop() || '';

      for (const line of lines) {
        const event = parseLogLine(line);
        if (event) {
          this._applyEvent(event, isSeed);
        }
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  _applyEvent(event, isSeed) {
    if (event.type === 'map_loading') {
      const now = Date.now();
      // scene_preset fires first, then network_game_create fires ~60s later for the same raid;
      // treat a second event for the same map while already loading as an update (not a new raid).
      const isDuplicateLoad =
        this.raidState.phase === 'loading' &&
        this.raidState.mapId === event.mapId &&
        now - this.lastMapSignalAt < 180000;

      this.lastMapSignalAt = now;
      this.raidState = {
        ...this.raidState,
        phase: 'loading',
        mapId: event.mapId,
        rawLocation: event.rawLocation,
        raidMode: event.raidMode || this.raidState.raidMode,
        startedAtMs: null,
        updatedAt: event.timestamp
      };

      if (!isSeed) {
        this.emit('raid_event', {
          ...event,
          raidState: { ...this.raidState },
          isNewRaid: !isDuplicateLoad
        });
        this.emit('status', this.getStatus());
      }
    } else if (event.type === 'raid_started') {
      const parsedTs = Date.parse(String(event.timestamp || '').replace(' ', 'T'));
      this.raidState = {
        ...this.raidState,
        phase: 'in_raid',
        startedAtMs: Number.isFinite(parsedTs) ? parsedTs : Date.now(),
        updatedAt: event.timestamp
      };
      if (!isSeed) {
        this.emit('raid_event', {
          ...event,
          raidState: { ...this.raidState }
        });
        this.emit('status', this.getStatus());
      }
    } else if (event.type === 'raid_ended') {
      if (this.raidState.phase === 'in_raid' || this.raidState.phase === 'loading') {
        this.raidState = {
          ...this.raidState,
          phase: 'menu',
          startedAtMs: null,
          updatedAt: event.timestamp
        };
        if (!isSeed) {
          this.emit('raid_event', {
            ...event,
            raidState: { ...this.raidState }
          });
          this.emit('status', this.getStatus());
        }
      }
    } else if (event.type === 'session_mode') {
      this.raidState = {
        ...this.raidState,
        sessionMode: event.mode,
        updatedAt: event.timestamp
      };
      if (!isSeed) {
        this.emit('status', this.getStatus());
      }
    }
  }
}

module.exports = {
  DEFAULT_LOG_CANDIDATES,
  detectTarkovLogsDir,
  findLatestApplicationLog,
  TarkovLogWatcher
};
