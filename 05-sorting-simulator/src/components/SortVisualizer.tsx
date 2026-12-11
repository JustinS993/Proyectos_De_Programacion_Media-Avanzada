import { memo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '../utils/cn'
import type { Bar } from '../types'
import type { SortAlgorithm } from '../algorithms/sortingAlgorithms'

interface SortVisualizerProps {
  bars: Bar[]
  algorithm: SortAlgorithm
  comparison?: boolean
}

export const SortVisualizer = memo(function SortVisualizer({
  bars,
  algorithm,
  comparison = false,
}: SortVisualizerProps) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="text-center text-slate-300 font-semibold mb-2">
        {algorithm.charAt(0).toUpperCase() + algorithm.slice(1)} Sort
      </div>
      <div className="flex-1 bg-slate-900/50 rounded-2xl border border-slate-800 p-4 flex items-end justify-center gap-1 min-h-[350px]">
        <AnimatePresence mode="popLayout">
          {bars.map((bar) => (
            <motion.div
              key={bar.id}
              layout
              initial={{ opacity: 0, scaleY: 0 }}
              animate={{ opacity: 1, scaleY: 1, height: `${bar.value}%` }}
              exit={{ opacity: 0, scaleY: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className={cn(
                'flex-1 rounded-t-sm transition-colors duration-200 min-w-[3px]',
                !comparison && bar.status === 'default' && 'bg-blue-500/60',
                !comparison && bar.status === 'comparing' && 'bg-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.5)]',
                !comparison && bar.status === 'swapping' && 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]',
                !comparison && bar.status === 'sorted' && 'bg-emerald-400/80 shadow-[0_0_10px_rgba(52,211,153,0.3)]',
                comparison && bar.status === 'default' && 'bg-purple-500/60',
                comparison && bar.status === 'comparing' && 'bg-orange-400 shadow-[0_0_15px_rgba(251,146,60,0.5)]',
                comparison && bar.status === 'swapping' && 'bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.5)]',
                comparison && bar.status === 'sorted' && 'bg-cyan-400/80 shadow-[0_0_10px_rgba(34,211,238,0.3)]',
              )}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
})
