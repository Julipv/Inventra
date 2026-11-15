require('../helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { calculateNewStockQuantity } = require('../../src/modules/inventory/inventory.repository');

for (const type of ['PURCHASE', 'RETURN', 'ADJUSTMENT_IN']) {
  test(`${type} adds to stock`, () => assert.equal(calculateNewStockQuantity(type, 10, 3), 13));
}

for (const type of ['SALE', 'LOSS', 'DAMAGE', 'ADJUSTMENT_OUT', 'ADJUSTMENT']) {
  test(`${type} subtracts from stock`, () => assert.equal(calculateNewStockQuantity(type, 10, 3), 7));
}

const { resolveMovementStatus } = require('../../src/modules/inventory/inventory.repository');

const status = (overrides) =>
  resolveMovementStatus({ type: 'LOSS', role: 'CASHIER', approvalsRequired: true, hasHistory: true, ...overrides });

test('ADMIN movements apply immediately', () => assert.equal(status({ role: 'ADMIN' }), 'APPROVED'));
test('non-admin LOSS waits for approval', () => assert.equal(status({}), 'PENDING'));
test('first stock load applies immediately', () =>
  assert.equal(status({ type: 'ADJUSTMENT_IN', hasHistory: false }), 'APPROVED'));
test('first-load rule does not cover outgoing movements', () => assert.equal(status({ hasHistory: false }), 'PENDING'));
test('approvals disabled applies immediately', () =>
  assert.equal(status({ role: 'WORKER', type: 'DAMAGE', approvalsRequired: false }), 'APPROVED'));
test('PURCHASE never needs approval', () => assert.equal(status({ type: 'PURCHASE' }), 'APPROVED'));
