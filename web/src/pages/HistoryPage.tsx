import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import Help from '../components/Help'
import StatusBadge from '../components/StatusBadge'
import { useDuration, useWhen, useWorkflows } from '../workflows'

// L'historique d'un workflow (/workflows/:id/history) : ses exécutions, les plus récentes d'abord.
export default function HistoryPage() {
  const { t } = useTranslation()
  const when = useWhen()
  const duration = useDuration()
  const { id } = useParams()
  const { workflows, failed, retry } = useWorkflows()
  const workflow = workflows?.find((item) => item.id === Number(id))

  if (failed) {
    return (
      <div className="page">
        <Help icon="alert-circle" title={t('history.error')} text={t('auth.help.unknown')}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>
            <span className="i i-refresh" aria-hidden="true" />
            {t('workflows.retry')}
          </button>
        </Help>
      </div>
    )
  }
  if (!workflows) return <output className="sr-only">{t('history.loading')}</output>
  if (!workflow) {
    return (
      <div className="page">
        <Help icon="alert-circle" title={t('builder.missing')} text={t('builder.missingText')}>
          <Link className="btn btn-secondary btn-sm" to="/">
            <span className="i i-arrow-left" aria-hidden="true" />
            {t('builder.back')}
          </Link>
        </Help>
      </div>
    )
  }

  return (
    <div className="page">
      <nav aria-label={t('history.crumbs')}>
        <ol className="crumbs">
          <li>
            <Link to="/">{t('nav.workflows')}</Link>
            <span className="i i-chevron-right" aria-hidden="true" />
          </li>
          <li>
            <Link to={`/workflows/${workflow.id}`}>{workflow.name}</Link>
            <span className="i i-chevron-right" aria-hidden="true" />
          </li>
          <li>
            <span aria-current="page">{t('history.crumb')}</span>
          </li>
        </ol>
      </nav>
      <div className="page-head">
        <div className="page-head-text">
          <h1 className="t-h1">{t('history.title', { name: workflow.name })}</h1>
          <p className="t-2">{t('history.text')}</p>
        </div>
      </div>
      {workflow.runs.length === 0 ? (
        <div className="card empty">
          <span className="empty-icon">
            <span className="i i-history" aria-hidden="true" />
          </span>
          <div className="stack g4 empty-text">
            <h2 className="t-h2">{t('history.empty')}</h2>
            <p className="t-2">{t('history.emptyText')}</p>
          </div>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t('history.columns.status')}</th>
                <th scope="col">{t('history.columns.when')}</th>
                <th scope="col" className="num">
                  {t('history.columns.duration')}
                </th>
              </tr>
            </thead>
            <tbody>
              {workflow.runs.map((run) => (
                <tr key={run.id}>
                  <td>
                    <StatusBadge status={run.status} label={t(`workflows.status.${run.status}`)} />
                  </td>
                  <td className="tnum">
                    <Link className="row-link" to={`/workflows/${workflow.id}/runs/${run.id}`}>
                      {when(run.started_at, true)}
                    </Link>
                  </td>
                  <td className="num t-2">{duration(run)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
