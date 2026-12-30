import { useCallback, useEffect, useRef, useState } from 'react'

// Morph-button state (dissolve idle->loading->done + uiarc action swap,
// reimplemented): the button you tapped confirms in the same spot.
// Working only shows after 150ms, so a fast clipboard never flashes a
// spinner. fn returns false for failure, 'idle' for a user cancel
// (share sheet dismissed), anything else for done.
export function useActionSwap(resetMs = 2500) {
  const [phase, setPhase] = useState('idle') // idle | working | done | failed
  const timers = useRef([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const run = useCallback(
    async (fn) => {
      timers.current.forEach(clearTimeout)
      timers.current = [setTimeout(() => setPhase('working'), 150)]
      let result
      try {
        result = await fn()
      } catch {
        result = false
      }
      timers.current.forEach(clearTimeout)
      const next = result === 'idle' ? 'idle' : result === false ? 'failed' : 'done'
      setPhase(next)
      if (next !== 'idle') timers.current = [setTimeout(() => setPhase('idle'), resetMs)]
      return next
    },
    [resetMs],
  )

  return [phase, run]
}
