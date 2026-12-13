import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api } from '../api/client'
import type { components } from '../api/schema'
import ErrorSummary from '../builder/ErrorSummary'
import Guide from '../builder/Guide'
import StepEditor from '../builder/StepEditor'
import { type Step, draftSteps, newDraft, newStep, toRequest } from '../builder/draft'
import type { WorkflowError } from '../builder/errors'
import Help from '../components/Help'
import Toast from '../components/Toast'
import { useCatalog } from '../services'

// Le dernier enregistrement : l'id donné par le serveur, et le corps envoyé pour savoir s'il y a des changements.
type Saved = { id: number; body: string; at: Date }

function SaveButton({ saving, disabled, onSave }: { saving: boolean; disabled: boolean; onSave: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="btn btn-primary" disabled={disabled} onClick={onSave}>
      <span className={saving ? 'i i-loader spin' : 'i i-save'} aria-hidden="true" />
      {t(saving ? 'builder.saving' : 'builder.save')}
    </button>
  )
}

// Création d'un workflow : un nom, puis les étapes les unes sous les autres (docs/architecture/builder.md).
export default function BuilderPage() {
  const { t, i18n } = useTranslation()
  const { services, connected, failed, retry } = useCatalog()
  const [draft, setDraft] = useState(newDraft)
  const [saved, setSaved] = useState<Saved>()
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [errors, setErrors] = useState<WorkflowError[]>([])
  const [nameMissing, setNameMissing] = useState(false)
  const [toast, setToast] = useState(false)
  // L'élément à focaliser après le prochain affichage (nouvelle étape, bandeau d'erreurs…).
  const [focus, setFocus] = useState<{ id: string }>()

  useEffect(() => {
    if (focus) document.getElementById(focus.id)?.focus()
  }, [focus])

  const steps = draftSteps(draft)
  const body = services && toRequest(draft, services)
  const dirty = !saved || JSON.stringify(body) !== saved.body
  const hasReaction = draft.reactions.some((step) => step.name)
  const guideStep = !draft.trigger.name ? 0 : !hasReaction ? 1 : dirty ? 2 : 3
  const canSave = !saving && dirty && draft.trigger.service !== ''

  // Une étape modifiée perd ses erreurs : l'utilisateur est en train de la corriger.
  function changeStep(index: number, step: Step) {
    setErrors(errors.filter((error) => error.node !== index))
    if (index === 0) return setDraft({ ...draft, trigger: step })
    setDraft({ ...draft, reactions: draft.reactions.map((reaction, i) => (i === index - 1 ? step : reaction)) })
  }

  // Ajouter ou retirer une étape décale les positions : les erreurs affichées ne correspondent plus.
  function insertReaction(position: number) {
    const step = newStep()
    setErrors([])
    setDraft({ ...draft, reactions: draft.reactions.toSpliced(position, 0, step) })
    setFocus({ id: `step-${step.id}` })
  }

  function removeStep(index: number) {
    setErrors([])
    if (index === 0) {
      const trigger = newStep()
      setDraft({ ...draft, trigger })
      return setFocus({ id: `step-${trigger.id}` })
    }
    setDraft({ ...draft, reactions: draft.reactions.toSpliced(index - 1, 1) })
    setFocus({ id: `step-${steps[index - 1].step.id}` })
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
        setSaved({ id: data.id, body: JSON.stringify(body), at: new Date() })
        setErrors([])
        setToast(true)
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
      const time = saved.at.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })
      return (
        <span className="saved">
          <span className="i i-14 i-check" aria-hidden="true" />
          {t('builder.savedAt', { time })}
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
            aria-invalid={nameMissing && !draft.name.trim() ? true : undefined}
            aria-describedby={nameMissing ? 'workflow-name-error' : undefined}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <span className="bstatus" aria-live="polite">
            {status()}
          </span>
        </div>
        <div className="b-actions">
          <SaveButton saving={saving} disabled={!canSave} onSave={save} />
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
        {saveFailed && <Help icon="alert-circle" title={t('builder.saveFailed')} text={t('auth.help.unknown')} />}
        {services && errors.length > 0 && <ErrorSummary draft={draft} services={services} errors={errors} />}
        {services &&
          steps.map(({ kind, step }, index) => (
            <div key={step.id} className="stack">
              {index > 0 && (
                <div className="step gap-add">
                  <div className="step-rail">
                    <button
                      type="button"
                      className="add-dot"
                      aria-label={t('builder.insertAfter', { number: index })}
                      onClick={() => insertReaction(index - 1)}
                    >
                      <span className="i i-14 i-plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
              <StepEditor
                kind={kind}
                number={index + 1}
                step={step}
                services={services}
                connected={connected}
                errors={errors.filter((error) => error.node === index)}
                onChange={(changed) => changeStep(index, changed)}
                onRemove={() => removeStep(index)}
              />
            </div>
          ))}
        <div className="step step-end">
          <div className="step-rail" />
          {draft.trigger.name ? (
            <div className="stack g12">
              <div className="end-row">
                <span className="t-label">{t('builder.addStep')}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => insertReaction(draft.reactions.length)}>
                  <span className="i i-play" aria-hidden="true" />
                  {t('builder.reaction')}
                </button>
              </div>
              <p className="coach">
                <span className="i i-14 i-save" aria-hidden="true" />
                <span>
                  <strong>{t('builder.nextStepTitle')}</strong> {t('builder.nextStepText')}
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
        <SaveButton saving={saving} disabled={!canSave} onSave={save} />
      </div>
      <div className="toast-stack" aria-live="polite">
        {toast && <Toast title={t('builder.savedTitle')} text={t('builder.savedText')} onClose={() => setToast(false)} />}
      </div>
    </>
  )
}
