require('../helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { mergeItems, computeTotals } = require('../../src/modules/sales/sales.validators');

test('mergeItems sums quantities of repeated products', () => {
  const merged = mergeItems([
    { productId: 'a', quantity: 2 },
    { productId: 'b', quantity: 1 },
    { productId: 'a', quantity: 2 },
  ]);
  assert.deepEqual(merged, [
    { productId: 'a', quantity: 4 },
    { productId: 'b', quantity: 1 },
  ]);
});

test('computeTotals returns change for CASH', () => {
  const totals = computeTotals([{ quantity: 2, unitPrice: 2100 }], 'CASH', 5000);
  assert.deepEqual(totals, { subtotal: 4200, total: 4200, paidAmount: 5000, changeAmount: 800 });
});

test('computeTotals rejects insufficient CASH payment', () => {
  assert.throws(
    () => computeTotals([{ quantity: 2, unitPrice: 2100 }], 'CASH', 100),
    { code: 'PAID_INSUFFICIENT' },
  );
});

test('computeTotals charges exactly the total for CARD', () => {
  const totals = computeTotals([{ quantity: 3, unitPrice: 0.1 }], 'CARD', 999);
  assert.deepEqual(totals, { subtotal: 0.3, total: 0.3, paidAmount: 0.3, changeAmount: 0 });
});
