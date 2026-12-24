# Gare au Renard ! 🦊🌲

Jeu d'arcade 2D rétro et coloré en HTML5 Canvas et JavaScript pur.

Attrapez les animaux de la forêt et ramenez-les vite dans le poulailler avant que le renard ne vienne les dérober !

---

## 🎮 Comment Jouer

1. Double-cliquez sur `forest_game/index.html` (ou ouvrez-le dans votre navigateur préféré).
2. Entrez votre nom ou pseudo.
3. Appuyez sur **Entrée** ou cliquez sur **Commencer l'aventure 🌲**.

---

## 🕹️ Commandes

| Action | Clavier (AZERTY / QWERTY) | Flèches | Manette USB | Écran tactile |
| :--- | :--- | :--- | :--- | :--- |
| **Se déplacer** | **Z Q S D** ou **W A S D** | **⬆️ ⬇️ ⬅️ ➡️** | Stick gauche ou croix directionnelle | Joystick virtuel |
| **Siffler le chien (berger)** | Touche **E** ou **Espace** | - | Bouton **B / X / Y** | Bouton 🐕 |
| **Pause / Reprendre** | Touche **P** ou **Échap** | - | Bouton **Start** (ou Select) | Bouton ⏸ |
| **Valider le nom** | Touche **Entrée** | - | Bouton **A / Croix** | Bouton écran |
| **Rejouer** | Bouton écran | - | Bouton **A / Croix** | Bouton écran |

---

## 🎯 Objectif & Points

* **Objectif** : Atteindre **30 points** le plus vite possible pour inscrire son record au Panthéon des scores ! La joueuse ne porte qu'un seul animal à la fois : les points ne sont marqués qu'une fois l'animal rapporté au poulailler.
* 🐕 **Chien de berger** : Sifflez-le (**E** / **Espace** / bouton HUD « Siffler le chien » / bouton 🐕 sur mobile / manette **B-X-Y**) pour qu'il aille chercher l'animal sauvage le plus proche (où qu'il soit sur la carte) et le ramène au poulailler en contournant les obstacles et en traversant les ponts. Vous pouvez ainsi rapporter deux animaux en même temps. Sifflez à nouveau pour le rappeler. Un message à l'écran confirme chaque action.
* 🐇 **Lapin** : +1 point
* 🐔 **Poule** : +2 points (avec caquètement sonore !)
* 🌟 **Poule d'Or** : +10 points (très rapide et éphémère !)
* ⚡ **Éclair jaune** : Bonus de super vitesse temporaire
* 🦊 **Renard** : Fonce sur le poulailler et emporte visiblement l'un des animaux capturés dans ses pattes (vous perdez ses points, un message l'annonce) ! Heureusement, votre fidèle chien veille et aboie pour le faire fuir quand il approche. Faire fuir un renard (en le touchant ou grâce à l'aboiement du chien) rapporte **+1 point**. Si un renard réussit à voler un animal, **rattrapez-le avant qu'il ne sorte de la carte** pour le ramener au poulailler et récupérer ses points (avec un malus : **-1** pour une poule, **-3** pour une poule d'or, aucun malus pour un lapin) !

---

## 🎨 Graphismes & assets

* **Kit pixel-art animé** : la joueuse, le chien, le renard, le lapin, la poule et la poule d'or sont dessinés en pixel-art 24×24 (chien 16×16) avec des animations dédiées (marche, course, saut, picorage, fuite...).
* **Rendu net** : canvas HiDPI (1x/2x), pixels alignés sur la grille, décor de la clairière en WebP 1600×1200, sprites en planches PNG légères.
* **Décor mis en cache** : le terrain statique (fond, sentiers, clairière, rives) est peint une seule fois dans un canvas hors-écran puis recopié par blit ; seuls la rivière, les ponts, la végétation et les nuages sont redessinés à chaque image.
* **Ambiance & interface rétro** : haie forestière feuillue et assombrie sur les bords du monde, lucioles et rayons de soleil, panneaux et boutons pixel-art avec ombres dures, scanlines et vignette discrètes sur le canvas.
* **Hors ligne** : les polices *Outfit* et *Pixelify Sans* (licence SIL OFL, voir `forest_game/assets/fonts/`) sont embarquées dans `style.css`, et tous les assets sont préchargés avant l'activation du bouton de démarrage.
* Pour régénérer les planches de sprites après modification : `python3 forest_game/tools/generate_sprites.py` (nécessite Pillow).

---

## 🌐 Déploiement en ligne gratuit (GitHub Pages)

Vous pouvez héberger le jeu gratuitement et y jouer directement en ligne depuis votre navigateur :
1. Dans votre dépôt GitHub, allez dans l'onglet **Settings** > **Pages**.
2. Sous **Build and deployment** > **Branch**, sélectionnez la branche `main` et le dossier `/root` (ou `/forest_game`).
3. Cliquez sur **Save**. Votre jeu sera accessible en quelques instants à l'adresse : `https://<votre-pseudo>.github.io/<nom-du-repo>/forest_game/` !
