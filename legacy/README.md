# Collaborateurs
- Hashual -> Dorian
- Hugoheml -> Hugo
- mRouffanche & Goatness -> Mathis
- fClaux -> Florian

# Calendrier prévisionnel

Application de gestion de calendrier provisoire développée avec Laravel et Vue.js et déployée via Docker.

## Prérequis

- Docker
- Git

## Installation

### Cloner le projet
```bash
git clone https://github.com/Hashual/unilim-edt.git
cd unilim-edt
```

### Configuration de l'environnement
Créez le fichier d'environnement :
```bash
cp .env.example .env
```

## Lancer l'installation avec Docker
Pour lancer la création et l'éxecution des conteneurs on utilise la commande suivante :
```bash
docker compose up -d 
```

Exécuter la commande suivante la première fois que vous initialisez le conteneur :
```bash
docker compose exec laravel.test php artisan key:generate
```

Afin d'initialiser la base de données avec les données nécéssaires au fonctionnement de l'application, exécuter les commandes suivantes :
```bash
docker compose exec laravel.test bash
php artisan migrate
php artisan db:seed
```

Pour quitter le conteneur : 
```bash
exit
```

L'application est maintenant accessible à l'adresse : http://localhost


Pour arrêter le projet utiliser la commande :
```bash
docker compose down
```

Pour supprimer les données de la base de données :
```bash
php artisan db:wipe
```

## Première connection au service
utilisateur : admin
mot de passe : admin123


## Développement

- **Lancer les tests**
Commande pour éxecuter les tests du projet :
```bash
docker compose exec laravel.test php artisan test
```

- **Accès aux logs**
Pour voir les logs des conteneurs :
```bash
docker compose logs
```
## Réinitialiser les données
Pour réinitialiser la base de donnée, utilisez les commandes suivants : 
```bash
docker compose exec laravel.test db:wipe
docker compose exec laravel.test migrate
docker compose exec laravel.test db:seed
```


## Liens utiles

- [PHP Documentation](https://www.php.net/)
- [Composer Documentation](https://getcomposer.org/)
- [Laravel Documentation](https://laravel.com/)
- [PHPUnit Documentation](https://phpunit.de/)

- [Inertia.js Documentation](https://inertiajs.com/)
- [Ziggy Documentation](https://github.com/tighten/ziggy)

- [Node.js Documentation](https://nodejs.org/)
- [Vue.js Documentation](https://vuejs.org/)
- [Vue Test Utils Documentation](https://test-utils.vuejs.org/)
- [Tailwind CSS Documentation](https://tailwindcss.com/)

- [Docker Documentation](https://www.docker.com/)
