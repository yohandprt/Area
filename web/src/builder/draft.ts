import type { components } from '../api/schema'
import type { Service } from '../services'

// Le workflow en cours de construction, avant d'être envoyé au serveur.
// Chaque fonction renvoie une nouvelle valeur au lieu de modifier l'ancienne (état React).

// Une étape : un service, une de ses actions (ou réactions), et les valeurs saisies dans ses champs.
// « id » ne change jamais, même si l'étape est déplacée : il sert de clé et d'identifiant HTML.
export type Step = { id: number; service: string; name: string; parameters: Record<string, string> }

// La condition : une donnée d'une étape précédente ({{ trigger.weekday }}), comparée à une liste.
export type Operator = 'is_one_of' | 'is_not_one_of'
export type Condition = { id: number; value: string; operator: Operator; compareTo: string[] }

// Les réactions sans condition, puis celles des branches « si oui » et « si non ».
export type Lane = 'reactions' | 'yes' | 'no'
export type Branch = 'yes' | 'no'

export type Draft = { name: string; trigger: Step; reactions: Step[]; condition: Condition | null; yes: Step[]; no: Step[] }

// « actions » pour le déclencheur, « reactions » pour une réaction : la liste lue dans /about.json.
export type Kind = 'actions' | 'reactions'

type Item = Service['actions'][number] | Service['reactions'][number]

let nextId = 1

export const newStep = (): Step => ({ id: nextId++, service: '', name: '', parameters: {} })

export const newDraft = (): Draft => ({ name: '', trigger: newStep(), reactions: [], condition: null, yes: [], no: [] })

// Changer de service ou d'action efface les valeurs : elles ne correspondent plus aux champs.
export const chooseService = (step: Step, service: string): Step => ({ ...step, service, name: '', parameters: {} })

export const chooseAction = (step: Step, name: string): Step => ({ ...step, name, parameters: {} })

export const setParameter = (step: Step, key: string, value: string): Step => ({
  ...step,
  parameters: { ...step.parameters, [key]: value },
})

const mapLanes = (draft: Draft, change: (steps: Step[]) => Step[]): Draft => ({
  ...draft,
  reactions: change(draft.reactions),
  yes: change(draft.yes),
  no: change(draft.no),
})

export const replaceStep = (draft: Draft, step: Step): Draft =>
  draft.trigger.id === step.id
    ? { ...draft, trigger: step }
    : mapLanes(draft, (steps) => steps.map((other) => (other.id === step.id ? step : other)))

export const insertStep = (draft: Draft, lane: Lane, position: number, step: Step): Draft => ({
  ...draft,
  [lane]: draft[lane].toSpliced(position, 0, step),
})

// Supprimer le déclencheur le vide ; supprimer une réaction la retire de sa liste.
export const removeStep = (draft: Draft, id: number): Draft =>
  draft.trigger.id === id ? { ...draft, trigger: newStep() } : mapLanes(draft, (steps) => steps.filter((step) => step.id !== id))

export const addCondition = (draft: Draft): Draft => ({
  ...draft,
  condition: { id: nextId++, value: '', operator: 'is_one_of', compareTo: [] },
})

// Sans condition, les réactions des deux branches ne sont pas perdues : elles s'exécutent toujours.
export const removeCondition = (draft: Draft): Draft => ({
  ...draft,
  condition: null,
  reactions: [...draft.reactions, ...draft.yes, ...draft.no],
  yes: [],
  no: [],
})

// Les nœuds dans l'ordre envoyé au serveur : le numéro affiché et la position des erreurs viennent de là.
export type Entry = { id: number; kind: Kind | 'condition'; step?: Step; branch: Branch | null }

export function draftOrder(draft: Draft): Entry[] {
  const lane = (steps: Step[], branch: Branch | null): Entry[] =>
    steps.map((step) => ({ id: step.id, kind: 'reactions', step, branch }))
  return [
    { id: draft.trigger.id, kind: 'actions', step: draft.trigger, branch: null },
    ...lane(draft.reactions, null),
    ...(draft.condition ? [{ id: draft.condition.id, kind: 'condition' as const, branch: null }] : []),
    ...lane(draft.yes, 'yes'),
    ...lane(draft.no, 'no'),
  ]
}

// L'inverse de toRequest : un workflow lu sur le serveur redevient un brouillon modifiable.
// Les valeurs repassent en texte, comme dans les champs ; les réactions se rangent selon leur branche.
export function fromWorkflow(name: string, nodes: components['schemas']['NodeInfo'][]): Draft {
  const step = (node: (typeof nodes)[number]): Step => ({
    id: nextId++,
    service: node.service ?? '',
    name: node.name ?? '',
    parameters: Object.fromEntries(Object.entries(node.parameters ?? {}).map(([key, value]) => [key, String(value)])),
  })
  const draft: Draft = { ...newDraft(), name }
  for (const node of nodes) {
    const parameters = node.parameters ?? {}
    if (node.kind === 'trigger') draft.trigger = step(node)
    else if (node.kind === 'condition') {
      draft.condition = {
        id: nextId++,
        value: typeof parameters.value === 'string' ? parameters.value : '',
        operator: parameters.operator === 'is_not_one_of' ? 'is_not_one_of' : 'is_one_of',
        compareTo: Array.isArray(parameters.compare_to) ? parameters.compare_to.map(String) : [],
      }
    } else draft[node.branch ?? 'reactions'].push(step(node))
  }
  return draft
}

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

// Une condition sans donnée ou sans liste n'envoie pas ces champs : le serveur la dit incomplète.
function conditionParameters({ value, operator, compareTo }: Condition) {
  return { operator, ...(value && { value }), ...(compareTo.length > 0 && { compare_to: compareTo }) }
}

// Le corps de POST /workflows : le déclencheur, les réactions, la condition, puis ses branches.
export function toRequest(draft: Draft, services: Service[]): components['schemas']['WorkflowRequest'] {
  return {
    name: draft.name.trim(),
    nodes: draftOrder(draft).map(({ kind, step, branch }) =>
      kind === 'condition' || !step
        ? { kind: 'condition', parameters: draft.condition ? conditionParameters(draft.condition) : {}, branch }
        : {
            kind: kind === 'actions' ? 'trigger' : 'reaction',
            service: step.service,
            name: step.name,
            parameters: parameters(step, lookup(services, kind, step).item),
            branch,
          },
    ),
  }
}
