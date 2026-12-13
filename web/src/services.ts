import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from './api/client'
import type { components } from './api/schema'

export type Service = components['schemas']['ServiceInfo']

// Icône de chaque service connu ; un nouveau service du serveur prend la prise par défaut.
const ICONS: Record<string, string> = { timer: 'clock', gmail: 'mail', discord: 'message' }

export function serviceIcon(name: string) {
  return ICONS[name] ?? 'plug'
}

// Compte à connecter (nom côté /oauth) pour chaque service ; les autres, comme le Timer, marchent sans connexion.
const ACCOUNTS: Record<string, string> = { gmail: 'google', discord: 'discord' }

export function serviceAccount(name: string): string | undefined {
  return ACCOUNTS[name]
}

// Textes d'un service (nom, actions, réglages) : la traduction si elle existe, sinon le texte du serveur.
export function useServiceText() {
  const { t } = useTranslation()
  return (service: string, key: string, fallback: string) =>
    t(`services.items.${service}.${key}`, { defaultValue: fallback })
}

// Charge les services du serveur (/about.json) et les comptes connectés (/oauth/subscriptions).
export function useCatalog() {
  const [services, setServices] = useState<Service[]>()
  const [connected, setConnected] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    Promise.all([api.GET('/about.json'), api.GET('/oauth/subscriptions')])
      .then(([about, subscriptions]) => {
        if (!about.data || !subscriptions.data) return setFailed(true)
        setServices(about.data.server.services)
        setConnected(subscriptions.data.map((subscription) => subscription.service))
      })
      .catch(() => setFailed(true))
  }, [attempt])

  // Relit les comptes connectés ; renvoie la liste, ou undefined si le serveur ne répond pas.
  async function refreshConnected() {
    try {
      const { data } = await api.GET('/oauth/subscriptions')
      const accounts = data?.map((subscription) => subscription.service)
      if (accounts) setConnected(accounts)
      return accounts
    } catch {
      return undefined
    }
  }

  function retry() {
    setFailed(false)
    setAttempt(attempt + 1)
  }

  return { services, connected, failed, retry, refreshConnected }
}
