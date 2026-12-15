import { useTranslation } from 'react-i18next'
import type { Operator } from './draft'

// Le nom de la donnée dans sa référence : « weekday » pour {{ trigger.weekday }}.
export const outputOf = (value: string) => /\{\{\s*\w+\.(\w+)\s*\}\}/.exec(value)?.[1] ?? ''

// Les textes d'une condition, partagés par le builder et l'historique.
export function useConditionText() {
  const { t, i18n } = useTranslation()
  // « saturday » → « samedi » ; une valeur inconnue reste telle quelle.
  const valueLabel = (raw: string) => t(`builder.values.${raw}`, { defaultValue: raw })
  // {{ trigger.weekday }} → « Jour de la semaine ».
  const dataLabel = (value: string) => t(`services.output.${outputOf(value)}`, { defaultValue: outputOf(value) })
  // « Si « Jour de la semaine » n'est pas samedi ou dimanche ».
  const summary = (value: string, operator: Operator, compareTo: string[]) =>
    t(`builder.condition.summary_${operator}`, {
      value: dataLabel(value),
      list: new Intl.ListFormat(i18n.language, { type: 'disjunction' }).format(compareTo.map(valueLabel)),
    })
  return { valueLabel, dataLabel, summary }
}
