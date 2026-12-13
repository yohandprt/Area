import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type Service, useServiceText } from '../services'
import { type Condition, type Operator, type Step, lookup } from './draft'
import { type WorkflowError, useErrorText } from './errors'
import StepCard from './StepCard'

const OPERATORS: Operator[] = ['is_one_of', 'is_not_one_of']

// Valeurs possibles d'une donnée, quand on les connaît : proposées en cases à cocher, avec leur nom traduit.
// Le serveur envoie les jours en anglais : taper « samedi » à la main ne marcherait jamais.
const KNOWN_VALUES: Record<string, string[]> = {
  weekday: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
}

// La valeur d'aujourd'hui pour chaque donnée du Timer, pour l'exemple sous la condition.
function todayValues(): Record<string, string> {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    weekday: KNOWN_VALUES.weekday[(now.getDay() + 6) % 7],
  }
}

// Le nom de la donnée dans sa référence : « weekday » pour {{ trigger.weekday }}.
const outputOf = (value: string) => /\{\{\s*\w+\.(\w+)\s*\}\}/.exec(value)?.[1] ?? ''

// Une liste libre : Entrée ou virgule ajoute la valeur tapée, chaque valeur a son bouton pour la retirer.
function TagsField({ id, label, values, onChange }: { id: string; label: string; values: string[]; onChange: (values: string[]) => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')

  function add() {
    const value = text.trim()
    if (value && !values.includes(value)) onChange([...values, value])
    setText('')
  }

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="input tags-field">
        {values.map((value) => (
          <span key={value} className="tag">
            {value}
            <button
              type="button"
              className="pill-x"
              aria-label={t('builder.condition.removeValue', { value })}
              onClick={() => onChange(values.filter((other) => other !== value))}
            >
              <span className="i i-12 i-x" aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          aria-describedby={`${id}-hint`}
          onChange={(event) => setText(event.target.value)}
          onBlur={add}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              add()
            } else if (event.key === 'Backspace' && !text && values.length > 0) {
              onChange(values.slice(0, -1))
            }
          }}
        />
      </div>
      <span className="hint" id={`${id}-hint`}>
        {t('builder.condition.listHint')}
      </span>
    </div>
  )
}

type Props = {
  condition: Condition
  number: number
  trigger: Step
  services: Service[]
  errors: WorkflowError[]
  onChange: (condition: Condition) => void
  onRemove: () => void
  children: ReactNode
}

// La condition : « si [donnée] [est / n'est pas dans] [liste] », puis ses deux branches (children).
// Seul le déclencheur fournit des données avant elle : les réactions n'en publient pas.
export default function ConditionEditor({ condition, number, trigger, services, errors, onChange, onRemove, children }: Props) {
  const { t, i18n } = useTranslation()
  const text = useServiceText()
  const errorText = useErrorText(services)
  const { id, value, operator, compareTo } = condition
  const { service, item } = lookup(services, 'actions', trigger)
  const outputs = item && 'outputs' in item ? item.outputs : []
  const output = outputOf(value)
  const known = KNOWN_VALUES[output]
  const valueLabel = (raw: string) => t(`builder.values.${raw}`, { defaultValue: raw })
  const dataLabel = t(`services.output.${output}`, { defaultValue: output })
  const complete = value !== '' && compareTo.length > 0
  const example = todayValues()[output]
  const exampleYes = compareTo.includes(example) === (operator === 'is_one_of')

  return (
    <StepCard
      id={id}
      number={number}
      icon="split"
      accent
      eyebrow={t('builder.condition.label')}
      title={
        complete
          ? t(`builder.condition.summary_${operator}`, {
              value: dataLabel,
              list: new Intl.ListFormat(i18n.language, { type: 'disjunction' }).format(compareTo.map(valueLabel)),
            })
          : t('builder.condition.choose')
      }
      errorCount={errors.length}
      messages={errors.map((error) => errorText(error))}
      removeLabel={t('builder.condition.remove')}
      onRemove={onRemove}
      after={children}
    >
      <div className="cond-grid">
        <span className="cond-si" aria-hidden="true">
          {t('builder.condition.if')}
        </span>
        <div className="field c-val">
          <label className="label" htmlFor={`step-${id}-value`}>
            {t('builder.condition.value')}
          </label>
          <span className="select">
            <select
              className="input"
              id={`step-${id}-value`}
              value={value}
              onChange={(event) => onChange({ ...condition, value: event.target.value, compareTo: [] })}
            >
              <option value="">{t('builder.condition.pickValue')}</option>
              {outputs.map((name) => (
                <option key={name} value={`{{ trigger.${name} }}`}>
                  {service && `${text(service.name, 'name', service.name)} · `}
                  {t(`services.output.${name}`, { defaultValue: name })}
                </option>
              ))}
            </select>
          </span>
        </div>
        <div className="field c-op">
          <label className="label" htmlFor={`step-${id}-operator`}>
            {t('builder.condition.operator')}
          </label>
          <span className="select">
            <select
              className="input"
              id={`step-${id}-operator`}
              value={operator}
              onChange={(event) => onChange({ ...condition, operator: event.target.value as Operator })}
            >
              {OPERATORS.map((choice) => (
                <option key={choice} value={choice}>
                  {t(`builder.condition.op.${choice}`)}
                </option>
              ))}
            </select>
          </span>
        </div>
        {known ? (
          <fieldset className="stack">
            <legend className="label">{t('builder.condition.list')}</legend>
            <div className="checks">
              {known.map((choice) => (
                <label key={choice} className="check-chip">
                  <input
                    className="check"
                    type="checkbox"
                    checked={compareTo.includes(choice)}
                    onChange={() =>
                      onChange({
                        ...condition,
                        compareTo: compareTo.includes(choice) ? compareTo.filter((other) => other !== choice) : [...compareTo, choice],
                      })
                    }
                  />
                  {valueLabel(choice)}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <TagsField
            id={`step-${id}-list`}
            label={t('builder.condition.list')}
            values={compareTo}
            onChange={(values) => onChange({ ...condition, compareTo: values })}
          />
        )}
      </div>
      {complete && example && (
        <p className="hint">
          {t('builder.condition.example', {
            value: valueLabel(example),
            operator: t(`builder.condition.op.${operator}`),
            list: compareTo.map(valueLabel).join(', '),
          })}{' '}
          <strong>→ {t(`builder.branch.${exampleYes ? 'yes' : 'no'}`)}</strong>
        </p>
      )}
    </StepCard>
  )
}
