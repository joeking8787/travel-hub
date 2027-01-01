import { FolderInput, Lock, Plus, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../components/buttons'
import { ThemeToggle } from '../components/ThemeToggle'
import { navigate } from '../routing'
import { driveConfigured } from '../sync/driveSync'
import { SECTION_LABEL } from './styles'
import { TEMPLATES } from './templates'

interface Props {
  busy: boolean
  error: ReactNode
  onDemo: () => void
  onImport: () => void
}

/** The landing page before there are any trips. */
export function BlankSlate({ busy, error, onDemo, onImport }: Props) {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4 md:py-10">
      <section className="hero-glow relative rounded-xl border border-line bg-surface/60 px-4 py-10 text-center md:px-10 md:py-14">
        <span className="absolute top-2 right-2 md:hidden">
          <ThemeToggle />
        </span>
        <h1 className="text-[28px] font-bold md:text-[36px]">Where to next?</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-2">
          Plan your next journey, build itineraries, and save travel notes. Everything works offline.
        </p>
        <div className="mx-auto mt-7 flex max-w-sm flex-col gap-3">
          <button type="button" disabled={busy} onClick={() => navigate('new')} className={`${PRIMARY_BUTTON} min-h-12`}>
            <Plus aria-hidden className="size-5" />
            Plan a new trip
          </button>
          <button type="button" disabled={busy} onClick={onDemo} className={SECONDARY_BUTTON}>
            <Sparkles aria-hidden className="size-4 text-brand" />
            Explore demo trip (5 days)
          </button>
          <button type="button" disabled={busy} onClick={onImport} className={SECONDARY_BUTTON}>
            <FolderInput aria-hidden className="size-4 text-brand" />
            <span>
              Import backup <span className="text-[13px] font-normal text-muted">(.zip or .json)</span>
            </span>
          </button>
        </div>
        {error}
      </section>

      <section aria-labelledby="templates">
        <h2 id="templates" className={SECTION_LABEL}>
          Get started with templates
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {TEMPLATES.map(({ id, label, icon: Icon, tint, days }) => (
            <li key={id}>
              <a
                href={`#/new?template=${id}`}
                className="flex h-full items-center gap-3 rounded-lg border border-line bg-surface p-3 shadow-card hover:border-brand-line hover:bg-hover sm:flex-col sm:items-stretch"
              >
                <span className={`flex size-14 shrink-0 items-center justify-center rounded-md border sm:h-24 sm:w-full ${tint}`}>
                  <Icon aria-hidden className="size-7 sm:size-9" strokeWidth={1.5} />
                </span>
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-[13px] text-muted tabular-nums">{days} days and a few to-dos</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex gap-3 rounded-lg border border-line bg-surface p-4 shadow-card">
        <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
        <div>
          <h2 className="font-semibold">Did you know?</h2>
          <p className="mt-0.5 text-ink-2">
            Your trips stay on this device, available completely offline.{' '}
            {driveConfigured ? 'Nothing is uploaded unless you connect your Google Drive.' : 'Nothing is uploaded.'}
          </p>
        </div>
      </section>
    </div>
  )
}
