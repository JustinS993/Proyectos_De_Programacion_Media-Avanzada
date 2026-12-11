import { isSortAlgorithm } from './sortingAlgorithms'
import type { SortAlgorithm } from './sortingAlgorithms'

export interface SortHistoryItem {
  id: string
  algorithm: SortAlgorithm
  arraySize: number
  timeMs: number
  steps: number
  timestamp: string
}

export const SORT_HISTORY_KEY = 'sortHistory'
export const MAX_HISTORY_ITEMS = 20

function isSortHistoryItem(value: unknown): value is SortHistoryItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<SortHistoryItem>
  return typeof item.id === 'string'
    && item.id.length > 0
    && isSortAlgorithm(item.algorithm)
    && Number.isSafeInteger(item.arraySize)
    && (item.arraySize ?? 0) > 0
    && Number.isFinite(item.timeMs)
    && (item.timeMs ?? -1) >= 0
    && Number.isSafeInteger(item.steps)
    && (item.steps ?? -1) >= 0
    && typeof item.timestamp === 'string'
    && Number.isFinite(Date.parse(item.timestamp))
}

export function parseSortHistory(value: unknown): SortHistoryItem[] {
  if (!Array.isArray(value)) return []
  return value
    .filter(isSortHistoryItem)
    .slice(0, MAX_HISTORY_ITEMS)
}

export function readSortHistory(storage: Storage): {
  items: SortHistoryItem[]
  error: string | null
} {
  try {
    const saved = storage.getItem(SORT_HISTORY_KEY)
    if (saved === null) return { items: [], error: null }
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) {
      return { items: [], error: 'El historial guardado no tiene un formato válido.' }
    }
    const items = parseSortHistory(parsed)
    const error = items.length !== parsed.length
      ? 'Se omitieron registros inválidos del historial guardado.'
      : null
    return { items, error }
  } catch {
    return {
      items: [],
      error: 'No se pudo leer el historial del navegador. Revisa la configuración del almacenamiento local.',
    }
  }
}
