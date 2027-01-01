const BASE =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border px-4 font-semibold disabled:cursor-default disabled:opacity-60'

export const PRIMARY_BUTTON = `${BASE} border-brand bg-brand text-surface hover:bg-brand-hover`
export const SECONDARY_BUTTON = `${BASE} border-line-strong bg-surface text-ink-2 hover:bg-hover`
export const DANGER_BUTTON = `${BASE} border-alert-line bg-surface text-alert hover:bg-alert-soft`

/** A filter that is on when `aria-pressed`. */
export const FILTER_CHIP =
  'h-11 min-w-11 cursor-pointer rounded-full border border-line bg-surface max-w-full truncate px-3 text-[12px] font-semibold text-ink-2 hover:bg-hover aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-surface lg:h-7 lg:min-w-7 lg:px-2.5'
