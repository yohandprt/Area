import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Guide from '../components/Guide'
import Help from '../components/Help'
import Switch from '../components/Switch'
import Toast from '../components/Toast'
import { useDismiss } from '../components/useDismiss'
import { serviceIcon, useCatalog, useServiceText } from '../services'
import {
  type Node,
  type Workflow,
  deleteWorkflow,
  exampleNodes,
  failedStep,
  runWorkflow,
  setWorkflowEnabled,
  useRunToast,
  useWhen,
  useWorkflows,
} from '../workflows'

type Filter = 'all' | 'on' | 'off' | 'failed'
type Status = 'succeeded' | 'failed' | 'running' | 'off' | 'never'
type ToastContent = { title: string; text?: string; failed?: boolean }

const FILTERS: Record<Filter, (workflow: Workflow) => boolean> = {
  all: () => true,
  on: (workflow) => workflow.enabled,
  off: (workflow) => !workflow.enabled,
  failed: (workflow) => workflow.lastRun?.status === 'failed',
}

const BADGES: Record<Status, { tone: string; icon: string }> = {
  succeeded: { tone: 'ok', icon: 'check-circle' },
  failed: { tone: 'fail', icon: 'x-circle' },
  running: { tone: 'run', icon: 'loader spin' },
  off: { tone: 'off', icon: 'pause-circle' },
  never: { tone: 'off', icon: 'circle-dashed' },
}

// Au-delà, la chaîne d'icônes se termine par « +N ».
const CHAIN_MAX = 5
const SKELETON_WIDTHS = ['42%', '30%', '36%', '26%']

// « Rappel du lundi » et « rappel du LUNDI » se trouvent de la même façon, avec ou sans accents.
const simplify = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

// « Timer, puis condition, puis Discord et Gmail » : les étapes regroupées par rôle, dans l'ordre.
function useChainLabel() {
  const { t, i18n } = useTranslation()
  const text = useServiceText()
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' })
  return (nodes: Node[]) => {
    const groups: Node[][] = []
    for (const node of nodes) {
      const last = groups.at(-1)
      if (last?.[0].kind === node.kind) last.push(node)
      else groups.push([node])
    }
    return groups
      .map((group) =>
        group[0].kind === 'condition'
          ? t('workflows.chain.condition')
          : list.format([...new Set(group.map((node) => text(node.service ?? '', 'name', node.service ?? '')))]),
      )
      .join(t('workflows.chain.then'))
  }
}

// Les icônes des services, avec une flèche à chaque changement de rôle (déclencheur › condition › réactions).
// Sans label, la chaîne est décorative (la phrase à côté dit déjà la même chose).
function Chain({ nodes, label }: { nodes: Node[]; label?: string }) {
  const shown = nodes.slice(0, CHAIN_MAX)
  return (
    <div className="chain" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {shown.map((node, index) => (
        <Fragment key={index}>
          {index > 0 && nodes[index - 1].kind !== node.kind && <span className="i i-chevron-right" aria-hidden="true" />}
          <span className={node.kind === 'condition' ? 'svc is-accent' : 'svc'}>
            <span className={`i i-${node.kind === 'condition' ? 'split' : serviceIcon(node.service ?? '')}`} aria-hidden="true" />
          </span>
        </Fragment>
      ))}
      {nodes.length > CHAIN_MAX && <span className="chain-more">+{nodes.length - CHAIN_MAX}</span>}
    </div>
  )
}

type MenuProps = { workflow: Workflow; onRun: () => void; onDelete: () => void }

// Le bouton « … » d'une ligne et son menu : Modifier, Lancer maintenant, Supprimer.
function RowMenu({ workflow, onRun, onDelete }: MenuProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useDismiss(open, () => setOpen(false), box)

  // Le menu se ferme ; le focus revient sur son bouton plutôt que de se perdre.
  const choose = (action: () => void) => () => {
    setOpen(false)
    button.current?.focus()
    action()
  }

  return (
    <div className="menu-anchor" ref={box}>
      <button
        ref={button}
        id={`wf-menu-${workflow.id}`}
        type="button"
        className="btn btn-ghost btn-icon"
        aria-label={t('workflows.actions', { name: workflow.name })}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
      >
        <span className="i i-more" aria-hidden="true" />
      </button>
      {open && (
        <div className="menu" id={menuId}>
          <Link className="menu-item" to={`/workflows/${workflow.id}`}>
            <span className="i i-pencil" aria-hidden="true" />
            {t('workflows.edit')}
          </Link>
          <button type="button" className="menu-item" onClick={choose(onRun)}>
            <span className="i i-play" aria-hidden="true" />
            {t('workflows.run')}
          </button>
          <div className="menu-sep" />
          <button type="button" className="menu-item danger" onClick={choose(onDelete)}>
            <span className="i i-trash" aria-hidden="true" />
            {t('workflows.delete')}
          </button>
        </div>
      )}
    </div>
  )
}

type RowProps = MenuProps & { running: boolean; onToggle: (enabled: boolean) => void }

function WorkflowRow({ workflow, running, onToggle, onRun, onDelete }: RowProps) {
  const { t } = useTranslation()
  const text = useServiceText()
  const when = useWhen()
  const chainLabel = useChainLabel()
  const status: Status = running ? 'running' : !workflow.enabled ? 'off' : (workflow.lastRun?.status ?? 'never')
  const badge = BADGES[status]
  const failure = failedStep(workflow)

  return (
    <li className={workflow.enabled ? 'wf-row' : 'wf-row is-off'}>
      <div className="wf-main">
        <Link className="row-link wf-name" to={`/workflows/${workflow.id}`}>
          {workflow.name}
        </Link>
        <Chain nodes={workflow.nodes} label={chainLabel(workflow.nodes)} />
      </div>
      <div className="wf-last">
        <span className={`badge ${badge.tone}`}>
          <span className={`i i-${badge.icon}`} aria-hidden="true" />
          {t(`workflows.status.${status}`)}
        </span>
        {workflow.lastRun && <span className="wf-when tnum">{when(workflow.lastRun.started_at)}</span>}
      </div>
      <div className="wf-actions">
        <Switch label={t('workflows.enable', { name: workflow.name })} checked={workflow.enabled} onChange={onToggle} />
        <RowMenu workflow={workflow} onRun={onRun} onDelete={onDelete} />
      </div>
      {failure && !running && (
        <p className="wf-error">
          <span className="i i-alert-circle" aria-hidden="true" />
          {failure.node
            ? t('workflows.failedStep', {
                number: failure.index + 1,
                service: text(failure.node.service ?? '', 'name', failure.node.service ?? ''),
                reason: t(`workflows.reasons.${failure.notConnected ? 'notConnected' : 'other'}`),
              })
            : t('workflows.failedRun')}
        </p>
      )}
    </li>
  )
}

type DeleteProps = { workflow: Workflow; onCancel: () => void; onDeleted: () => void }

// Confirmation avant de supprimer : une vraie boîte de dialogue (focus gardé dedans, Échap pour annuler).
// Elle se ferme avant de prévenir la page : tant qu'elle est ouverte, rien d'autre ne peut prendre le focus.
function DeleteDialog({ workflow, onCancel, onDeleted }: DeleteProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const done = useRef(false)
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => ref.current?.showModal(), [])

  async function confirm() {
    setDeleting(true)
    setFailed(false)
    if (await deleteWorkflow(workflow.id)) {
      done.current = true
      return ref.current?.close()
    }
    setFailed(true)
    setDeleting(false)
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="delete-title" aria-describedby="delete-text" onClose={() => (done.current ? onDeleted() : onCancel())}>
      <div className="dialog-head">
        <span className="dialog-icon">
          <span className="i i-20 i-trash" aria-hidden="true" />
        </span>
        <div className="stack g4">
          <h2 className="t-h2" id="delete-title">
            {t('workflows.deleteTitle', { name: workflow.name })}
          </h2>
          <p className="t-2" id="delete-text">
            {t('workflows.deleteText')}
          </p>
        </div>
      </div>
      {failed && <Help icon="alert-circle" title={t('workflows.deleteFailed')} text={t('auth.help.unknown')} />}
      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={() => ref.current?.close()}>
          {t('workflows.cancel')}
        </button>
        <button type="button" className="btn btn-danger" disabled={deleting} onClick={confirm}>
          {deleting && <span className="i i-loader spin" aria-hidden="true" />}
          {t(deleting ? 'workflows.deleting' : 'workflows.confirmDelete')}
        </button>
      </div>
    </dialog>
  )
}

// Des lignes grises à la place de la liste, le temps du chargement.
function Skeleton() {
  const { t } = useTranslation()
  return (
    <>
      <ul className="card list" aria-busy="true" aria-label={t('workflows.loadingList')}>
        {SKELETON_WIDTHS.map((width) => (
          <li key={width} className="wf-row">
            <div className="wf-main">
              <span className="sk" style={{ width, height: 16 }} />
              <span className="hstack g4">
                {[1, 2, 3].map((n) => (
                  <span key={n} className="sk" style={{ width: 24, height: 24 }} />
                ))}
              </span>
            </div>
            <div className="wf-last">
              <span className="sk" style={{ width: 84, height: 24, borderRadius: 999 }} />
              <span className="sk" style={{ width: 110, height: 12 }} />
            </div>
            <div className="wf-actions">
              <span className="sk" style={{ width: 36, height: 20, borderRadius: 999 }} />
              <span className="sk" style={{ width: 40, height: 40 }} />
            </div>
          </li>
        ))}
      </ul>
      <output className="sr-only">{t('workflows.loadingList')}</output>
    </>
  )
}

// Aucun workflow : où en est l'utilisateur, puis partir de zéro ou d'un exemple.
function Empty({ hasService }: { hasService: boolean }) {
  const { t } = useTranslation()
  const steps = [
    { label: t('workflows.start.account') },
    { label: t('workflows.start.confirmed') },
    hasService
      ? { label: t('workflows.start.serviceDone') }
      : { label: t('workflows.start.service'), hint: t('workflows.start.serviceHint') },
    { label: t('workflows.start.workflow') },
  ]
  const current = hasService ? 3 : 2

  return (
    <>
      <Guide
        title={t('workflows.start.title')}
        text={t('workflows.start.left', { count: steps.length - current })}
        side={
          <span className="badge accent tnum">
            {t('workflows.start.progress', { current, total: steps.length })}
          </span>
        }
        steps={steps}
        current={current}
        bar
      />
      <section className="card wf-empty" aria-labelledby="empty-title">
        <div className="empty">
          <span className="empty-icon">
            <span className="i i-workflow" aria-hidden="true" />
          </span>
          <div className="stack g4 empty-text">
            <h2 className="t-h2" id="empty-title">
              {t('workflows.empty.title')}
            </h2>
            <p className="t-2">{t('workflows.empty.text')}</p>
          </div>
          <Link className="btn btn-primary" to="/workflows/new">
            <span className="i i-plus" aria-hidden="true" />
            {t('workflows.empty.scratch')}
          </Link>
        </div>
        <div className="stack g12">
          <h3 className="t-over">{t('workflows.empty.examples')}</h3>
          <ul className="grid-auto">
            <li className="card ex-card">
              <Chain nodes={exampleNodes(t)} />
              <div className="stack g4">
                <span className="t-h3">{t('workflows.example.name')}</span>
                <span className="t-small t-2">{t('workflows.example.text')}</span>
              </div>
              <Link className="btn btn-secondary btn-sm" to="/workflows/new?example=weekdays">
                {t('workflows.empty.use')}
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </>
  )
}

// La page d'accueil une fois connecté : tous les workflows, leur dernière exécution, et de quoi les gérer.
export default function WorkflowsPage() {
  const { t } = useTranslation()
  const runToast = useRunToast()
  const { workflows, setWorkflows, failed, retry } = useWorkflows()
  const { connected } = useCatalog()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [running, setRunning] = useState<number[]>([])
  const [deleting, setDeleting] = useState<Workflow>()
  const [toast, setToast] = useState<ToastContent>()
  const title = useRef<HTMLHeadingElement>(null)

  const count = (which: Filter) => workflows?.filter(FILTERS[which]).length ?? 0
  const shown = workflows?.filter(
    (workflow) => FILTERS[filter](workflow) && simplify(workflow.name).includes(simplify(query.trim())),
  )

  function subtitle() {
    if (!workflows) return failed ? '' : t('workflows.loading')
    if (workflows.length === 0) return t('workflows.none')
    const parts = [t('workflows.count', { count: workflows.length }), t('workflows.active', { count: count('on') })]
    if (count('failed') > 0) parts.push(t('workflows.failing', { count: count('failed') }))
    return parts.join(' · ')
  }

  const update = (id: number, change: Partial<Workflow>) =>
    setWorkflows((list) => list?.map((workflow) => (workflow.id === id ? { ...workflow, ...change } : workflow)))

  // L'interrupteur bouge tout de suite, et revient en arrière si le serveur refuse.
  async function toggle(workflow: Workflow, enabled: boolean) {
    update(workflow.id, { enabled })
    if (await setWorkflowEnabled(workflow.id, enabled)) return
    update(workflow.id, { enabled: !enabled })
    setToast({ title: t('workflows.toggleFailed'), text: t('auth.help.unknown'), failed: true })
  }

  async function run(workflow: Workflow) {
    setRunning((ids) => [...ids, workflow.id])
    const result = await runWorkflow(workflow.id)
    setRunning((ids) => ids.filter((id) => id !== workflow.id))
    if (result) update(workflow.id, { lastRun: result })
    setToast(runToast(result))
  }

  // La ligne disparaît : le focus va sur le titre de la page.
  function deleted(workflow: Workflow) {
    setDeleting(undefined)
    setWorkflows((list) => list?.filter((item) => item.id !== workflow.id))
    setToast({ title: t('workflows.deleted'), text: t('workflows.deletedText', { name: workflow.name }) })
    title.current?.focus()
  }

  // Annulé : le focus revient sur le bouton « … » de la ligne.
  function cancelDelete(workflow: Workflow) {
    setDeleting(undefined)
    document.getElementById(`wf-menu-${workflow.id}`)?.focus()
  }

  return (
    <>
      <div className="page">
        <div className="page-head">
          <div className="page-head-text">
            <h1 className="t-h1" ref={title} tabIndex={-1}>
              {t('workflows.title')}
            </h1>
            <p className="t-2">{subtitle()}</p>
          </div>
          <Link className="btn btn-primary" to="/workflows/new">
            <span className="i i-plus" aria-hidden="true" />
            {t('workflows.new')}
          </Link>
        </div>
        {failed && (
          <Help icon="alert-circle" title={t('workflows.error')} text={t('auth.help.unknown')}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>
              <span className="i i-refresh" aria-hidden="true" />
              {t('workflows.retry')}
            </button>
          </Help>
        )}
        {!workflows && !failed && <Skeleton />}
        {workflows?.length === 0 && <Empty hasService={connected.length > 0} />}
        {workflows && workflows.length > 0 && shown && (
          <>
            <div className="toolbar">
              <div className="input-group">
                <span className="i i-search" aria-hidden="true" />
                <input
                  className="input"
                  type="search"
                  aria-label={t('workflows.search')}
                  placeholder={t('workflows.search')}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <fieldset className="seg">
                <legend className="sr-only">{t('workflows.filter')}</legend>
                {(Object.keys(FILTERS) as Filter[]).map((which) => (
                  <button key={which} type="button" aria-pressed={filter === which} onClick={() => setFilter(which)}>
                    {which === 'failed' && <span className="i i-14 i-x-circle" aria-hidden="true" />}
                    {t(`workflows.filters.${which}`)} <span className="count">{count(which)}</span>
                  </button>
                ))}
              </fieldset>
            </div>
            {shown.length > 0 ? (
              <ul className="card list" aria-label={t('workflows.list')}>
                {shown.map((workflow) => (
                  <WorkflowRow
                    key={workflow.id}
                    workflow={workflow}
                    running={running.includes(workflow.id)}
                    onToggle={(enabled) => toggle(workflow, enabled)}
                    onRun={() => run(workflow)}
                    onDelete={() => setDeleting(workflow)}
                  />
                ))}
              </ul>
            ) : (
              <output className="card empty">
                <span className="empty-icon">
                  <span className="i i-search" aria-hidden="true" />
                </span>
                <p className="t-2">{t('workflows.noMatch')}</p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQuery('')
                    setFilter('all')
                  }}
                >
                  {t('workflows.showAll')}
                </button>
              </output>
            )}
            <p className="hstack g8 t-small t-2">
              <span className="i i-14 i-info" aria-hidden="true" />
              {t('workflows.serverNote')}
            </p>
          </>
        )}
      </div>
      {deleting && (
        <DeleteDialog
          workflow={deleting}
          onCancel={() => cancelDelete(deleting)}
          onDeleted={() => deleted(deleting)}
        />
      )}
      <div className="toast-stack" aria-live="polite">
        {toast && <Toast key={toast.title} {...toast} onClose={() => setToast(undefined)} />}
      </div>
    </>
  )
}
