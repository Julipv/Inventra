const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const express = require('express');

const ports = require('../../src/core/network/ports');

test('la lista de puertos reservados cubre los de otros programas y deja libres los de Inventra', () => {
  for (const port of [0, 80, 1433, 3000, 3306, 3389, 5173, 5432, 5433, 6379, 8080, 9090, 27017, 41234, 49152, 65535]) {
    assert.ok(ports.reservedBy(port), `el ${port} debería estar reservado`);
  }
  assert.equal(ports.reservedBy(47300), null);
  assert.equal(ports.reservedBy(47432), null);
  assert.equal(ports.reservedBy(47310, [{ from: 47305, to: 47320 }]), 'Reservado por Windows');
});

test('la búsqueda arranca en el puerto por defecto o después del actual', () => {
  assert.equal(ports.searchStart(3000, 'api'), 47300);
  assert.equal(ports.searchStart(5433, 'db'), 47432);
  assert.equal(ports.searchStart(47300, 'api'), 47301);
});

test('lee los rangos excluidos de netsh y el puerto del postgresql.conf', () => {
  const netsh = 'Start Port    End Port\n----------    --------\n     50000       50059\n     51300       51399     *\n';
  assert.deepEqual(ports.parseExcludedRanges(netsh), [{ from: 50000, to: 50059 }, { from: 51300, to: 51399 }]);
  assert.equal(ports.confPort('#port = 5432\nport = 5433\nlisten_addresses = x\nport = 47432\n'), 47432);
  assert.equal(ports.confPort('nada'), null);
});

test('reescribe una variable del .env y el puerto de la URL de la base', () => {
  assert.equal(ports.setEnvValue('A=1\r\nPORT=3000\r\nB=2', 'PORT', 47300), 'A=1\r\nPORT=47300\r\nB=2');
  assert.equal(ports.setEnvValue('A=1\r\n', 'PORT', 47300), 'A=1\r\nPORT=47300\r\n');
  assert.equal(
    ports.setUrlPort('postgresql://inventra:abc@127.0.0.1:5433/inventra?schema=public', 47432),
    'postgresql://inventra:abc@127.0.0.1:47432/inventra?schema=public',
  );
});

test('nextFreePort salta los puertos reservados y los ocupados', async () => {
  const busy = net.createServer();
  await new Promise((r) => busy.listen(47300, '127.0.0.1', r));
  try {
    const port = await ports.nextFreePort(47299, '127.0.0.1', [{ from: 47299, to: 47299 }]);
    assert.ok(port > 47300 && !ports.reservedBy(port));
  } finally {
    busy.close();
  }
});

test('si el puerto guardado está ocupado, escucha en otro y lo guarda en la instalación', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inventra-ports-'));
  fs.mkdirSync(path.join(dir, 'secrets'));
  fs.writeFileSync(path.join(dir, 'secrets', 'server.env'), 'PORT=47350\r\nHOST=0.0.0.0\r\n');
  fs.writeFileSync(path.join(dir, 'master.json'), '﻿{"version":"1.0.0","apiPort":47350,"pgPort":47432}');
  const devEnv = path.resolve(__dirname, '../../.env');
  const devEnvBefore = fs.existsSync(devEnv) ? fs.readFileSync(devEnv, 'utf8') : null;
  const busy = net.createServer();
  await new Promise((r) => busy.listen(47350, '127.0.0.1', r));
  process.env.INVENTRA_HOME = dir;
  try {
    const { server, port } = await ports.listenWithFallback(express(), 47350, '127.0.0.1');
    server.close();
    assert.ok(port > 47350 && !ports.reservedBy(port));
    assert.match(fs.readFileSync(path.join(dir, 'secrets', 'server.env'), 'utf8'), new RegExp(`^PORT=${port}\r$`, 'm'));
    const master = JSON.parse(fs.readFileSync(path.join(dir, 'master.json'), 'utf8'));
    assert.equal(master.apiPort, port);
    assert.equal(master.apiPortMovedFrom, 47350);
    assert.equal(master.version, '1.0.0');
    assert.equal(fs.existsSync(devEnv) ? fs.readFileSync(devEnv, 'utf8') : null, devEnvBefore);
  } finally {
    delete process.env.INVENTRA_HOME;
    busy.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
