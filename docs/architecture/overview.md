# Architecture d'AREA

Ce document montre comment les parties d'AREA s'organisent, comment un workflow s'exécute de bout en bout, et pourquoi ces choix. Il décrit l'état au 15/12 : ✅ en place, 🟡 en cours, ⏳ à venir.

## Les composants

```
   Client web (React)            Client mobile (Kotlin)
   builder, workflows            workflows, historique
            \                          /
             \   HTTP + JSON (contrat OpenAPI)
              v                        v
   ┌──────────────────── Serveur FastAPI ────────────────────┐
   │  api/         routes : auth, workflows, runs, about.json │
   │  engine/      validation à la sauvegarde + exécuteur     │
   │  hooks/       surveille les déclencheurs                 │
   │  connectors/  un dossier par service + registre          │
   │  auth/ oauth/ comptes, tokens des services               │
   │  ai/          nœud IA                                    │
   └───────────┬───────────────────────────────┬──────────────┘
               v                               v
          PostgreSQL                     Services tiers
   comptes, tokens, workflows,       Gmail, Discord, GitHub,
   nœuds, exécutions, événements     Google Calendar, HTTP, Ollama
```

Les clients ne touchent ni à la base ni aux tokens des services : ils passent toujours par le serveur, qui garde les tokens et exécute les workflows. Comme tout s'exécute sur le serveur, un workflow n'a besoin d'aucun client ouvert pour tourner.

| Partie | Rôle | Dossier | Responsable | État |
|---|---|---|---|---|
| Client web | inscription, connexion des services, builder, liste des workflows, historique | `web/` | Julien | ✅ connexion, services, builder avec condition, liste des workflows, historique |
| Client mobile | services, workflows (activer, désactiver), historique ; pas de builder | `mobile/` | Alex | ✅ connexion, services, workflows (activer, lancer), historique |
| API | les routes HTTP, décrites par le contrat OpenAPI (`/openapi.json`, page Swagger sur `/docs`) | `server/app/api/` | Thomas, Yohan | ✅ |
| Comptes | inscription, confirmation par mail, connexion avec un token d'accès et un refresh token (JWT), tentatives limitées | `server/app/auth/` | Yohan | ✅ |
| OAuth2 des services | connecter un service au compte, stocker ses tokens chiffrés et les rafraîchir, revenir sur le client | `server/app/oauth/` | Yohan | ✅ Google et Discord |
| Connecteurs | un dossier par service, chargé par le registre qui génère `GET /about.json` ; le web et le mobile les affichent | `server/app/connectors/` | Yohan | 🟡 Timer, Gmail (envoyer un mail), Discord (envoyer un message) ; GitHub, Google Calendar, HTTP à venir |
| Hooks | détecter les déclencheurs sans client ouvert, sans traiter deux fois le même événement | `server/app/hooks/` | Yohan | ✅ polling toutes les 20 s, déduplication en base |
| Moteur | vérifier un workflow à l'enregistrement, l'exécuter, garder l'historique | `server/app/engine/` | Thomas | ✅ |
| Nœud IA | utiliser un modèle de langage dans un workflow | `server/app/ai/` | Thomas | ⏳ après le MVP |
| Base | PostgreSQL 17 : tables `users`, `subscriptions`, `seen_events`, `workflows`, `nodes`, `runs`, créées par les migrations Alembic | `server/app/db/`, `server/migrations/` | Yohan | ✅ |
| Lancement | Docker Compose : base, serveur de mail de test (Mailpit), serveur sur le port 8080, web sur le port 8081, APK servi par le web ; `setup.sh` génère les clés | `docker-compose.yml`, `README.md` | Alex | ✅ testé depuis un clone neuf |
| Santé | état de chaque dépendance du serveur | `server/app/api/health.py` | Alex | ✅ `GET /health` |

## Le déroulé d'une exécution

Avec le workflow du MVP : « chaque jour à 9 h, si on est en semaine, un message Discord et un mail ». Son format est décrit dans [workflow-model.md](workflow-model.md).

1. **Enregistrement.** Le builder envoie le workflow à `POST /workflows`. Le moteur vérifie sa forme, puis chaque nœud par rapport au catalogue de `GET /about.json`, puis chaque `{{ … }}`. S'il trouve une erreur, il refuse le workflow avec une erreur 400 qui dit quel nœud corriger (voir [docs/api/README.md](../api/README.md)). Sinon, le workflow est enregistré dans `workflows` et `nodes`. ✅
2. **Détection.** Pour le Timer, les hooks appellent sa méthode `check()` toutes les 20 secondes, pour chaque workflow actif. Quand l'heure arrive, `check()` renvoie un événement avec `date`, `time` et `weekday`. Les autres services utiliseront aussi le polling (voir plus bas). ✅
3. **Pas de doublon.** Avant de lancer le workflow, les hooks notent l'événement dans `seen_events` : un événement déjà noté n'est jamais traité une deuxième fois, même après un redémarrage. ✅
4. **Exécution.** L'exécuteur crée une exécution dans `runs`, remplace chaque `{{ … }}` par sa valeur comme du simple texte, sans jamais l'exécuter, évalue la condition, puis lance une à une les réactions par leur connecteur, en sautant celles de la branche non choisie. Si un nœud échoue, l'exécution s'arrête avec le statut `failed` et un message qui dit pourquoi. ✅ On peut la lancer à la main avec `POST /workflows/{id}/run` (« lancer maintenant »).
5. **Historique.** Le web et le mobile affichent les exécutions avec `GET /workflows/{id}/runs` : le statut, les valeurs produites par chaque nœud et le message d'erreur. ✅ côté serveur

## Les choix principaux

| Choix | Pourquoi | Détail |
|---|---|---|
| Serveur en Python + FastAPI | le contrat OpenAPI est généré depuis le code, et un test échoue s'il n'est plus à jour | [backend.md](../tech/backend.md), [docs/api/README.md](../api/README.md) |
| PostgreSQL 17 | une clé unique en base garantit qu'un événement n'est traité qu'une fois, même avec des écritures en parallèle | [persistence.md](../tech/persistence.md) |
| React 19 + Vite pour le web, Kotlin + Compose pour le mobile | deux frameworks différents, comme l'exige le sujet ; des bibliothèques accessibles pour le builder, l'accessibilité native sur Android | [frontend.md](../tech/frontend.md), [mobile.md](../tech/mobile.md) |
| Un workflow est une liste ordonnée de nœuds | chaque `{{ … }}` se vérifie à l'enregistrement, sans plafonner le nombre de nœuds | [workflow-model.md](workflow-model.md) |
| Un registre de connecteurs | ajouter un service, c'est ajouter un dossier dans `connectors/` : le moteur ne change pas et `/about.json` se met à jour tout seul | `server/app/connectors/registry.py` |
| Polling pour les hooks | marche en local et en démo sans adresse publique, ce que les webhooks exigent ; la clé unique de `seen_events` empêche les doublons | `server/app/hooks/scheduler.py` |
| Tokens des services chiffrés | une copie de la base ne révèle aucun token (AES-256-GCM, clé hors de la base) | [tokens-chiffres.md](../security/tokens-chiffres.md) |

Les ADR ont été abandonnés : chaque choix est déjà comparé et justifié dans `docs/tech/` (spikes, critères pondérés) et dans ce document, et la feature ENG-ADR a été retirée de la sélection.
