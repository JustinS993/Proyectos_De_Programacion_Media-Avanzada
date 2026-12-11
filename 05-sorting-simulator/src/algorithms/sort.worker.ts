import { createSortGenerator, isSortAlgorithm } from './sortingAlgorithms'
import type { SortWorkerRequest, SortWorkerResponse } from './sortWorkerProtocol'

interface ActiveRun {
  cancelled: boolean
  resume?: () => void
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<SortWorkerRequest>) => void) | null
  postMessage: (message: SortWorkerResponse) => void
}
const activeRuns = new Map<string, ActiveRun>()

async function runSort(
  id: string,
  algorithm: unknown,
  inputValues: unknown,
  run: ActiveRun,
): Promise<void> {
  if (!isSortAlgorithm(algorithm)) {
    throw new Error('Unsupported sorting algorithm.')
  }
  if (
    !Array.isArray(inputValues)
    || !inputValues.every(
      (value: unknown) => typeof value === 'number'
        && Number.isSafeInteger(value)
        && value >= 0,
    )
  ) {
    throw new Error('Sorting input must contain non-negative safe integers.')
  }

  const values = inputValues as number[]
  const generator = createSortGenerator(algorithm, values)
  let steps = 0
  while (!run.cancelled) {
    const result = generator.next()
    if (result.done) {
      steps = result.value
      break
    }
    workerScope.postMessage({ type: 'step', id, operation: result.value })
    await new Promise<void>((resolve) => {
      run.resume = resolve
      if (run.cancelled) resolve()
    })
    run.resume = undefined
  }

  if (!run.cancelled) workerScope.postMessage({ type: 'complete', id, steps })
}

workerScope.onmessage = ({ data }) => {
  if (data.type === 'continue') {
    activeRuns.get(data.id)?.resume?.()
    return
  }
  if (data.type === 'cancel') {
    const run = activeRuns.get(data.id)
    if (run) {
      run.cancelled = true
      run.resume?.()
    }
    return
  }

  const run: ActiveRun = { cancelled: false }
  activeRuns.set(data.id, run)
  void runSort(data.id, data.algorithm, data.values, run)
    .catch((error: unknown) => {
      if (!run.cancelled) {
        workerScope.postMessage({
          type: 'error',
          id: data.id,
          message: error instanceof Error ? error.message : 'Sorting worker failed.',
        })
      }
    })
    .finally(() => {
      activeRuns.delete(data.id)
    })
}
