# SYS-SECRETS · Gestion des secrets

**Responsable :** Alex · **Date :** 11/12, revérifié le 13/12

## Feature

- **Identifiant :** SYS-SECRETS
- **Affirmation :** aucun secret (mot de passe de la base, `JWT_SECRET`, `TOKEN_ENCRYPTION_KEY`, secrets OAuth, token du bot Discord) n'est dans le code, l'historique git, les images Docker ou les logs.

## Scénario d'attaque

- **Point de départ :** une personne qui peut lire le dépôt (un membre, un correcteur, ou n'importe qui si le dépôt devient public), une image Docker ou les logs.
- **Cible :** les secrets d'AREA.
- **Action :** chercher un secret dans les fichiers, dans un ancien commit (même supprimé ensuite), dans une image ou dans les logs.
- **Impact sans protection :** avec le token du bot, l'attaquant poste dans tous les serveurs Discord où il est installé. Avec `JWT_SECRET`, il fabrique des jetons de connexion pour n'importe quel compte. Avec `TOKEN_ENCRYPTION_KEY` et une copie de la base, il déchiffre les tokens OAuth des utilisateurs. Avec les secrets OAuth, il se fait passer pour AREA auprès de Google et de Discord.

## Reproduction

### 1. Un secret commité puis supprimé est détecté

Prérequis : gitleaks 8.30.1 (`go install github.com/zricethezav/gitleaks/v8@v8.30.1`).

```bash
git clone <dépôt> /tmp/demo && cd /tmp/demo
echo "GITHUB_TOKEN=ghp_$(head -c 27 /dev/urandom | base64 | tr -dc A-Za-z0-9 | head -c 36)" > leaked.env
git add leaked.env && git commit -m "demo: leaked token"
git rm leaked.env && git commit -m "demo: remove token"
gitleaks git --redact --no-banner --log-opts="--all" .
```

Le token est faux et généré au hasard : rien de réel n'est exposé.

### 2. Le vrai dépôt est propre

```bash
gitleaks git --redact --no-banner --log-opts="--all" .
```

### 3. Aucun secret dans les logs

Mettre des valeurs reconnaissables dans `.env` (par exemple `JWT_SECRET=canary-jwt-secret-for-the-log-test`), lancer `docker compose up -d --build`, utiliser l'application (inscription, connexion, OAuth), puis :

```bash
docker compose logs --no-color | grep -c "canary-jwt-secret"
```

## Preuve observée

- **Démo du token supprimé (11/12) :** `55 commits scanned` puis `leaks found: 1`, code de sortie `1`. Le secret reste visible dans l'historique même après sa suppression.
- **Vrai dépôt (13/12) :** `82 commits scanned`, `no leaks found` sur toutes les branches, et aussi sur les fichiers actuels (`gitleaks dir`).
- **Logs (13/12) :** 8 valeurs témoins (mot de passe de la base, `JWT_SECRET`, `TOKEN_ENCRYPTION_KEY`, secrets Google et Discord, token du bot, un mot de passe utilisateur correct et un faux) après inscription, connexion, connexion ratée, `/oauth/{google,discord}/authorize` sans jeton et `/oauth/{google,discord}/callback` avec un `state` invalide : **0 occurrence** dans les 112 lignes de logs.

## Protection

- **Scan à chaque contribution :** `.github/workflows/security.yml`, job `secrets`. gitleaks parcourt **tout l'historique de toutes les branches** (`fetch-depth: 0`, `--log-opts="--all"`) et bloque la PR s'il trouve un secret. `--redact` masque le secret dans le log du job.
- **`.env` jamais commité :** il est dans `.gitignore`. Seul `.env.example` est versionné, avec une description par variable et des valeurs sans danger. `JWT_SECRET` et `TOKEN_ENCRYPTION_KEY` y sont vides, pour que chacun génère les siens (commandes données en commentaire).
- **Secrets passés par l'environnement :** `docker-compose.yml` les lit dans `.env` et les donne aux conteneurs au démarrage (`environment:`). Aucune image ne les contient : `.env` est à la racine, en dehors des dossiers construits (`server/`, `web/`, `mobile/`), et `server/.dockerignore` l'exclut aussi.
- **Démarrage refusé sans secret :** `${POSTGRES_PASSWORD:?}`, `${JWT_SECRET:?}` et `${TOKEN_ENCRYPTION_KEY:?}` arrêtent `docker compose` si la valeur manque.

## Vérification

Sur le vrai dépôt, le même scan que la démo répond `no leaks found`, code de sortie `0`. Le job `secrets` passe donc. Il échouerait si un commit, même effacé ensuite, contenait un secret.

## Si un secret fuit

Le supprimer du code ne suffit pas, car il reste dans l'historique. Il faut le **révoquer** chez le fournisseur (« Reset Secret » / « Reset Token », voir `docs/setup/oauth-apps.md`), mettre la nouvelle valeur dans `.env`, prévenir l'équipe, puis noter ici le secret révoqué et la date.

## Limites

- gitleaks reconnaît les secrets à leur forme. Un secret sans forme particulière (un mot de passe simple comme `change-me`) n'est pas détecté.
- Les logs ont été vérifiés sur l'inscription, la connexion et les erreurs OAuth. Un workflow complet avec un vrai fournisseur sera vérifié quand les réactions seront branchées.
- Les secrets sont lisibles par toute personne qui a accès à la machine qui lance la stack (`.env`, `docker inspect`).
- GitHub Actions n'est pas disponible sur le dépôt Epitech : les scans tournent sur le dépôt de l'équipe (`yohandprt/Area`), recopié vers celui d'Epitech par `.github/workflows/mirror.yml`. Si GitHub est indisponible, la démonstration se fait en local, avec les commandes ci-dessus.
