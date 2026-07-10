const EventEmitter = require('events');
const url = require('url');
const http = require('http');
const https = require('https');

const STATES = Object.freeze({
  ONLINE: 'ONLINE',
  OFFLINE: 'OFFLINE',
  RECONNECTING: 'RECONNECTING',
  SYNCHRONIZING: 'SYNCHRONIZING',
});

class ConnectionManager extends EventEmitter {
  constructor(pingUrl, options = {}) {
    super();
    if (!pingUrl) throw new Error('pingUrl is required');
    this.pingUrl = pingUrl;
    this.interval = options.interval || 5000;
    this.timeout = options.timeout || 3000;
    this.failureThreshold = options.failureThreshold || 3;
    this._timer = null;
    this._failures = 0;
    this.state = STATES.OFFLINE;
  }

  start() {
    if (this._timer) return;
    this._tick();
    this._timer = setInterval(() => this._tick(), this.interval);
  }

  stop() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  }

  async _tick() {
    try {
      await this._ping();
      this._failures = 0;
      if (this.state !== STATES.ONLINE) {
        this.state = STATES.ONLINE;
        this.emit('ONLINE');
      }
    } catch (err) {
      this._failures += 1;
      if (this._failures >= this.failureThreshold) {
        const prev = this.state;
        this.state = STATES.OFFLINE;
        if (prev !== STATES.OFFLINE) this.emit('OFFLINE');
      } else {
        this.state = STATES.RECONNECTING;
        this.emit('RECONNECTING', { attempts: this._failures });
      }
    }
  }

  _ping() {
    return new Promise((resolve, reject) => {
      const parsed = url.parse(this.pingUrl);
      const opts = {
        method: 'GET',
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.path,
        timeout: this.timeout,
      };

      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.request(opts, (res) => {
        const status = res.statusCode || 0;
        // Treat 2xx/3xx/4xx as reachable; 5xx as server error
        if (status >= 500) {
          reject(new Error(`Server error ${status}`));
        } else {
          // consume and resolve
          res.on('data', () => {});
          res.on('end', () => resolve());
        }
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy(new Error('timeout'));
      });
      req.end();
    });
  }
}

module.exports = { ConnectionManager, STATES };
