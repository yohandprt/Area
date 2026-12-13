import { useTranslation } from 'react-i18next'

const STEPS = ['when', 'then', 'go'] as const

// « Ton workflow en 3 temps » : les étapes passées sont cochées, l'étape en cours est mise en avant.
export default function Guide({ current }: { current: number }) {
  const { t } = useTranslation()

  return (
    <section className="guide" aria-labelledby="guide-title">
      <div className="guide-head">
        <h2 className="t-h2" id="guide-title">
          {t('builder.guide.title')}
        </h2>
        <span className="t-small t-2">{t('builder.guide.hint')}</span>
      </div>
      <ol className="guide-steps">
        {STEPS.map((step, index) => (
          <li
            key={step}
            className={index < current ? 'guide-step done' : 'guide-step'}
            aria-current={index === current ? 'step' : undefined}
          >
            <span className="guide-tick">
              {index < current ? (
                <>
                  <span className="i i-12 i-check" aria-hidden="true" />
                  <span className="sr-only">{t('builder.guide.done')}</span>
                </>
              ) : (
                index + 1
              )}
            </span>
            <span className="stack">
              <span>{t(`builder.guide.${step}`)}</span>
              <span className="t-small t-2">{t(`builder.guide.${step}Hint`)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
