/** What a page shows while no trip is open. */
export function EmptyPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto max-w-xl py-6 md:py-14">
      <h1 className="text-[22px] font-bold">{title}</h1>
      <p className="mt-2 text-ink-2">{description}</p>
      <div className="mt-6 rounded-lg border border-dashed border-line-strong p-4 text-[13px] text-muted">
        <p>No trip is open.</p>
        <a
          href="#/"
          className="mt-1 inline-flex min-h-11 items-center text-[15px] font-semibold text-brand hover:text-brand-hover"
        >
          Choose a trip
        </a>
      </div>
    </div>
  )
}
