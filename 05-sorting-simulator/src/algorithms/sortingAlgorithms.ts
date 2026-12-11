export const ALGORITHMS = [
  'bubble',
  'selection',
  'insertion',
  'quick',
  'merge',
  'heap',
  'radix',
] as const

export type SortAlgorithm = (typeof ALGORITHMS)[number]

export type SortOperation =
  | { type: 'compare'; indices: [number, number] }
  | { type: 'swap'; indices: [number, number] }
  | { type: 'write'; index: number; value: number }

export function isSortAlgorithm(value: unknown): value is SortAlgorithm {
  return typeof value === 'string' && ALGORITHMS.some((algorithm) => algorithm === value)
}

function* compare(
  left: number,
  right: number,
): Generator<SortOperation, number> {
  yield { type: 'compare', indices: [left, right] }
  return 1
}

function* swap(
  values: number[],
  left: number,
  right: number,
): Generator<SortOperation, number> {
  if (left === right) return 0
  ;[values[left], values[right]] = [values[right], values[left]]
  yield { type: 'swap', indices: [left, right] }
  return 1
}

export function* bubbleSort(values: number[]): Generator<SortOperation, number> {
  let steps = 0
  for (let end = values.length - 1; end > 0; end--) {
    let swapped = false
    for (let index = 0; index < end; index++) {
      yield* compare(index, index + 1)
      steps++
      if (values[index] > values[index + 1]) {
        yield* swap(values, index, index + 1)
        steps++
        swapped = true
      }
    }
    if (!swapped) break
  }
  return steps
}

export function* selectionSort(values: number[]): Generator<SortOperation, number> {
  let steps = 0
  for (let start = 0; start < values.length - 1; start++) {
    let smallest = start
    for (let index = start + 1; index < values.length; index++) {
      yield* compare(smallest, index)
      steps++
      if (values[index] < values[smallest]) smallest = index
    }
    if (smallest !== start) {
      yield* swap(values, start, smallest)
      steps++
    }
  }
  return steps
}

export function* insertionSort(values: number[]): Generator<SortOperation, number> {
  let steps = 0
  for (let index = 1; index < values.length; index++) {
    let current = index
    while (current > 0) {
      yield* compare(current - 1, current)
      steps++
      if (values[current - 1] <= values[current]) break
      yield* swap(values, current - 1, current)
      steps++
      current--
    }
  }
  return steps
}

export function* quickSort(values: number[]): Generator<SortOperation, number> {
  let steps = 0
  const sort = function* (low: number, high: number): Generator<SortOperation, void> {
    if (low >= high) return

    const pivot = values[high]
    let boundary = low
    for (let index = low; index < high; index++) {
      yield* compare(index, high)
      steps++
      if (values[index] < pivot) {
        if (boundary !== index) {
          yield* swap(values, boundary, index)
          steps++
        }
        boundary++
      }
    }
    if (boundary !== high) {
      yield* swap(values, boundary, high)
      steps++
    }
    yield* sort(low, boundary - 1)
    yield* sort(boundary + 1, high)
  }

  yield* sort(0, values.length - 1)
  return steps
}

export function* mergeSort(values: number[]): Generator<SortOperation, number> {
  let steps = 0
  const sort = function* (start: number, end: number): Generator<SortOperation, void> {
    if (end - start < 2) return
    const middle = Math.floor((start + end) / 2)
    yield* sort(start, middle)
    yield* sort(middle, end)

    const merged = values.slice(start, end)
    let left = 0
    let right = middle - start
    const leftEnd = right
    const rightEnd = merged.length
    for (let target = start; target < end; target++) {
      let source: number
      if (left >= leftEnd) {
        source = right++
      } else if (right >= rightEnd) {
        source = left++
      } else {
        yield* compare(start + left, start + right)
        steps++
        source = merged[left] <= merged[right] ? left++ : right++
      }
      values[target] = merged[source]
      yield { type: 'write', index: target, value: values[target] }
      steps++
    }
  }

  yield* sort(0, values.length)
  return steps
}

export function* heapSort(values: number[]): Generator<SortOperation, number> {
  let steps = 0
  const siftDown = function* (size: number, root: number): Generator<SortOperation, void> {
    let largest = root
    const left = root * 2 + 1
    const right = left + 1
    if (left < size) {
      yield* compare(largest, left)
      steps++
      if (values[left] > values[largest]) largest = left
    }
    if (right < size) {
      yield* compare(largest, right)
      steps++
      if (values[right] > values[largest]) largest = right
    }
    if (largest !== root) {
      yield* swap(values, root, largest)
      steps++
      yield* siftDown(size, largest)
    }
  }

  for (let root = Math.floor(values.length / 2) - 1; root >= 0; root--) {
    yield* siftDown(values.length, root)
  }
  for (let end = values.length - 1; end > 0; end--) {
    yield* swap(values, 0, end)
    steps++
    yield* siftDown(end, 0)
  }
  return steps
}

export function* radixSort(values: number[]): Generator<SortOperation, number> {
  if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new Error('Radix sort requires non-negative safe integers.')
  }
  let steps = 0
  const maximum = Math.max(0, ...values)
  for (let exponent = 1; Math.floor(maximum / exponent) > 0; exponent *= 10) {
    const counts = Array<number>(10).fill(0)
    const output = Array<number>(values.length)
    for (const value of values) {
      counts[Math.floor(value / exponent) % 10]++
      steps++
    }
    for (let index = 1; index < counts.length; index++) {
      counts[index] += counts[index - 1]
    }
    for (let index = values.length - 1; index >= 0; index--) {
      const digit = Math.floor(values[index] / exponent) % 10
      output[--counts[digit]] = values[index]
      steps++
    }
    for (let index = 0; index < values.length; index++) {
      values[index] = output[index]
      yield { type: 'write', index, value: values[index] }
      steps++
    }
  }
  return steps
}

export function createSortGenerator(
  algorithm: SortAlgorithm,
  values: number[],
): Generator<SortOperation, number> {
  switch (algorithm) {
    case 'bubble':
      return bubbleSort(values)
    case 'selection':
      return selectionSort(values)
    case 'insertion':
      return insertionSort(values)
    case 'quick':
      return quickSort(values)
    case 'merge':
      return mergeSort(values)
    case 'heap':
      return heapSort(values)
    case 'radix':
      return radixSort(values)
  }
}
