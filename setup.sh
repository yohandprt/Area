#!/usr/bin/env sh
# Prépare .env avant docker compose
set -eu
cd "$(dirname "$0")"
umask 077

# Clé aléatoire de 32 octets
new_key() {
    head -c 32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '\n'
}

# Génère la clé si vide
fill() {
    if grep -q "^$1=." .env; then
        echo "$1 déjà rempli : gardé"
    elif grep -q "^$1=$" .env; then
        sed "s|^$1=$|$1=$(new_key)|" .env > .env.tmp
        mv .env.tmp .env
        echo "$1 généré"
    else
        echo "$1=$(new_key)" >> .env
        echo "$1 ajouté"
    fi
}

if [ -f .env ]; then
    echo ".env existe déjà : gardé"
else
    cp .env.example .env
    echo ".env créé depuis .env.example"
fi
fill JWT_SECRET
fill TOKEN_ENCRYPTION_KEY
echo "Prêt : docker compose up -d --build"
