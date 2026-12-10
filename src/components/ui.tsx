import { Link } from 'react-router-dom'
import { periodLabel, shiftPeriod } from '../utils'
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ComponentProps, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
export function Button({ variant = 'secondary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap',
        size === 'sm' ? 'min-h-9 px-3 py-1.5 text-sm' : 'min-h-11 px-4 py-2.5 text-base',
        variant === 'primary' && 'bg-brand text-white hover:bg-brand-dark shadow-sm',
        variant === 'accent' && 'bg-accent text-white hover:opacity-90 shadow-sm',
        variant === 'secondary' && 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm',
        variant === 'ghost' && 'text-slate-600 hover:bg-slate-100',
        variant === 'danger' && 'text-red-600 hover:bg-red-50',
        className,
      )}
    />
  )
}

export function Field({ label, children, className, hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <label className={cx('block min-w-0', className)}>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm leading-relaxed text-slate-500">{hint}</span>}
    </label>
  )
}

const inputCls = 'min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-800 outline-none transition-colors placeholder:text-slate-500 hover:border-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500'
export const Input = ({ className, ...p }: ComponentProps<'input'>) => <input {...p} data-autofocus={p.autoFocus || undefined} className={cx(inputCls, className)} />
export const NumberInput = ({ value, onValue, className, ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number; onValue: (n: number) => void }) => (
  <input
    type="number"
    step="any"
    {...p}
    value={Number.isFinite(value) ? value : ''}
    onChange={(e) => onValue(e.target.value === '' ? 0 : Number(e.target.value))}
    className={cx(inputCls, 'tabular-nums', className)}
  />
)
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, 'pr-8', className)} />
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cx(inputCls, 'resize-y', className)} />

export function Card({ children, className, title, actions }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={cx('rounded-xl border border-slate-200 bg-white', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </header>
      )}
      <div className="card-content">{children}</div>
    </section>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-brand">{title}</h1>
        {subtitle && <p className="mt-1.5 text-base text-slate-600">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  )
}

const badgeColors: Record<string, string> = {
  pendiente: 'bg-amber-50 text-amber-700 ring-amber-200',
  en_curso: 'bg-sky-50 text-sky-700 ring-sky-200',
  hecho: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  emitida: 'bg-amber-50 text-amber-700 ring-amber-200',
  pagada: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  anulada: 'bg-slate-100 text-slate-500 ring-slate-200',
  alta: 'bg-rose-50 text-rose-700 ring-rose-200',
  media: 'bg-slate-50 text-slate-600 ring-slate-200',
  baja: 'bg-slate-50 text-slate-600 ring-slate-200',
  desarrollo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  gestion: 'bg-sky-50 text-sky-700 ring-sky-200',
  gasto: 'bg-orange-50 text-orange-700 ring-orange-200',
  otro: 'bg-slate-50 text-slate-600 ring-slate-200',
  facturado: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'sin facturar': 'bg-amber-50 text-amber-700 ring-amber-200',
  previsto: 'bg-violet-50 text-violet-700 ring-violet-200',
  'no facturable': 'bg-slate-50 text-slate-500 ring-slate-200',
}
const badgeLabels: Record<string, string> = { en_curso: 'en curso', gestion: 'gestión / comunicación' }
export function Badge({ value, children }: { value: string; children?: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', badgeColors[value] ?? badgeColors.otro)}>
      {children ?? badgeLabels[value] ?? value}
    </span>
  )
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (!open || !dialog.current) return
    const element = dialog.current
    const previousOverflow = document.body.style.overflow
    element.showModal()
    element.querySelector<HTMLInputElement>('[data-autofocus]')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
    }
  }, [open])
  return (
    <dialog ref={dialog} aria-labelledby={titleId} className={cx('app-dialog', wide ? 'max-w-3xl' : 'max-w-xl')} onCancel={(event) => { event.preventDefault(); onClose() }}>
      {open && <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 id={titleId} className="text-xl font-semibold text-slate-900">{title}</h2>
          <Button variant="ghost" size="sm" aria-label="Cerrar ventana" onClick={onClose}><Icon name="close" /></Button>
        </div>
        <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="modal-footer flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">{footer}</div>}
      </div>}
    </dialog>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-5 py-8 text-center text-base leading-relaxed text-slate-500">{children}</div>
}

export function Stat({ label, value, sub, tone, to }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'accent' | 'brand' | 'success'; to?: string }) {
  const body = (
    <>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className={cx('mt-2 text-2xl font-bold tabular-nums', tone === 'accent' ? 'text-accent' : tone === 'success' ? 'text-emerald-700' : 'text-brand')}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </>
  )
  const base = 'block rounded-xl border border-slate-200 bg-white p-5 shadow-sm'
  return to ? <Link to={to} className={cx(base, 'transition-colors hover:border-brand/40 hover:bg-slate-50')}>{body}</Link> : <div className={base}>{body}</div>
}

/** Selector de mes con flechas, salto directo y botón para volver al mes actual. */
export function PeriodPicker({ value, onChange, max, today }: { value: string; onChange: (p: string) => void; max?: string; today?: string }) {
  const atMax = !!max && value >= max
  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white shadow-sm">
        <button type="button" aria-label="Mes anterior" title="Mes anterior" className="min-h-11 min-w-11 cursor-pointer rounded-l-lg text-slate-500 hover:bg-slate-50 hover:text-brand" onClick={() => onChange(shiftPeriod(value, -1))}><span className="inline-flex justify-center"><Icon name="chevronLeft" /></span></button>
        <label className="relative min-w-36 cursor-pointer px-1 text-center text-sm font-medium hover:text-brand">
          <span aria-hidden="true">{periodLabel(value)}</span>
          <input
            type="month"
            aria-label="Elegir mes"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={value}
            max={max}
            onChange={(e) => e.target.value && onChange(max && e.target.value > max ? max : e.target.value)}
            onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* navegador sin showPicker */ } }}
          />
        </label>
        <button type="button" aria-label="Mes siguiente" title="Mes siguiente" disabled={atMax} className="min-h-11 min-w-11 cursor-pointer rounded-r-lg text-slate-500 hover:bg-slate-50 hover:text-brand disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent" onClick={() => onChange(shiftPeriod(value, 1))}><span className="inline-flex justify-center"><Icon name="chevronRight" /></span></button>
      </div>
      {today && value !== today && <Button size="sm" variant="ghost" onClick={() => onChange(today)}>Ir a {periodLabel(today).split(' ')[0].toLowerCase()}</Button>}
    </div>
  )
}

/** Control segmentado (pestañas compactas) para elegir una opción entre pocas. */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors', value === o.value ? 'bg-white text-brand shadow-sm' : 'text-slate-600 hover:text-slate-900')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const iconPaths = {
  close: 'M6 6l12 12M18 6L6 18',
  left: 'M19 12H5m7-7-7 7 7 7',
  right: 'M5 12h14m-7-7 7 7-7 7',
  check: 'M5 12l4 4L19 6',
  trash: 'M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6',
  chevronLeft: 'M15 18l-6-6 6-6',
  chevronRight: 'M9 18l6-6-6-6',
  download: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
} as const
export function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]} /></svg>
}

export const confirmAction = (msg: string) => window.confirm(msg)
export { cx }
