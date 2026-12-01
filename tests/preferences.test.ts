import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { isOneOf, preferredClient, readPreference, writePreference } from '../src/preferences.ts'

const values = new Map<string, string>()
beforeEach(() => {
  values.clear()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  } })
})

test('a selected option survives a fresh read; keys are versioned', () => {
  writePreference('task.client', 'c_second')
  assert.equal(readPreference('task.client', ''), 'c_second')
  assert.equal(values.get('facturador:preferences:v1:task.client'), '"c_second"')
})
test('missing, corrupt, wrong-type and obsolete enum preferences fall back safely', () => {
  assert.equal(readPreference('task.status', 'pendiente'), 'pendiente')
  values.set('facturador:preferences:v1:task.status', '{broken')
  assert.equal(readPreference('task.status', 'pendiente'), 'pendiente')
  values.set('facturador:preferences:v1:task.status', '42')
  assert.equal(readPreference('task.status', 'pendiente'), 'pendiente')
  writePreference('task.status', 'removed_status')
  assert.equal(readPreference('task.status', 'pendiente', isOneOf(['pendiente', 'en_curso', 'hecho'])), 'pendiente')
})
test('each form and each filter has independent memory, including empty selections', () => {
  writePreference('task.category', 'gestion')
  writePreference('tasks.filter.category', '')
  writePreference('charge.kind', 'gasto')
  assert.equal(readPreference('task.category', ''), 'gestion')
  assert.equal(readPreference('tasks.filter.category', 'desarrollo'), '')
  assert.equal(readPreference('charge.kind', ''), 'gasto')
})
test('storage disabled or quota exceeded never blocks editing', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError') } })
  assert.doesNotThrow(() => writePreference('task.client', 'c_second'))
  assert.equal(readPreference('task.client', ''), '')
})
const clients = [{ id: 'first', active: true }, { id: 'second', active: true }, { id: 'archived', active: false }]
test('explicit client context wins over memory; a remembered active client wins over the first', () => {
  assert.equal(preferredClient(clients, 'second'), 'second')
  assert.equal(preferredClient(clients, 'second', 'first'), 'first')
  assert.equal(preferredClient(clients, 'second', 'archived'), 'archived')
})
test('removed or inactive clients are never selected from memory', () => {
  assert.equal(preferredClient(clients, 'deleted'), 'first')
  assert.equal(preferredClient(clients, 'archived'), 'first')
  assert.equal(preferredClient([], 'deleted'), '')
})
