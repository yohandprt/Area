import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'

type Props = { title: string; text?: string; failed?: boolean; onClose: () => void }

// Dit qu'une action a réussi (ou échoué, avec failed), puis disparaît seule au bout de 5 secondes.
// À placer dans une zone aria-live toujours présente, pour que les lecteurs d'écran l'annoncent.
export default function Toast({ title, text, failed, onClose }: Props) {
  const { t } = useTranslation()
  const close = useEffectEvent(onClose)

  useEffect(() => {
    const timer = setTimeout(close, 5000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="toast">
      <span className={failed ? 'i i-x-circle fail' : 'i i-check-circle'} aria-hidden="true" />
      <div className="toast-body">
        <span className="toast-title">{title}</span>
        {text && <span className="toast-text">{text}</span>}
      </div>
      <button type="button" className="toast-x" aria-label={t('toast.close')} onClick={onClose}>
        <span className="i i-x" aria-hidden="true" />
      </button>
    </div>
  )
}
