// La couleur et l'icône de chaque état d'un workflow, d'une exécution ou d'une étape.
const LOOKS = {
  succeeded: { tone: 'ok', icon: 'check-circle' },
  failed: { tone: 'fail', icon: 'x-circle' },
  running: { tone: 'run', icon: 'loader spin' },
  off: { tone: 'off', icon: 'pause-circle' },
  never: { tone: 'off', icon: 'circle-dashed' },
  skipped: { tone: 'off', icon: 'minus-circle' },
  unused: { tone: 'off', icon: 'minus-circle' },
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

// Pastille ronde sur le rail d'une exécution : l'icône seule, le badge de la carte dit déjà l'état.
export function StatusDot({ status }: { status: keyof typeof LOOKS }) {
  const { tone, icon } = LOOKS[status]
  return (
    <span className={`run-ic ${tone}`} aria-hidden="true">
      <span className={`i i-14 i-${icon}`} />
    </span>
  )
}
