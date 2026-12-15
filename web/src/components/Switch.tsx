import { useTranslation } from 'react-i18next'

type Props = {
  label: string
  checked: boolean
  disabled?: boolean
  describedBy?: string
  onChange: (checked: boolean) => void
}

// Interrupteur activé / désactivé. Le mot à côté est caché aux lecteurs d'écran : ils lisent déjà l'état.
export default function Switch({ label, checked, disabled, describedBy, onChange }: Props) {
  const { t } = useTranslation()

  return (
    <span className="switch-wrap">
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      />
      <span className="switch-label" aria-hidden="true">
        {t(checked ? 'workflows.on' : 'workflows.off')}
      </span>
    </span>
  )
}
