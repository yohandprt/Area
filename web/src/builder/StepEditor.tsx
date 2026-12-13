import { useTranslation } from 'react-i18next'
import Provides from '../components/Provides'
import { type Service, serviceAccount, serviceIcon, useServiceText } from '../services'
import { type Kind, type Step, chooseAction, chooseService, lookup, setParameter } from './draft'
import { type WorkflowError, errorParam, useErrorText } from './errors'
import StepCard from './StepCard'

type Param = Service['actions'][number]['params'][number]

// Type de champ HTML selon le type du paramètre ; texte par défaut.
const INPUT_TYPES: Record<string, string> = { integer: 'number', time: 'time' }

type Props = {
  kind: Kind
  number: number
  step: Step
  services: Service[]
  connected: string[]
  errors: WorkflowError[]
  onChange: (step: Step) => void
  onRemove: () => void
}

// Tant qu'aucun service n'est choisi : une grille de services, avec ce qu'ils proposent.
function ServicePicker({ kind, services, connected, onPick }: Pick<Props, 'kind' | 'services' | 'connected'> & { onPick: (name: string) => void }) {
  const { t } = useTranslation()
  const text = useServiceText()

  return (
    <fieldset className="stack">
      <legend className="label">{t('builder.service')}</legend>
      <div className="svc-grid">
        {services.map((service) => {
          const account = serviceAccount(service.name)
          return (
            <button key={service.name} type="button" className="svc-pick" onClick={() => onPick(service.name)}>
              <span className="svc">
                <span className={`i i-${serviceIcon(service.name)}`} aria-hidden="true" />
              </span>
              <span>
                {text(service.name, 'name', service.name)}
                <small>
                  {account && !connected.includes(account)
                    ? t('services.status.off')
                    : t(`builder.${kind}Count`, { count: service[kind].length })}
                </small>
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function ParamField({ step, param, error, onChange }: { step: Step; param: Param; error?: string; onChange: (step: Step) => void }) {
  const { t } = useTranslation()
  const text = useServiceText()
  const id = `step-${step.id}-${param.name}`
  const type = INPUT_TYPES[param.type] ?? 'text'

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {text(step.service, param.name, param.description)}
        {!param.required && <span className="opt"> ({t('builder.optional')})</span>}
      </label>
      <input
        className="input tnum"
        id={id}
        type={type}
        required={param.required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={step.parameters[param.name] ?? ''}
        onChange={(event) => onChange(setParameter(step, param.name, event.target.value))}
      />
      {error && (
        <span className="err" id={`${id}-error`}>
          <span className="i i-14 i-alert-circle" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  )
}

// Une étape du builder : choix du service, puis de l'action (ou réaction), puis ses réglages.
// Les erreurs du serveur s'affichent sous le champ visé, ou en haut de la carte (StepCard).
export default function StepEditor({ kind, number, step, services, connected, errors, onChange, onRemove }: Props) {
  const { t } = useTranslation()
  const text = useServiceText()
  const errorText = useErrorText(services)
  const choices = services.filter((service) => service[kind].length > 0)
  const { service, items, item } = lookup(services, kind, step)
  const label = t(kind === 'actions' ? 'builder.trigger' : 'builder.reaction')
  const fieldError = (name: string) => {
    const error = errors.find((candidate) => errorParam(candidate) === name)
    return error && errorText(error, kind, step)
  }
  const cardErrors = errors.filter((error) => !item?.params.some((param) => param.name === errorParam(error)))

  return (
    <StepCard
      id={step.id}
      number={number}
      trigger={kind === 'actions'}
      icon={service ? serviceIcon(service.name) : 'zap'}
      accent={!service}
      eyebrow={service ? `${label} · ${text(service.name, 'name', service.name)}` : t('builder.stepOf', { number, label })}
      title={service && item ? text(service.name, item.name, item.description) : t(`builder.choose.${kind}`)}
      errorCount={errors.length}
      messages={cardErrors.map((error) => errorText(error, kind, step))}
      removeLabel={kind === 'actions' ? t('builder.removeTrigger') : t('builder.removeStep', { number })}
      onRemove={kind === 'reactions' || service ? onRemove : undefined}
    >
      {!service && (
        <>
          <p className="t-2">{t(`builder.intro.${kind}`)}</p>
          {kind === 'actions' && (
            <p className="coach">
              <span className="i i-14 i-info" aria-hidden="true" />
              <span>
                <strong>{t('builder.tipTitle')}</strong> {t('builder.tipText')}
              </span>
            </p>
          )}
          <ServicePicker
            kind={kind}
            services={choices}
            connected={connected}
            onPick={(name) => onChange(chooseService(step, name))}
          />
        </>
      )}
      {service && (
        <>
          <div className="field">
            <span className="label">{t('builder.service')}</span>
            <span className="hstack g8">
              <span className="svc svc-sm">
                <span className={`i i-${serviceIcon(service.name)}`} aria-hidden="true" />
              </span>
              <span className="t-label">{text(service.name, 'name', service.name)}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(chooseService(step, ''))}>
                {t('builder.changeService')}
              </button>
            </span>
          </div>
          <fieldset className="stack">
            <legend className="label">{label}</legend>
            <div className="fgrid">
              {items.map((choice) => (
                <label key={choice.name} className="choice">
                  <input
                    className="radio"
                    type="radio"
                    name={`step-${step.id}`}
                    checked={choice.name === step.name}
                    onChange={() => onChange(chooseAction(step, choice.name))}
                  />
                  <span className="choice-title">{text(service.name, choice.name, choice.description)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {item?.params.map((param) => (
            <ParamField key={param.name} step={step} param={param} error={fieldError(param.name)} onChange={onChange} />
          ))}
          {item && 'outputs' in item && <Provides label={t('builder.provides')} outputs={item.outputs} />}
        </>
      )}
    </StepCard>
  )
}
