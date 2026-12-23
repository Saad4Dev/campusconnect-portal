import { useEffect, useRef, useState } from 'react'
import { whenVisible, useReducedMotionPreference } from '../lib/viewportMotion'

export function AnimatedNumber({ value, suffix = '', pad = 0, delay = 0 }: { value: number; suffix?: string; pad?: number; delay?: number }) {
  const reduced = useReducedMotionPreference()
  const ref = useRef<HTMLSpanElement>(null)
  const [current, setCurrent] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const element = ref.current
    if (!element) return
    const stop = whenVisible(element.closest('[data-motion-chart]') || element, () => {
      const start = performance.now() + delay * 1000
      const tick = (now: number) => {
        const progress = Math.max(0, Math.min(1, (now - start) / 1250))
        setCurrent(Math.round(value * (1 - Math.pow(1 - progress, 3))))
        if (progress < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    return () => { stop(); cancelAnimationFrame(frame) }
  }, [value, delay, reduced])
  const display = reduced ? value : current
  return <span ref={ref} className="animated-number" data-final={`${String(value).padStart(pad, '0')}${suffix}`} role="img" aria-label={`${value}${suffix}`}><span aria-hidden="true">{String(display).padStart(pad, '0')}{suffix}</span></span>
}
