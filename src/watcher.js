const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const chokidar = require('chokidar');
const { parseScreenshotFilename } = require('./parser');

class ScreenshotWatcher extends EventEmitter {
  constructor() {
    super();
    this.watcher = null;
    this.watchPath = null;
    this.autoDelete = false;
    this.status = {
      active: false,
      watchPath: null,
      exists: false,
      error: null,
      processedCount: 0,
      ignoredCount: 0,
      deletedCount: 0
    };
  }

  setAutoDelete(enabled) {
    this.autoDelete = Boolean(enabled);
  }

  async start(targetPath, options = {}) {
    await this.stop();

    this.watchPath = targetPath;
    const ensureDefaultDir = Boolean(options.createIfMissing);

    if (!fs.existsSync(targetPath)) {
      if (ensureDefaultDir) {
        fs.mkdirSync(targetPath, { recursive: true });
      } else {
        this.status = {
          ...this.status,
          active: false,
          watchPath: targetPath,
          exists: false,
          error: `Folder not found: ${targetPath}`
        };
        this.emit('status', this.getStatus());
        return this.getStatus();
      }
    }

    try {
      const stat = fs.statSync(targetPath);
      if (!stat.isDirectory()) {
        this.status = {
          ...this.status,
          active: false,
          watchPath: targetPath,
          exists: false,
          error: `Path is not a directory: ${targetPath}`
        };
        this.emit('status', this.getStatus());
        return this.getStatus();
      }
    } catch (err) {
      this.status = {
        ...this.status,
        active: false,
        watchPath: targetPath,
        exists: false,
        error: err.message
      };
      this.emit('status', this.getStatus());
      return this.getStatus();
    }

    this.watcher = chokidar.watch(targetPath, {
      ignoreInitial: true,
      depth: 0,
      persistent: true,
      awaitWriteFinish: {
        stabilityThreshold: 120,
        pollInterval: 40
      }
    });

    this.watcher.on('add', (filePath) => {
      this._handleFileAdded(filePath);
    });

    this.watcher.on('error', (err) => {
      this.status = {
        ...this.status,
        active: false,
        error: err.message
      };
      this.emit('status', this.getStatus());
    });

    this.status = {
      ...this.status,
      active: true,
      watchPath: targetPath,
      exists: true,
      error: null
    };
    this.emit('status', this.getStatus());
    return this.getStatus();
  }

  async stop() {
    if (this.watcher) {
      try {
        await this.watcher.close();
      } catch (_) {
        // Ignore close errors
      }
      this.watcher = null;
    }
    this.status = {
      ...this.status,
      active: false
    };
  }

  getStatus() {
    return { ...this.status, autoDelete: this.autoDelete };
  }

  _handleFileAdded(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.png') {
      return;
    }

    const filename = path.basename(filePath);
    const parsed = parseScreenshotFilename(filename);

    if (!parsed) {
      this.status.ignoredCount += 1;
      this.emit('ignored', {
        filename,
        reason: 'No Tarkov coordinates found in filename (e.g. menu screenshot)',
        timestamp: new Date().toISOString()
      });
      this.emit('status', this.getStatus());
      return;
    }

    this.status.processedCount += 1;
    let deleted = false;
    let deleteError = null;

    if (this.autoDelete) {
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          deleted = true;
          this.status.deletedCount += 1;
        }
      } catch (err) {
        deleteError = err.message;
      }
    }

    this.emit('position', {
      ...parsed,
      filePath,
      deleted,
      deleteError
    });
    this.emit('status', this.getStatus());
  }
}

module.exports = { ScreenshotWatcher };
