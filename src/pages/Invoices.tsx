import { useEffect, useState } from 'react'
import { isOneOf } from '../preferences'
import { usePreference } from '../usePreference'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useStore } from '../store'
import { Badge, Button, Card, Empty, Icon, Input, PageHeader, PeriodPicker, Segmented, Select, cx } from '../components/ui'
import { downloadInvoicePdf } from '../pdf/InvoicePDF'
import { currentPeriod, daysSince, fmtDate, invoiceTotal, money, periodLabel, shiftPeriod, todayISO } from '../utils'
import type { Invoice, InvoiceStatus } from '../types'

const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const statuses = ['', 'emitida', 'pagada', 'anulada'] as const
type StatusFilter = (typeof statuses)[number]
type Basis = 'fecha' | 'periodo'

/** Última búsqueda del listado, para que "← Facturas" vuelva al mismo mes y filtros. */
export const INVOICES_SEARCH_KEY = 'facturador:invoices:search'
export const invoicesListPath = () => {
  try { return '/facturas' + (sessionStorage.getItem(INVOICES_SEARCH_KEY) ?? '') } catch { return '/facturas' }
}

const monthOf = (inv: Invoice, basis: Basis) => (basis === 'fecha' ? inv.date.slice(0, 7) : inv.period)

export default function Invoices() {
  const { data, update } = useStore()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const today = currentPeriod()

  // Mes: por defecto el mes en curso. Se guarda en la URL para que volver atrás conserve la vista.
  const rawMonth = params.get('mes')
  const allMonths = rawMonth === 'todos'
  const month = rawMonth && PERIOD_RE.test(rawMonth) ? rawMonth : today

  const [basis, setBasis] = usePreference<Basis>('invoices.monthBasis', 'fecha', isOneOf(['fecha', 'periodo']))
  const [storedStatus, setStoredStatus] = usePreference<StatusFilter>('invoices.filter.status', '', isOneOf(statuses))
  const urlStatus = params.get('estado')
  const status: StatusFilter = isOneOf(statuses)(urlStatus) ? urlStatus : storedStatus
  const [client, setClient] = usePreference<string>('invoices.filter.client', '', (v) => v === '' || data.clients.some((c) => c.id === v))
  const [q, setQ] = useState('')
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null)
  const [downloading, setDownloading] = useState<string | null>(null)

  useEffect(() => {
    try { sessionStorage.setItem(INVOICES_SEARCH_KEY, params.toString() ? `?${params}` : '') } catch { /* opcional */ }
  }, [params])

  const patchParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }
  const setMonth = (m: string | 'todos') => patchParams({ mes: m === today ? null : m })
  const setStatus = (s: StatusFilter) => {
    setStoredStatus(s)
    if (urlStatus !== null) patchParams({ estado: null })
  }

  const query = q.trim().toLocaleLowerCase()
  const inScope = data.invoices
    .filter((i) => allMonths || monthOf(i, basis) === month)
    .filter((i) => !client || i.clientId === client)
    .filter((i) => !query || `${i.number} ${i.client.name} ${i.notes}`.toLocaleLowerCase().includes(query))
  const list = inScope
    .filter((i) => !status || i.status === status)
    .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number)

  const sum = (xs: Invoice[]) => xs.reduce((s, i) => s + invoiceTotal(i), 0)
  const byStatus = (s: InvoiceStatus) => inScope.filter((i) => i.status === s)
  const billed = inScope.filter((i) => i.status !== 'anulada')
  const paid = byStatus('pagada')
  const unpaid = byStatus('emitida')
  const hasFilters = !!(client || status || query)
  const scopeLabel = allMonths ? 'todos los meses' : periodLabel(month)

  const setInvoiceStatus = (inv: Invoice, next: InvoiceStatus) => {
    const prev = { status: inv.status, paidAt: inv.paidAt }
    update((d) => {
      const x = d.invoices.find((y) => y.id === inv.id)!
      x.status = next
      x.paidAt = next === 'pagada' ? todayISO() : undefined
    })
    setNotice({
      text: next === 'pagada' ? `Factura N.º ${inv.number} de ${inv.client.name} marcada como pagada.` : `Factura N.º ${inv.number} marcada como impaga.`,
      undo: () => update((d) => {
        const x = d.invoices.find((y) => y.id === inv.id)
        if (x) { x.status = prev.status; x.paidAt = prev.paidAt }
      }),
    })
  }
  const download = async (inv: Invoice) => {
    setDownloading(inv.id)
    try { await downloadInvoicePdf(inv, data.settings) } finally { setDownloading(null) }
  }
  const clearFilters = () => { setClient(''); setStatus(''); setQ('') }
  const open = (inv: Invoice) => nav(`/facturas/${inv.id}`)

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: '', label: `Todas · ${inScope.length}` },
    { value: 'emitida', label: `Impagas · ${unpaid.length}` },
    { value: 'pagada', label: `Pagadas · ${paid.length}` },
    { value: 'anulada', label: `Anuladas · ${byStatus('anulada').length}` },
  ]

  const ageLabel = (inv: Invoice) => {
    if (inv.status === 'pagada' && inv.paidAt) return `pagada el ${fmtDate(inv.paidAt)}`
    if (inv.status !== 'emitida') return ''
    const days = daysSince(inv.date)
    return days <= 0 ? 'emitida hoy' : `hace ${days} ${days === 1 ? 'día' : 'días'}`
  }

  const rowActions = (inv: Invoice) => (
    <div className="flex items-center justify-end gap-1.5">
      {inv.status === 'emitida' && (
        <Button size="sm" onClick={() => setInvoiceStatus(inv, 'pagada')} aria-label={`Marcar pagada la factura ${inv.number} de ${inv.client.name}`}>
          <Icon name="check" />Cobrada
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={downloading === inv.id} onClick={() => download(inv)} aria-label={`Descargar PDF de la factura ${inv.number} de ${inv.client.name}`} title="Descargar PDF">
        <Icon name="download" /><span className="hidden lg:inline">{downloading === inv.id ? 'Generando…' : 'PDF'}</span>
      </Button>
    </div>
  )

  return (
    <>
      <PageHeader
        title="Facturas"
        subtitle={client ? `Próximo número de ${data.clients.find((c) => c.id === client)?.name}: ${data.clients.find((c) => c.id === client)?.nextInvoiceNumber}` : 'Numeración independiente por cliente'}
        actions={<Button variant="primary" onClick={() => nav(`/facturas/nueva${client ? `?cliente=${client}` : ''}`)}>+ Nueva factura</Button>}
      />

      {/* Navegación por mes */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {allMonths ? (
          <div className="flex min-h-11 items-center gap-3">
            <span className="text-base font-medium text-slate-800">Todos los meses</span>
            <Button size="sm" onClick={() => setMonth(today)}>Ver solo {periodLabel(today).split(' ')[0].toLowerCase()}</Button>
          </div>
        ) : (
          <PeriodPicker value={month} onChange={setMonth} max={basis === 'fecha' ? today : undefined} today={today} />
        )}
        {!allMonths && <Button size="sm" variant="ghost" onClick={() => setMonth('todos')}>Ver todos los meses</Button>}
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <span className="hidden text-sm text-slate-500 sm:inline">Agrupar por</span>
          <Segmented<Basis>
            label="Mes según"
            value={basis}
            onChange={(b) => { setBasis(b); if (b === 'fecha' && month > today) setMonth(today) }}
            options={[{ value: 'fecha', label: 'Fecha de emisión' }, { value: 'periodo', label: 'Mes facturado' }]}
          />
        </div>
      </div>

      {/* Resumen del mes */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryTile label={`Facturado · ${scopeLabel}`} value={money(sum(billed))} sub={`${billed.length} ${billed.length === 1 ? 'factura' : 'facturas'}`} onClick={() => setStatus('')} active={status === ''} />
        <SummaryTile label="Cobrado" value={money(sum(paid))} sub={`${paid.length} ${paid.length === 1 ? 'pagada' : 'pagadas'}`} tone="success" onClick={() => setStatus('pagada')} active={status === 'pagada'} />
        <SummaryTile label="Por cobrar" value={money(sum(unpaid))} sub={`${unpaid.length} ${unpaid.length === 1 ? 'impaga' : 'impagas'}`} tone="accent" onClick={() => setStatus('emitida')} active={status === 'emitida'} />
      </div>

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented<StatusFilter> label="Filtrar por estado" value={status} onChange={setStatus} options={statusOptions} />
        <Select aria-label="Filtrar facturas por cliente" className="w-auto sm:max-w-56" value={client} onChange={(e) => setClient(e.target.value)}>
          <option value="">Todos los clientes</option>
          {data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input type="search" aria-label="Buscar facturas" placeholder="Buscar por N.º, cliente o nota" className="sm:max-w-64" value={q} onChange={(e) => setQ(e.target.value)} />
        {hasFilters && <Button size="sm" variant="ghost" onClick={clearFilters}>Limpiar filtros</Button>}
      </div>

      {notice && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{notice.text}</span>
          <div className="flex items-center gap-1">
            {notice.undo && <Button size="sm" variant="ghost" onClick={() => { notice.undo?.(); setNotice(null) }}>Deshacer</Button>}
            <Button size="sm" variant="ghost" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><Icon name="close" /></Button>
          </div>
        </div>
      )}

      <Card>
        {list.length === 0 ? (
          <Empty>
            {hasFilters ? (
              <>No hay facturas con estos filtros en {scopeLabel}.<div className="mt-3"><Button size="sm" onClick={clearFilters}>Limpiar filtros</Button></div></>
            ) : allMonths ? (
              <>Todavía no hay facturas. <Link to="/facturas/nueva" className="text-brand underline">Creá la primera</Link>.</>
            ) : (
              <>
                No hay facturas {basis === 'fecha' ? 'emitidas en' : 'del período'} {periodLabel(month)}.
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => setMonth(shiftPeriod(month, -1))}><Icon name="chevronLeft" />Ver {periodLabel(shiftPeriod(month, -1)).toLowerCase()}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setMonth('todos')}>Ver todos los meses</Button>
                </div>
              </>
            )}
          </Empty>
        ) : (
          <>
            {/* Celular: tarjetas */}
            <ul className="divide-y divide-slate-100 sm:hidden">
              {list.map((i) => (
                <li key={i.id} className="px-4 py-3">
                  <button className="block w-full cursor-pointer text-left" onClick={() => open(i)} aria-label={`Ver factura ${i.number} de ${i.client.name}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900">{i.client.name}</div>
                        <div className="text-sm text-slate-500">N.º {i.number} · {periodLabel(i.period)}</div>
                      </div>
                      <div className="text-right">
                        <div className={cx('font-semibold tabular-nums', i.status === 'anulada' && 'text-slate-400 line-through')}>{money(invoiceTotal(i))}</div>
                        <Badge value={i.status} />
                      </div>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{fmtDate(i.date)}{ageLabel(i) && ` · ${ageLabel(i)}`}</div>
                  </button>
                  <div className="mt-2">{rowActions(i)}</div>
                </li>
              ))}
            </ul>

            {/* Escritorio: tabla */}
            <table className="hidden w-full text-sm sm:table">
              <thead className="text-left text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-2 font-medium">N.º</th>
                  <th className="px-5 py-2 font-medium">Cliente</th>
                  <th className="px-5 py-2 font-medium">Mes facturado</th>
                  <th className="px-5 py-2 font-medium">Emitida</th>
                  <th className="px-5 py-2 text-right font-medium">Total</th>
                  <th className="px-5 py-2 font-medium">Estado</th>
                  <th className="px-5 py-2"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((i) => (
                  <tr key={i.id} className="cursor-pointer hover:bg-slate-50" onClick={() => open(i)}>
                    <td className="px-5 py-3 font-semibold text-brand"><button className="cursor-pointer underline-offset-4 hover:underline" aria-label={`Ver factura ${i.number} de ${i.client.name}`} onClick={(e) => { e.stopPropagation(); open(i) }}>{i.number}</button></td>
                    <td className="px-5 py-3 font-medium text-slate-800">{i.client.name}</td>
                    <td className="px-5 py-3">{periodLabel(i.period)}</td>
                    <td className="px-5 py-3 text-slate-500">{fmtDate(i.date)}{ageLabel(i) && <div className={cx('text-xs', i.status === 'emitida' && daysSince(i.date) > 30 ? 'font-medium text-accent' : 'text-slate-400')}>{ageLabel(i)}</div>}</td>
                    <td className={cx('px-5 py-3 text-right font-medium tabular-nums', i.status === 'anulada' && 'text-slate-400 line-through')}>{money(invoiceTotal(i))}</td>
                    <td className="px-5 py-3"><Badge value={i.status} /></td>
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>{rowActions(i)}</td>
                  </tr>
                ))}
              </tbody>
              {list.length > 1 && (
                <tfoot className="border-t border-slate-200 text-sm">
                  <tr>
                    <td className="px-5 py-3 text-slate-500" colSpan={4}>{list.length} facturas</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-800">{money(sum(list.filter((i) => i.status !== 'anulada')))}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </>
        )}
      </Card>
    </>
  )
}

function SummaryTile({ label, value, sub, tone, onClick, active }: { label: string; value: string; sub: string; tone?: 'accent' | 'success'; onClick: () => void; active: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'cursor-pointer rounded-xl border bg-white p-4 text-left shadow-sm transition-colors hover:bg-slate-50',
        active ? 'border-brand/50 ring-1 ring-brand/30' : 'border-slate-200',
      )}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className={cx('mt-1.5 text-xl font-bold tabular-nums', tone === 'accent' ? 'text-accent' : tone === 'success' ? 'text-emerald-700' : 'text-brand')}>{value}</div>
      <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
    </button>
  )
}
