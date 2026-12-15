import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  title: string
  // Une phrase sous le titre, facultative.
  text?: string
  // À droite du titre : une phrase d'aide, ou l'avancement (« 3 sur 4 »).
  side: ReactNode
  steps: { label: string; hint?: string }[]
  // L'étape en cours : celles d'avant sont cochées. Égal au nombre d'étapes quand tout est fait.
  current: number
  bar?: boolean
}

// Bloc « guide » : des étapes numérotées, les étapes passées cochées, l'étape en cours mise en avant.
export default function Guide({ title, text, side, steps, current, bar }: Props) {
  const { t } = useTranslation()

  return (
    <section className="guide" aria-labelledby="guide-title">
      <div className="guide-head">
        <div className="stack g4">
          <h2 className="t-h2" id="guide-title">
            {title}
          </h2>
          {text && <p className="hint">{text}</p>}
        </div>
        {side}
      </div>
      {bar && (
        <div className="guide-bar" aria-hidden="true">
          <span style={{ width: `${(current / steps.length) * 100}%` }} />
        </div>
      )}
      <ol className="guide-steps">
        {steps.map((step, index) => (
          <li
            key={step.label}
            className={index < current ? 'guide-step done' : 'guide-step'}
            aria-current={index === current ? 'step' : undefined}
          >
            <span className="guide-tick">
              {index < current ? (
                <>
                  <span className="i i-12 i-check" aria-hidden="true" />
                  <span className="sr-only">{t('guide.done')}</span>
                </>
              ) : (
                index + 1
              )}
            </span>
            <span className="stack">
              <span>{step.label}</span>
              {step.hint && <span className="t-small t-2">{step.hint}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
