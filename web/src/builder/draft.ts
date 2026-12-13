import type { components } from '../api/schema'
import type { Service } from '../services'

// Le workflow en cours de construction, avant d'être envoyé au serveur.
// Chaque fonction renvoie une nouvelle étape au lieu de modifier l'ancienne (état React).

// Une étape : un service, une de ses actions (ou réactions), et les valeurs saisies dans ses champs.
// « id » ne change jamais, même si l'étape est déplacée : il sert de clé et d'identifiant HTML.
export type Step = { id: number; service: string; name: string; parameters: Record<string, string> }

export type Draft = { name: string; trigger: Step; reactions: Step[] }

// « actions » pour le déclencheur, « reactions » pour une réaction : la liste lue dans /about.json.
export type Kind = 'actions' | 'reactions'

type Item = Service['actions'][number] | Service['reactions'][number]

let nextId = 1

export const newStep = (): Step => ({ id: nextId++, service: '', name: '', parameters: {} })

export const newDraft = (): Draft => ({ name: '', trigger: newStep(), reactions: [] })

// Changer de service ou d'action efface les valeurs : elles ne correspondent plus aux champs.
export const chooseService = (step: Step, service: string): Step => ({ ...step, service, name: '', parameters: {} })

export const chooseAction = (step: Step, name: string): Step => ({ ...step, name, parameters: {} })

export const setParameter = (step: Step, key: string, value: string): Step => ({
  ...step,
  parameters: { ...step.parameters, [key]: value },
})

// Les étapes dans l'ordre envoyé au serveur : ses erreurs désignent une étape par cette position.
export const draftSteps = (draft: Draft): { kind: Kind; step: Step }[] => [
  { kind: 'actions', step: draft.trigger },
  ...draft.reactions.map((step) => ({ kind: 'reactions' as const, step })),
]

// Le service d'une étape, ce qu'il propose pour ce rôle, et l'action (ou réaction) choisie.
export function lookup(services: Service[], kind: Kind, step: Step) {
  const service = services.find((choice) => choice.name === step.service && choice[kind].length > 0)
  const items: Item[] = service?.[kind] ?? []
  return { service, items, item: items.find((choice) => choice.name === step.name) }
}

// Les champs saisis sont du texte : un paramètre « integer » part en nombre.
// Un champ vide n'est pas envoyé, le serveur répond alors qu'il est obligatoire.
function parameters(step: Step, item: Item | undefined) {
  const values: Record<string, string | number> = {}
  for (const param of item?.params ?? []) {
    const value = step.parameters[param.name] ?? ''
    if (value.trim() === '') continue
    values[param.name] = param.type === 'integer' && /^\s*-?\d+\s*$/.test(value) ? Number(value) : value
  }
  return values
}

// Le corps de POST /workflows : le déclencheur, puis les réactions.
export function toRequest(draft: Draft, services: Service[]): components['schemas']['WorkflowRequest'] {
  return {
    name: draft.name.trim(),
    nodes: draftSteps(draft).map(({ kind, step }) => ({
      kind: kind === 'actions' ? 'trigger' : 'reaction',
      service: step.service,
      name: step.name,
      parameters: parameters(step, lookup(services, kind, step).item),
    })),
  }
}
