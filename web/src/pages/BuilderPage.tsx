import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Guide from '../builder/Guide'
import StepEditor from '../builder/StepEditor'
import { newDraft } from '../builder/draft'
import Help from '../components/Help'
import { useCatalog } from '../services'

// Création d'un workflow : un nom, puis les étapes les unes sous les autres (docs/architecture/builder.md).
export default function BuilderPage() {
  const { t } = useTranslation()
  const { services, connected, failed, retry } = useCatalog()
  const [draft, setDraft] = useState(newDraft)
  const guideStep = draft.trigger.name ? 1 : 0

  return (
    <>
      <header className="bhead">
        <h1 className="sr-only">{t('builder.title')}</h1>
        <Link className="btn btn-ghost btn-icon" to="/" aria-label={t('builder.back')}>
          <span className="i i-arrow-left" aria-hidden="true" />
        </Link>
        <div className="bname">
          <label className="sr-only" htmlFor="workflow-name">
            {t('builder.name')}
          </label>
          <input
            className="bname-input"
            id="workflow-name"
            maxLength={100}
            placeholder={t('builder.name')}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <span className="saved">{t('builder.notSaved')}</span>
        </div>
      </header>
      <div className="bbody">
        <Guide current={guideStep} />
        {failed && (
          <Help icon="alert-circle" title={t('services.error')} text={t('auth.help.unknown')}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>
              <span className="i i-refresh" aria-hidden="true" />
              {t('services.retry')}
            </button>
          </Help>
        )}
        {services && (
          <StepEditor
            kind="actions"
            number={1}
            step={draft.trigger}
            services={services}
            connected={connected}
            onChange={(trigger) => setDraft({ ...draft, trigger })}
          />
        )}
        <div className="step step-end">
          <div className="step-rail" />
          <p className="end-row t-2">
            <span className="i i-info" aria-hidden="true" />
            {t('builder.next')}
          </p>
        </div>
      </div>
    </>
  )
}
