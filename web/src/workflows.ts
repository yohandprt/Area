import { useEffect, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { api } from './api/client'
import type { components } from './api/schema'

// Les workflows enregistrés : chargement de la liste, et actions partagées par le builder et la liste.

export type Run = components['schemas']['RunResponse']
export type Node = components['schemas']['NodeInfo']
// Un workflow et toutes ses exécutions, les plus récentes d'abord.
export type Workflow = components['schemas']['WorkflowResponse'] & { runs: Run[] }

// Charge les workflows (les plus récents d'abord), puis les exécutions de chacun :
// une requête par workflow, il y en a peu.
export function useWorkflows() {
  const [workflows, setWorkflows] = useState<Workflow[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    api
      .GET('/workflows')
      .then(async ({ data }) => {
        if (!data) throw new Error('workflows')
        const runs = await Promise.all(
          data.map((workflow) => api.GET('/workflows/{workflow_id}/runs', { params: { path: { workflow_id: workflow.id } } })),
        )
        const listed = data.map((workflow, index) => ({ ...workflow, runs: runs[index].data ?? [] }))
        if (current) setWorkflows(listed.toSorted((a, b) => b.id - a.id))
      })
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [attempt])

  function retry() {
    setFailed(false)
    setAttempt(attempt + 1)
  }

  return { workflows, setWorkflows, failed, retry }
}

// Lance le workflow tout de suite ; le serveur l'exécute en entier avant de répondre.
// Renvoie l'exécution, ou undefined si le serveur n'a pas répondu.
export async function runWorkflow(id: number) {
  try {
    const { data } = await api.POST('/workflows/{workflow_id}/run', { params: { path: { workflow_id: id } } })
    return data
  } catch {
    return undefined
  }
}

// Active ou désactive le workflow ; renvoie false si le serveur n'a pas pris le changement.
export async function setWorkflowEnabled(id: number, enabled: boolean) {
  try {
    const { data } = await api.PATCH('/workflows/{workflow_id}/enabled', {
      params: { path: { workflow_id: id } },
      body: { enabled },
    })
    return data !== undefined
  } catch {
    return false
  }
}

// Supprime le workflow ; renvoie false si le serveur ne l'a pas supprimé.
export async function deleteWorkflow(id: number) {
  try {
    const { response } = await api.DELETE('/workflows/{workflow_id}', { params: { path: { workflow_id: id } } })
    return response.ok
  } catch {
    return false
  }
}

// L'étape qui a fait échouer la dernière exécution. Le serveur écrit « service.action: raison » :
// on retrouve l'étape à partir de ce début, et on ne montre jamais son texte (technique, en anglais).
export function failedStep(workflow: Workflow) {
  const run = workflow.runs.at(0)
  const error = run?.status === 'failed' ? (run.error ?? '') : undefined
  if (error === undefined) return undefined
  const index = workflow.nodes.findIndex((node) => node.service && error.startsWith(`${node.service}.${node.name}:`))
  return { index, node: workflow.nodes[index] as Node | undefined, notConnected: error.includes('not subscribed') }
}

// L'exemple proposé tant qu'on n'a aucun workflow : chaque jour à 09:00, sauf le week-end,
// un message Discord et un mail. Il reste à remplir le salon et le destinataire.
export function exampleNodes(t: TFunction): Node[] {
  const text = (key: string) => t(`workflows.example.${key}`)
  return [
    { kind: 'trigger', service: 'timer', name: 'daily_at', parameters: { time: '09:00' } },
    {
      kind: 'condition',
      parameters: { value: '{{ trigger.weekday }}', operator: 'is_not_one_of', compare_to: ['saturday', 'sunday'] },
    },
    { kind: 'reaction', service: 'discord', name: 'send_message', parameters: { message: text('message') }, branch: 'yes' },
    {
      kind: 'reaction',
      service: 'gmail',
      name: 'send_mail',
      parameters: { subject: text('subject'), body: text('body') },
      branch: 'yes',
    },
  ]
}

// Le message à afficher après « Lancer maintenant ».
export function useRunToast() {
  const { t } = useTranslation()
  return (run: Run | undefined) =>
    run?.status === 'succeeded'
      ? { title: t('workflows.ran.succeeded'), text: t('workflows.ran.succeededText') }
      : { title: t('workflows.ran.failed'), text: t('workflows.ran.failedText'), failed: true }
}

// « Aujourd'hui à 09:00 », « Hier à 18:00 », sinon « 2 déc. à 09:00 », à l'heure locale.
// Avec seconds, l'heure est à la seconde près (« 09:00:02 ») : utile dans l'historique.
export function useWhen() {
  const { t, i18n } = useTranslation()
  return (iso: string, seconds = false) => {
    const date = new Date(iso)
    const time = date.toLocaleTimeString(i18n.language, {
      hour: '2-digit',
      minute: '2-digit',
      ...(seconds && { second: '2-digit' }),
    })
    const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
    const days = Math.round((midnight(new Date()) - midnight(date)) / 86_400_000)
    if (days === 0) return t('dates.today', { time })
    if (days === 1) return t('dates.yesterday', { time })
    return t('dates.on', { date: date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }), time })
  }
}

// Durée d'une exécution : « 1,8 s », ou « — » tant qu'elle n'est pas finie.
export function useDuration() {
  const { i18n } = useTranslation()
  const seconds = new Intl.NumberFormat(i18n.language, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
  return (run: Run) =>
    run.finished_at ? seconds.format((Date.parse(run.finished_at) - Date.parse(run.started_at)) / 1000) : '—'
}
