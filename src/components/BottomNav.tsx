import type { Route } from '../routing'
import { NAV_ITEMS } from './navigation'

export function BottomNav({ route }: { route: Route }) {
  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="flex h-15">
        {NAV_ITEMS.map(({ route: target, label, shortLabel, icon: Icon }) => (
          <a
            key={target}
            href={`#/${target}`}
            aria-label={label}
            aria-current={route === target ? 'page' : undefined}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand"
          >
            <Icon aria-hidden className="size-5" />
            {shortLabel}
          </a>
        ))}
      </div>
    </nav>
  )
}
