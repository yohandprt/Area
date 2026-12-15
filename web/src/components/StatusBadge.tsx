// La couleur et l'icône de chaque état d'un workflow ou d'une exécution.
const LOOKS = {
  succeeded: { tone: 'ok', icon: 'check-circle' },
  failed: { tone: 'fail', icon: 'x-circle' },
  running: { tone: 'run', icon: 'loader spin' },
  off: { tone: 'off', icon: 'pause-circle' },
  never: { tone: 'off', icon: 'circle-dashed' },
} as const

type Props = { status: keyof typeof LOOKS; label: string }

// Badge : l'icône et le mot (« Réussie ») dans une pastille colorée.
export default function StatusBadge({ status, label }: Props) {
  const { tone, icon } = LOOKS[status]
  return (
    <span className={`badge ${tone}`}>
      <span className={`i i-${icon}`} aria-hidden="true" />
      {label}
    </span>
  )
}
