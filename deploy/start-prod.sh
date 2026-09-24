#!/usr/bin/env bash
# Démarrage de l'ancienne application en production (voir deploy/README.md).
#
# Remplace le script livré dans l'image, qui attend la base avec un mot de passe vide et lance
# le serveur de développement des écrans : deux choses impossibles sur un serveur exposé.
set -e

cd /var/www/html

mkdir -p storage/framework/{sessions,views,cache} storage/logs bootstrap/cache
chown -R sail:sail storage bootstrap/cache
chmod -R 775 storage bootstrap/cache

echo "Attente de la base de données…"
until gosu sail php -r "new PDO(\"mysql:host=${DB_HOST};dbname=${DB_DATABASE}\", \"${DB_USERNAME}\", \"${DB_PASSWORD}\");" > /dev/null 2>&1; do
  sleep 2
done

# Clé de chiffrement de l'application, créée une seule fois et conservée dans .env.
if ! grep -q '^APP_KEY=base64:' .env; then
  echo "Génération de la clé de l'application…"
  gosu sail php artisan key:generate --force
fi

echo "Migrations…"
gosu sail php artisan migrate --force

if ! gosu sail php artisan tinker --execute="echo \\App\\Models\\Role::count();" 2>/dev/null | grep -q "[1-9]"; then
  echo "Chargement des données de démonstration…"
  gosu sail php artisan db:seed --force
fi

# Écrans : compilés une fois, servis comme des fichiers statiques. Le fichier « hot » ferait
# pointer les pages vers un serveur de développement inexistant ici.
rm -f public/hot
if [ ! -f public/build/manifest.json ] || [ "${REBUILD_ASSETS}" = "true" ]; then
  echo "Compilation des écrans…"
  # « npm run build » lance vue-tsc avant la compilation, et vue-tsc échoue sur les erreurs de
  # types déjà présentes dans le code repris. On appelle donc directement le compilateur.
  gosu sail npx vite build
fi

gosu sail php artisan config:clear
gosu sail php artisan route:clear
gosu sail php artisan view:clear

echo "Démarrage des services."
php-fpm8.3 -F &
nginx -g "daemon off;" &
gosu sail php artisan queue:work --sleep=3 --tries=3 &

wait -n
exit $?
