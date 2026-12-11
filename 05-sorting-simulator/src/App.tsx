import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  Download,
  History,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Split,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import gifshot from 'gifshot'
import html2canvas from 'html2canvas'
import { SortVisualizer } from './components/SortVisualizer'
import {
  ALGORITHMS,
  isSortAlgorithm,
} from './algorithms/sortingAlgorithms'
import type {
  SortAlgorithm,
  SortOperation,
} from './algorithms/sortingAlgorithms'
import type {
  SortWorkerRequest,
  SortWorkerResponse,
} from './algorithms/sortWorkerProtocol'
import {
  MAX_HISTORY_ITEMS,
  readSortHistory,
  SORT_HISTORY_KEY,
} from './algorithms/sortHistory'
import type { SortHistoryItem } from './algorithms/sortHistory'
import { cn } from './utils/cn'
import type { Bar, BarStatus } from './types'

const INITIAL_COUNT = 30
const MIN_VALUE = 10
const MAX_VALUE = 100
const MAX_RECORDING_FRAMES = 120
const FRAME_CAPTURE_INTERVAL_MS = 250

interface SortResult {
  steps: number
  timeMs: number
}

function generateArray(size = INITIAL_COUNT): Bar[] {
  return Array.from({ length: size }, (_, index) => ({
    value: Math.floor(Math.random() * (MAX_VALUE - MIN_VALUE + 1) + MIN_VALUE),
    status: 'default',
    id: index,
  }))
}

function loadSavedHistory() {
  try {
    return readSortHistory(window.localStorage)
  } catch {
    return {
      items: [],
      error: 'No se pudo acceder al historial del navegador.',
    }
  }
}

function waitForStep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve()
      return
    }

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', handleAbort)
      resolve()
    }, ms)
    const handleAbort = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', handleAbort)
      resolve()
    }
    signal.addEventListener('abort', handleAbort, { once: true })
  })
}

export default function App() {
  const [bars1, setBars1] = useState<Bar[]>(generateArray)
  const [bars2, setBars2] = useState<Bar[]>(generateArray)
  const [isSorting, setIsSorting] = useState(false)
  const [speed, setSpeed] = useState(50)
  const [algorithm1, setAlgorithm1] = useState<SortAlgorithm>('bubble')
  const [algorithm2, setAlgorithm2] = useState<SortAlgorithm>('quick')
  const [showComparison, setShowComparison] = useState(false)
  const [savedHistory] = useState(loadSavedHistory)
  const [history, setHistory] = useState<SortHistoryItem[]>(savedHistory.items)
  const [historyError, setHistoryError] = useState<string | null>(savedHistory.error)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingFrameCount, setRecordingFrameCount] = useState(0)
  const [isExportingGif, setIsExportingGif] = useState(false)
  const [recordingError, setRecordingError] = useState<string | null>(null)

  const abortControllerRef = useRef<AbortController | null>(null)
  const workersRef = useRef(new Set<Worker>())
  const captureRootRef = useRef<HTMLDivElement>(null)
  const historyRef = useRef<SortHistoryItem[]>(savedHistory.items)
  const framesRef = useRef<string[]>([])
  const recordingActiveRef = useRef(false)
  const recordingGenerationRef = useRef(0)
  const lastFrameCaptureAtRef = useRef(0)
  const frameCapturePendingRef = useRef(false)
  const gifExportGenerationRef = useRef(0)

  const saveHistory = useCallback((item: SortHistoryItem) => {
    const nextHistory = [item, ...historyRef.current].slice(0, MAX_HISTORY_ITEMS)
    historyRef.current = nextHistory
    setHistory(nextHistory)
    try {
      window.localStorage.setItem(SORT_HISTORY_KEY, JSON.stringify(nextHistory))
      setHistoryError(null)
    } catch {
      setHistoryError('No se pudo guardar el historial en el almacenamiento local.')
    }
  }, [])

  const recordFrame = useCallback(async () => {
    if (
      !recordingActiveRef.current
      || frameCapturePendingRef.current
      || framesRef.current.length >= MAX_RECORDING_FRAMES
      || Date.now() - lastFrameCaptureAtRef.current < FRAME_CAPTURE_INTERVAL_MS
    ) {
      return
    }

    const root = captureRootRef.current
    if (!root) return

    const generation = recordingGenerationRef.current
    frameCapturePendingRef.current = true
    lastFrameCaptureAtRef.current = Date.now()
    try {
      const canvas = await html2canvas(root, {
        backgroundColor: '#0f172a',
        scale: 0.6,
        logging: false,
        useCORS: true,
      })
      if (generation !== recordingGenerationRef.current) return

      framesRef.current = [...framesRef.current, canvas.toDataURL('image/png')]
      setRecordingFrameCount(framesRef.current.length)
      if (framesRef.current.length >= MAX_RECORDING_FRAMES) {
        recordingActiveRef.current = false
        setIsRecording(false)
        setRecordingError(`Se alcanzó el límite de ${MAX_RECORDING_FRAMES} frames.`)
      }
    } catch (error) {
      if (generation === recordingGenerationRef.current) {
        setRecordingError(
          error instanceof Error ? `No se pudo capturar el frame: ${error.message}` : 'No se pudo capturar el frame.',
        )
      }
    } finally {
      frameCapturePendingRef.current = false
    }
  }, [])

  const cancelPendingRecording = useCallback(() => {
    recordingActiveRef.current = false
    recordingGenerationRef.current++
    setIsRecording(false)
  }, [])

  const animateOperation = useCallback(async (
    operation: SortOperation,
    bars: Bar[],
    setBars: React.Dispatch<React.SetStateAction<Bar[]>>,
    signal: AbortSignal,
    delay: number,
  ) => {
    if (signal.aborted) return

    const affectedIndices = operation.type === 'write'
      ? [operation.index]
      : operation.indices
    if (operation.type === 'swap') {
      const [left, right] = operation.indices
      ;[bars[left].value, bars[right].value] = [bars[right].value, bars[left].value]
    } else if (operation.type === 'write') {
      bars[operation.index].value = operation.value
    }

    const activeStatus: BarStatus = operation.type === 'compare' ? 'comparing' : 'swapping'
    for (const index of affectedIndices) bars[index].status = activeStatus
    setBars([...bars])
    await recordFrame()
    await waitForStep(delay, signal)
    if (signal.aborted) return

    for (const index of affectedIndices) {
      if (bars[index].status !== 'sorted') bars[index].status = 'default'
    }
    setBars([...bars])
  }, [recordFrame])

  const runWorkerSort = useCallback((
    algorithm: SortAlgorithm,
    bars: Bar[],
    setBars: React.Dispatch<React.SetStateAction<Bar[]>>,
    signal: AbortSignal,
    delay: number,
  ): Promise<SortResult | null> => new Promise((resolve, reject) => {
    const id = crypto.randomUUID()
    const worker = new Worker(
      new URL('./algorithms/sort.worker.ts', import.meta.url),
      { type: 'module' },
    )
    workersRef.current.add(worker)
    const startedAt = performance.now()
    let finished = false

    const cleanup = () => {
      if (finished) return
      finished = true
      signal.removeEventListener('abort', abortRun)
      worker.terminate()
      workersRef.current.delete(worker)
    }
    const abortRun = () => {
      const cancelMessage: SortWorkerRequest = { type: 'cancel', id }
      worker.postMessage(cancelMessage)
      cleanup()
      resolve(null)
    }
    const failRun = (error: Error) => {
      const cancelMessage: SortWorkerRequest = { type: 'cancel', id }
      worker.postMessage(cancelMessage)
      cleanup()
      reject(error)
    }

    signal.addEventListener('abort', abortRun, { once: true })
    worker.onerror = (event) => {
      event.preventDefault()
      failRun(new Error(event.message || 'El Web Worker falló.'))
    }
    worker.onmessage = ({ data }: MessageEvent<SortWorkerResponse>) => {
      if (finished || data.id !== id) return
      if (data.type === 'error') {
        failRun(new Error(data.message))
        return
      }
      if (data.type === 'complete') {
        bars.forEach((bar) => { bar.status = 'sorted' })
        setBars([...bars])
        void recordFrame().finally(() => {
          cleanup()
          resolve({ steps: data.steps, timeMs: performance.now() - startedAt })
        })
        return
      }

      void animateOperation(data.operation, bars, setBars, signal, delay)
        .then(() => {
          if (finished) return
          if (signal.aborted) {
            abortRun()
            return
          }
          const continueMessage: SortWorkerRequest = { type: 'continue', id }
          worker.postMessage(continueMessage)
        })
        .catch((error: unknown) => {
          failRun(error instanceof Error ? error : new Error('No se pudo animar el paso.'))
        })
    }

    const startMessage: SortWorkerRequest = {
      type: 'start',
      id,
      algorithm,
      values: bars.map((bar) => bar.value),
    }
    worker.postMessage(startMessage)
  }), [animateOperation, recordFrame])

  const resetArrays = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    cancelPendingRecording()
    const nextArray = generateArray()
    setBars1(nextArray)
    setBars2(nextArray.map((bar) => ({ ...bar })))
    setIsSorting(false)
    framesRef.current = []
    setRecordingFrameCount(0)
    setRecordingError(null)
  }, [cancelPendingRecording])

  const handleComparisonToggle = () => {
    if (isSorting) return
    const nextComparison = !showComparison
    setShowComparison(nextComparison)
    const nextArray = generateArray()
    setBars1(nextArray)
    setBars2(nextArray.map((bar) => ({ ...bar })))
  }

  const handleSort = async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
      cancelPendingRecording()
      setBars1((current) => current.map((bar) => ({ ...bar, status: 'default' })))
      setBars2((current) => current.map((bar) => ({ ...bar, status: 'default' })))
      setIsSorting(false)
      return
    }

    const controller = new AbortController()
    abortControllerRef.current = controller
    setIsSorting(true)
    setRecordingError(null)
    framesRef.current = []
    setRecordingFrameCount(0)
    recordingActiveRef.current = true
    recordingGenerationRef.current++
    lastFrameCaptureAtRef.current = 0
    setIsRecording(true)

    const firstArray = bars1.map((bar) => ({ ...bar, status: 'default' as const }))
    const secondArray = bars2.map((bar) => ({ ...bar, status: 'default' as const }))
    setBars1(firstArray)
    setBars2(secondArray)
    const delay = 101 - speed

    try {
      const runs = [
        runWorkerSort(algorithm1, firstArray, setBars1, controller.signal, delay),
      ]
      if (showComparison) {
        runs.push(runWorkerSort(algorithm2, secondArray, setBars2, controller.signal, delay))
      }
      const results = await Promise.all(runs)
      if (!controller.signal.aborted) {
        results.forEach((result, index) => {
          if (!result) return
          saveHistory({
            id: crypto.randomUUID(),
            algorithm: index === 0 ? algorithm1 : algorithm2,
            arraySize: index === 0 ? firstArray.length : secondArray.length,
            timeMs: result.timeMs,
            steps: result.steps,
            timestamp: new Date().toISOString(),
          })
        })
      }
    } catch (error) {
      controller.abort()
      setRecordingError(error instanceof Error ? error.message : 'No se pudo completar el ordenamiento.')
      cancelPendingRecording()
    } finally {
      recordingActiveRef.current = false
      setIsRecording(false)
      setIsSorting(false)
      if (abortControllerRef.current === controller) abortControllerRef.current = null
    }
  }

  const exportGIF = () => {
    if (isExportingGif) {
      gifExportGenerationRef.current++
      setIsExportingGif(false)
      setRecordingError('Se descartará el resultado; GIFSHOT no permite detener una codificación iniciada.')
      return
    }
    if (framesRef.current.length === 0) {
      setRecordingError('No hay frames disponibles para exportar.')
      return
    }

    const generation = ++gifExportGenerationRef.current
    setIsExportingGif(true)
    setRecordingError(null)
    try {
      gifshot.createGIF({
        images: [...framesRef.current],
        gifWidth: 1200,
        gifHeight: 600,
        interval: FRAME_CAPTURE_INTERVAL_MS / 1000,
        numFrames: framesRef.current.length,
        sampleInterval: 1,
        numWorkers: 2,
        backgroundColor: '#0f172a',
        fontWeight: 'bold',
        fontFamily: 'Arial',
        frameDuration: FRAME_CAPTURE_INTERVAL_MS / 10,
        onComplete: (result) => {
          if (generation !== gifExportGenerationRef.current) return
          setIsExportingGif(false)
          if (result.error || !result.image) {
            setRecordingError('No se pudo crear el GIF.')
            return
          }
          const anchor = document.createElement('a')
          anchor.href = result.image
          anchor.download = `sorting-${Date.now()}.gif`
          anchor.click()
        },
      })
    } catch (error) {
      if (generation === gifExportGenerationRef.current) {
        setIsExportingGif(false)
        setRecordingError(
          error instanceof Error ? `No se pudo iniciar el GIF: ${error.message}` : 'No se pudo iniciar el GIF.',
        )
      }
    }
  }

  const clearRecording = () => {
    const wasExportingGif = isExportingGif
    gifExportGenerationRef.current++
    setIsExportingGif(false)
    cancelPendingRecording()
    framesRef.current = []
    setRecordingFrameCount(0)
    setRecordingError(
      wasExportingGif
        ? 'Se descartó el resultado; GIFSHOT no permite detener una codificación iniciada.'
        : null,
    )
  }

  useEffect(() => () => {
    abortControllerRef.current?.abort()
    recordingActiveRef.current = false
    recordingGenerationRef.current++
    gifExportGenerationRef.current++
    workersRef.current.forEach((worker) => worker.terminate())
    workersRef.current.clear()
  }, [])

  return (
    <div ref={captureRootRef} className="min-h-screen w-full p-4 md:p-8 flex flex-col items-center gap-6">
      <header className="text-center space-y-2">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 via-emerald-400 to-purple-400 bg-clip-text text-transparent">
          Sorting Visualizer Pro
        </h1>
        <p className="text-slate-400">Visualiza, compara y exporta algoritmos de ordenamiento</p>
      </header>

      <div className="w-full max-w-7xl bg-slate-800/50 p-6 rounded-2xl border border-slate-700 backdrop-blur-sm flex flex-wrap items-center gap-4 justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-blue-400" />
            <select
              aria-label="Algoritmo principal"
              className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={algorithm1}
              onChange={(event) => {
                if (isSortAlgorithm(event.currentTarget.value)) setAlgorithm1(event.currentTarget.value)
              }}
              disabled={isSorting}
            >
              {ALGORITHMS.map((algorithm) => (
                <option key={algorithm} value={algorithm}>{algorithm[0].toUpperCase() + algorithm.slice(1)}</option>
              ))}
            </select>
          </div>

          {showComparison && (
            <div className="flex items-center gap-2">
              <span className="text-slate-400">VS</span>
              <select
                aria-label="Algoritmo de comparación"
                className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                value={algorithm2}
                onChange={(event) => {
                  if (isSortAlgorithm(event.currentTarget.value)) setAlgorithm2(event.currentTarget.value)
                }}
                disabled={isSorting}
              >
                {ALGORITHMS.map((algorithm) => (
                  <option key={algorithm} value={algorithm}>{algorithm[0].toUpperCase() + algorithm.slice(1)}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleComparisonToggle}
            disabled={isSorting}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all disabled:opacity-50',
              showComparison
                ? 'bg-purple-600 text-white shadow-purple-900/20'
                : 'bg-slate-700 hover:bg-slate-600 text-slate-200',
            )}
          >
            <Split className="w-4 h-4" />
            {showComparison ? 'Hide Comparison' : 'Compare'}
          </button>
        </div>

        <div className="flex items-center gap-4 flex-1 min-w-[200px]">
          <Zap className="w-5 h-5 text-yellow-400" />
          <input
            aria-label="Velocidad"
            type="range"
            min="1"
            max="100"
            value={speed}
            onChange={(event) => setSpeed(Number.parseInt(event.currentTarget.value, 10))}
            className="flex-1 accent-blue-500"
          />
          <span className="text-sm font-mono text-slate-400 w-8">{speed}%</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSort()}
            aria-label={isSorting ? 'Detener ordenamiento' : 'Iniciar ordenamiento'}
            className={cn(
              'flex items-center gap-2 px-6 py-2 rounded-lg font-semibold transition-all',
              isSorting
                ? 'bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30'
                : 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white hover:opacity-90 shadow-lg',
            )}
          >
            {isSorting ? <><Pause className="w-4 h-4" /> Stop</> : <><Play className="w-4 h-4" /> Start</>}
          </button>
          <button
            type="button"
            onClick={resetArrays}
            aria-label="Regenerar datos"
            className="p-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={exportGIF}
            disabled={!isExportingGif && recordingFrameCount === 0}
            aria-label={isExportingGif ? 'Descartar resultado GIF' : 'Exportar GIF'}
            className="p-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            {isExportingGif ? <X className="w-5 h-5" /> : <Download className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={clearRecording}
            disabled={recordingFrameCount === 0 && !isExportingGif}
            aria-label="Borrar frames grabados"
            className="p-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-7xl flex items-center justify-between text-sm text-slate-400" aria-live="polite">
        <span>{isRecording ? `Grabando: ${recordingFrameCount}/${MAX_RECORDING_FRAMES} frames` : `${recordingFrameCount} frames listos para exportar`}</span>
        {recordingError && <span role="alert" className="text-red-400">{recordingError}</span>}
      </div>

      <div className="flex-1 w-full max-w-7xl gap-4 flex flex-col md:flex-row">
        <SortVisualizer bars={bars1} algorithm={algorithm1} />
        {showComparison && (
          <SortVisualizer bars={bars2} algorithm={algorithm2} comparison />
        )}
      </div>

      <div className="w-full max-w-7xl bg-slate-800/50 rounded-2xl border border-slate-700 p-6">
        <h3 className="text-xl font-semibold text-slate-200 mb-4 flex items-center gap-2">
          <History className="w-5 h-5 text-yellow-400" />
          Execution History
        </h3>
        {historyError && <p role="alert" className="mb-3 text-sm text-amber-300">{historyError}</p>}
        {history.length === 0 ? (
          <div className="text-center text-slate-500 py-8">
            <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No runs yet. Start sorting to see your history!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {history.map((item) => (
              <div key={item.id} className="bg-slate-900/70 p-4 rounded-xl border border-slate-700">
                <h4 className="font-bold text-blue-400 mb-2">
                  {item.algorithm.charAt(0).toUpperCase() + item.algorithm.slice(1)}
                </h4>
                <p className="text-slate-400 text-sm mb-1">Size: {item.arraySize}</p>
                <p className="text-slate-400 text-sm mb-1">Time: {(item.timeMs / 1000).toFixed(2)}s</p>
                <p className="text-slate-400 text-sm mb-1">Steps: {item.steps}</p>
                <p className="text-slate-500 text-xs mt-2">{new Date(item.timestamp).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="flex items-center gap-4 md:gap-8 text-slate-500 text-sm">
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-blue-500/60" /> <span>Normal</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-yellow-400" /> <span>Comparing</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-500" /> <span>Swapping</span></div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-400" /> <span>Sorted</span></div>
      </footer>
    </div>
  )
}
