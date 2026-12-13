# SEC-DEPS · Scan des dépendances

**Responsable :** Alex · **Date :** 11/12, revérifié le 13/12

## Feature

- **Identifiant :** SEC-DEPS
- **Affirmation :** une dépendance avec une faille connue de gravité HIGH ou CRITICAL (CVSS ≥ 7.0), dans le serveur, le web ou le mobile, bloque la contribution qui l'apporte.

## Scénario d'attaque

- **Point de départ :** un membre de l'équipe ajoute ou garde une version vulnérable d'une bibliothèque, sans le savoir. Un attaquant n'a besoin que de connaître la faille publiée.
- **Cible :** le serveur (tokens OAuth, comptes), le web et l'APK livrés aux utilisateurs.
- **Action :** l'attaquant exploite la faille publiée de la bibliothèque, par exemple en envoyant une requête piégée au serveur.
- **Impact sans protection :** la version vulnérable arrive sur `main` puis en production, et personne ne le voit. Les spikes l'ont montré : des versions vieilles de quelques mois avaient déjà 8 à 11 failles connues.

## Reproduction

Prérequis : OSV-Scanner 2.7.1 (`go install github.com/google/osv-scanner/v2/cmd/osv-scanner@v2.7.1`) et Python 3.

```bash
# 1. Ajouter une dépendance vulnérable connue (requests 2.19.0, PYSEC-2018-28, CVSS 7.5)
echo "requests==2.19.0" >> server/requirements.txt

# 2. Lancer le scan et le seuil, comme la CI
osv-scanner scan source -r --config osv-scanner.toml --format json --output-file osv-report.json server web mobile
python3 .github/scripts/check_vulns.py osv-report.json

# 3. Annuler la modification
git checkout server/requirements.txt
```

## Preuve observée

Avec `requests==2.19.0` (11/12) :

```
BLOQUANT  7.5       PYSEC-2018-28          requests 2.19.0  (server/requirements.txt)
signalé   6.1       PYSEC-2023-74          requests 2.19.0  (server/requirements.txt)
...
2 faille(s) au-dessus du seuil 7.0 : à corriger ou à accepter dans osv-scanner.toml.
```

Code de sortie `1` : l'étape « Block above severity threshold » échoue, donc la PR est en échec.

## Protection

- **Où :** `.github/workflows/security.yml`, job `dependencies`, lancé à chaque PR, à chaque push sur `main`, **chaque lundi à 6 h** et à la demande.
- **Outil :** [OSV-Scanner](https://github.com/google/osv-scanner) (Google), base OSV.dev qui regroupe les avis GitHub, PyPI, npm et Maven. Il lit `server/requirements*.txt`, `web/package-lock.json` et `mobile/app/gradle.lockfile`.
- **Seuil :** `.github/scripts/check_vulns.py`. CVSS ≥ 7.0 bloque, en dessous la faille est seulement signalée. Une faille **sans score bloque aussi**, pour ne jamais laisser passer ce qu'on ne sait pas évaluer.
- **Mobile :** le verrouillage Gradle (`dependencyLocking` dans `mobile/app/build.gradle.kts`) écrit toutes les versions, directes et indirectes, dans `gradle.lockfile`. Sans lui, le scanner ne voit aucune dépendance du mobile. Après un changement de dépendance : `./gradlew :app:dependencies --write-locks`.
- **Rapport :** le fichier `osv-report.json`, téléchargeable dans l'onglet « Artifacts » de chaque run, et le tableau affiché dans le log de l'étape.

## Vérification

Sans la dépendance ajoutée (13/12, après l'ajout de Gmail, Discord et du chiffrement des tokens) :

```
signalé   6.5       GHSA-j288-q9x7-2f5v    org.apache.commons:commons-lang3 3.16.0  (mobile/app/gradle.lockfile)
signalé   5.3       GHSA-7r82-7xv7-xcpj    org.apache.httpcomponents:httpclient 4.5.6  (mobile/app/gradle.lockfile)
signalé   6.3       GHSA-wg6q-6289-32hp    org.bouncycastle:bcpkix-jdk18on 1.80.2  (mobile/app/gradle.lockfile)

Aucune faille au-dessus du seuil 7.0.
```

Code de sortie `0`.

## Failles acceptées

Le scan trouve 3 failles au-dessus du seuil, **toutes dans `androidLintTool`**, la configuration Gradle de l'outil de lint d'Android :

| Faille | Paquet | CVSS | Gravité |
|---|---|---|---|
| GHSA-9pwp-9qqc-pr26 | bcprov 1.80.2 | 9.3 | CRITICAL (la plus grave) |
| GHSA-qp49-qgx5-5m26 | bcprov 1.80.2 | 8.7 | HIGH |
| GHSA-xxph-c9ww-hj94 | guava 33.4.0-jre | 8.2 | HIGH |

- **Pourquoi elles sont acceptées :** ces bibliothèques ne sont pas dans l'APK. Elles ne servent qu'à l'outil de lint, qui tourne sur la machine du développeur et dans la CI, et qui n'analyse que notre propre code source. La plus grave (GHSA-9pwp-9qqc-pr26) permet de contourner une vérification de certificat dans Bouncy Castle : l'outil de lint ne vérifie aucun certificat venant d'un tiers.
- **Pourquoi on ne les corrige pas :** leurs versions sont fixées par l'Android Gradle Plugin de Google, pas par nous.
- **Mesures compensatoires :** chaque faille acceptée est écrite dans `osv-scanner.toml` avec sa raison et une date `ignoreUntil` (15/01/2027). Passé cette date, elle bloque à nouveau et doit être revue. Les 3 failles MODERATE du même outil restent affichées à chaque run.

## Comment une nouvelle faille arrive jusqu'à nous

Une faille publiée demain est ajoutée à OSV.dev. Le scan du **lundi** la trouve même si personne n'a touché au code : le run échoue, et GitHub prévient l'auteur du workflow par mail. Le scan de la PR suivante la bloque aussi. On la corrige (mise à jour de la version), ou on l'accepte dans `osv-scanner.toml` avec sa raison.

## Limites

- Seules les failles **connues et publiées** sont détectées.
- **Les images Docker ne sont pas scannées** (`python:3.12-slim`, `nginx:alpine`, `postgres:17-alpine`) : une faille du système de l'image n'est pas vue.
- **Le serveur** est scanné depuis `requirements.txt`, qui ne fixe que les dépendances directes. Une dépendance indirecte peut changer de version entre deux installations.
- GitHub Actions n'est pas disponible sur le dépôt Epitech : les scans tournent sur le dépôt de l'équipe (`yohandprt/Area`), recopié vers celui d'Epitech par `.github/workflows/mirror.yml`. Si GitHub est indisponible, la démonstration se fait en local, avec les commandes ci-dessus.
