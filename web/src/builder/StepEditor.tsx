import { useTranslation } from 'react-i18next'
import Provides from '../components/Provides'
import { type Service, serviceAccount, serviceIcon, useServiceText } from '../services'
import { type Step, chooseAction, chooseService, setParameter } from './draft'

// « actions » pour le déclencheur, « reactions » pour une réaction : la liste lue dans /about.json.
type Kind = 'actions' | 'reactions'
type Param = Service['actions'][number]['params'][number]

// Type de champ HTML selon le type du paramètre ; texte par défaut.
const INPUT_TYPES: Record<string, string> = { integer: 'number', time: 'time' }

type Props = {
  kind: Kind
  number: number
  step: Step
  services: Service[]
  connected: string[]
  onChange: (step: Step) => void
}

// Tant qu'aucun service n'est choisi : une grille de services, avec ce qu'ils proposent.
function ServicePicker({ kind, services, connected, onPick }: Omit<Props, 'number' | 'step' | 'onChange'> & { onPick: (name: string) => void }) {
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

function ParamField({ step, param, onChange }: { step: Step; param: Param; onChange: (step: Step) => void }) {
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
        value={step.parameters[param.name] ?? ''}
        onChange={(event) => onChange(setParameter(step, param.name, event.target.value))}
      />
    </div>
  )
}

// Une étape du builder : choix du service, puis de l'action (ou réaction), puis ses réglages.
export default function StepEditor({ kind, number, step, services, connected, onChange }: Props) {
  const { t } = useTranslation()
  const text = useServiceText()
  const choices = services.filter((service) => service[kind].length > 0)
  const service = choices.find((choice) => choice.name === step.service)
  const items: (Service['actions'][number] | Service['reactions'][number])[] = service?.[kind] ?? []
  const item = items.find((choice) => choice.name === step.name)
  const label = t(kind === 'actions' ? 'builder.trigger' : 'builder.reaction')
  const titleId = `step-${step.id}-title`

  return (
    <section className="step" aria-labelledby={titleId}>
      <div className="step-rail">
        <span className={kind === 'actions' ? 'step-num is-trigger' : 'step-num'}>{number}</span>
      </div>
      <div className="scard">
        <div className="shead">
          <span className={service ? 'svc' : 'svc is-accent'}>
            <span className={`i i-${service ? serviceIcon(service.name) : 'zap'}`} aria-hidden="true" />
          </span>
          <div className="shead-text">
            <span className="s-eyebrow">
              {service ? `${label} · ${text(service.name, 'name', service.name)}` : t('builder.stepOf', { number, label })}
            </span>
            <h2 className="s-title" id={titleId}>
              {service && item ? text(service.name, item.name, item.description) : t(`builder.choose.${kind}`)}
            </h2>
          </div>
        </div>
        <div className="sbody">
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
                <ParamField key={param.name} step={step} param={param} onChange={onChange} />
              ))}
              {item && 'outputs' in item && <Provides label={t('builder.provides')} outputs={item.outputs} />}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
