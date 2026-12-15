import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { components } from '../api/schema'
import ConditionEditor from '../builder/ConditionEditor'
import ErrorSummary from '../builder/ErrorSummary'
import StepEditor from '../builder/StepEditor'
import {
  type Draft,
  type Kind,
  type Lane,
  type Step,
  addCondition,
  draftOrder,
  fromWorkflow,
  insertStep,
  newDraft,
  newStep,
  removeCondition,
  removeStep,
  replaceStep,
  toRequest,
} from '../builder/draft'
import type { WorkflowError } from '../builder/errors'
import Guide from '../components/Guide'
import Help from '../components/Help'
import Switch from '../components/Switch'
import Toast from '../components/Toast'
import { useCatalog } from '../services'
import { exampleNodes, runWorkflow, setWorkflowEnabled, useRunToast } from '../workflows'

// Le workflow tel qu'il est sur le serveur : son id, le brouillon enregistré (pour savoir s'il y a des changements),
// et l'heure d'enregistrement (absente pour un workflow ouvert depuis la liste).
type Saved = { id: number; draft: Draft; at?: Date }

type ToastContent = { title: string; text: string; failed?: boolean }

const BRANCHES = ['yes', 'no'] as const
const GUIDE = ['when', 'then', 'go'] as const

function SaveButton({ saving, disabled, onSave }: { saving: boolean; disabled: boolean; onSave: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="btn btn-primary" disabled={disabled} onClick={onSave}>
      <span className={saving ? 'i i-loader spin' : 'i i-save'} aria-hidden="true" />
      {t(saving ? 'builder.saving' : 'builder.save')}
    </button>
  )
}

// « Lancer maintenant » : seulement pour un workflow enregistré, sans changements en attente
// (le serveur lance la version enregistrée, pas celle à l'écran).
function RunButton({ running, disabled, onRun }: { running: boolean; disabled: boolean; onRun: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="btn btn-secondary" disabled={disabled} aria-describedby="builder-hint" onClick={onRun}>
      <span className={running ? 'i i-loader spin' : 'i i-play'} aria-hidden="true" />
      {t(running ? 'workflows.running' : 'workflows.run')}
    </button>
  )
}

// Création (/workflows/new) ou modification (/workflows/:id) d'un workflow : un nom, puis les étapes
// les unes sous les autres (docs/architecture/builder.md).
export default function BuilderPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const runToast = useRunToast()
  const { id } = useParams()
  const [search] = useSearchParams()
  const workflowId = id ? Number(id) : undefined
  const { services, connected, failed, retry } = useCatalog()
  // « Utiliser cet exemple » (page Workflows) ouvre le builder déjà rempli.
  const [draft, setDraft] = useState(() =>
    search.get('example') === 'weekdays' ? fromWorkflow(t('workflows.example.name'), exampleNodes(t)) : newDraft(),
  )
  const [saved, setSaved] = useState<Saved>()
  const [loadFailed, setLoadFailed] = useState<'missing' | 'error'>()
  const [enabled, setEnabled] = useState(true)
  const [saving, setSaving] = useState(false)
  const [running, setRunning] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [errors, setErrors] = useState<WorkflowError[]>([])
  const [nameMissing, setNameMissing] = useState(false)
  const [toast, setToast] = useState<ToastContent>()
  // L'élément à focaliser après le prochain affichage (nouvelle étape, bandeau d'erreurs…).
  const [focus, setFocus] = useState<{ id: string }>()

  useEffect(() => {
    if (focus) document.getElementById(focus.id)?.focus()
  }, [focus])

  // Ouvre le workflow de l'adresse ; rien à charger juste après une création (il est déjà affiché).
  useEffect(() => {
    if (workflowId === undefined || saved?.id === workflowId) return
    let current = true
    api
      .GET('/workflows/{workflow_id}', { params: { path: { workflow_id: workflowId } } })
      .then(({ data, response }) => {
        if (!current) return
        if (!data) return setLoadFailed(response.status === 404 ? 'missing' : 'error')
        const loaded = fromWorkflow(data.name, data.nodes)
        setDraft(loaded)
        setEnabled(data.enabled)
        setSaved({ id: data.id, draft: loaded })
      })
      .catch(() => current && setLoadFailed('error'))
    return () => {
      current = false
    }
  }, [workflowId, saved?.id])

  const order = draftOrder(draft)
  const indexOf = (id: number) => order.findIndex((entry) => entry.id === id)
  const errorsOf = (id: number) => errors.filter((error) => error.node !== null && order[error.node]?.id === id)
  const body = services && toRequest(draft, services)
  const dirty = !saved || !services || JSON.stringify(body) !== JSON.stringify(toRequest(saved.draft, services))
  const hasReaction = [...draft.reactions, ...draft.yes, ...draft.no].some((step) => step.name)
  const guideStep = !draft.trigger.name ? 0 : !hasReaction ? 1 : dirty ? 2 : 3
  const canSave = !saving && dirty && draft.trigger.service !== ''

  // Une étape modifiée perd ses erreurs : l'utilisateur est en train de la corriger.
  function change(id: number, next: Draft) {
    setErrors(errors.filter((error) => error.node === null || order[error.node]?.id !== id))
    setDraft(next)
  }

  // Ajouter ou retirer une étape décale les positions : les erreurs affichées ne correspondent plus.
  function restructure(next: Draft, focusId: number) {
    setErrors([])
    setDraft(next)
    setFocus({ id: `step-${focusId}` })
  }

  function insert(lane: Lane, position: number) {
    const step = newStep()
    restructure(insertStep(draft, lane, position, step), step.id)
  }

  // Après une suppression, le focus va sur l'étape d'avant (ou sur le déclencheur vidé).
  function remove(id: number) {
    const next = draft.condition?.id === id ? removeCondition(draft) : removeStep(draft, id)
    restructure(next, id === draft.trigger.id ? next.trigger.id : order[indexOf(id) - 1].id)
  }

  function addConditionStep() {
    const next = addCondition(draft)
    restructure(next, next.condition?.id ?? draft.trigger.id)
  }

  // Crée le workflow (POST), puis le met à jour (PUT). Un refus 400 liste les erreurs par étape.
  async function save() {
    if (!body) return
    if (!body.name) {
      setNameMissing(true)
      return setFocus({ id: 'workflow-name' })
    }
    setSaving(true)
    setSaveFailed(false)
    try {
      const { data, error, response } = saved
        ? await api.PUT('/workflows/{workflow_id}', { params: { path: { workflow_id: saved.id } }, body })
        : await api.POST('/workflows', { body })
      if (data) {
        setSaved({ id: data.id, draft, at: new Date() })
        setErrors([])
        setToast({ title: t('builder.savedTitle'), text: t(enabled ? 'builder.savedText' : 'builder.savedOffText') })
        if (!saved) navigate(`/workflows/${data.id}`, { replace: true })
      } else if (response.status === 400) {
        setErrors((error as components['schemas']['InvalidWorkflowResponse']).detail)
        setFocus({ id: 'save-errors' })
      } else {
        setSaveFailed(true)
      }
    } catch {
      setSaveFailed(true)
    } finally {
      setSaving(false)
    }
  }

  async function run() {
    if (!saved) return
    setRunning(true)
    setToast(runToast(await runWorkflow(saved.id)))
    setRunning(false)
  }

  // L'interrupteur bouge tout de suite, et revient en arrière si le serveur refuse.
  async function toggle(next: boolean) {
    if (!saved) return
    setEnabled(next)
    if (await setWorkflowEnabled(saved.id, next)) return
    setEnabled(!next)
    setToast({ title: t('workflows.toggleFailed'), text: t('auth.help.unknown'), failed: true })
  }

  function status() {
    if (nameMissing && !draft.name.trim()) {
      return (
        <span className="err" id="workflow-name-error">
          <span className="i i-14 i-alert-circle" aria-hidden="true" />
          {t('builder.nameMissing')}
        </span>
      )
    }
    if (saved && !dirty) {
      const time = saved.at?.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })
      return (
        <span className="saved">
          <span className="i i-14 i-check" aria-hidden="true" />
          {time ? t('builder.savedAt', { time }) : t('builder.saved')}
        </span>
      )
    }
    if (saved || draft.trigger.service) {
      return (
        <span className="unsaved">
          <span className="dot" aria-hidden="true" />
          <span className="long">{t('builder.unsaved')}</span>
          <span className="short">{t('builder.unsavedShort')}</span>
        </span>
      )
    }
    return <span className="saved">{t('builder.notSaved')}</span>
  }

  if (loadFailed) {
    return (
      <div className="bbody">
        <Help
          icon="alert-circle"
          title={t(loadFailed === 'missing' ? 'builder.missing' : 'builder.loadFailed')}
          text={t(loadFailed === 'missing' ? 'builder.missingText' : 'auth.help.unknown')}
        >
          <Link className="btn btn-secondary btn-sm" to="/">
            <span className="i i-arrow-left" aria-hidden="true" />
            {t('builder.back')}
          </Link>
        </Help>
      </div>
    )
  }

  if (!services || (workflowId !== undefined && !saved)) {
    return failed ? (
      <div className="bbody">
        <Help icon="alert-circle" title={t('services.error')} text={t('auth.help.unknown')}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>
            <span className="i i-refresh" aria-hidden="true" />
            {t('services.retry')}
          </button>
        </Help>
      </div>
    ) : null
  }

  const editor = (step: Step, kind: Kind) => (
    <StepEditor
      kind={kind}
      number={indexOf(step.id) + 1}
      step={step}
      services={services}
      connected={connected}
      errors={errorsOf(step.id)}
      onChange={(next) => change(step.id, replaceStep(draft, next))}
      onRemove={() => remove(step.id)}
    />
  )

  // Le « + » entre deux étapes : insère une réaction juste après l'étape « afterId ».
  const addDot = (afterId: number, onInsert: () => void) => (
    <div className="step gap-add">
      <div className="step-rail">
        <button type="button" className="add-dot" aria-label={t('builder.insertAfter', { number: indexOf(afterId) + 1 })} onClick={onInsert}>
          <span className="i i-14 i-plus" aria-hidden="true" />
        </button>
      </div>
    </div>
  )

  // Les réactions d'une liste, chacune précédée d'un « + » (sauf la première d'une branche).
  const lane = (name: Lane, previousId?: number) =>
    draft[name].map((step, index) => {
      const before = index > 0 ? draft[name][index - 1].id : previousId
      return (
        <Fragment key={step.id}>
          {before !== undefined && addDot(before, () => insert(name, index))}
          {editor(step, 'reactions')}
        </Fragment>
      )
    })

  const branches = (
    <div className="branches">
      {BRANCHES.map((branch) => (
        <fieldset key={branch} className="branch">
          <legend className="branch-head">
            <span className={`branch-tag ${branch}`}>
              <span className={`i i-14 i-${branch === 'yes' ? 'check' : 'x'}`} aria-hidden="true" />
              {t(`builder.branch.${branch}`)}
            </span>
            {draft[branch].length > 0 && <span className="t-small t-2">{t('builder.reactionsCount', { count: draft[branch].length })}</span>}
          </legend>
          {draft[branch].length === 0 ? (
            <div className="branch-empty">
              <span>{t('builder.branchEmpty')}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => insert(branch, 0)}>
                <span className="i i-plus" aria-hidden="true" />
                {t('builder.addReaction')}
              </button>
            </div>
          ) : (
            <>
              {lane(branch)}
              <div className="branch-add">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => insert(branch, draft[branch].length)}>
                  <span className="i i-plus" aria-hidden="true" />
                  {t('builder.addReaction')}
                </button>
              </div>
            </>
          )}
        </fieldset>
      ))}
    </div>
  )

  return (
    <>
      <header className="bhead">
        <h1 className="sr-only">{t(saved ? 'builder.editTitle' : 'builder.title')}</h1>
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
            aria-invalid={nameMissing && !draft.name.trim() ? true : undefined}
            aria-describedby={nameMissing ? 'workflow-name-error' : undefined}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <span className="bstatus" aria-live="polite">
            {status()}
          </span>
        </div>
        <Switch
          label={t('builder.enable')}
          checked={saved ? enabled : false}
          disabled={!saved}
          describedBy={saved ? undefined : 'builder-hint'}
          onChange={toggle}
        />
        <div className="b-actions">
          <RunButton running={running} disabled={!saved || dirty || running} onRun={run} />
          <SaveButton saving={saving} disabled={!canSave} onSave={save} />
        </div>
        <span className="sr-only" id="builder-hint">
          {!saved ? t('builder.saveFirst') : dirty ? t('builder.saveChangesFirst') : ''}
        </span>
      </header>
      <div className="bbody">
        <Guide
          title={t('builder.guide.title')}
          side={<span className="t-small t-2">{t('builder.guide.hint')}</span>}
          steps={GUIDE.map((step) => ({ label: t(`builder.guide.${step}`), hint: t(`builder.guide.${step}Hint`) }))}
          current={guideStep}
        />
        {saveFailed && <Help icon="alert-circle" title={t('builder.saveFailed')} text={t('auth.help.unknown')} />}
        {errors.length > 0 && <ErrorSummary order={order} services={services} errors={errors} />}
        {editor(draft.trigger, 'actions')}
        {lane('reactions', draft.trigger.id)}
        {draft.condition && (
          <>
            {addDot(draft.reactions.at(-1)?.id ?? draft.trigger.id, () => insert('reactions', draft.reactions.length))}
            <ConditionEditor
              condition={draft.condition}
              number={indexOf(draft.condition.id) + 1}
              trigger={draft.trigger}
              services={services}
              errors={errorsOf(draft.condition.id)}
              onChange={(condition) => change(condition.id, { ...draft, condition })}
              onRemove={() => draft.condition && remove(draft.condition.id)}
            >
              {branches}
            </ConditionEditor>
          </>
        )}
        <div className="step step-end">
          <div className="step-rail" />
          {draft.trigger.name ? (
            <div className="stack g12">
              {!draft.condition && (
                <div className="end-row">
                  <span className="t-label">{t('builder.addStep')}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => insert('reactions', draft.reactions.length)}>
                    <span className="i i-play" aria-hidden="true" />
                    {t('builder.reaction')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addConditionStep}>
                    <span className="i i-split" aria-hidden="true" />
                    {t('builder.condition.label')}
                  </button>
                </div>
              )}
              <p className="coach">
                <span className="i i-14 i-save" aria-hidden="true" />
                <span>
                  <strong>{t('builder.nextStepTitle')}</strong> {t(hasReaction ? 'builder.nextStepSave' : 'builder.nextStepText')}
                </span>
              </p>
            </div>
          ) : (
            <p className="end-row t-2">
              <span className="i i-info" aria-hidden="true" />
              {t('builder.next')}
            </p>
          )}
        </div>
      </div>
      <div className="mbar">
        <RunButton running={running} disabled={!saved || dirty || running} onRun={run} />
        <SaveButton saving={saving} disabled={!canSave} onSave={save} />
      </div>
      <div className="toast-stack" aria-live="polite">
        {toast && <Toast key={toast.title} {...toast} onClose={() => setToast(undefined)} />}
      </div>
    </>
  )
}
