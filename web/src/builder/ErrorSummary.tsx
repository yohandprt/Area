import { useTranslation } from 'react-i18next'
import type { Service } from '../services'
import type { Draft } from './draft'
import { draftSteps } from './draft'
import { type WorkflowError, useErrorText } from './errors'

type Props = { draft: Draft; services: Service[]; errors: WorkflowError[] }

// Bandeau au-dessus des étapes quand le serveur refuse le workflow : une ligne par erreur,
// avec un lien vers l'étape concernée. Il reçoit le focus pour être lu tout de suite.
export default function ErrorSummary({ draft, services, errors }: Props) {
  const { t } = useTranslation()
  const errorText = useErrorText(services)
  const steps = draftSteps(draft)

  return (
    <div className="help" id="save-errors" role="alert" tabIndex={-1}>
      <span className="i i-alert-circle" aria-hidden="true" />
      <div className="help-body">
        <strong>{t('builder.errors.title', { count: errors.length })}</strong>
        <ul className="err-list">
          {errors.map((error) => {
            const entry = error.node === null ? undefined : steps[error.node]
            const message = errorText(error, entry?.kind, entry?.step)
            return (
              <li key={`${error.node}-${error.code}-${error.value}`}>
                {entry ? (
                  <a href={`#step-${entry.step.id}`}>{t('builder.errors.atStep', { number: (error.node ?? 0) + 1, message })}</a>
                ) : (
                  message
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
