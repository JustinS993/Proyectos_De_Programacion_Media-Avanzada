import type { SortAlgorithm, SortOperation } from './sortingAlgorithms'

export type SortWorkerRequest =
  | { type: 'start'; id: string; algorithm: SortAlgorithm; values: number[] }
  | { type: 'continue'; id: string }
  | { type: 'cancel'; id: string }

export type SortWorkerResponse =
  | { type: 'step'; id: string; operation: SortOperation }
  | { type: 'complete'; id: string; steps: number }
  | { type: 'error'; id: string; message: string }
