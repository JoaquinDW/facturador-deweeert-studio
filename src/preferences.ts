const PREFIX = 'facturador:preferences:v1:'

export function readPreference<T>(key: string, fallback: T, valid: (value: unknown) => boolean = (value) => typeof value === typeof fallback): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw === null) return fallback
    const value: unknown = JSON.parse(raw)
    return valid(value) ? value as T : fallback
  } catch {
    return fallback
  }
}

export function writePreference<T>(key: string, value: T) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Preferences are optional: restricted storage must never block a form.
  }
}

export const isOneOf = <T extends string>(values: readonly T[]) => (value: unknown): value is T =>
  typeof value === 'string' && values.includes(value as T)

export function preferredClient(clients: readonly { id: string; active: boolean }[], remembered: string, context?: string) {
  if (context && clients.some((client) => client.id === context)) return context
  if (clients.some((client) => client.id === remembered && client.active)) return remembered
  return clients.find((client) => client.active)?.id ?? ''
}
