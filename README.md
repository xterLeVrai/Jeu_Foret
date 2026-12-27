# Gare au Renard !

Jeu d'arcade 2D en pixel-art pour enfants, en HTML5 Canvas et JavaScript pur, sans aucune dépendance.

Aidez Manon et son chien à ramener tout le monde à la maison, malgré le renard qui rôde.

## Jouer

1. Double-cliquez sur `forest_game/index.html`. Aucune installation ni connexion n'est nécessaire.
2. Choisissez l'un des trois niveaux, tous accessibles dès le départ.
3. Entrez un prénom si vous le souhaitez, puis cliquez sur **Commencer l'aventure**.

## Les trois niveaux

| Niveau | But | Particularités |
| :--- | :--- | :--- |
| **1. La clairière au matin** | Atteindre 30 points le plus vite possible | Un animal porté à la fois, poules d'or, éclairs de vitesse, renards voleurs |
| **2. Le moulin des canetons** | Ramener les 6 canetons au nid | Ils suivent Manon à la file, 3 au maximum. Un retour partiel compte et reste acquis. Le renard inquiète la file et la ralentit, sans jamais la disperser |
| **3. La veillée des trois lanternes** | Allumer 3 lanternes et ramener 6 animaux | Chaque lanterne fait sortir une poule et un lapin et ne s'éteint jamais. La lumière repousse les renards. La rivière gelée est un raccourci facultatif où l'on glisse un peu. Le jour se lève au sixième retour. Aucune limite de temps |

Chaque niveau garde ses propres meilleurs temps, sur l'appareil. Les anciens records restent ceux du niveau 1.

### Points du niveau 1

| Action | Points |
| :--- | :--- |
| Lapin rapporté | 1 |
| Poule rapportée | 2 |
| Poule d'or rapportée (elle ne reste pas longtemps) | 10 |
| Renard chassé par Manon en courant vers lui | 1 |
| Animal volé | ses points sont perdus |
| Animal repris au renard | ses points, moins 1 pour une poule, moins 3 pour une poule d'or |

L'aboiement du chien fait fuir le renard, mais ne rapporte pas de point.

### Le chien

Sifflez-le : il rejoint l'animal le plus proche et le garde sur place.

- Niveaux 1 et 3 : touchez l'animal gardé, et le chien le raccompagne au poulailler pendant que vous en cherchez un autre.
- Niveau 2 : il veille sur un caneton caché jusqu'à votre arrivée.

Sifflez à nouveau pour le rappeler.

## Commandes

| Action | Clavier | Manette | Écran tactile |
| :--- | :--- | :--- | :--- |
| Se déplacer | Flèches, ZQSD ou WASD | Stick gauche (progressif) ou croix | Joystick |
| Siffler le chien | E ou Espace | B, X ou Y | Bouton Siffler |
| Pause | P ou Échap | Start ou Select | Bouton pause |
| Couper le son | M | - | Bouton haut-parleur |
| Valider | Entrée | A | Toucher |

Le jeu se met en pause tout seul quand on quitte la fenêtre.

## Réglages

Ils se trouvent dans le menu et sur l'écran de pause, et sont conservés d'une partie à l'autre.

- **Son** : tous les bruitages.
- **Vibrations** : retours courts et doux à la manette (prise, dépôt, vol, lanterne, victoire), et sur les téléphones qui le permettent. Rien ne vibre en pause. Sans moteur de vibration, le jeu continue normalement.
- **Mode calme** : ni secousse ni vibration, moins de mouvements à l'écran. Activé d'office si le système demande de réduire les animations.

## Pour modifier le jeu

Il n'y a pas d'étape de construction : modifiez un fichier, puis rechargez la page. Les scripts sont classiques (sans modules) pour que l'ouverture par double-clic fonctionne ; leur ordre est celui de `index.html`.

| Fichier dans `forest_game/js` | Rôle |
| :--- | :--- |
| `base.js` | Écran, état commun, planches de sprites |
| `pixelart.js` | Dessin des arbres, maisons, ponts, lanternes et canetons |
| `niveaux/niveau1.js` à `niveau3.js` | Données de chaque niveau : chemins, eau, ponts, couleurs, objets |
| `monde.js` | Placement des objets, collisions, recherche de chemin |
| `decor.js`, `effets.js`, `rendu.js` | Peinture du terrain, lumière et particules, image finale |
| `reglages.js` | Son, vibrations, mode calme |
| `regles.js`, `canetons.js`, `lanternes.js` | Règles communes et niveau 1, niveau 2, niveau 3 |
| `animaux.js`, `chien.js` | Animaux, renards, chien |
| `commandes.js`, `simulation.js`, `main.js` | Entrées, pas de jeu à 60 par seconde, boucle principale |
| `interface.js`, `sons.js` | Menus et records, bruitages |

Le décor est entièrement original : il est généré par le code au lancement du niveau, sans image de fond. Pour régénérer les planches de personnages : `python3 forest_game/tools/generate_sprites.py` (nécessite Pillow).

Les polices Outfit et Pixelify Sans (licence SIL OFL, voir `forest_game/assets/fonts/`) sont embarquées dans `style.css`.

### Tests

Avec Node.js, depuis ce dossier :

```
node --test tests
```

Les tests chargent les vrais scripts du jeu dans un navigateur factice. Ils vérifient les règles des trois niveaux, qu'un joueur simulé peut les gagner, qu'on ne gagne pas sans bouger, la pause, les records et les vibrations avec une manette simulée.

## Mettre en ligne avec GitHub Pages

1. Dans le dépôt GitHub, ouvrez **Settings** puis **Pages**.
2. Sous **Branch**, choisissez `main` et le dossier `/ (root)`.
3. Cliquez sur **Save**. Le jeu sera accessible à l'adresse `https://<votre-pseudo>.github.io/<nom-du-depot>/forest_game/`.
