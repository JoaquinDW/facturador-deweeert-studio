import type { BillingUnit, Data, Invoice, InvoiceItem } from './types'

export const billingUnits: Record<BillingUnit, { singular: string; plural: string; quantity: string; price: string }> = {
  hora: { singular: 'hora', plural: 'horas', quantity: 'Horas de trabajo', price: 'Tarifa por hora' },
  mes: { singular: 'mes', plural: 'meses', quantity: 'Meses facturados', price: 'Precio por mes' },
  servicio: { singular: 'servicio', plural: 'servicios', quantity: 'Cantidad de servicios', price: 'Precio por servicio' },
  trabajo: { singular: 'trabajo', plural: 'trabajos', quantity: 'Cantidad de trabajos', price: 'Precio por trabajo' },
  unidad: { singular: 'unidad', plural: 'unidades', quantity: 'Cantidad de unidades', price: 'Precio por unidad' },
}

export const isBillingUnit = (value: unknown): value is BillingUnit =>
  typeof value === 'string' && Object.hasOwn(billingUnits, value)

export function quantityWithUnit(quantity: number, unit?: BillingUnit) {
  const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(quantity)
  if (!isBillingUnit(unit)) return `${number} (unidad sin definir)`
  return `${number} ${Math.abs(quantity) === 1 ? billingUnits[unit].singular : billingUnits[unit].plural}`
}

/** Legacy development quantities are hours; other unlinked lines need an explicit unit. */
export function resolveInvoiceUnit(item: InvoiceItem, invoice: Invoice, data: Pick<Data, 'clients' | 'charges' | 'tasks'>): BillingUnit | undefined {
  if (isBillingUnit(item.unit)) return item.unit
  const charge = item.chargeId ? data.charges.find((c) => c.id === item.chargeId) : undefined
  if (charge) {
    if (isBillingUnit(charge.unit)) return charge.unit
    const task = data.tasks.find((t) => t.id === charge.taskId || t.chargeId === charge.id)
    if (isBillingUnit(task?.billingUnit)) return task.billingUnit
    if (charge.kind === 'desarrollo') return 'hora'
    return undefined
  }
  const client = data.clients.find((c) => c.id === invoice.clientId)
  if (client) {
    const maintenance = client.maintenanceDescription || `Mantenimiento ${client.website || client.name}`
    if (item.quantity === 1 && item.description === maintenance) return 'mes'
    const recurring = client.recurring.find((r) => r.description === item.description)
    if (isBillingUnit(recurring?.unit)) return recurring.unit
  }
  return undefined
}
