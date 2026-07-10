const fs = require('fs').promises;
const path = require('path');
const { randomUUID } = require('crypto');
const SyncStorage = require('./SyncStorage');

class FileSyncStorage extends SyncStorage {
  constructor(baseDir) {
    super();
    this.baseDir = baseDir || path.resolve(process.cwd(), 'inventra_data');
    this.configPath = path.join(this.baseDir, 'config.json');
    this.cachePath = path.join(this.baseDir, 'cache.json');
    this.queuePath = path.join(this.baseDir, 'sync_queue.json');
    this._writeLock = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.baseDir, { recursive: true });
    await this._ensureFile(this.configPath, JSON.stringify({}));
    await this._ensureFile(this.cachePath, JSON.stringify({}));
    await this._ensureFile(this.queuePath, JSON.stringify([]));
  }

  async _ensureFile(filePath, defaultContent) {
    try {
      await fs.access(filePath);
    } catch (err) {
      await fs.writeFile(filePath, defaultContent, 'utf8');
    }
  }

  async readConfig() {
    const raw = await fs.readFile(this.configPath, 'utf8');
    return JSON.parse(raw || '{}');
  }

  async writeConfig(config) {
    await this._atomicWrite(this.configPath, JSON.stringify(config, null, 2));
  }

  async readCache() {
    const raw = await fs.readFile(this.cachePath, 'utf8');
    return JSON.parse(raw || '{}');
  }

  async writeCache(cache) {
    await this._atomicWrite(this.cachePath, JSON.stringify(cache, null, 2));
  }

  async listOperations(filter = {}) {
    const queue = await this._readQueue();
    if (!filter || Object.keys(filter).length === 0) return queue;
    return queue.filter((e) => {
      for (const k of Object.keys(filter)) {
        if (e[k] !== filter[k]) return false;
      }
      return true;
    });
  }

  async enqueueOperation(op) {
    if (!op) throw new Error('Operation is required');
    const entry = Object.assign({}, op);
    entry.id = entry.id || randomUUID();
    entry.idempotencyKey = entry.idempotencyKey || entry.idempotency_key || entry.idempotency || randomUUID();
    entry.createdAt = entry.createdAt || new Date().toISOString();
    entry.state = entry.state || 'PENDING';
    entry.attempts = entry.attempts != null ? entry.attempts : 0;

    await this._withLock(async () => {
      const queue = await this._readQueue();
      queue.push(entry);
      await fs.writeFile(this.queuePath, JSON.stringify(queue, null, 2), 'utf8');
    });

    return entry;
  }

  async peekNext() {
    const queue = await this._readQueue();
    return queue.find((e) => e.state === 'PENDING' || e.state === 'RETRY') || null;
  }

  async removeOperation(id) {
    await this._withLock(async () => {
      const queue = await this._readQueue();
      const idx = queue.findIndex((e) => e.id === id);
      if (idx >= 0) {
        queue.splice(idx, 1);
        await fs.writeFile(this.queuePath, JSON.stringify(queue, null, 2), 'utf8');
        return true;
      }
      return false;
    });
  }

  async updateOperation(id, patch = {}) {
    let result = null;
    await this._withLock(async () => {
      const queue = await this._readQueue();
      const idx = queue.findIndex((e) => e.id === id);
      if (idx >= 0) {
        queue[idx] = Object.assign({}, queue[idx], patch, { updatedAt: new Date().toISOString() });
        result = queue[idx];
        await fs.writeFile(this.queuePath, JSON.stringify(queue, null, 2), 'utf8');
      }
    });
    return result;
  }

  async _readQueue() {
    try {
      const raw = await fs.readFile(this.queuePath, 'utf8');
      return JSON.parse(raw || '[]');
    } catch (err) {
      return [];
    }
  }

  async _atomicWrite(filePath, content) {
    const tmp = `${filePath}.tmp`;
    await fs.writeFile(tmp, content, 'utf8');
    await fs.rename(tmp, filePath);
  }

  async _withLock(fn) {
    // Simple promise-queue lock to serialize writes
    this._writeLock = this._writeLock.then(() => fn());
    return this._writeLock;
  }
}

module.exports = FileSyncStorage;
