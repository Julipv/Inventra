const EventEmitter = require('events');
const http = require('http');
const https = require('https');
const url = require('url');

class SyncManager extends EventEmitter {
  constructor({ storage, connectionManager, syncEndpoint, nodeToken, maxAttempts = 5, retryDelay = 2000 }) {
    super();
    if (!storage) throw new Error('storage is required');
    if (!connectionManager) throw new Error('connectionManager is required');
    if (!syncEndpoint) throw new Error('syncEndpoint is required');

    this.storage = storage;
    this.connectionManager = connectionManager;
    this.syncEndpoint = syncEndpoint;
    this.nodeToken = nodeToken || null;
    this.maxAttempts = maxAttempts;
    this.retryDelay = retryDelay;
    this._running = false;

    this.connectionManager.on('ONLINE', () => this._onOnline());
    this.connectionManager.on('OFFLINE', () => this.emit('OFFLINE'));
    this.connectionManager.on('RECONNECTING', (info) => this.emit('RECONNECTING', info));
  }

  async start() {
    await this.storage.init();
    this._running = true;
    this.connectionManager.start();
    if (this.connectionManager.state === 'ONLINE') {
      this._processLoop();
    }
  }

  stop() {
    this._running = false;
    this.connectionManager.stop();
  }

  async enqueueOperation(op) {
    // Ensure minimal shape
    const entry = Object.assign({}, op, {
      id: op.id, // storage will generate if missing
      idempotencyKey: op.idempotencyKey || op.idempotency_key,
      type: op.type,
      createdAt: op.createdAt || new Date().toISOString(),
      user: op.user || null,
      companyId: op.companyId || op.company || null,
      payload: op.payload || op.data || {},
      state: 'PENDING',
      attempts: 0,
    });

    return this.storage.enqueueOperation(entry);
  }

  async _onOnline() {
    this.emit('ONLINE');
    if (!this._running) return;
    this._processLoop();
  }

  async _processLoop() {
    if (this._processing) return;
    this._processing = true;
    this.emit('SYNCHRONIZING');

    try {
      while (this._running && this.connectionManager.state === 'ONLINE') {
        const next = await this.storage.peekNext();
        if (!next) break;

        // send single operation to sync endpoint
        const body = { nodeId: next.nodeId || null, operations: [this._toTransport(next)] };
        try {
          const resp = await this._postJson(this.syncEndpoint, body);
          // Expect array of results
          const result = Array.isArray(resp) ? resp[0] : null;
          if (result && result.status === 'OK') {
            await this.storage.removeOperation(next.id);
            this.emit('synced', { id: next.id, idempotencyKey: next.idempotencyKey });
            continue;
          }

          if (result && result.status === 'CONFLICT') {
            await this.storage.updateOperation(next.id, { state: 'CONFLICT', lastError: result.message || 'CONFLICT' });
            this.emit('conflict', { id: next.id, reason: result.message });
            break; // stop processing further until supervisor reviews
          }

          // other errors -> retry
          await this._handleRetry(next, result && result.message);
        } catch (err) {
          await this._handleRetry(next, err.message);
          // break to avoid tight loop and allow reconnect attempts
          break;
        }
      }
    } finally {
      this._processing = false;
      this.emit('idle');
    }
  }

  _toTransport(entry) {
    return {
      idempotencyKey: entry.idempotencyKey,
      type: entry.type,
      createdAt: entry.createdAt,
      user: entry.user,
      companyId: entry.companyId,
      data: entry.payload,
    };
  }

  async _handleRetry(entry, message) {
    const attempts = (entry.attempts || 0) + 1;
    if (attempts >= this.maxAttempts) {
      await this.storage.updateOperation(entry.id, { state: 'FAILED', attempts, lastError: message });
      this.emit('failed', { id: entry.id, reason: message });
    } else {
      await this.storage.updateOperation(entry.id, { state: 'RETRY', attempts, lastError: message });
      this.emit('retry', { id: entry.id, attempts, reason: message });
      // wait before next attempt
      await new Promise((r) => setTimeout(r, this.retryDelay));
    }
  }

  _postJson(endpoint, payload) {
    return new Promise((resolve, reject) => {
      const parsed = url.parse(endpoint);
      const client = parsed.protocol === 'https:' ? https : http;
      const data = JSON.stringify(payload);
      const headers = {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      };
      if (this.nodeToken) {
        headers['X-Node-Token'] = this.nodeToken;
      }
      const opts = {
        method: 'POST',
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.path,
        headers,
      };

      const req = client.request(opts, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            const parsedBody = body ? JSON.parse(body) : null;
            // If server uses {status:'success', data: ...}
            if (parsedBody && parsedBody.status === 'success' && parsedBody.data) {
              resolve(parsedBody.data);
            } else {
              // return raw parsed body
              resolve(parsedBody);
            }
          } catch (err) {
            reject(err);
          }
        });
      });

      req.on('error', reject);
      req.write(data);
      req.end();
    });
  }
}

module.exports = SyncManager;
