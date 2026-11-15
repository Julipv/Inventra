// Códigos de 6 dígitos para emparejar una caja nueva con la Master.
const crypto = require('crypto');
const AppError = require('../../core/errors/AppError');

const TTL_MS = 10 * 60 * 1000;
const MAX_FAILURES = 10;

// shortcut: códigos en memoria del proceso; se pierden al reiniciar la Master (basta generar otro).
const codes = new Map();
let failures = 0;

const prune = (now = Date.now()) => {
  for (const [code, entry] of codes) if (entry.expiresAt <= now) codes.delete(code);
};

const createPairingCode = (companyId) => {
  prune();
  let code;
  do code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  while (codes.has(code));
  const expiresAt = Date.now() + TTL_MS;
  codes.set(code, { companyId, expiresAt });
  failures = 0;
  return { code, expiresAt: new Date(expiresAt).toISOString() };
};

// Un solo uso. Tras 10 fallos se anulan todos los códigos activos (freno a la fuerza bruta).
const consumePairingCode = (code) => {
  prune();
  const entry = codes.get(code);
  if (!entry) {
    failures += 1;
    if (failures >= MAX_FAILURES) codes.clear();
    throw new AppError('Código inválido o vencido. Genera uno nuevo en la Master (Red → Conectar caja).', 400, 'INVALID_PAIRING_CODE');
  }
  codes.delete(code);
  return entry.companyId;
};

module.exports = { createPairingCode, consumePairingCode };
