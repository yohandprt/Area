# AREA

AREA relie des services entre eux : quand une **action** se produit (une heure, un mail…), des **réactions** se lancent (envoyer un mail, poster sur Discord…). Ces enchaînements s'appellent des **workflows**.

Le projet a trois parties :

- **le serveur** (`server/`) : l'API, le moteur qui exécute les workflows et les hooks qui les déclenchent ;
- **le client web** (`web/`) : le site, avec le builder de workflows ;
- **le client mobile** (`mobile/`) : l'application Android.

## Prérequis

- Git ;
- Docker, avec Docker Compose (`docker compose version` doit répondre).

Rien d'autre : Python, Node et le SDK Android sont dans les images Docker.

## Lancer

```bash
git clone <adresse-du-dépôt> area
cd area
./setup.sh
docker compose up -d --build
```

- `./setup.sh` crée le fichier `.env` depuis `.env.example` et génère les deux clés secrètes (`JWT_SECRET` et `TOKEN_ENCRYPTION_KEY`). Il ne remplace jamais une valeur déjà remplie : on peut le relancer sans risque.
- Le premier `docker compose up` prend quelques minutes, car il construit aussi l'APK Android. Les suivants sont beaucoup plus rapides.
- `docker compose ps` montre l'état des conteneurs : `db`, `mail` et `server` doivent être `healthy`, `web` doit être `Up` ; `apk` s'arrête tout seul une fois l'APK construit (`Exited (0)`).

## Adresses

| Adresse | Ce qu'on y trouve |
|---|---|
| http://localhost:8081 | le site web |
| http://localhost:8081/client.apk | l'APK Android à télécharger |
| http://localhost:8080 | le serveur (API) |
| http://localhost:8080/health | l'état de chaque dépendance du serveur |
| http://localhost:8080/about.json | les services, actions et réactions disponibles |
| http://localhost:8080/docs | la documentation de l'API (Swagger) |
| http://localhost:8025 | les mails envoyés par le serveur (Mailpit), dont les liens de confirmation de compte |

Les ports se changent dans `.env` (`WEB_PORT`, `SERVER_PORT`, `MAIL_UI_PORT`…).

## Premier compte

1. Sur le site, cliquer sur « Créer un compte » et remplir le formulaire.
2. Ouvrir http://localhost:8025 : le mail de confirmation y arrive. Cliquer sur son lien.
3. Se connecter sur le site ou dans l'application mobile.

## Application mobile

1. Sur le téléphone, ouvrir `http://<IP>:8081/client.apk`, où `<IP>` est l'adresse de l'ordinateur qui lance AREA sur le réseau Wi-Fi (`hostname -I` sous Linux, `ipconfig getifaddr en0` sous macOS).
2. Installer l'APK : Android demande d'autoriser l'installation depuis le navigateur.
3. Au premier lancement, l'application demande l'adresse du serveur : saisir `http://<IP>:8080`. **Pas `localhost`** : sur le téléphone, `localhost` désigne le téléphone lui-même.

Le téléphone et l'ordinateur doivent être sur le même réseau, et le pare-feu de l'ordinateur doit laisser passer les ports 8080 et 8081.

## Google et Discord (optionnel)

Sans configuration, la stack fonctionne avec le service Timer, mais on ne peut pas connecter de compte Google ou Discord (`/health` les affiche `not_configured`).

Pour les activer, créer les applications OAuth en suivant [docs/setup/oauth-apps.md](docs/setup/oauth-apps.md), remplir les valeurs `GOOGLE_…` et `DISCORD_…` dans `.env`, puis relancer `docker compose up -d`. Ces valeurs sont secrètes : elles restent dans `.env`, jamais dans git.

## Arrêter

```bash
docker compose down
```

Les données (comptes, workflows) sont gardées pour le prochain lancement. Pour repartir de zéro et effacer la base :

```bash
docker compose down -v
```

## Pour aller plus loin

- [server/README.md](server/README.md) : lancer le serveur sans Docker, les tests et toutes les variables d'environnement ;
- [docs/api/README.md](docs/api/README.md) : l'API et ses erreurs ;
- [docs/structure.md](docs/structure.md) : à quoi sert chaque dossier ;
- [docs/](docs/) : architecture, choix techniques et sécurité.
