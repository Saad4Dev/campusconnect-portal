import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export function AnimatedNumber({ value, suffix = '', pad = 0, delay = 0 }: { value: number; suffix?: string; pad?: number; delay?: number }) {
  const reduced = useReducedMotion()
  const [current, setCurrent] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const start = performance.now() + delay * 1000
    const tick = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - start) / 1250))
      setCurrent(Math.round(value * (1 - Math.pow(1 - progress, 3))))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, delay, reduced])
  const display = reduced ? value : current
  return <span role="img" aria-label={`${value}${suffix}`}><span aria-hidden="true">{String(display).padStart(pad, '0')}{suffix}</span></span>
}
