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
