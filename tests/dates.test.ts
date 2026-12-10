import { test } from 'node:test'
import assert from 'node:assert/strict'
import { daysSince } from '../src/dates.ts'

test('daysSince counts calendar days, across months and years', () => {
  assert.equal(daysSince('2026-12-10', '2026-12-10'), 0)
  assert.equal(daysSince('2026-12-01', '2026-12-10'), 9)
  assert.equal(daysSince('2026-11-30', '2026-12-01'), 1)
  assert.equal(daysSince('2025-12-31', '2026-01-01'), 1)
  assert.equal(daysSince('2026-12-11', '2026-12-10'), -1)
})
