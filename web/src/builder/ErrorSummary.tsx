import { useTranslation } from 'react-i18next'
import type { Service } from '../services'
import type { Entry } from './draft'
import { type WorkflowError, useErrorText } from './errors'

type Props = { order: Entry[]; services: Service[]; errors: WorkflowError[] }

// Bandeau au-dessus des étapes quand le serveur refuse le workflow : une ligne par erreur,
// avec un lien vers l'étape concernée. Il reçoit le focus pour être lu tout de suite.
export default function ErrorSummary({ order, services, errors }: Props) {
  const { t } = useTranslation()
  const errorText = useErrorText(services)

  return (
    <div className="help" id="save-errors" role="alert" tabIndex={-1}>
      <span className="i i-alert-circle" aria-hidden="true" />
      <div className="help-body">
        <strong>{t('builder.errors.title', { count: errors.length })}</strong>
        <ul className="err-list">
          {errors.map((error) => {
            const entry = error.node === null ? undefined : order[error.node]
            const message = entry?.kind === 'condition' ? errorText(error) : errorText(error, entry?.kind, entry?.step)
            return (
              <li key={`${error.node}-${error.code}-${error.value}`}>
                {entry ? (
                  <a href={`#step-${entry.id}`}>{t('builder.errors.atStep', { number: (error.node ?? 0) + 1, message })}</a>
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
