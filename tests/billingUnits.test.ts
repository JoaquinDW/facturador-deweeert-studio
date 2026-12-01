import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isBillingUnit, quantityWithUnit, resolveInvoiceUnit } from '../src/billingUnits.ts'
import type { Data, Invoice, InvoiceItem } from '../src/types.ts'
const invoice = {clientId:'c'} as Invoice
const item: InvoiceItem = {description:'Trabajo',quantity:0.5,unitPrice:20000,chargeId:'ch'}
const data = {clients:[{id:'c',name:'Proyecto',website:'ejemplo.com',maintenanceDescription:'Mantenimiento ejemplo.com',recurring:[]}],charges:[{id:'ch',kind:'desarrollo'}],tasks:[]} as unknown as Data

test('quantities explicitly name the unit, including decimal hours and plural months', () => {
  assert.equal(quantityWithUnit(1,'hora'),'1 hora')
  assert.equal(quantityWithUnit(2,'hora'),'2 horas')
  assert.equal(quantityWithUnit(0.5,'hora'),'0,5 horas')
  assert.equal(quantityWithUnit(1,'mes'),'1 mes')
  assert.equal(quantityWithUnit(2,'mes'),'2 meses')
  assert.equal(quantityWithUnit(1,'servicio'),'1 servicio')
})
test('unknown units are visible instead of silently assumed', () => {
  assert.equal(isBillingUnit('kg'),false)
  assert.equal(quantityWithUnit(2),'2 (unidad sin definir)')
  assert.equal(resolveInvoiceUnit({...item,chargeId:undefined},invoice,data),undefined)
})
test('explicit units in issued invoice snapshots win over changed source records', () => {
  assert.equal(resolveInvoiceUnit({...item,unit:'trabajo'},invoice,data),'trabajo')
})
test('legacy development lines are hours as confirmed by the user; amounts stay untouched', () => {
  const before=JSON.stringify(item)
  assert.equal(resolveInvoiceUnit(item,invoice,data),'hora')
  assert.equal(JSON.stringify(item),before)
  assert.equal(item.quantity*item.unitPrice,10000)
})
test('maintenance is monthly only when matching the client maintenance line', () => {
  assert.equal(resolveInvoiceUnit({description:'Mantenimiento ejemplo.com',quantity:1,unitPrice:50000},invoice,data),'mes')
  assert.equal(resolveInvoiceUnit({description:'Otro servicio',quantity:1,unitPrice:50000},invoice,data),undefined)
})
test('explicit charge and task units propagate before the legacy hourly default', () => {
  const withChargeUnit=structuredClone(data);withChargeUnit.charges[0].unit='trabajo'
  assert.equal(resolveInvoiceUnit(item,invoice,withChargeUnit),'trabajo')
  const withTaskUnit=structuredClone(data);withTaskUnit.tasks=[{chargeId:'ch',billingUnit:'servicio'}] as Data['tasks']
  assert.equal(resolveInvoiceUnit(item,invoice,withTaskUnit),'servicio')
})
