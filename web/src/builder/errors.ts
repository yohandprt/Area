import { useTranslation } from 'react-i18next'
import type { components } from '../api/schema'
import { type Service, useServiceText } from '../services'
import { type Kind, type Step, lookup } from './draft'

// Une erreur de la réponse 400 de POST /workflows : l'étape visée (sa position), un code, un détail.
export type WorkflowError = components['schemas']['WorkflowError']

// Le paramètre visé par « invalid_parameter » : le serveur écrit « to: required ».
export function errorParam(error: WorkflowError) {
  return error.code === 'invalid_parameter' ? error.value?.split(':')[0] : undefined
}

// Une phrase fixe et traduite par code : le détail du serveur n'est jamais affiché tel quel,
// sauf la référence {{ … }} introuvable, qui est le texte tapé par l'utilisateur.
export function useErrorText(services: Service[]) {
  const { t } = useTranslation()
  const text = useServiceText()

  return (error: WorkflowError, kind?: Kind, step?: Step) => {
    const name = errorParam(error)
    const param = step && kind && lookup(services, kind, step).item?.params.find((choice) => choice.name === name)
    if (step && param) {
      const problem = error.value?.endsWith(': required') ? 'required' : 'invalid'
      return t(`builder.errors.${problem}`, { field: text(step.service, param.name, param.description) })
    }
    if (error.code === 'unknown_value') return t('builder.errors.unknown_value', { value: error.value })
    return t(`builder.errors.${error.code}`, { defaultValue: t('builder.errors.other') })
  }
}
