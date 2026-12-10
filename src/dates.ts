const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Días transcurridos desde una fecha ISO (YYYY-MM-DD) hasta hoy, en hora local. */
export const daysSince = (iso: string, today = localToday()) => {
  const toUTC = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUTC(today) - toUTC(iso)) / 86_400_000)
}
