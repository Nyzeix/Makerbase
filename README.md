# Makerbase

Atelier personnel pour Home Assistant OS. Chaque projet réunit une fiche, des photos, des plans, les pièces disponibles et les achats à prévoir. Chaque enregistrement conserve une version complète du projet. Les données restent dans le stockage de l’application sur le Pi.

[Installer la version 1.0.2](https://github.com/Nyzeix/Makerbase/releases/download/v1.0.2/Makerbase-1.0.2.zip) · [Guide d’utilisation](makerbase/DOCS.md) · [Fiche projet](docs/fiche.png) · [Mode sombre](docs/sombre.png) · [Mobile](docs/mobile.png) · [Liste d’achats](docs/achats-sombre.png) · [Identité visuelle](docs/identite.md)

![Atelier avec trois projets fictifs](docs/atelier.png)

## Installer depuis le Mac

Le dépôt GitHub est privé. L’installation locale évite de transmettre un jeton GitHub au Raspberry Pi. L’application démarre avec [une planche de dessin et aucun projet](docs/vide.png). Les captures utilisent des exemples fictifs.

1. Connecte-toi à GitHub avec le compte qui a accès au dépôt, récupère **Makerbase-1.0.2.zip** dans la [version publiée](https://github.com/Nyzeix/Makerbase/releases/tag/v1.0.2) et décompresse-le sur le Mac. Si tu as déjà le dépôt, le sous-dossier [makerbase](makerbase) contient les mêmes sources.
2. Si tu as déjà accès aux applications locales de HAOS, passe à l’étape 4. Sinon, dans **Paramètres → Applications → Installer une application**, installe ou ouvre **Samba share**. Règle ses identifiants, vérifie que le partage `local_apps` est activé et démarre Samba. Conserve les autres partages utilisés.
3. Depuis le même réseau, dans le Finder, appuie sur **⌘ K**. Saisis `smb://ADRESSE_DU_PI/local_apps` en remplaçant `ADRESSE_DU_PI` par le nom d’hôte ou l’adresse locale actuelle de Home Assistant, sans port. Utilise tes identifiants Samba. Le nom historique de ce partage est `addons`.
4. Copie **le dossier `makerbase`** à la racine du partage. Vérifie que le chemin obtenu est `local_apps/makerbase/config.yaml` et que `Dockerfile`, `app.py`, `atelier.py`, `server.py`, `requirements.txt` et `web/` se trouvent au même niveau que le manifeste. Évite un deuxième niveau `makerbase/makerbase`.
5. Ouvre **Paramètres → Applications → Installer une application → ⋮ → Rechercher des mises à jour**. Actualise la page, puis choisis **Applications locales → Makerbase → Installer**. La première construction télécharge Python et les dépendances. Elle requiert Internet.
6. Active **Démarrer au lancement** et **Afficher dans la barre latérale**, puis clique sur **Démarrer → Ouvrir l’interface web**. La barre latérale est prévue pour les administrateurs. Aucune clé API ni option de configuration à renseigner.

En cas d’absence dans la boutique, vérifie l’arborescence et consulte **Paramètres → Système → Journaux → Supervisor**. Si la construction échoue, vérifie l’accès aux registres Docker et Python, ainsi que l’espace libre. L’interface est accessible via Home Assistant. Un accès HTTP direct à l’application est refusé.

[Guide officiel des applications locales](https://contributors.home-assistant.io/apps/first-app/) · [Partage Samba officiel](https://github.com/home-assistant/apps/blob/master/samba/DOCS.md) · [Ingress](https://contributors.home-assistant.io/apps/guides/ingress/)

## Vérifier l’installation

Crée un projet **Mixte** avec une photo, un fichier `.FCStd` et une ligne « Vis M3 » de 8 pièces dont 6 en stock. Vérifie les deux vis manquantes dans **Achats**. Confirme leur réception, puis ouvre **Versions**. La v1 doit garder le stock initial et la v2 le nouveau. Redémarre Makerbase, vérifie ses journaux, rouvre la fiche et télécharge la v1 pour contrôler les originaux. Vérifie aussi le rendu sur ton téléphone.

## Données, mises à jour et retour arrière

L’application conserve les versions et les fichiers dans `/data/atelier.sqlite3`. L’export ZIP concerne une seule version. Pour protéger tout l’historique, crée dans Home Assistant une sauvegarde incluant Makerbase et vérifie qu’elle est disponible. L’application s’arrête pendant cette [sauvegarde à froid](https://contributors.home-assistant.io/apps/reference/configuration/).

Garde les sources de la version courante. Remplace le contenu du dossier local par celui de la nouvelle version, vérifie son numéro dans `config.yaml`, relance la recherche de mises à jour et mets Makerbase à jour. Pour revenir en arrière, rétablis les sources correspondantes et restaure la sauvegarde de l’application. Évite la désinstallation qui risque de supprimer les données.

## Développement

À la racine du dépôt, avec Docker pour ARM64 ou x86-64, lance les tests dans une image jetable sans données personnelles.

```sh
docker build -t makerbase:test makerbase
docker run --rm -i --network none makerbase:test python - < tests/test_app.py
docker run --rm -i --network none makerbase:test python - < tests/docker_smoke.py
```

Pour une démonstration isolée, utilise Python 3.12 ou 3.13 dans un environnement virtuel. Le serveur de test écoute sur la boucle locale et simule le préfixe variable d’Ingress. Il affiche son adresse au démarrage.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r makerbase/requirements.txt
python3 -B tests/preview.py
```

Pour les tests d’interface, installe Playwright pour Node.js et Chromium. Exécute `node tests/browser.cjs` dans le même environnement. Un dossier de destination facultatif en argument permet d’enregistrer les captures.

Les polices [Space Grotesk](https://fontsource.org/fonts/space-grotesk) et [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) sont servies localement. Leurs licences SIL OFL sont incluses dans [web/fonts](makerbase/web/fonts).
