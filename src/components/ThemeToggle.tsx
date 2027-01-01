import { Moon, Sun } from 'lucide-react'
import { setTheme, useTheme } from '../theme'

export function ThemeToggle() {
  const next = useTheme() === 'dark' ? 'light' : 'dark'
  const Icon = next === 'light' ? Sun : Moon
  return (
    <button
      type="button"
      aria-label={`Use ${next} mode`}
      title={`Use ${next} mode`}
      onClick={() => setTheme(next)}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-2 hover:bg-hover"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  )
}
