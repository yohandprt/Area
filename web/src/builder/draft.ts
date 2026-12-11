// Le workflow en cours de construction, avant d'être envoyé au serveur.
// Chaque fonction renvoie une nouvelle étape au lieu de modifier l'ancienne (état React).

// Une étape : un service, une de ses actions (ou réactions), et les valeurs saisies dans ses champs.
// « id » ne change jamais, même si l'étape est déplacée : il sert de clé et d'identifiant HTML.
export type Step = { id: number; service: string; name: string; parameters: Record<string, string> }

export type Draft = { name: string; trigger: Step }

let nextId = 1

export const newStep = (): Step => ({ id: nextId++, service: '', name: '', parameters: {} })

export const newDraft = (): Draft => ({ name: '', trigger: newStep() })

// Changer de service ou d'action efface les valeurs : elles ne correspondent plus aux champs.
export const chooseService = (step: Step, service: string): Step => ({ ...step, service, name: '', parameters: {} })

export const chooseAction = (step: Step, name: string): Step => ({ ...step, name, parameters: {} })

export const setParameter = (step: Step, key: string, value: string): Step => ({
  ...step,
  parameters: { ...step.parameters, [key]: value },
})
