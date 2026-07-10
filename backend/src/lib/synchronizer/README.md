Synchronizer module (client-side)
================================

Lightweight synchronizer designed to run on client/workstation machines without installing a database. It stores three files under a data directory:

- `config.json` — local configuration (backend URL, node id, etc.)
- `cache.json` — read-only cache of products/users for UX
- `sync_queue.json` — FIFO queue of pending operations

Design goals:

- Keep clients lightweight (no DB engines).
- Keep the backend as single source of truth.
- Provide a storage abstraction (`SyncStorage`) so storage implementation can change later (e.g., SQLite).
- Provide `ConnectionManager` to monitor master availability and emit states.
- Provide `SyncManager` to enqueue operations and synchronize them in order.

Quick example

```js
const { FileSyncStorage, ConnectionManager, SyncManager } = require('../lib/synchronizer');

const storage = new FileSyncStorage('/path/to/inventra_data');
const conn = new ConnectionManager('http://master:3000/health', { interval: 5000 });
const sync = new SyncManager({ storage, connectionManager: conn, syncEndpoint: 'http://master:3000/network/sync/submit' });

await sync.start();
await sync.enqueueOperation({ type: 'SALE', user: 'user-id', companyId: 'company-id', payload: { /* sale payload */ } });
```

See source files for details.
