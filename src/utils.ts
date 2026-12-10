import type { ChargeKind, Client, Data, Invoice, InvoiceItem, Task, TaskCategory } from './types'
import { isBillingUnit } from './billingUnits'

export const uid = (prefix = '') =>
  prefix + (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 12)

const nf = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (n: number) => (n < 0 ? '-$' : '$') + nf.format(Math.abs(n || 0))
export const qty = (n: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n || 0)

export const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const currentPeriod = () => todayISO().slice(0, 7)
export const taskCategoryLabel: Record<TaskCategory, string> = {
  desarrollo: 'Desarrollo',
  gestion: 'Gestión / comunicación',
  gasto: 'Gasto',
  otro: 'Otro',
}
export const periodLabel = (p: string) => {
  const [y, m] = p.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}
export const shiftPeriod = (p: string, delta: number) => {
  const [y, m] = p.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export const fmtDate = (iso?: string) => {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export const lineTotal = (i: { quantity: number; unitPrice: number }) => Math.round(i.quantity * i.unitPrice * 100) / 100
export const subtotal = (items: InvoiceItem[]) => items.reduce((s, i) => s + lineTotal(i), 0)
export const invoiceTotal = (inv: Pick<Invoice, 'items' | 'adjustments'>) => subtotal(inv.items) + (inv.adjustments || 0)

/** Total mensual fijo del cliente (mantenimiento + gastos recurrentes) */
export const monthlyRecurring = (c: Client) =>
  (c.maintenanceActive ? c.maintenanceAmount : 0) +
  c.recurring.filter((r) => r.active).reduce((s, r) => s + lineTotal(r), 0)

/** Ítems sugeridos para la factura de un cliente en un período */
export function suggestedItems(data: Data, client: Client, period: string): InvoiceItem[] {
  const items: InvoiceItem[] = []
  for (const r of client.recurring.filter((r) => r.active))
    items.push({ description: r.description, quantity: r.quantity, unit: r.unit, unitPrice: r.unitPrice })
  for (const ch of data.charges.filter((c) => c.clientId === client.id && c.period === period && !c.invoiceId))
    items.push({ description: ch.description, quantity: ch.quantity, unit: isBillingUnit(ch.unit) ? ch.unit : ch.kind === 'desarrollo' ? 'hora' : undefined, unitPrice: ch.unitPrice, chargeId: ch.id })
  if (client.maintenanceActive && client.maintenanceAmount > 0) {
    const desc = client.maintenanceDescription || `Mantenimiento ${client.website || client.name}`
    items.push({
      description: desc,
      quantity: 1,
      unit: 'mes',
      unitPrice: client.maintenanceAmount,
      link: client.website && desc.includes(client.website) ? client.website : undefined,
    })
  }
  return items
}

export const invoiceFileName = (inv: Invoice) =>
  `Factura ${inv.client.name} - ${periodLabel(inv.period).split(' ')[0]} ${inv.period.slice(0, 4)} N${inv.number}.pdf`

const chargeKindForCategory = (category: TaskCategory): ChargeKind =>
  category === 'desarrollo' ? 'desarrollo' : category === 'gasto' ? 'gasto' : 'otro'

/** Mantiene el cargo facturable asociado al ciclo de vida de un trabajo. */
export function syncTaskCharge(data: Data, task: Task) {
  const charge = task.chargeId ? data.charges.find((item) => item.id === task.chargeId) : undefined
  if (charge?.invoiceId) return

  if (task.status !== 'hecho' || !task.billable) {
    if (charge) data.charges = data.charges.filter((item) => item.id !== charge.id)
    delete task.chargeId
    return
  }

  const values = {
    clientId: task.clientId,
    period: task.billingPeriod ?? currentPeriod(),
    date: task.doneAt?.slice(0, 10) ?? todayISO(),
    description: task.billingDescription?.trim() || task.title,
    quantity: task.billingQuantity ?? 1,
    unit: task.billingUnit,
    unitPrice: task.billingUnitPrice ?? 0,
    kind: chargeKindForCategory(task.category),
    taskId: task.id,
    invoiceId: null,
  }
  if (charge) Object.assign(charge, values)
  else {
    const id = uid('ch_')
    data.charges.push({ id, ...values })
    task.chargeId = id
  }
}

export const parseNum = (v: string) => {
  // acepta "0,5", "48.275,00", "48275.5"
  const s = v.trim()
  if (!s) return 0
  if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.')) || 0
  return Number(s) || 0
}

export { daysSince } from './dates'
