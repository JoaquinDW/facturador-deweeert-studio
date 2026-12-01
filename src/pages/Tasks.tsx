import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { Badge, Button, Card, Empty, Field, Icon, Input, PageHeader, Select, confirmAction, cx } from '../components/ui'
import { ChargeModal, CompleteTaskModal, TaskModal } from '../components/forms'
import { fmtDate, money, syncTaskCharge, taskCategoryLabel, todayISO } from '../utils'
import { isOneOf } from '../preferences'
import { usePreference } from '../usePreference'
import { ChargesTable } from './ClientDetail'
import type { Charge, Task, TaskStatus } from '../types'

const columns: { key: TaskStatus; label: string; empty: string }[] = [
  { key: 'pendiente', label: 'Pendiente', empty: 'Los próximos trabajos por resolver aparecen acá.' },
  { key: 'en_curso', label: 'En curso', empty: 'Usá “Iniciar” para pasar un trabajo a esta columna.' },
  { key: 'hecho', label: 'Hecho', empty: 'Los trabajos terminados y su facturación aparecen acá.' },
]
const prio = { alta: 0, media: 1, baja: 2 }
const categories = ['', ...Object.keys(taskCategoryLabel)]
const billingOptions = ['', 'no facturable', 'previsto', 'sin facturar', 'facturado']
const sortOptions = ['prioridad', 'fecha', 'reciente']

export default function Tasks() {
  const { data, update } = useStore()
  const [modal, setModal] = useState<{ open: boolean; task?: Task }>({ open: false })
  const [chargeModal, setChargeModal] = useState<Charge | undefined>()
  const [completing, setCompleting] = useState<Task | null>(null)
  const [client, setClient] = usePreference<string>('tasks.filter.client', '', (value) => value === '' || data.clients.some((c) => c.id === value))
  const [category, setCategory] = usePreference<string>('tasks.filter.category', '', isOneOf(categories))
  const [billing, setBilling] = usePreference<string>('tasks.filter.billing', '', isOneOf(billingOptions))
  const [sort, setSort] = usePreference<string>('tasks.sort', 'prioridad', isOneOf(sortOptions))
  const [onlyOverdue, setOnlyOverdue] = usePreference<boolean>('tasks.overdue', false)
  const [q, setQ] = useState('')
  const [showAllDone, setShowAllDone] = useState(false)
  const [notice, setNotice] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const today = todayISO()
  const hasFilters = !!(client || category || billing || q || onlyOverdue)
  const clientNames = new Map(data.clients.map((c) => [c.id, c.name]))
  const chargesById = new Map(data.charges.map((charge) => [charge.id, charge]))
  const billingState = (task: Task) => {
    if (!task.billable) return 'no facturable'
    const charge = task.chargeId ? chargesById.get(task.chargeId) : undefined
    if (charge?.invoiceId) return 'facturado'
    return charge ? 'sin facturar' : 'previsto'
  }
  const isOverdue = (task: Task) => task.status !== 'hecho' && !!task.dueDate && task.dueDate < today
  const list = data.tasks
    .filter((task) => !client || task.clientId === client)
    .filter((task) => !category || task.category === category)
    .filter((task) => !billing || billingState(task) === billing)
    .filter((task) => !onlyOverdue || isOverdue(task))
    .filter((task) => `${task.title} ${task.description} ${clientNames.get(task.clientId) ?? ''}`.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()))
  const historicalCharges = data.charges
    .filter((charge) => !data.tasks.some((task) => task.id === charge.taskId || task.chargeId === charge.id))
    .filter((charge) => !client || charge.clientId === client)
    .filter((charge) => !category || charge.kind === category)
    .filter((charge) => !billing || (charge.invoiceId ? 'facturado' : 'sin facturar') === billing)
    .filter(() => !onlyOverdue)
    .filter((charge) => !q || charge.description.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()))

  const clearFilters = () => { setClient(''); setCategory(''); setBilling(''); setOnlyOverdue(false); setQ('') }
  const move = (task: Task, status: TaskStatus) => {
    if (status === 'hecho') return setCompleting(task)
    update((draft) => {
      const changed = draft.tasks.find((item) => item.id === task.id)!
      changed.status = status
      delete changed.doneAt
      syncTaskCharge(draft, changed)
    })
    setNotice(`“${task.title}” pasó a ${status === 'en_curso' ? 'En curso' : 'Pendiente'}.`)
  }
  const remove = (task: Task) => {
    if (!confirmAction(`¿Eliminar “${task.title}”? También se eliminará su cargo si todavía no está facturado.`)) return
    update((draft) => {
      const charge = task.chargeId ? draft.charges.find((item) => item.id === task.chargeId) : undefined
      if (charge && !charge.invoiceId) draft.charges = draft.charges.filter((item) => item.id !== charge.id)
      draft.tasks = draft.tasks.filter((item) => item.id !== task.id)
    })
    setNotice(`Se eliminó “${task.title}”.`)
  }

  return (
    <>
      <PageHeader title="Trabajos" subtitle="Organizá lo pendiente, seguí los avances y prepará la facturación." actions={<Button variant="primary" onClick={() => setModal({ open: true })}>+ Nuevo trabajo</Button>} />
      <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:hidden">
          <Button variant="ghost" aria-expanded={filtersOpen} aria-controls="task-filters" onClick={() => setFiltersOpen(!filtersOpen)}>{filtersOpen ? 'Ocultar filtros' : 'Filtros y búsqueda'}{hasFilters ? ' · activos' : ''}</Button>
          {hasFilters && !filtersOpen && <Button size="sm" variant="ghost" onClick={clearFilters}>Limpiar</Button>}
        </div>
        <div id="task-filters" className={cx('mt-3 sm:mt-0', !filtersOpen && 'hidden sm:block')}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Cliente">
            <Select value={client} onChange={(e) => setClient(e.target.value)}>
              <option value="">Todos los clientes</option>
              {data.clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </Field>
          <Field label="Categoría">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Todas las categorías</option>
              {Object.entries(taskCategoryLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
          <Field label="Facturación">
            <Select value={billing} onChange={(e) => setBilling(e.target.value)}>
              <option value="">Toda la facturación</option>
              <option value="no facturable">No facturable</option>
              <option value="previsto">Previsto</option>
              <option value="sin facturar">Listo para facturar</option>
              <option value="facturado">Facturado</option>
            </Select>
          </Field>
          <Field label="Buscar trabajos"><Input type="search" placeholder="Título, detalle o cliente" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-slate-100 pt-4">
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} className="accent-brand" /> Solo vencidos</label>
          {hasFilters && <Button size="sm" variant="ghost" onClick={clearFilters}>Limpiar filtros</Button>}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <label htmlFor="task-sort" className="text-sm text-slate-600">Ordenar por</label>
            <Select id="task-sort" className="w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="prioridad">Prioridad</option><option value="fecha">Fecha límite</option><option value="reciente">Más recientes</option>
            </Select>
          </div>
        </div>
        </div>
        <p className="mt-3 text-sm text-slate-500" aria-live="polite">{list.length} de {data.tasks.length} trabajos{hasFilters ? ' con estos filtros.' : '.'} Tus filtros se conservan en este navegador.</p>
      </div>
      {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{notice}</span><Button size="sm" variant="ghost" aria-label="Cerrar aviso" onClick={() => setNotice('')}><Icon name="close" /></Button></div>}
      {hasFilters && list.length === 0 && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-100 p-4"><p>No hay trabajos con estos filtros.</p><Button onClick={clearFilters}>Ver todos los trabajos</Button></div>}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        {columns.map((column) => {
          const allItems = list.filter((task) => task.status === column.key).sort((a, b) => {
            if (sort === 'reciente' || column.key === 'hecho') return (b.doneAt ?? b.createdAt).localeCompare(a.doneAt ?? a.createdAt)
            if (sort === 'fecha') return (a.dueDate || '9').localeCompare(b.dueDate || '9') || prio[a.priority] - prio[b.priority]
            return prio[a.priority] - prio[b.priority] || (a.dueDate || '9').localeCompare(b.dueDate || '9')
          })
          const items = column.key === 'hecho' && !showAllDone ? allItems.slice(0, 30) : allItems
          return (
            <Card key={column.key} title={<span className="flex items-center gap-2">{column.label}<span className="rounded-md bg-slate-100 px-2 py-0.5 text-sm font-medium tabular-nums text-slate-600">{allItems.length}</span></span>}>
              {items.length === 0 ? <Empty>{hasFilters ? 'Sin trabajos con estos filtros.' : column.empty}</Empty> : (
                <ul className="space-y-3 bg-slate-50/60 p-3">
                  {items.map((task) => {
                    const overdue = isOverdue(task)
                    const chargeState = billingState(task)
                    return (
                      <li key={task.id} className="rounded-lg border border-slate-200 bg-white p-4">
                        <button className="block w-full cursor-pointer rounded text-left" aria-label={`Editar trabajo: ${task.title}`} onClick={() => setModal({ open: true, task })}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <span className={cx('min-w-0 flex-1 break-words text-base font-semibold leading-snug', task.status === 'hecho' ? 'text-slate-600' : 'text-slate-900')}>{task.title}</span>
                            {task.status !== 'hecho' && <Badge value={task.priority} />}
                          </div>
                          {task.description && <p className="mt-2 line-clamp-2 break-words text-sm leading-relaxed text-slate-600">{task.description}</p>}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Badge value={task.category}>{taskCategoryLabel[task.category]}</Badge>
                            <Badge value={chargeState}>{chargeState === 'sin facturar' ? 'listo para facturar' : chargeState}</Badge>
                          </div>
                          {task.billable && <div className="mt-2 text-sm font-medium tabular-nums text-slate-700">{money((task.billingQuantity ?? 1) * (task.billingUnitPrice ?? 0))}</div>}
                        </button>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                          <Link to={`/clientes/${task.clientId}`} className="font-medium text-brand hover:underline">{clientNames.get(task.clientId) ?? 'Cliente no disponible'}</Link>
                          {task.dueDate && <span className={overdue ? 'font-medium text-red-700' : 'text-slate-500'}>{overdue ? 'Vencido · ' : 'Vence '}{fmtDate(task.dueDate)}</span>}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                          {column.key !== 'pendiente' && chargeState !== 'facturado' && <Button size="sm" variant="ghost" aria-label={`Volver ${task.title} a ${column.key === 'hecho' ? 'En curso' : 'Pendiente'}`} title={column.key === 'hecho' ? 'Volver a En curso' : 'Volver a Pendiente'} onClick={() => move(task, column.key === 'hecho' ? 'en_curso' : 'pendiente')}><Icon name="left" /></Button>}
                          {column.key !== 'hecho' && <Button size="sm" onClick={() => move(task, column.key === 'pendiente' ? 'en_curso' : 'hecho')}><Icon name={column.key === 'en_curso' ? 'check' : 'right'} />{column.key === 'en_curso' ? 'Terminar' : 'Iniciar'}</Button>}
                          {chargeState !== 'facturado' && <Button size="sm" variant="danger" className="ml-auto" aria-label={`Eliminar trabajo: ${task.title}`} title="Eliminar trabajo" onClick={() => remove(task)}><Icon name="trash" /></Button>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {items.length < allItems.length && <div className="p-3"><Button className="w-full" onClick={() => setShowAllDone(true)}>Ver {allItems.length - items.length} trabajos más</Button></div>}
            </Card>
          )
        })}
      </div>
      {historicalCharges.length > 0 && <Card className="mt-6" title="Cargos anteriores" actions={<span className="text-sm text-slate-500">Registros creados antes del flujo unificado</span>}><ChargesTable charges={historicalCharges} showClient onEdit={setChargeModal} /></Card>}
      <TaskModal open={modal.open} task={modal.task} clientId={client || undefined} onSaved={(saved) => setNotice(`“${saved.title}” ${modal.task ? 'se actualizó' : 'se agregó'}.${hasFilters ? ' Si no aparece, revisá los filtros activos.' : ''}`)} onClose={() => setModal({ open: false })} />
      <CompleteTaskModal task={completing} onClose={() => setCompleting(null)} />
      <ChargeModal open={!!chargeModal} charge={chargeModal} onClose={() => setChargeModal(undefined)} />
    </>
  )
}
