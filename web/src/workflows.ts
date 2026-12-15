import { api } from './api/client'

// Les actions sur un workflow enregistré, partagées par le builder et la liste des workflows.

// Lance le workflow tout de suite ; le serveur l'exécute en entier avant de répondre.
// Renvoie true si toutes les étapes ont réussi.
export async function runWorkflow(id: number) {
  try {
    const { data } = await api.POST('/workflows/{workflow_id}/run', { params: { path: { workflow_id: id } } })
    return data?.status === 'succeeded'
  } catch {
    return false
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
