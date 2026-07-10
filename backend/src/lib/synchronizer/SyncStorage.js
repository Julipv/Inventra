class SyncStorage {
  /**
   * Ensure storage is ready (create folders/files as needed).
   * @returns {Promise<void>}
   */
  async init() {
    throw new Error('init() not implemented');
  }

  async readConfig() {
    throw new Error('readConfig() not implemented');
  }

  async writeConfig(config) {
    throw new Error('writeConfig() not implemented');
  }

  async readCache() {
    throw new Error('readCache() not implemented');
  }

  async writeCache(cache) {
    throw new Error('writeCache() not implemented');
  }

  async enqueueOperation(op) {
    throw new Error('enqueueOperation() not implemented');
  }

  async peekNext() {
    throw new Error('peekNext() not implemented');
  }

  async removeOperation(id) {
    throw new Error('removeOperation() not implemented');
  }

  async updateOperation(id, patch) {
    throw new Error('updateOperation() not implemented');
  }

  async listOperations(filter) {
    throw new Error('listOperations() not implemented');
  }
}

module.exports = SyncStorage;
