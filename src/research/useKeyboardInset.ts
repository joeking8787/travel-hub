import { useEffect, useState } from 'react'

/** How much of the bottom of the page a phone's on-screen keyboard covers, in pixels. */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const measure = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop
      // Less than this is the browser's own bar, and a zoomed page has no such gap to fill.
      setInset(viewport.scale === 1 && covered > 100 ? Math.round(covered) : 0)
    }
    measure()
    viewport.addEventListener('resize', measure)
    viewport.addEventListener('scroll', measure)
    return () => {
      viewport.removeEventListener('resize', measure)
      viewport.removeEventListener('scroll', measure)
    }
  }, [])
  return inset
}
