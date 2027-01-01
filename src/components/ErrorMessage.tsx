export function ErrorMessage({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="mt-4 rounded-lg border border-alert-line bg-alert-soft p-4 text-alert">
      {children}
    </p>
  )
}
