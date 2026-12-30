(() => {
  const NUM = '([-+]?\\d+(?:\\.\\d+)?(?:[eE][-+]?\\d+)?)';
  const TARKOV_FILENAME_REGEX = new RegExp(
    `^(\\d{4}-\\d{2}-\\d{2})\\[(\\d{2}-\\d{2}(?:-\\d{2})?)\\]_\\s*${NUM},\\s*${NUM},\\s*${NUM}_\\s*${NUM},\\s*${NUM},\\s*${NUM},\\s*${NUM}(?:_.*)?\\.png$`,
    'i'
  );

  function quaternionToYaw(qx, qy, qz, qw) {
    const length = Math.hypot(qx, qy, qz, qw);
    if (!Number.isFinite(length) || length === 0) return 0;
    const x = qx / length;
    const y = qy / length;
    const z = qz / length;
    const w = qw / length;
    const fx = 2 * (x * z + w * y);
    const fz = 1 - 2 * (x * x + y * y);
    const yawDeg = ((Math.atan2(fx, fz) * 180) / Math.PI + 360) % 360;
    const rounded = Number(yawDeg.toFixed(2));
    return rounded >= 360 ? 0 : rounded;
  }

  function quaternionToPitch(qx, qy, qz, qw) {
    const length = Math.hypot(qx, qy, qz, qw);
    if (!Number.isFinite(length) || length === 0) return 0;
    const x = qx / length;
    const y = qy / length;
    const z = qz / length;
    const w = qw / length;
    const fy = Math.max(-1, Math.min(1, 2 * (y * z - w * x)));
    return Number(((Math.asin(fy) * 180) / Math.PI).toFixed(2));
  }

  function yawToCardinal(yaw) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round((((yaw % 360) + 360) % 360) / 45) % 8;
    return dirs[idx];
  }

  function parseScreenshotFilename(filename) {
    if (!filename || typeof filename !== 'string') return null;
    const match = TARKOV_FILENAME_REGEX.exec(filename);
    if (!match) return null;

    const date = match[1];
    const time = match[2];
    const x = Number(match[3]);
    const y = Number(match[4]);
    const z = Number(match[5]);
    const qx = Number(match[6]);
    const qy = Number(match[7]);
    const qz = Number(match[8]);
    const qw = Number(match[9]);

    if (![x, y, z, qx, qy, qz, qw].every(Number.isFinite)) return null;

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

  // Tiny IndexedDB store so Chromium remembers the user's selected folder handle
  const DB_NAME = 'eft-radar-handles';
  const STORE_NAME = 'handles';
  const HANDLE_KEY = 'screenshots-dir';
  const LOGS_HANDLE_KEY = 'logs-dir';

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

  const LOG_TS_RE = /^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?)/;
  const SCENE_PRESET_RE = /scene preset path:maps\/([a-z0-9_-]+?)(?:_start)?_preset\.bundle/i;
  const LOCATION_RE = /\bLocation:\s*([a-z0-9_-]+)/i;
  const RAID_MODE_RE = /\bRaidMode:\s*([a-z0-9_-]+)/i;
  const GAME_STARTED_RE = /\|application\|GameStarted:/i;
  const RAID_ENDED_RE = /\|application\|(?:BEClient exit\b|GameStopped\b)/i;
  const SESSION_MODE_RE = /\|application\|Session mode:\s*([a-z0-9_-]+)/i;

  function mapInternalNameToId(rawName) {
    if (!rawName || typeof rawName !== 'string') return null;
    const cleaned = rawName.trim().toLowerCase().replace(/_preset\.bundle$/i, '').replace(/_start$/i, '');
    if (LOCATION_TO_MAP_ID[cleaned]) return LOCATION_TO_MAP_ID[cleaned];
    for (const [key, mapId] of Object.entries(LOCATION_TO_MAP_ID)) {
      if (cleaned.startsWith(key)) return mapId;
    }
    return null;
  }

  function parseLogLine(line) {
    if (!line || typeof line !== 'string') return null;
    const tsMatch = LOG_TS_RE.exec(line);
    const timestamp = tsMatch ? tsMatch[1] : new Date().toISOString();

    const presetMatch = SCENE_PRESET_RE.exec(line);
    if (presetMatch) {
      const mapId = mapInternalNameToId(presetMatch[1]);
      if (mapId) return { type: 'map_loading', mapId, rawLocation: presetMatch[1], source: 'scene_preset', timestamp };
    }

    if (line.includes('TRACE-NetworkGameCreate') || line.includes('Location:')) {
      const locMatch = LOCATION_RE.exec(line);
      if (locMatch) {
        const mapId = mapInternalNameToId(locMatch[1]);
        if (mapId) {
          const modeMatch = RAID_MODE_RE.exec(line);
          return {
            type: 'map_loading',
            mapId,
            rawLocation: locMatch[1],
            raidMode: modeMatch ? modeMatch[1] : undefined,
            source: 'network_game_create',
            timestamp
          };
        }
      }
    }

    if (GAME_STARTED_RE.test(line)) return { type: 'raid_started', timestamp };
    if (RAID_ENDED_RE.test(line)) return { type: 'raid_ended', timestamp };
    const sessionMatch = SESSION_MODE_RE.exec(line);
    if (sessionMatch) {
      return {
        type: 'session_mode',
        mode: sessionMatch[1].toLowerCase().includes('pve') ? 'pve' : 'pvp',
        timestamp
      };
    }
    return null;
  }

  function openHandleDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDirectoryHandle(handle, key = HANDLE_KEY) {
    try {
      const db = await openHandleDb();
      if (!db) return;
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(handle, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      // Ignore storage failures in private windows
    }
  }

  async function loadDirectoryHandle(key = HANDLE_KEY) {
    try {
      const db = await openHandleDb();
      if (!db) return null;
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  class BrowserFolderWatcher {
    constructor(callbacks = {}) {
      this.onPosition = callbacks.onPosition || (() => {});
      this.onIgnored = callbacks.onIgnored || (() => {});
      this.onStatus = callbacks.onStatus || (() => {});
      this.dirHandle = null;
      this.savedHandle = null;
      this.knownFiles = new Set();
      this.pollTimer = null;
      this.scanning = false;
      this.autoDelete = false;
      this.canDelete = false;
      this.status = {
        active: false,
        watchPath: '',
        exists: false,
        error: null,
        processedCount: 0,
        ignoredCount: 0,
        deletedCount: 0
      };
    }

    static isSupported() {
      return typeof window.showDirectoryPicker === 'function';
    }

    async initSavedHandle() {
      this.savedHandle = await loadDirectoryHandle();
      return this.savedHandle;
    }

    setAutoDelete(enabled) {
      this.autoDelete = Boolean(enabled);
    }

    async pickFolder() {
      if (!BrowserFolderWatcher.isSupported()) {
        throw new Error('Your browser does not support folder access. Please use Chrome, Edge, or Brave.');
      }

      let handle;
      let canDelete = false;
      try {
        handle = await window.showDirectoryPicker({
          id: 'tarkov-screenshots',
          mode: 'readwrite',
          startIn: 'documents'
        });
        canDelete = true;
      } catch (err) {
        if (err && err.name === 'AbortError') return null;
        // Fallback to read-only if user or browser restricts write
        handle = await window.showDirectoryPicker({
          id: 'tarkov-screenshots',
          mode: 'read',
          startIn: 'documents'
        });
      }

      await this._activateHandle(handle, canDelete);
      return handle;
    }

    async reconnectSavedFolder() {
      const handle = this.savedHandle || (await loadDirectoryHandle());
      if (!handle) return null;

      let perm = await handle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        perm = await handle.requestPermission({ mode: 'readwrite' });
      }
      let canDelete = perm === 'granted';

      if (!canDelete) {
        let readPerm = await handle.queryPermission({ mode: 'read' });
        if (readPerm !== 'granted') {
          readPerm = await handle.requestPermission({ mode: 'read' });
        }
        if (readPerm !== 'granted') {
          throw new Error('Folder permission was not granted.');
        }
      }

      await this._activateHandle(handle, canDelete);
      return handle;
    }

    async _activateHandle(handle, canDelete) {
      this.stop();
      this.dirHandle = handle;
      this.savedHandle = handle;
      this.canDelete = canDelete;
      this.knownFiles.clear();
      await saveDirectoryHandle(handle);

      // Seed existing files so we don't replay an entire screenshot archive,
      // while loading the single newest coordinate screenshot for convenience.
      let latestParsed = null;
      let latestTime = -1;

      for await (const [name, entry] of handle.entries()) {
        if (entry.kind !== 'file' || !name.toLowerCase().endsWith('.png')) continue;
        this.knownFiles.add(name);
        const parsed = parseScreenshotFilename(name);
        if (parsed) {
          try {
            const file = await entry.getFile();
            if (file.lastModified > latestTime) {
              latestTime = file.lastModified;
              latestParsed = parsed;
            }
          } catch (_) {
            if (!latestParsed) latestParsed = parsed;
          }
        }
      }

      this.status = {
        ...this.status,
        active: true,
        watchPath: `${handle.name} (Browser Folder Access)`,
        exists: true,
        error: null
      };
      this.onStatus(this.getStatus());

      if (latestParsed) {
        this.onPosition({ ...latestParsed, deleted: false, seeded: true });
      }

      this.pollTimer = setInterval(() => this._poll(), 550);
    }

    async _poll() {
      if (!this.dirHandle || this.scanning) return;
      this.scanning = true;
      try {
        const newlyAdded = [];
        for await (const [name, entry] of this.dirHandle.entries()) {
          if (entry.kind !== 'file' || !name.toLowerCase().endsWith('.png')) continue;
          if (!this.knownFiles.has(name)) {
            this.knownFiles.add(name);
            newlyAdded.push({ name, entry });
          }
        }

        for (const item of newlyAdded) {
          const parsed = parseScreenshotFilename(item.name);
          if (!parsed) {
            this.status.ignoredCount += 1;
            this.onIgnored({
              filename: item.name,
              reason: 'No Tarkov coordinates found in filename (e.g. menu screenshot)',
              timestamp: new Date().toISOString()
            });
            this.onStatus(this.getStatus());
            continue;
          }

          this.status.processedCount += 1;
          let deleted = false;
          let deleteError = null;

          if (this.autoDelete && this.canDelete) {
            try {
              await this.dirHandle.removeEntry(item.name);
              deleted = true;
              this.status.deletedCount += 1;
            } catch (err) {
              deleteError = err.message;
            }
          }

          this.onPosition({ ...parsed, deleted, deleteError });
          this.onStatus(this.getStatus());
        }
      } catch (err) {
        this.status = {
          ...this.status,
          active: false,
          error: err.message || 'Lost access to folder. Please re-select it.'
        };
        this.onStatus(this.getStatus());
        this.stop();
      } finally {
        this.scanning = false;
      }
    }

    stop() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      this.status.active = false;
    }

    getStatus() {
      return { ...this.status, autoDelete: this.autoDelete, canDelete: this.canDelete };
    }
  }

  class BrowserLogWatcher {
    constructor(callbacks = {}) {
      this.onRaidEvent = callbacks.onRaidEvent || (() => {});
      this.onStatus = callbacks.onStatus || (() => {});
      this.dirHandle = null;
      this.savedHandle = null;
      this.activeFileName = null;
      this.fileOffset = 0;
      this.partialLine = '';
      this.pollTimer = null;
      this.scanning = false;
      this.lastMapSignalAt = 0;
      this.raidState = {
        phase: 'menu',
        sessionMode: null,
        mapId: null,
        rawLocation: null,
        raidMode: null,
        startedAtMs: null,
        updatedAt: null
      };
      this.status = {
        active: false,
        logsDir: '',
        activeFile: null,
        exists: false,
        error: null
      };
    }

    static isSupported() {
      return typeof window.showDirectoryPicker === 'function';
    }

    async initSavedHandle() {
      this.savedHandle = await loadDirectoryHandle(LOGS_HANDLE_KEY);
      return this.savedHandle;
    }

    async pickFolder() {
      if (!BrowserLogWatcher.isSupported()) {
        throw new Error('Your browser does not support folder access. Please use Chrome, Edge, or Brave.');
      }
      let handle;
      try {
        handle = await window.showDirectoryPicker({
          id: 'tarkov-logs',
          mode: 'read'
        });
      } catch (err) {
        if (err && err.name === 'AbortError') return null;
        throw err;
      }
      await this._activateHandle(handle);
      return handle;
    }

    async reconnectSavedFolder() {
      const handle = this.savedHandle || (await loadDirectoryHandle(LOGS_HANDLE_KEY));
      if (!handle) return null;
      let perm = await handle.queryPermission({ mode: 'read' });
      if (perm !== 'granted') {
        perm = await handle.requestPermission({ mode: 'read' });
      }
      if (perm !== 'granted') throw new Error('Logs folder permission was not granted.');
      await this._activateHandle(handle);
      return handle;
    }

    async _activateHandle(handle) {
      this.stop();
      this.dirHandle = handle;
      this.savedHandle = handle;
      await saveDirectoryHandle(handle, LOGS_HANDLE_KEY);

      this.status = {
        active: true,
        logsDir: `${handle.name} (Browser Logs)`,
        activeFile: null,
        exists: true,
        error: null
      };
      await this._poll(true);
      this.onStatus(this.getStatus());
      this.pollTimer = setInterval(() => this._poll(false), 1200);
    }

    async _findLatestAppLog() {
      if (!this.dirHandle) return null;
      let directBest = null;
      const sessionDirs = [];

      for await (const [name, entry] of this.dirHandle.entries()) {
        if (entry.kind === 'file' && /application_\d+\.log$/i.test(name)) {
          const file = await entry.getFile();
          if (!directBest || file.lastModified > directBest.lastModified) {
            directBest = { name, file, lastModified: file.lastModified };
          }
        } else if (entry.kind === 'directory' && name.toLowerCase().startsWith('log_')) {
          sessionDirs.push({ name, handle: entry });
        }
      }

      if (directBest) return directBest;

      // Sort log_YYYY.MM.DD_... lexicographically descending (newest session first)
      sessionDirs.sort((a, b) => b.name.localeCompare(a.name));
      for (const dir of sessionDirs.slice(0, 3)) {
        let best = null;
        for await (const [name, entry] of dir.handle.entries()) {
          if (entry.kind === 'file' && /application_\d+\.log$/i.test(name)) {
            const file = await entry.getFile();
            if (!best || file.lastModified > best.lastModified) {
              best = { name: `${dir.name}/${name}`, file, lastModified: file.lastModified };
            }
          }
        }
        if (best) return best;
      }

      return null;
    }

    async _poll(isSeed) {
      if (!this.dirHandle || this.scanning) return;
      this.scanning = true;
      try {
        const latest = await this._findLatestAppLog();
        if (!latest) return;

        if (latest.name !== this.activeFileName) {
          this.activeFileName = latest.name;
          this.status.activeFile = latest.name.split('/').pop();
          this.partialLine = '';
          const start = isSeed ? Math.max(0, latest.file.size - 131072) : 0;
          await this._readSlice(latest.file, start, latest.file.size, isSeed);
          this.fileOffset = latest.file.size;
          this.onStatus(this.getStatus());
          return;
        }

        if (latest.file.size < this.fileOffset) {
          this.fileOffset = 0;
          this.partialLine = '';
        }
        if (latest.file.size > this.fileOffset) {
          await this._readSlice(latest.file, this.fileOffset, latest.file.size, false);
          this.fileOffset = latest.file.size;
        }
      } catch (err) {
        this.status.active = false;
        this.status.error = err.message || 'Lost access to Logs folder.';
        this.onStatus(this.getStatus());
        this.stop();
      } finally {
        this.scanning = false;
      }
    }

    async _readSlice(file, start, end, isSeed) {
      if (end <= start) return;
      const text = await file.slice(start, end).text();
      const chunk = this.partialLine + text;
      const lines = chunk.split(/\r?\n/);
      this.partialLine = lines.pop() || '';
      for (const line of lines) {
        const ev = parseLogLine(line);
        if (ev) this._applyEvent(ev, isSeed);
      }
    }

    _applyEvent(event, isSeed) {
      if (event.type === 'map_loading') {
        const now = Date.now();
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
          this.onRaidEvent({ ...event, raidState: { ...this.raidState }, isNewRaid: !isDuplicateLoad });
          this.onStatus(this.getStatus());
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
          this.onRaidEvent({ ...event, raidState: { ...this.raidState } });
          this.onStatus(this.getStatus());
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
            this.onRaidEvent({ ...event, raidState: { ...this.raidState } });
            this.onStatus(this.getStatus());
          }
        }
      } else if (event.type === 'session_mode') {
        this.raidState = { ...this.raidState, sessionMode: event.mode, updatedAt: event.timestamp };
        if (!isSeed) this.onStatus(this.getStatus());
      }
    }

    stop() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      this.status.active = false;
    }

    getStatus() {
      return { ...this.status, raidState: { ...this.raidState } };
    }
  }

  window.EftParser = {
    parseScreenshotFilename,
    quaternionToYaw,
    quaternionToPitch,
    yawToCardinal
  };
  window.EftLogParser = {
    mapInternalNameToId,
    parseLogLine
  };
  window.BrowserFolderWatcher = BrowserFolderWatcher;
  window.BrowserLogWatcher = BrowserLogWatcher;
})();
