require('../helpers/env');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { dayKey } = require('../../src/modules/reports/reports.service');

test('dayKey uses the report timezone, not UTC', () => {
  assert.equal(dayKey(new Date('2026-11-15T03:00:00Z')), '2026-11-14');
  assert.equal(dayKey(new Date('2026-11-15T05:00:00Z')), '2026-11-15');
});
