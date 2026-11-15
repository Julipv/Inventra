// Anuncio de la Master en la red local: las cajas lo escuchan para encontrarla sin escribir IPs.
const crypto = require('crypto');
const dgram = require('dgram');
const os = require('os');
const prisma = require('../database/prisma');
const logger = require('../logger');

const BEACON_PORT = 41234;
const INTERVAL_MS = 3000;

// Identificador estable que no expone datos del negocio.
const masterIdFor = (companyId) => crypto.createHash('sha256').update(companyId).digest('hex').slice(0, 16);

// Dirección de broadcast de cada red IPv4 del equipo: con varias tarjetas (WiFi, cable,
// adaptadores virtuales) el broadcast general solo sale por una de ellas.
const broadcastTargets = () => {
  const targets = new Set(['255.255.255.255']);
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets ?? []) {
      if (net.family !== 'IPv4' || net.internal) continue;
      const ip = net.address.split('.').map(Number);
      const mask = net.netmask.split('.').map(Number);
      targets.add(ip.map((part, i) => (part | (~mask[i] & 255))).join('.'));
    }
  }
  return [...targets];
};

const startBeacon = (apiPort) => {
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  let masterId = null;

  const announce = async () => {
    if (!masterId) {
      // Antes de la instalación inicial no hay empresa: no se anuncia nada.
      const company = await prisma.company.findFirst({ select: { id: true }, orderBy: { createdAt: 'asc' } });
      if (!company) return;
      masterId = masterIdFor(company.id);
    }
    const message = Buffer.from(JSON.stringify({ app: 'inventra', v: 1, masterId, port: apiPort }));
    for (const target of broadcastTargets()) socket.send(message, BEACON_PORT, target);
  };

  socket.on('error', (error) => logger.warn({ err: error }, 'Anuncio de red no disponible'));
  socket.bind(() => {
    socket.setBroadcast(true);
    const timer = setInterval(() => announce().catch((error) => logger.warn({ err: error }, 'Fallo el anuncio de red')), INTERVAL_MS);
    socket.once('close', () => clearInterval(timer));
  });
  return () => socket.close();
};

module.exports = { startBeacon, masterIdFor, broadcastTargets, BEACON_PORT };
