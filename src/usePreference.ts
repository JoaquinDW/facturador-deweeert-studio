import { useState, type SetStateAction } from 'react'
import { readPreference, writePreference } from './preferences'

/** Small, local UI preferences; never stores work descriptions or billing data. */
export function usePreference<T extends string | boolean>(key: string, fallback: T, valid?: (value: unknown) => boolean) {
  const [stored, setStored] = useState<T>(() => readPreference(key, fallback, valid))
  const value = valid && !valid(stored) ? fallback : stored
  const set = (next: SetStateAction<T>) => {
    const resolved = typeof next === 'function' ? next(value) : next
    writePreference(key, resolved)
    setStored(resolved)
  }
  return [value, set] as const
}
