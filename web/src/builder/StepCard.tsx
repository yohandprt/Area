import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  id: number
  number: number
  trigger?: boolean
  icon: string
  accent?: boolean
  eyebrow: string
  title: string
  // Erreurs du serveur : leur nombre dans l'en-tête, et en haut de la carte celles qui ne visent pas un champ.
  errorCount: number
  messages: string[]
  removeLabel?: string
  onRemove?: () => void
  children: ReactNode
  // Ce qui suit la carte dans la même étape (les branches d'une condition).
  after?: ReactNode
}

// Le cadre d'une étape du builder : numéro sur le rail, en-tête, bouton supprimer, puis le contenu.
export default function StepCard({ id, number, trigger, icon, accent, eyebrow, title, errorCount, messages, removeLabel, onRemove, children, after }: Props) {
  const { t } = useTranslation()
  const titleId = `step-${id}-title`

  return (
    <section className="step" id={`step-${id}`} tabIndex={-1} aria-labelledby={titleId}>
      <div className="step-rail">
        <span className={`step-num${trigger ? ' is-trigger' : ''}${errorCount > 0 ? ' is-error' : ''}`}>{number}</span>
        <span className="step-line" />
      </div>
      <div className="step-main">
        <div className={errorCount > 0 ? 'scard is-error' : 'scard'}>
          <div className="shead">
            <span className={accent ? 'svc is-accent' : 'svc'}>
              <span className={`i i-${icon}`} aria-hidden="true" />
            </span>
            <div className="shead-text">
              <span className="s-eyebrow">
                {eyebrow}
                {errorCount > 0 && (
                  <span className="s-error">
                    · <span className="i i-12 i-alert-circle" aria-hidden="true" />
                    {t('builder.errorCount', { count: errorCount })}
                  </span>
                )}
              </span>
              <h2 className="s-title" id={titleId}>
                {title}
              </h2>
            </div>
            {onRemove && (
              <div className="s-tools">
                <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label={removeLabel} onClick={onRemove}>
                  <span className="i i-trash" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div className="sbody">
            {messages.map((message) => (
              <p key={message} className="err">
                <span className="i i-14 i-alert-circle" aria-hidden="true" />
                {message}
              </p>
            ))}
            {children}
          </div>
        </div>
        {after}
      </div>
    </section>
  )
}
