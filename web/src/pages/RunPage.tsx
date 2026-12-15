import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useConditionText } from '../builder/conditionText'
import Help from '../components/Help'
import StatusBadge, { StatusDot } from '../components/StatusBadge'
import { type Service, serviceIcon, useCatalog, useServiceText } from '../services'
import {
  type Node,
  type Run,
  type StepStatus,
  failureReason,
  fillIn,
  nodeKey,
  stepStatuses,
  useDuration,
  useWhen,
  useWorkflows,
} from '../workflows'

type Entry = [label: string, value: string]

// Une liste « libellé : valeur » dans un cadre (« A reçu » ou « A produit »).
function Values({ title, entries }: { title: string; entries: Entry[] }) {
  return (
    <div className="io-box">
      <span className="io-h">{title}</span>
      <dl className="dl">
        {entries.map(([label, value]) => (
          <div key={label} className="dl-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

type StepProps = { node: Node; index: number; status: StepStatus; run: Run; services?: Service[]; last: boolean }

// Une étape de l'exécution : son état, ce qu'elle a reçu et produit, ou pourquoi elle a échoué.
function RunStep({ node, index, status, run, services, last }: StepProps) {
  const { t } = useTranslation()
  const text = useServiceText()
  const { valueLabel, summary } = useConditionText()
  const parameters = node.parameters
  const service = node.service ?? ''
  const serviceName = text(service, 'name', service)

  let eyebrow: string
  let title: string
  let received: Entry[]
  let produced: Entry[] = []
  if (node.kind === 'condition') {
    const value = String(parameters.value ?? '')
    const operator = parameters.operator === 'is_not_one_of' ? 'is_not_one_of' : 'is_one_of'
    const compareTo = Array.isArray(parameters.compare_to) ? parameters.compare_to.map(String) : []
    const branch = run.node_values[nodeKey(index)]?.result
    eyebrow = t('builder.condition.label')
    title = summary(value, operator, compareTo)
    received = [
      [t('builder.condition.value'), valueLabel(fillIn(value, run))],
      [t('builder.condition.operator'), t(`builder.condition.op.${operator}`)],
      [t('builder.condition.list'), compareTo.map(valueLabel).join(', ')],
    ]
    if (branch === 'yes' || branch === 'no') produced = [[t('history.run.branch'), t(`builder.branch.${branch}`)]]
  } else {
    // Les réglages dans l'ordre et avec les noms du service (/about.json), valeurs remplies.
    const kind = node.kind === 'trigger' ? 'actions' : 'reactions'
    const item = services?.find((choice) => choice.name === service)?.[kind].find((choice) => choice.name === node.name)
    eyebrow = `${t(node.kind === 'trigger' ? 'builder.trigger' : 'builder.reaction')} · ${serviceName}`
    title = text(service, node.name ?? '', item?.description ?? node.name ?? '')
    received = (item?.params ?? []).map((param) => [
      text(service, param.name, param.description),
      fillIn(String(parameters[param.name] ?? ''), run),
    ])
    if (node.kind === 'trigger') {
      produced = Object.entries(run.node_values.trigger ?? {}).map(([key, value]) => [
        t(`services.output.${key}`, { defaultValue: key }),
        valueLabel(String(value)),
      ])
    }
  }
  const reason = failureReason(run)

  return (
    <li className="run-step">
      <div className="step-rail">
        <StatusDot status={status} />
        {!last && <span className="step-line" />}
      </div>
      <div className="run-main">
        <section className={status === 'failed' ? 'scard is-error' : 'scard'} aria-labelledby={`run-step-${index}`}>
          <div className="shead">
            <span className={node.kind === 'condition' ? 'svc is-accent' : 'svc'}>
              <span className={`i i-${node.kind === 'condition' ? 'split' : serviceIcon(service)}`} aria-hidden="true" />
            </span>
            <div className="shead-text">
              <span className="s-eyebrow">{t('builder.stepOf', { number: index + 1, label: eyebrow })}</span>
              <h2 className="s-title run-title" id={`run-step-${index}`}>
                {title}
              </h2>
            </div>
            <StatusBadge status={status} label={t(`history.run.status.${status}`)} />
          </div>
          {status === 'succeeded' || status === 'failed' ? (
            <div className="sbody">
              {status === 'failed' && (
                <div className="errbox">
                  <strong className="errbox-title">{t(`history.run.errors.${reason}.title`, { service: serviceName })}</strong>
                  <p>{t(`history.run.errors.${reason}.text`, { service: serviceName })}</p>
                  <details>
                    <summary>{t('history.run.technical')}</summary>
                    <pre className="code">{run.error}</pre>
                  </details>
                </div>
              )}
              <div className="io">
                {received.length > 0 && <Values title={t('history.run.received')} entries={received} />}
                {produced.length > 0 && <Values title={t('history.run.produced')} entries={produced} />}
              </div>
            </div>
          ) : (
            <p className="run-note t-small t-2">{t(`history.run.notes.${status}`)}</p>
          )}
        </section>
      </div>
    </li>
  )
}

// Le détail d'une exécution (/workflows/:id/runs/:runId) : ses étapes une par une.
export default function RunPage() {
  const { t, i18n } = useTranslation()
  const when = useWhen()
  const duration = useDuration()
  const { id, runId } = useParams()
  const { workflows, failed, retry } = useWorkflows()
  const { services } = useCatalog()
  const workflow = workflows?.find((item) => item.id === Number(id))
  const run = workflow?.runs.find((item) => item.id === Number(runId))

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
  if (!workflow || !run) {
    return (
      <div className="page">
        <Help icon="alert-circle" title={t('history.run.missing')} text={t('history.run.missingText')}>
          <Link className="btn btn-secondary btn-sm" to="/">
            <span className="i i-arrow-left" aria-hidden="true" />
            {t('builder.back')}
          </Link>
        </Help>
      </div>
    )
  }

  const statuses = stepStatuses(workflow.nodes, run)
  const started = new Date(run.started_at)
  const date = started.toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })
  const time = started.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })
  const seconds = started.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit', second: '2-digit' })

  return (
    <div className="page run-page">
      <nav aria-label={t('history.crumbs')}>
        <ol className="crumbs">
          <li>
            <Link to="/">{t('nav.workflows')}</Link>
            <span className="i i-chevron-right" aria-hidden="true" />
          </li>
          <li>
            <Link to={`/workflows/${workflow.id}/history`}>{t('history.title', { name: workflow.name })}</Link>
            <span className="i i-chevron-right" aria-hidden="true" />
          </li>
          <li>
            <span aria-current="page">{when(run.started_at)}</span>
          </li>
        </ol>
      </nav>
      <div className="page-head">
        <div className="page-head-text">
          <div className="hstack g12 wrap">
            <h1 className="t-h1">{t('history.run.title', { date, time })}</h1>
            <StatusBadge status={run.status} label={t(`workflows.status.${run.status}`)} />
          </div>
          <p className="t-2 tnum">
            {t('history.run.started', { time: seconds })} · {t('history.run.duration', { duration: duration(run) })}
          </p>
        </div>
      </div>
      {run.status === 'failed' && !statuses.includes('failed') && (
        <Help icon="alert-circle" title={t('workflows.failedRun')} text={t('history.run.unknownStep')} />
      )}
      <ol className="run-steps" aria-label={t('history.run.steps')}>
        {workflow.nodes.map((node, index) => (
          <RunStep
            key={index}
            node={node}
            index={index}
            status={statuses[index]}
            run={run}
            services={services}
            last={index === workflow.nodes.length - 1}
          />
        ))}
      </ol>
    </div>
  )
}
