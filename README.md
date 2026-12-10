# Les Îles Dérivantes

Jeu d'exploration et de cueillette en pixel art 2D (vue de dessus), jouable dans le navigateur.
HTML5 Canvas + JavaScript classique, sans framework ni dépendance. **État : étape 1 + crafting (solo).**

## Lancer le jeu

- **En local** : ouvre `index.html` dans Chrome, Firefox ou Edge (double-clic suffisant), ou lance un petit serveur : `python3 -m http.server 8000` puis http://localhost:8000.
- **Sur GitHub Pages** : pousse le dossier, puis *Settings → Pages → Deploy from a branch → `main` / `/ (root)`*. Aucune configuration serveur.

```bash
git init && git add . && git commit -m "Prototype étape 1"
git branch -M main
git remote add origin https://github.com/<toi>/<depot>.git
git push -u origin main
```

La police pixel (Pixelify Sans) est chargée depuis Google Fonts si le réseau le permet ; sinon une police monospace la remplace. Tout le reste est local.

## Commandes

| Action | Touches |
|---|---|
| Se déplacer | ZQSD, WASD ou flèches |
| Dash | Espace |
| Utiliser l'outil sélectionné | Clic gauche (vise à la souris) ou J (vise devant soi) |
| Interagir / cueillir / récolter / cuisiner / parler | **F** (près d'un objet ou d'un habitant) |
| Barre rapide | 1 à 8 ou molette |
| Inventaire (sac) | **E** (uniquement l'inventaire) |
| Artisanat à la main | C |
| Établi (devant lui) | F |
| Poser un objet (barre rapide) | Clic gauche (maintenu = rangée) |
| Retirer une construction | Clic droit |
| Ouvrir coffre / four, dormir | F |
| Manger (aliment en main) | Clic droit |
| Planter (graine en main, sur une parcelle) | Clic gauche |
| Grande carte (plein écran, glisser / ZQSD / molette ; Espace = me centrer) | M |
| Livre de recettes (en main) | Clic droit |
| Pause / retour | Échap |
| Masquer l'aide | H |

## Ce que contient l'étape 1

Île d'une centaine de tuiles de large générée à partir d'une graine (plages, étang, sous-bois, chemins, ponton, maison, portail ancien), eau animée, cycle jour/nuit, ~330 objets (arbres, rochers, minerais, cristaux, buissons, fleurs, champignons), hache et pioche, butin au sol, inventaire de 24 cases avec barre rapide, sauvegarde locale versionnée.

Tous les sprites sont **dessinés par le code** au démarrage (`src/rendering/sprites.js`), pixel par pixel, sans fichier image. C'est du pixel art procédural cohérent, pas des graphismes de studio : chaque fabrique est indépendante et pourra être remplacée par une vraie spritesheet sans toucher au reste.

## Crafting

- **À la main (C)** : planche (1 bois → 2), corde (3 fibres), torche (branche + fibre).
- **À l'établi** (celui de La Ville, ou le tien : 10 planches + 2 pierres, à la main ; il n'y en a plus au départ) : hache et pioche en cuivre, sac renforcé (+8 cases, une seule fois), puis **sac de voyageur** (+12 cases, exige le sac renforcé : 5 cordes, 4 planches, 12 fibres, 3 lingots de fer ; 24 → 32 → 44 cases).
- **Découverte** : une recette « à découvrir » s'affiche avec un indice et se débloque dès qu'on possède l'objet clé (minerai de cuivre, corde…). Les recettes débloquées sont sauvegardées.
- **Outils à paliers** : les outils en cuivre font 2 dégâts par coup et sont plus rapides ; les cristaux lunaires exigent la pioche en cuivre.
- **Torche** : tenue en main (barre rapide), elle éclaire autour du joueur, surtout la nuit.
- Fabriquer ne retire jamais d'ingrédients si le résultat ne tient pas dans le sac.
- Les recettes sont des données (`systems/crafting.js`) ; `craft(state, joueur, recette, station)` est une fonction pure qui renvoie des événements, donc validable plus tard côté hôte en coop.

## Construction

- Grille de 16 px. Un objet « posable » sélectionné dans la barre rapide affiche un **aperçu** vert (ok) ou rouge (trop loin, occupé, eau, quelqu'un dessus) ; clic gauche pose, clic droit retire et rend l'objet.
- **Établi** (10 planches + 2 pierres, à la main) : se pose où l'on veut. **À l'établi** : coffre (20 cases), four, lit, lampadaire. **À la main** : clôture (se raccorde toute seule), sol en bois, chemin de pierre.
- **Coffre** : clic sur un objet du sac pour le déposer, clic dans le coffre pour le reprendre. Un coffre ou un four non vide ne peut pas être retiré.
- **Four** : 2 minerais de cuivre + combustible (bois, branche, planche) → 1 lingot en 6 s. Il chauffe même quand l'écran est fermé et que le joueur est loin ; le combustible ne brûle que pendant la fonte. Les outils en cuivre demandent maintenant des lingots.
- **Lit** : la nuit seulement (dès 19 h), saute au matin 6 h. **Lampadaire** : éclaire la nuit.
- Les constructions sont des objets du monde ajoutés dynamiquement et sauvegardés en différences (contenu des coffres et des fours compris). `building.place/remove` sont des fonctions pures du type « état + joueur → événements », donc validables par l'hôte en coop.

## Décor et couleurs

- **22 objets de décor** posables (même système que la construction) : table, chaise, banc, bibliothèque, pot de fleurs, bannière, statue, brasero (éclaire la nuit), enseigne, botte de foin, boîte aux lettres, colonne, murs en bois et en pierre (solides), tapis et carrelage (sols praticables), caisse, tonneau, rocher, buisson, jeune pin, cerisier. La plupart se fabriquent à l'établi ; tapis, carrelage, pot et pinceau à la main.
- **Teinture façon armure en cuir** : 16 couleurs (arc-en-ciel + blanc, gris clair, gris, noir). Le recoloriage se fait au dessin (`rendering/tint.js`). **La couleur vient des matériaux** (voir « Matériaux et couleurs » plus bas) : il n'y a plus de touches R / F ni de pinceau.
- Le recoloriage se fait au dessin (`rendering/tint.js`) : la luminosité de chaque pixel est gardée, seule la teinte change, et le résultat est mis en cache. **Aucun sprite en plus** : un seul dessin sert pour les 16 couleurs. Cela marche aussi sur les arbres, rochers et tout objet naturel (`o.c`) : c'est la base prévue pour les **mondes spéciaux** du portail (même objets, autres palettes).
- Les objets de décor sont des données dans `content/decor.js` (nom, recette, collision, sprite dessiné en texte). Ajouter un objet = ajouter une entrée.
- Retirer un objet coloré rend l'objet de la même couleur.

## Matériaux et couleurs

- **Chaque matériau a une couleur** naturelle (bois marron, pierre grise, cuivre orange, fer gris acier, argent argenté, or jaune doré, charbon noir…), écrite dans sa description, et existe en **16 couleurs** : `wood~yellow` = « Bois (jaune) ». Même chose pour toutes les constructions : `table~blue` = « Table (bleu) ». Ce sont des objets d'inventaire normaux (sac, coffre, four, sauvegarde et coop les gèrent sans rien changer). Leurs icônes sont recolorées à la demande : aucun dessin en plus. Code : `content/materials.js` (`I.mat.id`, `I.mat.split`).
- **La couleur d'un objet = celle de ses matériaux.** Table jaune = planches jaunes ; chaise bleue = planches bleues + fibre bleue. Les matériaux d'une même recette doivent tous avoir la même couleur (pas de mélange). Planches jaunes ← bois jaune. Les torches et les outils restent naturels.
- **Artisanat / établi** : écran en deux volets. À gauche, des **onglets** (Tout, Outils, Construction, Décoration, Matériaux, Spécial) et une grille de cartes en pages de 12 (pastille verte = fabricable, étiquette « établi » = pas ici, carte « ? » = recette à découvrir). À droite, la **fiche** de la recette choisie : icône, description, caractéristiques, ingrédients « possédé / nécessaire » (✔ vert, rouge s'il en manque), **quantité** (− / +, limitée par ton sac) et bouton **Fabriquer**. Sous la grille, « Matériaux » propose Naturel + les couleurs que tu possèdes ; les recettes affichent alors leur version colorée. La commande réseau `craft` porte la couleur `c` (validée par l'hôte).
- **D'où viennent les matériaux colorés ?** Un objet naturel coloré (`o.c`) donne des matériaux de sa couleur. L'île de départ n'a plus d'arbres ni de plantes de couleur (les 16 bosquets ont été retirés ; ils reviennent avec `new World(seed, { groves: true })`). Pour les futures dimensions : `new World(seed, { tint: c })` colore tout le monde d'une seule couleur (arbres, rochers, plantes, minerais) et tout le butin suit.
- **Minerais** : fer (pioche en cuivre), argent (pioche en cuivre), or (pioche en fer, rare), plus le cuivre et le charbon. Chaque minerai a son rocher, son objet, son lingot et son icône. Le four fond tout : cuivre/fer/argent 2 → 1, or 3 → 1 ; un minerai coloré donne un lingot de la même couleur. Le combustible coloré marche aussi.
- **Nouveaux objets** : hache et pioche en fer, mur en fer, chandelier d'or (éclaire), miroir d'argent.
- Un bug de collision a été corrigé au passage : le joueur pouvait être poussé dans un second obstacle quand deux objets étaient très proches.

## Architecture

```
index.html, styles.css
src/
  config.js            constantes
  main.js              assemblage, entrées → intentions, boucle
  engine/              rng, loop (pas fixe 60 Hz), input, camera, collision, game (état + step + snapshot)
  world/               tiles, resources (types d'objets), map (génération), world (état modifié, collisions)
  entities/player.js   joueur (état sérialisable + update)
  systems/             items, inventory, harvest (outils, cueillette, butin), crafting (recettes), time
  rendering/           sprites, renderer, effects (particules, papillons, lucioles)
  ui/                  hud, inventory-ui, crafting-ui, menu
  persistence/         save-manager (localStorage, versionné, copie de secours)
tools/                 smoke.js, test.js, test-crafting.js (tests Chromium)
```

Principes tenus pour le futur multijoueur : `engine/game.js` ne touche ni au DOM ni au canvas ; chaque joueur a un identifiant stable et ses propres données (inventaire, position) séparées de celles du monde ; le clavier est traduit en « intentions » (`{mx, my, dash, use, aim, interact, hotbar}`) que la simulation consomme ; la simulation tourne à pas fixe ; l'état est entièrement sérialisable (`snapshot()` / `loadSnapshot()`).

## Sauvegardes

`localStorage`, clé `iles-derivantes:save`, JSON versionné (`version` + table de migrations dans `save-manager.js`). Écriture sécurisée : l'ancienne sauvegarde devient une copie `:bak` avant d'être remplacée, une écriture qui échoue (quota, navigation privée) est signalée au joueur sans détruire l'ancienne, et une sauvegarde illisible bascule sur la copie. Sauvegarde automatique toutes les 45 s, à la fermeture de l'onglet, via la maison (E) et le menu pause. Une sauvegarde locale est propre à un navigateur sur un appareil : ni partagée entre appareils, ni entre joueurs.

**Emplacements** : 5 emplacements. L'emplacement 1 garde la clé historique `iles-derivantes:save` (les anciennes parties s'y retrouvent), les autres sont `:s2` à `:s5`, chacun avec sa copie `:bak`. Le titre propose « Continuer » (emplacement courant) et « Charger » ; « Nouvelle partie » demande un emplacement libre (ou confirme l'écrasement) ; le menu pause a « Sauvegarder sous… ». Le réglage `slot` retient l'emplacement courant ; « Effacer » n'efface que l'emplacement courant. Test : `node tools/test-saves.js`.

## Coop (2 à 4 joueurs) : code court

Fonctionne depuis GitHub Pages (HTTPS) sans serveur à toi : **WebRTC pair à pair**, mis en relation par un **code de 5 caractères** (ex. `K7P2M`).

1. **Hôte** : lance sa partie, *Échap* → **Coop : inviter un joueur** → le code s'affiche tout seul (bouton *Copier le code*). Le code reste valable tant que la partie est ouverte ; même code pour tous les invités.
2. **Invité** : écran titre → **Rejoindre une partie (coop)** → tape le code (majuscules, minuscules, espaces : peu importe) → *Rejoindre*. Il arrive dans la partie de l'hôte.

- La mise en relation passe par le service gratuit **PeerJS** (`0.peerjs.com`) : il ne sert qu'à présenter les deux navigateurs, ensuite tout est direct. Bibliothèque copiée dans `src/vendor/peerjs.min.js` (MIT, licence à côté). Pour un autre serveur : `Iles.Net.peerOptions = { host, port, path, secure }` avant d'ouvrir l'écran de coop.
- **Secours sans internet / si le service est en panne** : *Connexion manuelle (longs codes)* dans le même écran (ancien système, même wifi).
- Partie pleine à 4 joueurs ; un code inconnu, un hôte absent ou un réseau bloqué donnent un message clair.
- L'hôte fait tourner la simulation pour tout le monde (elle ne se met **jamais** en pause pour lui) ; l'invité envoie ses touches et ses actions, et reçoit joueurs, objets au sol, constructions et événements (20 fois par seconde).
- Chaque joueur a son inventaire. Fabrication, coffres, four, pose d'objets : tout est exécuté et vérifié par l'hôte (`systems/commands.js`, `net/net.js`). Recettes découvertes et monde sont partagés.
- Un invité qui se reconnecte (même navigateur) retrouve son personnage et son inventaire ; les invités absents sont enregistrés dans la sauvegarde de l'hôte. L'invité ne sauvegarde rien chez lui.
- Autres joueurs : petite pastille de couleur au-dessus de la tête.

Limites : le code court dépend du service PeerJS public (non garanti, parfois lent) ; l’onglet de l’hôte doit rester **visible** (un onglet en arrière-plan ralentit la partie) ; si la connexion reste bloquée, vérifier que les deux appareils sont sur le même wifi sans « isolation des clients » ; dormir dans un lit fait passer la nuit pour tout le monde ; pas de chat ni de noms ; la position de l'invité est lissée mais pas prédite (léger retard visible sur un wifi chargé).

## Écran partagé (2 joueurs) et manette

**Écran partagé** : Options > « Écran partagé » : *Non* / *Vertical (côte à côte)* / *Horizontal (l'un au-dessus de l'autre)*. Réglable en jeu (menu pause > Options) : le joueur 2 apparaît sur le joueur 1, avec son propre sac (barre rapide, vie, faim). En le coupant, le joueur 2 disparaît de la partie mais son sac reste dans la sauvegarde.

| | Joueur 1 | Joueur 2 |
|---|---|---|
| Déplacement | Z Q S D (ou W A S D) | flèches |
| Utiliser / attaquer | clic gauche ou J | Entrée |
| Dash | Espace | Maj droite |
| Inventaire / interagir | E / F | / (interagit ; sac s'il n'y a rien à côté) |
| Artisanat | C | . |
| Barre rapide | 1–8, molette | 9 / 0 (ou pavé num. 1–8) |
| Capacités de l'arme | R G V | U I O |
| Retirer (objet posé) | clic droit | Retour arrière |

Les menus (inventaire, établi, coffre…) s'ouvrent à tour de rôle et mettent la partie en pause ; la carte (M), le codex (K) et l'aide (H) restent au joueur 1.

**Manette** (API Gamepad, disposition standard : Xbox, PlayStation, Switch…) : stick gauche = déplacer, stick droit = viser, A = interagir / inventaire, B = dash, X ou RT = utiliser, LT = retirer, LB/RB = barre rapide, croix haut/gauche/droite = capacités, Y = artisanat, Retour = carte, Start = pause. Dans les menus : stick gauche = curseur (RB = rapide), A = clic, X = clic droit, B = retour, stick droit = défilement. Seule, la manette commande le joueur 1 ; en écran partagé une manette commande le joueur 2 (avec deux manettes : une chacune).

Limites : pas de shaders en écran partagé ; pas combiné avec la coop en ligne (désactivé tant qu'une partie en ligne est ouverte) ; l'histoire, les dialogues d'habitants et le boss de l'Homme sont suivis par le joueur 1 (le joueur 2 reçoit surtout des messages courts) ; la minicarte est masquée.
Code : `src/engine/gamepad.js`, `src/ui/hud2.js`, `src/main.js` (section « écran partagé »). Test : `node tools/test-split.js`.

## Tests

```bash
npm i playwright   # + un Chromium
node tools/test.js           # menus, clavier, collisions, récolte à la souris, sauvegarde/rechargement, erreurs de stockage, tailles d'écran
node tools/test-decor.js     # 25 objets de décor, 16 couleurs, pose d'objets colorés, sauvegarde, souris réelle
node tools/test-materials.js # matériaux colorés, minerais, fonte, craft par couleur, bosquets, monde teinté (41 vérifications)
node tools/test-coop-code.js # coop par code court : 5 navigateurs, code faux, partie pleine, départ/retour (demande un PeerServer local, voir l'en-tête du fichier)
node tools/test-coop.js      # coop manuelle : 2 navigateurs, échange réel des codes, déplacements, inventaire, artisanat, coffre, reconnexion
node tools/test-build.js     # pose/retrait, collisions, coffre, four, lit, sauvegarde des constructions, souris réelle, robustesse (3 000 actions aléatoires)
node tools/test-interactive.js # mini-map, avatars, exploration partagée
node tools/test-house.js     # mécanique des murs, portes, fenêtres, toits, coop (terrain d'essai marqué « intérieur »)
node tools/test-houses.js    # Table de maison, chantier, maison, intérieur, sauvegarde, coop
node tools/test-food.js      # cultures, viandes, vie/faim, touches E/X, coop
node tools/test-cooking.js   # cuisine, plats, couleurs, livre de recettes, coop
node tools/test-powers.js   # pouvoirs des pierres : brûlure, gel, poison + nuage, éclairs, pierres doubles (13 vérifications)
node tools/test-enchant.js  # enchantements : pierres, tables, arme enchantée, désenchantement, butin, interface animée (26 vérifications)
node tools/test-armor.js    # armures : données, protection, équipement, dégâts, fabrication, sauvegarde, sprites, interface (20 vérifications)
node tools/test-touch.js    # commandes tactiles : joystick, boutons F / action / dash, mini-carte masquée (13 vérifications)
node tools/test-mobs.js     # monstres : espèces, dessin, apparition, 6 attaques, éléments, évanouissement, combat, réseau (53 vérifications)
node tools/test-music.js     # musique : scènes, fondus, enchaînement, Combat.mp3 facultatif, volume (demande les mp3 dans audio/musique/)
node tools/test-weather.js   # météo, pluie/pousse, option Shaders, rendu WebGL réel (lumières, pluie, brume)
node tools/test-crafting.js  # fabrication, déblocage, paliers d'outils, établi, sac renforcé, torche, anciennes sauvegardes
```

## Limites connues

Pas encore d'effets sonores. Pas de tactile (l'architecture d'intentions le permettra). Commandes non reconfigurables. Pas encore de cultures, cuisine, combats ni créatures. Les constructions ne se déplacent pas (retirer puis reposer). Pas de rotation d'objets. Les cristaux lunaires n'ont pas encore d'usage de fabrication. La graine du monde est fixe.

## Nature (34 types)

Arbres (bouleau, érable, cyprès, acacia, palmier, arbre mort, champignon géant, bambou…), rochers (grès, ardoise, rose, charbon, argile, galets, tronc tombé…) et plantes (fougères, roseaux, cactus, tournesols, citrouilles, blé, champignons, buissons…).
- Définitions + règles d'apparition : `src/content/nature.js` (liste `N`, une ligne par type : `gen` = terrain, probabilité, zone de bruit). Sprites : `src/rendering/sprites.js` (`NATURE_SPRITES`).
- 14 nouveaux objets d'inventaire (charbon, bambou, citrouille, blé…). Le charbon est un bon combustible pour le four.
- Les identifiants des objets d'origine ne changent pas : les anciennes sauvegardes restent valides (`tools/baseline-ids.json`).
- Chaque objet de nature peut être teinté (16 couleurs) comme le reste, utile pour les futures dimensions.
- Test : `node tools/test-nature.js` (12 vérifications).

## Lobby spatial

Le portail de l'île (F) mène au **lobby** : une immense plateforme de quartz blanc dans l'espace (ciel de nébuleuses, galaxies, étoiles, aurores animées), avec le **portail ultime** au centre et un **bouton rouge** devant. Un point de retour (cercle sous la plateforme) ramène sur l'île.

- Le lobby est un second `World` (`new World(seed, {lobby:true})`, généré par `I.generateLobby` dans `src/content/lobby.js`) : collisions, objets et rendu sont ceux du jeu. `state.dim` vaut `'home'` ou `'lobby'` ; `Game.travel(to)` déplace tous les joueurs (fondu blanc 0,7 s). L'île reste intacte et est toujours celle qui est sauvegardée.
- Ciel : `src/rendering/sky.js`. Effets (étincelles, anneaux lumineux, tourbillon et faisceau du portail) : `Renderer.drawLobbyFx`.
- Bouton rouge : `src/systems/dimension.js`. L'appui tire une graine et une teinte (1 à 16), éveille le portail 6 s, puis annonce une dimension **provisoire** (`dimReady`). Ensuite le voyage vers la dimension est automatique (voir « Dimensions infinies »).
- Coop : l'hôte décide ; invités suivent (`d` et `a` dans les messages d'état).
- Test : `node tools/test-lobby.js` (25 vérifications) ; la section lobby de `tools/test-coop.js` vérifie le voyage à deux.

## Dimensions infinies

Le bouton rouge du lobby éveille le portail 6 s puis envoie **tous les joueurs** dans une dimension générée depuis une graine aléatoire. Le portail de la dimension (le portail ultime, teinté) ramène au lobby ; le portail ultime du lobby rouvre la **dernière dimension** visitée.

- **Identité** (`I.dimgen.describe(seed)`, `src/world/dimgen.js`) : 1 type de monde (+ 45 % d'un second, mélangé par grandes zones), 1 à 3 couleurs harmonieuses tirées des 16 de `I.COLORS`, un nom. 10 types dans la table `ARCH` (rocheux, forestier, aquatique, montagneux, de plaines, cristallin, souterrain, fantastique, désertique, marécageux) : un nouveau type = une ligne.
- **Terrain** : `I.dimgen.tile(D, x, y)` est une fonction pure de (graine, x, y) : élévation, eau profonde / peu profonde, rivières, crêtes et falaises (`WALL`, avec passes), cavernes, sable / dunes, sol lumineux, pierre, sous-bois, terre. Rien n'est stocké : le monde est infini et identique à chaque visite.
- **Morceaux** (`I.ChunkWorld`, sous-classe de `World`) : morceaux de 32×32 cases générés autour des joueurs (5×5), déchargés au-delà de 7×7. Objets à identifiants stables (`x,y`) : les modifications (`state`), constructions et objets au sol restent en mémoire et sont **sauvegardés** (12 dimensions récentes au plus, seulement les modifications).
- **Couleurs** : chaque zone du monde a une couleur de la palette ; sol, eau, murs et objets (arbres, rochers, minerais, cristaux, plantes) sont teintés selon leur rôle (`ROLE`) ; les matériaux récoltés ont la couleur de leur objet (`bois~violet`…).
- **Mobile / tactile** (`src/ui/touch.js`) : sur un écran tactile (ou avec `?touch=1` dans l'adresse), joystick à gauche, boutons à droite : **F** (action : interagir, ramasser, ouvrir ; le sac est le bouton 🎒 en haut), **⚔** (maintenu : utiliser l'outil / frapper), **»** (dash), **R G V** (capacités) ; en haut à droite : artisanat, carte, pause. La mini-carte et l'aide clavier sont masquées. Les boutons fabriquent de fausses touches (ZQSD, E, F, J, Espace…), les règles du jeu ne changent pas. Taper sur la scène vise / utilise à cet endroit ; la barre rapide se touche. Test : `node tools/test-touch.js`.
- **Eau en dégradé** : la couleur de l'eau change d'une zone à l'autre, mais sans marche d'escalier : `Renderer.waterField` prend la couleur d'eau de chaque case visible, la floute (3×3 deux fois) puis l'agrandit en lissant ; le résultat est multiplié sur l'eau rendue en gris.
- **Ombres** : le canal vert de la carte d'obstacles marque les pixels des objets hauts (silhouette des arbres, rochers, joueurs) ; le shader n'y projette plus l'ombre du soleil ni des lampes (plus de losanges sombres sur les feuillages).
- **Nage** : l'eau profonde fait nager (`p.sw` de 0 à 1, transition douce, vitesse ×0,6, pas de dash ni d'outil ni de construction), l'eau peu profonde ralentit un peu. Valable sur l'île et dans toutes les dimensions, pas dans le vide du lobby. Vue de dessus : « monter / descendre » = haut / bas de l'écran.
- **Coop** : même graine chez l'invité, qui génère lui-même ses morceaux ; l'hôte garde l'autorité.
- Test : `node tools/test-dimensions.js` (34 vérifications).

## Minerais des dimensions

`src/content/ores.js` : une ligne par minerai, tout le reste est déduit (objet du monde, minerai, lingot, hache, pioche, recettes, fonte, icônes, sprites, génération).

- **5 nouveaux métaux** : cobalt (bleu), mithril (turquoise), orichalque (rose cuivré), adamantite (vert sombre), titane (gris violet). Il faut une pioche en fer pour les extraire. Ils existent dans les 16 couleurs comme les autres matériaux (minerai rouge → lingot rouge).
- **Obscurium** : toujours noir, jamais dans le monde ni récoltable. Il se fabrique **à l'établi** (2 cobalt + 2 mithril + 2 adamantite, de n'importe quelles couleurs), puis se fond au four (3 minerais → 1 lingot).
- **Usage pour l'instant** : une pioche et une hache par métal (plus puissantes que le fer). Les recettes sont secrètes (`hidden`) jusqu'à la première trouvaille ; elles acceptent les lingots de n'importe quelle couleur (`any`).
- **Génération** (`world/dimgen.js`) : chaque dimension tire 2 ou 3 minerais parmi les 10 (cuivre, charbon, fer, argent, or + les 5 nouveaux), jamais tous. Ils sont rares (moins de 1 % du terrain en moyenne) et groupés en veines, plus fréquents sur la pierre et au pied des falaises, et prennent la couleur de la zone.
- Test : `node tools/test-ores.js` (15 vérifications).

## Vision et feuille de route

Ordre prévu : **construction** (fait) → **coop locale** (fait) → **décor et couleurs** (fait, d'autres objets suivront) → **mondes infinis et armes procédurales**.

- **Portail** : ce n'est pas un donjon, c'est une porte vers des **mondes générés aléatoirement à l'infini**, avec à chaque fois d'autres palettes de couleurs, d'autres objets et une autre génération.
- **Armes procédurales** : on les assemble à une **enclume** avec un **manche** (fabriqué ou trouvé), un **métal ou matériau**, et des **artefacts** trouvés dans ces mondes qui donnent des capacités (enflammer les ennemis, grands dashs avec l'arme…).
- **Ce que l'architecture prépare déjà** : un monde se décrit par une graine + des paramètres (le monde de départ n'est que le cas particulier de la graine fixe) ; les objets et recettes sont des données ; une arme sera une donnée `{ manche, matériau, artefacts[] }` sans code propre à chaque arme. Rien de cela n'est implémenté.

## Table du Forgeron

Un objet posable (recette à l'établi : 10 planches, 8 pierres, 2 cordes ; colorable comme les autres constructions). `F` devant elle ouvre l'écran :

1. **Choisis le modèle** : épée, dague, lance, hache ou masse (5 armes connues, `MODELS` dans `content/forge-data.js`).
2. **Place un matériau dans chacun des 3 emplacements** (alignés `[1] → [2] → [3]`, du bas de l'arme vers le bout). Chaque emplacement est une partie du modèle (ex. épée : poignée / garde et base de lame / lame et pointe). L'aperçu se met à jour en direct : silhouette fantôme tant qu'un emplacement est vide, puis l'arme avec la **couleur** et la **texture** de chaque matériau (veines du bois, grain de la pierre, métal brossé, éclats du minerai, facettes du cristal…).
3. **Fabriquer** : l'arme arrive dans le sac, les matériaux sont consommés à ce moment seulement.

- **Matériaux** : seuls ceux listés dans `MAT` fonctionnent : bois, bâtons, planches, bambou, cordes, pierre, cristal, lingots, minerais (toutes couleurs). Plantes, fleurs, nourriture, charbon, outils… sont refusés (« Cet objet ne peut pas être utilisé pour fabriquer une arme. ») et ne sont jamais touchés. Les familles refusées sont des interrupteurs (`CATEGORIES`).
- **Parties** : certaines matières ne conviennent qu'à certaines parties (`PARTS`) : un minerai brut ne fait pas une lame (il faut le fondre), une corde ne fait ni lame ni tête, un cristal ne se tient pas en main.
- **Statistiques** : dégâts, durabilité, poids, vitesse d'attaque, rareté, calculés par pièce (surface de chaque partie × poids de sa station) : un matériau pèse comme sa part de l'arme, et l'ordre compte. Propriétés spéciales (mithril léger, adamantite solide, orichalque tranchant…) proportionnelles à cette part. Matériau physique et couleur sont indépendants.
- **Identité** : l'objet d'inventaire s'appelle `wp:<modèle>:<matériaux dans l'ordre>` (ex. `wp:spear:stick,stick,iron_bar~blue`) : sac, coffre, sauvegarde, coop et sol la gèrent sans stockage en plus. Les armes de la première version (`wp:a,b,c`) sont rattachées au premier modèle qui les accepte.
- **Fabrication** : validée par `commands.js` (distance, modèle, parties, matériaux possédés, place dans le sac) ; rien n'est retiré si quelque chose échoue.
- **Dessin** : chaque modèle a sa silhouette propre (épée longue à garde en croix, dague courte en feuille, lance verticale à tête en losange, hache à grosse tête arrondie, masse à boule hérissée) tracée sur une grille 14×14 (`forge-geometry.js`) ; chaque famille de matériau a sa texture contrastée (veines du bois, joints de planche, nœuds du bâton, torsade de corde, grain de pierre, éclats de minerai, bandes et rivets du métal, facettes du cristal). Les anciennes armes sans modèle (`wp:a,b,c`) ne sont plus reconnues : créer un nouveau monde.
- **Ajouter** un matériau : une ligne dans `MAT` ; un modèle d'arme : `MODELS` + un gabarit du même nom dans `systems/forge-geometry.js` ; une texture : `texture()` dans `rendering/forge-art.js`.
- Test : `node tools/test-forge.js`.

## Créatures passives (dimensions)
- Chaque dimension a **4 à 6 espèces** générées depuis sa graine (`content/creature-gen.js`) : plan de corps (quadrupède, bipède, blob, serpent, insecte), taille (4 classes), tête, oreilles, cornes, queue, motif, extras (piques, coque, crinière), yeux, **couleurs prises dans la palette de la dimension**, vitesse, craintive ou non, habitat (herbe, sable, pierre ou partout), taille de troupeau, nom.
- Dessin 100 % procédural (`rendering/creature-art.js`) : grille de pixels, ombrage, contour, 3 images de marche, version gauche retournée, 4 variantes d'individu par espèce.
- **Troupeaux** (`systems/creatures.js`) : déterministes par morceau de 32×32 cases (≈ 1 troupeau sur 3 morceaux), 2 à 11 individus d'une seule espèce selon sa taille, jamais près du portail d'arrivée. Ils errent autour d'un centre qui dérive lentement, restent sur la terre ferme, évitent les objets ; les espèces craintives s'enfuient quand le joueur s'approche. Aucun combat, aucun butin.
- Seul l'hôte (ou le solo) simule, seulement autour des joueurs ; les invités reçoivent les positions (~35 octets par créature proche). Rien n'est sauvegardé : un morceau rechargé refait les mêmes troupeaux. Ni l'île ni le lobby n'en ont.
- Ajouter un plan de corps : `PLANS` (creature-gen.js) + une fonction de dessin dans creature-art.js. Test : `node tools/test-creatures.js`.

## Combat (armes forgées)
- **Clic gauche** avec une arme forgée en main : combo de 3 coups (×1, ×1,1, **×1,7** : plus large, avec recul ; la masse étourdit). Vitesse, dégâts et couleur des effets viennent de l'arme (matériaux). Les outils (hache, pioche) ne combattent pas.
- **3 capacités par modèle, touches R, G, V** (recharge propre, barre au-dessus de la barre rapide) :
  - Épée : Taillade tournoyante (2 balayages à 360°) · Estoc éclair (élan transperçant) · Onde de lame (croissant qui traverse).
  - Dague : Pas d'ombre (bond + prochain coup critique garanti) · Pluie de lames (5 dagues en éventail) · Frénésie (5 s : attaques ×2, déplacement ×1,25, critiques fréquents).
  - Lance : Fente (long estoc) · Javelot (traverse 3 créatures) · Forêt de piques (6 pointes en ligne qui étourdissent).
  - Hache : Fendoir (coup lent dévastateur) · Cri de guerre (onde qui repousse + 5 s de +30 % de dégâts) · Tourbillon sanglant (1,6 s de rotation en avançant).
  - Masse : Séisme (impact qui étourdit) · Charge (élan qui projette) · Onde de choc (3 ondes de plus en plus larges).
- Dégâts d'un coup = 3 + dégâts de l'arme × 1,6, × le multiplicateur du coup ou de la capacité ; 12 % de critiques (×1,8).
- Créatures : 14 à 80 PV selon la taille, barre de vie quand elles sont blessées, éclair blanc, chiffres de dégâts, recul, étourdissement, panique ; à 0 PV elles laissent de la **viande crue** (inutilisable pour l'instant). Elles n'attaquent jamais.
- Effets : arcs de coup, anneaux, projectiles, pointes, fissures, tremblement d'écran, particules de la couleur de l'arme. En coop, l'hôte calcule tout, les invités envoient leurs touches (R/F/V) et reçoivent les effets par événements.
- Ajouter une capacité : une ligne dans `content/combat-data.js` + une fonction dans `systems/combat.js` (`ABILITY[modèle][indice]`). Test : `node tools/test-combat.js`.
- Pas encore : durabilité des armes (la statistique existe mais n'est pas consommée), ennemis qui attaquent, vie du joueur.

## Interactive & Food Update

- **Mini-map (M)** : monde réel, zones explorées (partagées en coop), autres joueurs avec leur avatar. **Avatar** : voir « Personnalisation de l'avatar » plus bas ; sauvegardé par joueur et vu par tous.
- **Maison libre** (désormais *uniquement à l'intérieur des maisons*, voir « Maisons ») : murs (bois, pierre, fer) dans toutes les directions, portes, fenêtres, toit qui couvre la pièce fermée ; murs de devant transparents à l'intérieur ; démolition sans toit flottant. Test : `node tools/test-house.js`.
- **Agriculture** : « Parcelle labourée » (2 bâtons + 2 fibres, à la main) ; graine en main + clic gauche = planter ; 4 stades ; `F` pour récolter. 11 plantes (carotte, chou, tomate, fraise, raisin, melon, blé, citrouille, sauge, tournesol, lavande) ; graines en cueillant les plantes sauvages. Code : `content/food.js`, `systems/farming.js`.
- **Viandes** : une par plan de corps (gigot, cuisse, chair gélatineuse, filet de serpent, chair d'insecte) + butin (os, gelée, écaille, carapace, cristal lunaire parfois). Chaque ingrédient a des propriétés (soin, faim, régénération, vitesse).
- **Vie et faim** : barres dans le HUD ; la faim baisse, la vie remonte si on est nourri ; la famine fait baisser la vie jusqu'à 10 (jamais mortel). Clic droit sur un aliment pour manger. Code : `systems/vitals.js`. Test : `node tools/test-food.js`.
- **Cuisine** : table de cuisine (mortier, mixeur, poêle, marmite, table à pâte) et four (pain). Les plats sont des objets dont l'identifiant porte tout (`fd:…`, comme les armes) : nom, couleur (moyenne pondérée des couleurs des ingrédients), effets, parts. Tarte (4 parts), pain (pâte à pain, puis cuit au four, mangé part par part), soupes, jus, poudres, grillades ; nom personnalisable. Recettes connues : Tarte au tournesol (+10 PV par part), Jus énergisant, Soupe forestière, Pain de cristal. **Spaghetti retiré** : on ne peut plus en fabriquer (les anciens plats déjà dans un sac restent mangeables, les anciennes recettes sont retirées du livre). Écran de cuisine « Table de cuisine alchimique » en style « comptoir » : 7 onglets nommés d’après le résultat (Poudre, Jus, Grillade, Soupe, Tarte, Pain, Four), comptoir 2×10, aide de l’onglet, résultat, livre de recettes en page parchemin, fiche d’ingrédient au survol). Code : `systems/cooking.js`, `rendering/food-art.js`, `ui/cook-ui.js`.
- **Livre de recettes** (2 planches + 3 fibres) : tant qu'il est dans le sac, chaque préparation est notée (par joueur, sauvegardée). « Reproduire » refait un plat en un clic, y compris les étapes intermédiaires (farine, jus…), ou affiche ce qui manque. Test : `node tools/test-cooking.js`.
- **Shaders et météo** : réglage « Shaders » dans les options (Complets / Légers / Désactivés, sauvegardé). Le renderer dessine la scène 2D sans ambiance, puis `rendering/shader.js` (WebGL) la relit et calcule : soleil et lune avec **ombres portées** (lancer de rayons dans une carte de hauteurs des arbres, murs, toits, rochers, joueurs), **lumières dynamiques** colorées (torche, foyers, lampes, cristaux, portail, lucioles ; les 4 plus importantes font des ombres), **PBR approximé** (normales déduites des textures, rugosité / métal / eau déduits de la couleur et du type de tuile, spéculaire GGX simplifié, AO de contact, sol mouillé, flaques et rides), ombres de nuages, brume volumétrique, éclairs, bloom, étalonnage, vignette, aberration chromatique, grain. « Légers » : sans bloom, ombres des lumières ni AO. « Désactivés » (ou WebGL absent / planté) : rendu 2D d'origine, météo comprise. Météo : `systems/weather.js`, calculée **uniquement** à partir de l'heure du jeu (hôte et invités identiques, rien à synchroniser) : clair, nuageux, brume (le matin surtout), pluie et orage, **courts** (45 à 100 min de jeu) ; la pluie multiplie par 5 la vitesse de pousse des cultures (`growthMinutes`). Effets 2D : `rendering/weather-fx.js` (pluie, éclaboussures, éclairs, brume et ombres de nuages 2D, feuilles, grains de lumière, braises). Les tests lancent Chromium avec `--disable-3d-apis` (repli 2D, plus rapide en logiciel) sauf `test-weather.js` qui teste le vrai WebGL.

## Musique

Les mp3 vont dans `audio/musique/` (noms EXACTS, majuscules comprises : GitHub Pages les distingue). Le zip du jeu ne les contient pas : copie-les dans ce dossier.

| Fichier | Quand |
|---|---|
| `Intro_du_jeu.mp3` | écran titre |
| `Music_Jour_1.mp3`, `Music_Jour_2.mp3` | sur l'île (les deux s'enchaînent en fondu) |
| `Dimension_music_1.mp3`, `Dimension_music_2.mp3` | dans une dimension |
| `Portail.mp3` | lobby et éveil du portail |
| `Musique_bizzare.mp3` | **facultatif** : le Réel (en boucle) |
| `Music_boss_bizzare.mp3` | **facultatif** : combat contre l'Homme (en boucle) |
| `Combat_Instrumental.mp3`, `Combat_Paroles.mp3`, `Combat.mp3` | **facultatifs** : pendant un combat (reste ~9 s après le dernier coup). Avec plusieurs, chaque combat joue la suivante (sans paroles, puis avec paroles…) |

- **Ajouter la musique de combat** : copie ton fichier dans `audio/musique/` et nomme-le `Combat_Instrumental.mp3` (sans paroles) et/ou `Combat_Paroles.mp3` (avec paroles) ; `Combat.mp3` marche aussi. Rien d'autre à modifier ; sur GitHub Pages, ajoute-le au dépôt (Add file > Upload files, dossier `audio/musique`). Sans ce fichier, le jeu ne change rien.
- Le son démarre au premier clic ou à la première touche (règle des navigateurs). Volume : Options > Volume de la musique.
- Code : `src/audio/music.js` (liste des pistes en haut du fichier).

## Monstres hostiles (dimensions)

Seulement dans les dimensions (l'île et le lobby restent sûrs). Chaque dimension a 4 à 6 espèces de monstres, générées depuis sa graine (rien à fournir : dessin, couleurs, nom, stats). Trois axes de variété :

- **7 plans de corps** : araignée, golem, spectre, bête, œil flottant, diablotin ailé, scorpion.
- **6 façons d'attaquer** : *stalker* (poursuit et mord), *charger* (charge en ligne droite puis souffle), *spitter* (crache de loin, garde ses distances), *brute* (frappe le sol en zone), *swarmer* (meute rapide, coups faibles), *bomber* (court vers toi et explose).
- **5 éléments** : aucun, venin (poison), flamme (brûlure), givre (ralentit), foudre (étourdit un instant). La couleur des yeux / noyau / fissures montre l'élément.

Chaque attaque est **annoncée** (un « ! » au-dessus du monstre et une zone rouge au sol qui se remplit) : tu as le temps de l'esquiver. Le **dash (Espace)** rend invulnérable. Après une charge, le charger souffle (c'est le moment de le frapper) ; contre un obstacle, il s'assomme.
Les **élites** (couronne dorée, halo) ont 2,4× la vie, frappent plus fort et donnent un butin garanti. Le **danger monte avec la distance** au point d'arrivée (5 paliers, +30 % de vie et de dégâts chacun) ; rien n'apparaît à moins de 230 px de l'arrivée.
À 0 de vie, tu t'évanouis et te réveilles au point d'arrivée avec 50 % de vie (3 s de protection, un peu de faim en moins) : on ne perd rien. Poison et brûlure ne tuent jamais. Butin : os, carapace, gelée, écaille, charbon, pierre, cristal selon le monstre.
Code : `src/content/mob-gen.js` (espèces), `src/rendering/mob-art.js` (dessin), `src/systems/mobs.js` (IA, attaques, apparition).

## Armures
- **44 pièces** : casque, plastron, jambières, bottes × 11 matériaux (fibre, cuivre, fer, argent, or, cobalt, mithril, orichalque, adamantite, titane, obscurium). Fabrication à l'établi (onglet **Armures**) : 3 / 6 / 4 / 3 lingots + 1 corde (fibre : corde et fibre). Cuivre et fer se découvrent comme les outils, fibre avec la corde ; argent, or et métaux des dimensions sont des recettes secrètes, révélées à la première trouvaille.
- **Protection** : ensemble complet de fibre 4, cuivre 4, fer 6, or 6, argent 7, … obscurium 14-15 (à peu près, les pièces arrondissent). Réduction des dégâts subis = total / (total + 15), plafonnée à 75 % (fer complet ≈ −29 %, obscurium ≈ −48 %), toujours 1 dégât minimum.
- **Équiper** : dans le sac, choisir la pièce puis « Équiper » (échange avec celle déjà portée) ; cliquer un emplacement d'armure la remet dans le sac (refusé si le sac est plein). La protection totale s'affiche au-dessus du sac.
- Les pièces sont **dessinées sur le personnage** (face, dos, profil), visibles par les autres joueurs en coop. Sauvegardées avec le joueur (anciennes sauvegardes acceptées).
- Code : `src/content/armor.js` (tout est déduit d'une table de matériaux), `src/rendering/armor-art.js` (icônes et sprites portés), commandes `equip` / `unequip` dans `systems/commands.js`, réduction dans `mobs.hurtPlayer`. Test : `node tools/test-armor.js`.

## Enchantements
- **6 pierres magiques** : foudre, givre, venin, flamme (simples, ~12 % de chance sur les **élites** de l'élément correspondant) et 2 doubles (flamme + givre, venin + foudre) qui existent comme objets mais **ne tombent encore nulle part** (réservées aux futurs boss de donjon).
- **Table d'enchantement** (établi : 12 planches, 8 lingots de fer, 4 d'or, 10 cristaux) : une arme forgée au centre, jusqu'à **2 pierres** au total sur l'arme. Résultat : arme « enchantée de flamme et foudre », **dégâts +12 % par pierre simple, +35 % par pierre double**, icône avec halo et contour aux couleurs des pierres. L'enchantement est dans l'identifiant de l'arme (`wp:sword:a,b,c@fl.sh`) : sac, coffre, sauvegarde et coop le gèrent sans rien de plus.
- **Table de désenchantement** (10 planches, 6 lingots de fer, 4 d'argent, 6 cristaux) : rend l'arme de base et ses pierres (refusé si le sac est plein).
- **Écran animé** : cercles de runes qui tournent, pierres qui volent vers l'arme, colonne de lumière, flash et onde de choc ; couleurs = celles des pierres (violet par défaut). La commande part au moment du flash : rien n'est consommé avant. La table brille ensuite dans la couleur des pierres (~20 s), pour tous les joueurs.
- **Pouvoirs des pierres** : voir la section suivante.
- Code : `content/enchant-data.js`, `systems/enchant.js` (commandes `enchant` / `disenchant`), `ui/enchant-ui.js`, `rendering/enchant-art.js`, halo d'arme dans `forge-art.js`, lueur dans `renderer.tableGlow`. Test : `node tools/test-enchant.js`.

## Pouvoirs des pierres (nouvelles attaques)
Une arme enchantée déclenche les pouvoirs de ses pierres à **chaque coup porté** (combo, capacités R/G/V, projectiles). Niveau d'un élément : 1 par pierre simple, 1,6 par pierre double ; deux pierres du même élément s'additionnent (plus de dégâts, de durée, de portée).
- **Flamme** : brûlure (dégâts dans le temps) ; tous les 3 coups, **explosion ardente** qui blesse et enflamme les ennemis voisins.
- **Givre** : ralentit (vitesse ×0,62) ; tous les 4 coups, la cible est **gelée sur place** et un éclat de glace ralentit son entourage.
- **Venin** : poison cumulable (charges) ; un ennemi qui **meurt empoisonné** libère un **nuage toxique** (4 s) qui empoisonne ceux qui y entrent.
- **Foudre** : 35 % de chance par coup (+10 % par niveau) : **éclair en chaîne** vers 3 ennemis proches (rayon 82).
- **Choc thermique** (flamme + givre) : tous les 3 coups, **explosion de vapeur** qui étourdit, brûle et ralentit.
- **Tempête toxique** (venin + foudre) : les éclairs empoisonnent ; tous les 5 coups, **la foudre s'abat du ciel** (gros dégâts de zone, étourdissement, poison).
- Calculé par l'hôte (comme les capacités) ; les invités voient les effets par événements `cfx` (`ebolt`, `eboom`, `esteam`, `eice`, `esky`, `cloud`, `estat`). États sur la cible : `cr.sx` (non sauvegardé). Code : `systems/powers.js`, crochet dans `combat.strike`, vitesse dans `mobs.js` / `creatures.js`, dessin dans `renderer.drawCombatFx` et `effects.js`. Test : `node tools/test-powers.js`.
- Limites : aucun boss ni donjon ne les utilise encore ; les pouvoirs agissent sur les animaux et les monstres, pas (encore) sur les autres joueurs.

## Bruitages
`src/audio/sfx.js` (`I.Sfx`) : une quarantaine de sons **synthétisés** par Web Audio, aucun fichier à ajouter. Ils suivent les événements du jeu
(`handleEvents` dans `main.js` → `I.Sfx.onEvent`), donc les actions des autres joueurs en coop s'entendent aussi, plus faibles quand ils sont loin.
Coups, pas, nage, dash : joués à chaque image par `I.Sfx.update`. Un clic sur un bouton ou une case fait un « tic ». Volume : Options → « Volume des bruitages » (réglage `sfx`).
**Maisons** : ouverture de la Table, dépôt de matériaux au chantier (3 coups de marteau), maison terminée (coups + petit air) et **bruit de porte** en entrant / sortant (les événements `travelStart` / `travel` portent `house: true` : ni souffle de dimension ni air d'arrivée). **Histoire** : chaque réplique d'un tableau animé peut déclencher des bruitages (feu qui crépite, arche qui vibre, encoches, Portail qui s'ouvre, chaînes, cloche du gouvernail, larme, esprits de lumière…), listés dans `CUES` de `ui/story-anim.js` (scène → ligne → [son, retard, volume]). Ajouter un son = une fonction dans `Sfx.SOUNDS` (briques `tone` et `noise`) + une ligne dans `onEvent`. Test : `node tools/test-sfx.js` (22 vérifications, rendu hors ligne de chaque son ; vérifie aussi que tous les sons cités par l'histoire existent).

## Donjons
- **Entrée** : très rare (≈ 1 morceau de dimension sur 45), toujours loin de l'arrivée ; une arche de pierre noire sur un tourbillon violet. `F` pour entrer. Le donjon est déterminé par la graine de la dimension et la place de l'entrée (même entrée = même donjon, chez tous les joueurs).
- **Plan** : 7 à 9 salles reliées par des couloirs fermés par des herses : départ (sortie), combat, élite, trésor (coffres), repos (fontaine), **caveau** (gardiens + 3 coffres) et, au bout le plus lointain, la salle du **gardien** (boss).
- **Salle par salle** : en entrant franchement dans une salle de combat, les portes se ferment et les monstres apparaissent (ceux de la dimension). Quand le dernier tombe, la salle est vaincue pour de bon (sauvegardé). Si tout le monde quitte la salle avant la fin, elle est réinitialisée au bout de 4 s. Élites et caveau donnent des **éclats de donjon**.
- **Butin** : coffres (éclats, pierres magiques, lingots, cristaux lunaires), fontaine de repos (soigne, une fois). Le caveau n'ouvre ses coffres qu'une fois vaincu.
- Fichiers : `content/dungeon-data.js`, `world/dungeon.js` (génération + `DungeonWorld`), `systems/dungeon.js` (logique), `rendering/dungeon-art.js`.

## Astrolabe des Dimensions
- Objet très cher (8 éclats de donjon, 6 cristaux lunaires, 6 lingots d'or, 6 d'argent), recette débloquée en ramassant un éclat, fabriquée à l'établi.
- Se pose **uniquement dans le lobby, à moins de 10 cases du bouton rouge**, un seul par lobby. `F` dessus ouvre un écran (orbes colorées, une par dimension déjà visitée, joueurs présents indiqués) ; un clic voyage vers la dimension.
- Fichiers : `ui/astro-ui.js`, `systems/dungeon.js` (`destinations`, `travelCommand`).

## Coop multi-lieux
- Chaque joueur a son propre lieu (`p.dim` : île, lobby, dimension, donjon) : plus besoin d'être au même endroit. L'hôte simule chaque lieu occupé indépendamment ; chaque invité reçoit uniquement son monde.
- Portails, retours et Astrolabe emmènent **celui qui les utilise seul** ; le bouton rouge emmène ceux qui sont à moins de ~90 px de lui.
- Événements, sons et messages ne concernent que ceux qui sont dans le même lieu.

## Tests
`node tools/test-dungeon.js` (génération, rareté, salles, coffres, sauvegarde, Astrolabe, écran) ; `node tools/test-coop.js` (coop réelle : portails séparés, donjon d'un invité pendant que l'hôte est ailleurs).

## Gardien de donjon (boss)
- Salle plus grande, tout au bout du donjon, avec 3 coffres au fond (fermés tant que le gardien vit). Entrer verrouille les portes et réveille le gardien ; fuir (tout le monde dehors 4 s) le réinitialise à pleine vie.
- Un monstre géant (×2) construit sur la plus costaude des espèces de la dimension (mêmes couleurs, même élément). Vie ≈ 780 + 130 × distance dans le donjon. Barre de vie en haut de l'écran, nom et phase (Colère / Fureur).
- 3 phases (> 66 %, > 33 %, le reste), de plus en plus rapides. Chaque attaque se prépare avec un **télégraphe au sol** (esquive au dash) : *frappe au sol* (onde de choc), *charge* en ligne droite (s'assomme contre un mur : vulnérable), *salve* de projectiles en couronne (phase 2+), *sbires* (phase 3). Insensible à l'étourdissement, très peu repoussé.
- À sa mort : sbires détruits, 4 éclats de donjon, butin de caveau, pierre magique de son élément, coffres ouvrables.
- **Artefact** : le gardien laisse aussi un artefact au centre de la salle (voir plus bas).
- Fichiers : `systems/boss.js` (IA), `mobs.js` (dégâts, réseau), `world/dungeon.js` (salle), `ui/hud.js` (barre), `rendering/renderer.js` (échelle ×2, télégraphes).

## Artefacts de gardien
- Butin **unique** de chaque gardien : 6 sortes, l'artefact étant fixé par le donjon (même donjon = même artefact). Effet **passif tant qu'on le porte dans le sac** ; chaque sorte ne compte qu'une fois.
- *Croc du gardien* +20 % de dégâts · *Cœur de granit* −20 % de dégâts subis · *Plume du vent* dash 50 % plus long, recharge −35 % · *Sandales éclair* +15 % de vitesse · *Braise éternelle* les coups enflamment · *Sève vivante* +1 PV/s même à jeun.
- Fichiers : données et objets dans `content/dungeon-data.js` (`ART`), logique dans `systems/artifacts.js`, icônes dans `rendering/dungeon-art.js`. Rien à sauvegarder ni synchroniser : l'hôte lit l'inventaire.

## Histoire (scénario du film) + bac à sable
- **Nouvelle partie** → choix du mode : « Histoire + bac à sable » (par défaut) ou « Bac à sable seul » (comme avant, rien ne change). Une ancienne sauvegarde se charge toujours en bac à sable.
- **On incarne l'un des 4 personnages** (Mara, Éli, Célestin, Naïa) : écran de choix après la création (ou en rejoignant une partie). En coop, chacun en choisit un ; ceux qui ne sont pas pris deviennent des PNJ. L'éditeur d'avatar est remplacé par ce choix.
- **Déroulé** : prologue au Vide → réveil et camp sur l'île → première tarte → dessin de l'enfant → portail (5 offrandes : cuivre, bois, pierre, coquillages, charbon) → Hall d'Orrin → forger un objet → Verdanse (6 créatures) → quatre routes (Khara, Aurel, Ysale, Grana : un gardien chacun, relique = artefact fixe) → Astrolabe → obscurium → Thane → Ardane → trahison, golems, festin (une tarte au portail ultime) → fin ; le bouton rouge devient le gouvernail et tout reste jouable.
- **Gardiens** : discours d'entrée (le combat commence quand il a fini), puis sous 15 % de vie : *offrir un plat cuisiné* (il est nourri : +4 éclats) ou *l'achever*.
- **Décor et interface** : scènes en lettres noires (E / Espace / clic = suite, Échap = passer), répliques courtes non bloquantes (PNJ, gardiens), tableau d'objectif avec boussole. Seul, le jeu attend pendant une scène ; en coop il continue.
- **Voix** : `node tools/voice-list.js` écrit `VOIX-LISTE.md` / `.csv` (188 répliques d'histoire + 329 phrases d'habitants, nom de fichier de chacune) et `VOIX-LISTE.xlsx` (tableur de suivi : colonne « Enregistré », totaux automatiques ; `python3 tools/voice-xlsx.py`). Déposer `audio/voix/<identifiant>.mp3` : le jeu le joue et passe à la suite à la fin du son. Sans fichier, le texte défile seul. Réglage « Volume des voix » dans les options.
- Code : `src/content/story-data.js` (texte, personnages, dimensions, scènes), `src/systems/story.js` (logique, hôte), `src/ui/story-ui.js` (affichage), `src/audio/voice.js`. Test : `node tools/test-story.js`.


### Carte de quête (mode histoire)
- Chaque joueur a sa **carte de quête** (joueur 1 en haut à gauche, joueur 2 dans sa moitié d'écran) : chapitre, titre, ce qu'il faut faire, **liste cochée avec compteurs** (offrandes 2/5, créatures 3/6, gardiens ✓…), **flèche + distance** vers le lieu (table de cuisine, portail, forgeron, bouton rouge, entrée du donjon, portail de retour… et l'itinéraire entre les mondes), annonce « Quête terminée ✓ / Nouvelle quête », et un conseil si on reste bloqué 2 min 30.
- **L** ouvre Mon carnet → **Quête en cours** : pourquoi, comment, astuce, fil de l'histoire (les étapes futures restent cachées).
- Données : `src/content/quest-data.js` ; vue en lecture seule : `src/systems/quest.js` ; affichage : `src/ui/quest-ui.js` ; test : `node tools/test-quest.js`.

## Maisons (Table de maison)
- **Table de maison** (établi : 12 planches, 4 pierres, 2 cordes) : on choisit le **modèle** (Chaumière, Maison à colombages, Manoir de pierre), puis on place **un matériau par emplacement** : *Murs*, *Toit*, *Murs intérieurs*. La couleur du matériau (bois clair, pierre, chaume, cuivre, matériau teint…) colore la maison ; les matériaux ne sont pas consommés à la table (échantillons). Un damier 10 × 8 dessine la **forme du sol de l'intérieur** (4 cases minimum). Résultat : un **plan** (objet `hp:<modèle>:<murs>,<toit>,<intérieur>:<cases en hexadécimal>`, qui contient tout son contenu : il passe par le sac, la sauvegarde et le réseau comme n'importe quel objet).
- **Chantier** : le plan se pose sur un terrain dégagé de 7 × 3 cases (aperçu fantôme, vert / rouge). F sur le chantier dépose les matériaux demandés (murs 24, toit 16, intérieur 6 + 1 par case, selon la dureté du matériau) ; la maison apparaît peu à peu, puis se dresse. Reprendre un chantier (clic droit) rend le plan et les matériaux. Une maison terminée ne se démonte pas.
- **Intérieur** : dimension `h:<n>` (comme un donjon) = sol vide de la forme choisie, entouré de murs de la couleur « murs intérieurs », porte de sortie dans le mur du bas. On y pose sols, meubles, coffres, cloisons… (système de pose et de sauvegarde habituel). Murs, portes et fenêtres (cloisons) **ne se fabriquent plus à l'établi** mais à la Table de maison (onglet « Cloisons… »), et **ne se posent qu'à l'intérieur d'une maison**. Le toit libre ne se fabrique plus.
- Fichiers : `content/house-data.js`, `systems/houses.js`, `world/house-world.js`, `rendering/house-art.js`, `ui/house-ui.js`. Test : `node tools/test-houses.js`.
- **Animations de l'histoire (toutes les scènes principales)** : chaque scène a son tableau animé dessiné derrière le texte (`ui/story-anim.js`, 100 % procédural, avatars du jeu agrandis dont les poses suivent la réplique) : réveil sur la plage, camp, tarte, dessin, arche et Portail, Hall, forge, Verdanse, clairière (le diablotin nourri devient biche), routes, Astrolabe, carnet, 52 cycles, Vesper, Naïa qui oublie, recomposition, festin des Gardiens, gouvernail, Vide, après-générique, en plus de celles déjà faites (prologue, Ilya, trahison, sacrifice, épilogue). Restent sans tableau : les scènes très courtes des gardiens (arrivée / fin d'un combat) et les répliques « talk » des PNJ. Test : `node tools/test-story.js`.

## Interfaces des tables (refonte)
- **Table du Forgeron** (fiche de fabrication) : liste des armes à gauche, fiche à droite (aperçu, barres Dégâts / Vitesse / Durabilité / Poids, trois emplacements, bouton vert « Forger »), sac en dessous. Même logique que l'établi.
- **Tables d'enchantement / désenchantement** (grimoire) : livre ouvert, page gauche = scène animée (cercle de runes, arme, deux pierres) + effets, page droite = armes puis pierres avec la description de leur pouvoir. L'animation et les commandes n'ont pas changé.
- **Table de cuisine** (plan de travail) : garde-manger en colonne à gauche, stations en onglets compacts, grande planche de travail au centre, résultat et fiche de l'ingrédient à droite, livre de recettes en bandeau défilant en bas.
- **Table de maison** (assistant en 4 étapes) : Modèle → Matériaux → Intérieur → Plan, avec aperçu permanent, pastilles d'étapes cliquables et boutons Précédent / Suivant.
- Les identifiants des éléments (`forge-*`, `ench-*`, `cook-*`, `house-*`) et la logique de jeu sont inchangés ; seuls la mise en page (index.html, styles.css) et le rendu des fiches changent. Test ajouté : `node tools/test-house-ui.js`.

## Interfaces : Astrolabe, artisanat, coffre (refonte)
- **Astrolabe** : liste des dimensions à gauche (avec recherche), grande planète à droite, dessinée en pixel art avec les 3 couleurs de la dimension ; type, palette et joueurs présents, bouton « Voyager » (double-clic sur une ligne = voyage direct).
- **Artisanat** (à la main, établi, cloisons) : barre de recherche (toutes catégories), filtre « ✓ Fabricables », grandes tuiles avec le résumé des ingrédients (rouge = manquant), et fiche de la recette dans une fenêtre flottante (quantité, bouton Fabriquer, croix ou clic à côté pour fermer).
- **Coffre / Four** : contenu à gauche, sac à droite, boutons ⇨ (déposer tout le sac sauf la barre rapide) et ⇦ (tout prendre) ; compteurs de places. Le four garde sa disposition (minerai, combustible, lingot).
- Mêmes identifiants et même logique de jeu ; tests ajoutés dans `test-dungeon.js`, `test-crafting.js` et `test-build.js`.

## Interfaces : pause, options, inventaire (refonte)
- **Pause** : menu latéral à gauche (le jeu reste visible à droite) avec un « carnet de bord » : jour et heure, lieu, joueurs, recettes connues, dimensions visitées et, en mode histoire, la barre de progression (étape k sur n).
- **Options** : trois cartes (Image, Son, Jeu) ; la liste des commandes est repliée, le bouton « Voir les commandes » la déplie.
- **Inventaire** : cadre d'équipement (personnage de face + 4 emplacements d'armure + protection), grille de 16 cases et détail de l'objet. La **barre rapide (1 à 8) n'est plus dans la fenêtre** : elle reste en bas de l'écran, comme dans Minecraft, et se manipule de la même façon (clic, clic).
- Mêmes identifiants de jeu ; sélecteurs de tests adaptés (`#screen-inventory .slot`) ; nouveau test `tools/test-ui-menus.js`.

## L'archipel et La Ville
- **Monde principal agrandi** : 160 × 112 cases, 14 îles (île de départ, îlots, grandes îles du sud) ; on peut toujours nager entre elles. Les anciennes parties ne sont pas compatibles (nouveau monde).
- **La Ville** (`src/content/town.js`) : grande île à l'est (centre en case 122, 40), reliée à l'île de départ par le **Grand Pont** (planches, 3 cases de large, à l'est de l'île de départ). Panneaux de chaque côté du pont.
  - Nouveau sol **pavés** (`TILE.COBBLE`, 13) : place centrale avec fontaine, grande rue est-ouest et nord-sud, rue des maisons, rue des artisans, lampadaires (qui s'allument la nuit), marché (3 étals), bancs, bannières, parc.
  - **10 maisons** de style d'époque, **chacune avec son intérieur** meublé pour son habitant (dimension `t:<n>`, `src/world/town-inside.js` : 10 plans dessinés à la main, 18 meubles dans `src/content/town-props.js`) : E sur la porte pour entrer, E sur la porte intérieure pour sortir ; on ne peut rien y poser. De 22 h à 6 h l'habitant dort et la porte reste fermée ; en journée, il est chez lui ou dehors selon son emploi du temps. Les deux dernières maisons (Mara et Eli ; Naïa) restent fermées tant que l'histoire n'est pas finie : ces **4 personnages de l'histoire** s'installent alors à La Ville (Célestin loge chez Gaspard), sauf celui que tu incarnes. Et **5 tables de fabrication** déjà posées : établi, Forgeron, cuisine, maison, enchantement (rue des artisans).
  - **16 habitants** qui vivent (voir « La Ville vivante » plus bas) : Odile (maire), Tobias (colporteur), Brunhild (forgeronne), Mamie Pétronille (cuisinière), Gaspard (pêcheur), Lysandre (botaniste), Clémence (bibliothécaire), Hortense (éleveuse), capitaine Rubens (pont), Pipo (gamin) et, au marché, Anselme (graines), Bastienne (boulangère), Oswald (quincaillier), Ysmène (apothicaire), Mirabelle (curiosités), Fulgence (conteur). Touche E pour leur parler.
  - **Demande du jour** : chaque habitant demande chaque jour un objet différent (4 demandes en rotation) ; si on a les objets, ils sont pris et on reçoit une récompense (lingots, cordes…). **Réputation** : +1 par demande remplie, rangs Visiteur → Habitant → Voisin apprécié → Notable → Enfant de La Ville → Légende vivante. Sauvegardé dans `stats.vq` (jour de la dernière demande par habitant) et `stats.rep`.

### La Ville vivante (habitants, phrases, marchands)
- **Routines des habitants** (`content/town.js`, test `tools/test-routines.js`) : la journée est découpée en tranches de 30 min ; pour chacune on calcule *où* doit être chaque habitant, puis il y marche. Toujours une fonction de l'heure (rien à synchroniser).
  - **Métiers visibles** : la forgeronne martèle (étincelles), la cuisinière remue sa marmite (vapeur), le pêcheur lance sa ligne (bouchon rouge), la bibliothécaire lit, la botaniste et l'éleveuse jardinent (accroupies), l'astronome observe le ciel, les marchands tiennent leur étal, le garde veille. À midi, les autres déjeunent chez Pétronille. L'invite « Parler à… » indique ce qu'il fait : *(martèle)*, *(pêche)*, *(bavarde)*…
  - **Variété** : plusieurs habitants (la maire, le colporteur, le gamin, le conteur…) choisissent chaque heure un lieu parmi plusieurs selon le jour ; au repos ils s'assoient sur les bancs.
  - **Discussions** : à plusieurs au même endroit, ils se placent côte à côte, se tournent l'un vers l'autre et une bulle « … » apparaît chacun son tour.
  - **Pluie** : la plupart rentrent chez eux (on peut les trouver à l'intérieur de leur maison) ; les plus coriaces et le garde restent dehors sous un **parapluie** ; les marchands restent sous leur auvent. Pendant l'orage, presque tous rentrent.
  - **Répliques d'activité** : chaque habitant a 3 phrases liées à ce qu'il fait (`act` dans `town-lines.js`, voix `ville_<habitant>_act_NN.mp3`) ; une fois sur deux, quand il est en pleine activité, il en dit une au lieu de saluer.
  - **Fête tous les 7 jours** (jours 7, 14, 21…) : de 18 h à 21 h tout le monde se retrouve sur la place (à l'abri sous la mairie / la bibliothèque s'il pleut). Les habitants l'annoncent le matin.
- **Les habitants se promènent** : leur position est une *fonction de l'heure* (emploi du temps + trajet le long des rues pavées, `content/town.js`), donc identique pour l'hôte et les invités, rien à synchroniser. Ils vont au travail, se retrouvent à la fontaine ou sur les bancs, mangent chez Pétronille, et **rentrent chez eux le soir** (ils disparaissent à la porte). Les marchands rangent leur étal et partent vers leurs roulottes (hors de la carte) ; le garde veille sur le pont toute la nuit. Frapper à une porte la nuit : l'habitant répond derrière la porte.
- **Phrases** (`content/town-lines.js`, données seules) : chaque habitant a 5 salutations, 4 demandes, 3 remerciements, 2 « déjà fait », des **petites phrases spontanées** (bulle au-dessus de sa tête quand on passe près de lui, une par tranche de 90 minutes de jeu) et 2 réponses de nuit ; jamais deux fois la même d'affilée. Chaque phrase a un fichier de voix `ville_<habitant>_<type>_<NN>.mp3` (types : hi, ask, thx, again, buy, bark, night).
- **7 marchands** : Anselme (graines), Bastienne (vivres), Oswald (outils/matériaux), Ysmène (herbes), Mirabelle (décoration/curiosités), Hortense (friandises) et Brunhild (minerais/outils). Touche E → écran de boutique : **6 échanges en vitrine par jour** (tirage identique pour tous, change chaque matin), payés en lingots ou en ressources ; certaines offres rares demandent de la réputation (4, 12). Commande `shopBuy` exécutée par l'hôte (vérifie la distance, le stock du jour, la réputation, le contenu du sac). Succès *Tout le monde*, *Bon client*, *Négociant*.
- Test : `node tools/test-village.js` (22 vérifications : trajets sur la terre ferme, continuité, nuit, phrases, voix, maisons, boutique, bulles ; captures `90` à `93`). `node tools/test-maisons.js` (22 vérifications : plans, accessibilité, entrer/sortir, habitants à l'intérieur selon l'heure, maisons des héros, pose refusée ; captures `m-0` à `m-9`).
- Test : `node tools/test-town.js` (carte, pont atteignable à pied, objets hors de l'eau, demandes, réputation, captures `80` à `84`).

## Codex & succès (devenu l'Encyclopédie)
- **Touche K** (ou « Codex & succès » dans le menu pause) : écran à 6 onglets (dont Compagnons). Tout est lu dans `p.stats` (sauvegardé, synchronisé en coop).
  - **Succès** : 42 succès en 6 catégories (Survie, Artisanat, Combat, Exploration, Collection, La Ville), barre de progression, récompense (lingots, cordes…), certains donnent un **titre** (le dernier gagné apparaît dans le carnet de bord de la pause). Bannière en jeu + son à l'obtention. Si le sac est plein, la récompense attend de la place.
  - **Collection** : tous les objets, en silhouette tant qu'ils ne sont pas passés par ton sac.
  - **Bestiaire** : chaque espèce vaincue (monstres et animaux), avec son vrai sprite, son nom, son type et le nombre de victoires.
  - **Mondes** : les dimensions visitées (planète pixel art + couleurs). **Habitants** : les 16 habitants de La Ville, rencontrés ou non, et ta réputation.
- Code : `src/systems/codex.js` (suivi + succès : modifier la table `A` pour en ajouter), `src/ui/codex-ui.js`. Les événements `cDie` portent maintenant l'espèce (`sp`, `seed`, `hostile`). Stats : `seen`, `cdx`, `ev`, `ach`, `title`, `town`, `met`.
- Test : `node tools/test-codex.js` (14 vérifications, captures `86` et `87`).

## Compagnons (apprivoiser les animaux)
- Dans une dimension, tiens en main la **friandise préférée** d'un animal (baies, champignon des bois ou fibres : il l'indique si tu te trompes) et appuie sur **E** près de lui. Après **3 friandises**, il devient ton compagnon : il disparaît du monde et te suit partout (y compris en coop, chaque joueur voit ceux des autres).
- **3 compagnons maximum**. Chacun donne un petit bonus selon son espèce : *Vif* (+6 % vitesse), *Robuste* (−8 % dégâts subis), *Soigneur* (régénération lente), *Féroce* (+8 % dégâts). Les bonus se cumulent.
- **Codex (K) > Compagnons** : fiches (sprite, nom, bonus, friandise) et bouton **Relâcher**. Nouveaux succès : *Ami des bêtes*, *Dresseur* (3 compagnons), *Maître des bêtes* (8 animaux apprivoisés). Hortense, à La Ville, explique le principe.
- Code : `src/systems/pets.js` (règles, bonus), `renderer.js` (`petsView`/`drawPet`), commande `petRelease`, stats `p.stats.pets`. Test : `node tools/test-pets.js` (12 vérifications, captures `88` et `89`).

## Le Réel (dimension photo) — Éclat du Réel
- **Objet** : `real_shard` (Éclat du Réel), très rare. Recette à l'établi (`src/content/real-data.js`) : 3 lingots d'obscurium, 6 de titane, 12 éclats de gardien, 10 cristaux, 10 lingots d'or. Naïa donne l'indice une seule fois, quand l'histoire est finie.
- **Utilisation** : l'éclat **en main**, `F` sur le portail de l'île de départ → dimension `real`. Dans le Réel, `F` sur le portail ramène à l'île.
- **Monde** (`src/world/real-world.js`) : copie de l'île de départ, sans La Ville. On ne casse rien, on ne cueille rien, on ne construit pas. Un seul habitant : **l'Homme** (`real_man`). Monde jamais écrit dans la sauvegarde.
- **Rendu** (`src/rendering/real-art.js`) : 2D « hyper réaliste » : sol en textures photo découpées par un masque bruité, objets (arbres, rochers, caisses, portail…) en images détourées avec ombre portée. Seul le joueur et ses animaux restent en pixel art. Canvas natif `#real` au-dessus du jeu. Images dans `assets/real/` (voir `LISEZ-MOI.txt` et `CREDITS.md` dedans).
- **L'Homme** : sa texture debout (`assets/real/homme/debout.png`) est posée sur le terrain. `F` → dialogue (`src/ui/real-talk.js`) : gros portrait qui change d'émotion à chaque réplique (`assets/real/homme/<émotion>.png`), texte qui s'écrit avec une voix « bip » répétée (`Sfx.blip`, réglable dans `I.REAL.MAN.voice`). Les répliques sont dans `I.REAL.MAN.SEQ` (la première séquence est jouée à la première rencontre, ensuite une au hasard). Le combat de boss n'est pas encore fait.
- Test : `node tools/test-reel.js` (captures `tools/shots/real-*.png`).

### Le combat contre l'Homme (boss en 3 phases)
- **Déclenchement** : `F` sur l'Homme (tant qu'il n'est pas vaincu). Séquence `trap` (puis `again` après une mort) dans `I.REAL.MAN.BOSS` : « on ne peut pas partir » → l'île passe **en noir et blanc** (ligne `fx:'bw'`, `RealArt.fx.bw`, passe `saturation` du canvas) → tout se **désagrège** (`fx:'vanish'` : objets qui s'élèvent en poussière, tremblement, fondu blanc) → commande `rbGo` → arène `realboss`. Échap ne saute pas ces scènes (`lock`).
- **Arène** : `realboss` = la même île mais **vide** (`RealWorld(seed, true)`, `world.bw = true`, sol aplani autour du centre). L'état du combat est dans `world.rb` (hôte), calculé par `src/systems/reelboss.js` ; dessiné par `src/rendering/real-boss-art.js`.
- **Phase 1** : l'Homme protégé fait apparaître 3 vagues d'ombres (corps à corps) et de tireuses (3, puis 5, puis 7). **Phase 2** : il est intouchable, lance pluies de cercles rouges, rafales et spirales ; il faut aller allumer les **4 pierres** (`E`), chacune le frappe (−7,5 %). **Phase 3** : duel, il est vulnérable (1500 PV au total, il en reste 60 % ici) ; élans, chutes avec onde, pluies, spirales ; **fureur sous 30 %**.
- **Mort** : dernières paroles (`dying`), puis explosions en chaîne pendant que les couleurs reviennent (`rb.bwK`), flash final, butin : **Lame du Réel** (`wp:sword:real_blade`, arme unique, dégâts ×1,7 d'une épée en obscurium, **non enchantable** : `noEnch` dans `forge.js`, refusée par `enchant.js` et masquée dans la table), **Masque de l'Homme** (trophée), 2 éclats du Réel, lingots d'obscurium / titane / or. Un portail de sortie apparaît ; ensuite l'Homme n'est plus dans le Réel.
- **Mourir** : événement `rbDream` → rideau noir « Ce n'était qu'un mauvais rêve… ou peut-être pas. » et retour sur l'île principale (vie rendue). L'arène est recréée à chaque nouvelle tentative.
- Limites : combat prévu solo (la coop n'est pas synchronisée pour l'arène : un invité ne verrait pas l'Homme).
- Test : `node tools/test-reelboss.js` (captures `tools/shots/boss-*.png`).

## Pêche procédurale et Cadre
- **Canne à pêche** : se fabrique à la main (3 bâtons + 2 cordes). La tenir, viser l'eau à moins de 6 cases et cliquer (ou X / RT à la manette) lance le bouchon. Quand il plonge (« ! »), recliquer vite pour ferrer, puis **maintenir le clic** : la zone verte monte, relâchée elle retombe ; la garder sur le poisson remplit la jauge, sinon elle se vide et il s'échappe. Un clic pendant l'attente ramène la ligne.
- **Poissons procéduraux** (`content/fish-data.js`, `rendering/fish-art.js`) : chaque espèce sort d'un nombre : forme (fuselé, haut, allongé, plat, rond, minuscule), queue, nageoires, couleurs, motif, nom (« Carpe rayée bleue »), rareté, heure et météo préférées, poids, difficulté. Un poisson du sac est l'objet `fs:<espèce>:<taille 0-9>`. 20 espèces d'étang (eau peu profonde), 20 de mer (eau profonde), 10 propres à chaque dimension. Les poissons se mangent crus.
- **Cadre** : objet à fabriquer à l'établi (3 planches + 1 corde), qui se pose **dans une maison, juste sous un mur du haut**. Poisson en main + F : il est accroché (l'ancien revient dans le sac). E sur un cadre garni : le poisson chante (musique du jeu atténuée, 2e appui = silence). Le retirer rend le cadre et le poisson.
- **Chanson** : `audio/musique/poisson music.mp3` (noms essayés : `poisson music.mp3`, `Poisson music.mp3`, `poisson_music.mp3`, `Poisson_music.mp3`…). Sans fichier, une petite mélodie de secours est synthétisée (chaque poisson a sa voix).
- **Succès** : catégorie « Pêche » (prises, espèces, légendaire). Statistiques dans `p.stats.fsh` (carnet par espèce : [prises, plus grande taille]).
- Code : `systems/fishing.js` (hôte : lancer, touche, combat, prise, cadre, pack réseau), `ui/fishing-ui.js` (jauge, carte de prise), `renderer.js` (`drawFishing`, `drawFrame`). Test : `node tools/test-fishing.js`.

## Encyclopédie
- **Touche K** ou bouton « Encyclopédie » du menu : le même écran que l'ancien Codex, avec un menu latéral en deux groupes. **Mon carnet** (ce que tu as fait : Succès, Collection, Bestiaire, **Poissons**, Mondes, Habitants, Compagnons — inchangés) et **Guide du jeu** (tout est expliqué, avec les dessins) : Premiers pas, Fabrication, Forge et matériaux, Armures, Enchantements, Cuisine, Maisons, Pêche.
- Les pages du guide sont **générées depuis les données du jeu** (`I.FORGE`, `I.ARMOR`, `I.ENCH`, `I.crafting`, `I.cooking`, `I.FOOD`, `I.HOUSE`, `I.FISH`) : ajouter un matériau, une recette ou une pierre l'ajoute tout seul à l'encyclopédie.
- **Forge et matériaux** : modèles d'armes (parties, vitesse, dégâts) et, par famille (bois, liens, pierres, cristaux, lingots, minerais bruts), un tableau avec **puissance, dureté, solidité, poids, rareté**, les parties où le matériau peut servir et ses particularités (+dégâts, +vitesse…). Les matériaux rares non encore vus restent « ??? ».
- **Fabrication** : toutes les recettes classées par table (à la main, établi, table de maison), avec une **barre de recherche** ; les recettes non apprises sont cachées avec un indice.
- **Poissons** : 20 espèces d'étang, 20 de mer, et celles des dimensions déjà pêchées ; silhouette « ??? » tant qu'elles ne sont pas prises, puis nom, rareté, nombre de prises et record de poids.
- Code : `src/ui/codex-ui.js` (écran, onglets, pages du carnet), `src/ui/encyclopedia.js` (pages du guide + poissons). Test : `node tools/test-encyclopedia.js`.

## Archipel et bateau
- **Touches** : **F** = interagir (cueillir, récolter, ouvrir les tables, parler, valider un dialogue), **E** = inventaire seulement (toujours, même près d'un objet). Les capacités d'arme passent de R/F/V à **R/G/V**. Manette : A = interagir, clic du stick droit = sac. Tactile : bouton F (action), bouton 🎒 en haut (sac), G (capacité 2). Joueur 2 (écran partagé) inchangé : `/` interagit, ou ouvre le sac s'il n'y a rien à côté.
- **Barque** (établi : 12 planches, 3 cordes, 4 bâtons) et **Voilier** (18 planches, 6 cordes, 14 fibres). Pose-les sur l'eau depuis la plage (clic gauche, 6 cases), **F** près du bateau = monter à bord, **F** à moins de 3 cases d'une côte = descendre (le bateau s'amarre sur l'eau, avec sa coque). Une planche en main + F sur un bateau abîmé : +25 pv.
- **Navigation** : le bateau ne va que sur l'eau (obstacles = rivages), rame = vitesse ×1,22 ; voilier ×1,12 mais le **vent** (fonction du temps, flèche et force dans l'interface) l'accélère dos au vent (jusqu'à ≈ ×1,7) et le ralentit face au vent. À bord : pas d'outil ni de dash ; la canne à pêche reste utilisable.
- **Tempêtes** : en eau profonde, la coque perd jusqu'à 2,2 pv/s (voilier : −30 %) et le bateau dérive avec le vent ; en eau peu profonde ou par beau temps : rien. Coque à 0 = naufrage (le joueur nage, quelques planches flottent). Si le joueur se retrouve à terre avec un bateau (réapparition, voyage), le bateau retourne dans son sac.
- **Îles** : les 15 îles ont un nom (`I.ISLANDS`, `content/boat-data.js`). La première visite à pied d'une île affiche un bandeau, donne une récompense (cordes, planches, lingots, coquillages…) et inscrit son nom sur la grande carte (M). 8 succès « Mer » (abordage, distance, îles, voilier, tempête).
- Code : `content/boat-data.js` (bateaux, îles, objets), `systems/boat.js` (hôte : abordage, vent, tempête, découverte), `rendering/boat-art.js`, `ui/boat-ui.js`, hooks dans `entities/player.js`, `building.js` (pose sur l'eau), `containers.js` (coque), `net.js` (champ `bt`), `game.js` (sauvegarde `boat`). Page « Mer et bateaux » dans l'Encyclopédie. Test : `node tools/test-boat.js`.
- Limites : un bateau ne se pose et ne navigue que sur la mer principale (pas dans les dimensions) ; pas de bateaux pour les créatures ; le retrait (clic droit) d'un bateau abîmé redonne un bateau neuf.

## Four unique, super-coffre, souches, Sac d'explorateur
- **Four** : le « four de cuisine » n'existe plus. Il n'y a qu'un **four** (fonte des minerais) ; il cuit aussi le pain de la table de cuisine s'il est à côté. Les anciens « four de cuisine » (sac, coffres, monde, butins) deviennent des fours (couleur gardée, `I.legacyId`). Le four du village est décoratif (`p_furnace`) et sert aussi de station.
- **Interface des conteneurs sans clignotement** : le squelette est construit une seule fois à l'ouverture, ensuite on ne modifie que les cases, la flamme et la barre dont le contenu change (avant : reconstruction ~10 fois/s, la flamme redémarrait et des clics se perdaient). Test : les nœuds ne sont jamais recréés pendant la cuisson.
- **Super-coffre** (établi, 24 planches, 16 pierres, 10 lingots de fer, 4 d'or, 6 cordes) : 60 cases, **rangé par type** (meubles, nourriture, outils, armes, armures, graines, minerais, matériaux, divers ; piles fusionnées). **Sa couleur compte** : il n'accepte que les objets de SA couleur (rouge : rien que du rouge) ; **sans couleur, seulement les objets sans couleur**. « Tout déposer » prend le sac hors barre rapide. Il ne se ramasse que vide.
- **Relais lunaire** (établi : 6 cristaux lunaires, 3 lingots d'argent, 2 d'or, 6 pierres) : on y dépose un objet (ou « Tout déposer »), il part tout seul dans le super-coffre relié de la couleur de l'objet, **à n'importe quelle distance dans le même monde** (jusqu'à 12 coffres reliés, boutons Relier/Délier). Objet sans couleur → super-coffre sans couleur ; sans coffre adapté, l'objet reste dans le sac.
- **Souches** : un arbre abattu laisse une souche, qui se casse à la hache (4 coups, pas à la pioche) : 1 à 2 bois, parfois un bâton, plus de collision. L'arbre ne repousse pas une fois la souche cassée (état `gone` sauvegardé).
- **Sac d'explorateur** (+16 cases, 32 → 44 → 60 ; demande le Sac de voyageur ; corde, planches, fibres, lingots d'argent et d'or). Une seule fois.
- Code : `systems/containers.js`, `ui/container-ui.js`, `world/world.js` (souches), `systems/harvest.js`. Test : `node tools/test-coffre.js`.

## Lumière & optimisation (mise à jour)
- **Halo de nuit** : sans torche en main, le joueur voit un peu autour de lui (blanc froid, discret) — les dimensions sombres ne sont plus quasi noires. Actif en shaders et en mode 2D.
- **Lumières stables** : au-delà de 14 lumières à l'écran, la sélection garde un avantage aux lumières déjà retenues → plus de flammes qui clignotent ou « sautent » quand le feu scintille.
- **Qualité automatique** : si l'appareil rame en continu (images > 34 ms), les shaders baissent d'un cran (élevé → bas → désactivés) avec un message. Ton réglage Options n'est pas modifié.

## Donjon du Multivers (ton reflet)
- **Entrée** : environ 40 % des entrées de donjon cachées dans les dimensions sont des **miroirs** (`mv_gate`, arche argentée) ; les autres restent des donjons ordinaires. Même dimension + même place = même variante (règle `I.MULTI.is`, jamais dans les mondes de l'histoire).
- **Donjon** : 9 à 11 salles (combats, élites, trésor, repos, caveau) + 2 à 3 **salles d'énigmes** à runes. Sol violet, murs sombres, deux miroirs dans la salle du gardien.
  - **Séquence** : 4 runes de couleur ; la salle montre 3 à 5 runes qui s'allument avec leur note, puis on les touche (F) dans le même ordre. Une erreur coûte 6 PV et la suite est remontrée.
  - **Reflets** : 5 runes en ligne ; toucher une rune change aussi ses voisines, il faut tout allumer (départ mélangé avec de vraies pressions : toujours soluble).
  - Portes verrouillées pendant l'énigme ; si tout le monde sort, elle se réinitialise ; résolue = salle vaincue (sauvegardée, 1 éclat de donjon + 2 fragments du multivers).
- **Boss « Ton reflet »** : il copie le joueur le plus proche du centre (apparence, armure, arme en main sinon la meilleure du sac). PV ≈ 46 coups de ton arme (480 à 2600), armure ×1,15 + 8 %, coup ×1,3. Attaques annoncées au sol : combo d'épée (1/2/3 coups selon la phase, le dernier est plus large), fente en ligne, éventail de lames (phase 2+), clones faibles (phase 3). Il souffle après chaque attaque.
- **Butin** : 6 fragments du multivers (`mv_shard`, pas encore d'usage), 4 éclats de donjon, butin de caveau, artefact.
- Fichiers : `content/multiverse-data.js`, `world/dungeon.js` (génération), `systems/multiverse.js` (énigmes), `systems/mirror.js` (boss), `rendering/mirror-art.js` (rendu), sprites dans `rendering/dungeon-art.js`. Test : `node tools/test-multiverse.js`.

## Talents : écran à part, façon Skyrim (touche T)
- **XP et niveaux** : monstre = 4 + 3×taille (+14 élite), gardien = 220 (ton reflet 420, pour toute l'équipe présente), salle de donjon libérée 15–45. Niveau 1→30, 1 point de talent par niveau (30 XP pour le niveau 2, puis +18 par niveau).
- **Écran dédié** (`#screen-talents`, `src/ui/talents-ui.js`, hors du carnet) : QUATRE constellations ouvertes en même temps (Guerrier, Rôdeur, Mystique, Aventurier), plus de classe à choisir. Chaque talent a des rangs, des prérequis (traits reliés) ; palier 2 = 3 points dans la constellation, palier 3 = 7 points. 23 talents, tous réinitialisables gratuitement (les points sont rendus).
- Données : `src/content/talent-data.js` ; moteur : `src/systems/talents.js` (`reqOk`, `whyNot`, `canUp`). Stockage : `p.stats.tl = { x, r }`. Commande réseau : `{ t:'tl', a:'up'|'reset' }`. Les anciennes sauvegardes (avec une classe) sont converties au chargement.
- Effets branchés sur : `artifacts.js`, `vitals.js`, `combat.js`, `harvest.js`, `mobs.js`. Ajouter un talent = une ligne dans la liste si son effet (`k`) existe déjà.
- Test : `node tools/test-talents.js` (36 vérifications).

## Mobile et manette « à fond »
- **Manette** (`engine/gamepad.js`) : dans les menus, la **croix** saute d'un bouton / d'une case à l'autre (cadre doré, répétition en la tenant), le stick gauche reste un curseur libre, A = clic, X = clic droit, **LB / RB = onglet précédent / suivant** (encyclopédie, artisanat), B / Start = retour. En jeu : **L3 = talents**, R3 = sac. L'aide en jeu montre les boutons de la manette tant qu'on s'en sert (revient au clavier à la première touche). Message à la connexion / déconnexion.
- **Auto-visée** (manette et tactile, réglable) : sans stick droit, l'arme se tourne vers le monstre proche (≤ 52 px, devant de préférence).
- **Vibrations** (`I.Haptic.play('hurt'|'hit'|'kill'|'dash'|'lvl'|'boss'|'ok'|'tick')`) : rumble de la manette et `navigator.vibrate` du téléphone, branchés sur les événements du jeu ; réglable (Options > Manette et tactile).
- **Tactile** (`ui/touch.js`) : **joystick flottant** (apparaît sous le pouce dans le tiers gauche ; un tap rapide dans cette zone vise / utilise là) ou fixe ; **appui long (0,5 s) = clic droit** sur la scène (retirer, manger) et dans les menus (événement `contextmenu`) ; bouton **⋯** : talents, encyclopédie, **plein écran** (+ verrou paysage) ; **mode gaucher**, taille des boutons (petits / moyens / grands) ; en portrait, invitation à tourner le téléphone ; les commandes tactiles disparaissent dans les menus, qui s'arrêtent au-dessus de la barre rapide et défilent au besoin ; grande carte : **un doigt = glisser, deux doigts = pincer**.
- **Installable** : `manifest.webmanifest` + icônes (`assets/icon-192.png`, `icon-512.png`) + balises du `<head>` : « Ajouter à l'écran d'accueil » donne un jeu plein écran en paysage. Pas de mode hors-ligne (pas de service worker, pour ne pas figer d'anciennes versions sur GitHub Pages).
- Réglages sauvegardés dans les options : `haptic`, `assist`, `joy` (`float` | `fixed`), `tsize` (0,85 / 1 / 1,2), `lefty`.
- Test : `node tools/test-mobile.js` (36 vérifications, manette simulée + vrais événements tactiles) ; `test-touch.js` pilote le joystick fixe.

## Ferme et élevage
- **Étable** (établi : 14 planches, 2 cordes, 6 fibres) : abrite jusqu'à 4 compagnons apprivoisés (écran : F dessus). « Installer » / « Reprendre » depuis tes compagnons (3 au plus avec toi).
- **Auge** : 24 rations. Botte de foin (existante, établi ou éleveur de la ville) = 6 rations ; fibre, légume, fruit, céréale, herbe = 1.
- **Cycle quotidien** (hôte, `systems/barn.js`) : chaque matin, chaque animal mange 1 ration ; il produit alors œuf (bipèdes, serpents), lait (blobs, certains quadrupèdes) ou laine (insectes, certains quadrupèdes), et du fumier (60 %). Bonheur ♥ +1 par jour nourri (−1 sinon) : 1, puis 2 (≥3), puis 3 (≥7) produits par jour. Rattrapage de 3 jours au plus ; 12 produits de chaque au plus.
- **Fumier** en main + clic gauche sur une culture plantée : −35 % de temps de pousse et +1 récolte (une fois par plante, `d.f` dans la parcelle).
- **Cuisine** : œuf à la poêle, lait au mixeur ; les deux se mangent.
- Animaux dessinés devant l'étable (`renderer.barnView`), 4 succès (catégorie Compagnons), page « Ferme et élevage » du guide.
- Données : `{animals,feed,stock,day}` dans l'objet (voyage avec le monde vers les invités, sauvegardé). Commande réseau `{t:'barn', id, a:'put|take|feed|collect'}`. Test : `node tools/test-ferme.js`.

## Coffre porté
- Clic droit sur un coffre **plein** (coffre, super-coffre, toutes couleurs) : tu le portes avec son contenu (une case de sac, liseré doré). Pose-le ailleurs : tout le contenu revient. Un coffre vide se ramasse comme avant ; sac plein = refus (le coffre reste en place).
- Une case peut porter une charge `k` (contenu sérialisé) : jamais fusionnée ni triée avec les autres, sauvegardée et envoyée aux invités. Un coffre chargé ne se jette pas et ne se range pas dans un autre coffre ; il est pris en dernier comme ingrédient de recette. Test : `node tools/test-coffre-porte.js`.

## Cosmos : événements rares et dimensions naturelles
- **Dimensions naturelles** (~7 %) : mêmes textures de base que l'île, sans teinte (`D.nat`, couleur 0 partout, portail et donjons compris) ; nom « (couleurs naturelles) » ; palette vert / marron / bleu ciel pour créatures et astrolabe. Tirage de hasard à part (`hash2(seed,91,7)`) : n'altère aucune autre génération. Jamais pour les dimensions de l'histoire.
- **Événements cosmiques** (`systems/cosmic.js`, dessin `rendering/cosmic-fx.js`) : uniquement dans les dimensions. Déterministes (graine de la dimension + heure du jeu, comme la météo : rien à synchroniser). ~1 tranche de 5 min réelles sur 6, durée 1 à 3,5 min, fondu au début et à la fin.
  - Pluie d'étoiles : météorites près des joueurs (hôte) → poussière d'étoile (nouvel objet), parfois minerai de la dimension.
  - Éclipse : nuit en plein jour (s'ajoute à la nuit, teinte nocturne) ; monstres tués : butin en plus.
  - Aurore : rubans aux couleurs de la dimension ; +1 vie toutes les 2 s.
- 3 succès (catégorie Exploration), page « Cosmos et dimensions » du guide (20 onglets). Test : `node tools/test-cosmos.js`.

## Musique de combat
- `Combat_Instrumental.mp3` (ou `Combat.mp3`) : tous les combats contre des monstres, dans le monde comme dans les donjons. `Combat_Paroles.mp3` : **uniquement** face au gardien d'un donjon (salle du boss non libérée). Sans fichier de paroles, l'instrumentale joue ; sans aucun fichier, rien ne change.
- Dans un donjon, la musique de combat **reste tout le temps qu'on est dans une salle** (hors salle de départ), même sans être attaqué ; en couloir, seul le délai habituel s'applique. Test : `node tools/test-musique-combat.js`.

## La Galerie du Collectionneur
- **Le succès « Collectionneur de coffres »** (catégorie Collection) : avoir eu les 17 super-coffres (celui sans couleur + les 16 couleurs ; il suffit qu'ils soient passés par ton sac). Récompense : **la clé du collectionneur**.
- **La clé** est indestructible et *liée* : impossible de la jeter, de la ranger dans un coffre ou de la donner (`bound: true` dans `content/collector-data.js`, vérifié dans `commands.js`, `harvest.throwStack` et `containers.put`).
- **Y aller** : tiens la clé en main devant le vieux portail de l'île de départ (comme l'Éclat du Réel) et appuie sur E. **En revenir** : le Terrier (E), au bas du hall. La dimension `'collector'` est fixe et jamais sauvegardée (si tu sauvegardes dedans, tu reviens sur l'île).
- **La Galerie** (style « Alice au pays des merveilles », tout en damiers, rideaux et tapis rouge, dans un vide violet où flottent cartes, horloges et tasses) : un grand hall avec le **Collectionneur** (quatre fois ta taille) sur son estrade, puis les objets sans couleur sur des socles ; plus bas, **16 ailes**, une par couleur. Chaque objet du jeu a son socle (E pour l'examiner). Ce que ta Collection contient est exposé sous cloche de verre ; le reste est **grisé et glitché**.
- **Parler au Collectionneur** : il te dit combien de pièces lui manquent (et t'en souffle une au hasard). Quand tout est présenté, il annonce que sa récompense ultime n'est pas encore prête (`stats.collFull`) : elle viendra dans une prochaine mise à jour.
- La galerie se calcule depuis le catalogue (`I.collectorgen.catalog()`) : si le jeu gagne des objets, elle s'agrandit toute seule.
- Fichiers : `content/collector-data.js`, `world/collector-world.js`, `systems/collector.js`, `rendering/collector-art.js`. Test : `node tools/test-collectionneur.js`.

## Calculateur de portail
- Objet à poser dans le **lobby** (près du bouton rouge, un seul), recette à l'établi : **1 lingot d'obscurium**.
- E dessus : choisis une **couleur** (16) et/ou un **minerai** (10). La prochaine dimension lancée par le bouton rouge a **plus de chances** de les avoir : le portail tire 12 mondes et garde le plus proche du souhait (sans garantie). Le réglage reste jusqu'à ce que tu le changes (`progress.flags.calc`).
- Fichiers : `content/calc-data.js`, `systems/calc.js`, `ui/calc-ui.js` ; test : `node tools/test-calculateur.js`.

## Personnalisation de l'avatar
- **Où** : bouton **Avatar** dans le menu du titre, et bouton **Avatar** dans le menu pause (Échap). Plus seulement dans les options. En histoire (personnages imposés), le bouton de la pause est verrouillé.
- **Onglets** : *Corps* (peau, yeux), *Cheveux* (coupe, couleur ; coiffures longues, queue, chignon, crête…), *Chapeaux* (couvre-chef + couleur), *Visage* (lunettes, barbe, masque, cache-œil, cicatrice…), *Accessoires* (cape, sac, ailes, écharpe…), *Tenue* (haut + couleur). Bouton **Hasard** et aperçu 4 directions. L'avatar est un tableau de 14 valeurs (`src/content/avatar.js`, `I.avatar.KEYS`) ; les anciens avatars à 7 valeurs restent valables (les nouveaux réglages valent 0 = aucun).
- Test : `node tools/test-avatar.js`.

## Performances du Réel
- **Résolution adaptative** (`R.realQ`, `src/rendering/real-art.js`) : le canvas du Réel est natif (très lourd en 4K / écran Retina). On part d'un budget d'environ 2,6 millions de pixels, on **baisse d'un cran** (100 % → 75 % → 55 % → 40 %) si l'affichage tombe sous ~40 i/s, et on remonte si tout va bien pendant ~8 s (sans dépasser le plafond de départ ; si la remontée re-ralentit, le plafond est abaissé).
- **Caches** : sprite + drapeaux d'ombre par objet (`WeakMap`, rien n'est posé sur les objets du monde, donc sauvegardes et réseau inchangés), `Art.ready()` mémorisé, brume/vignette peintes une fois à 1/4 de résolution puis une seule image par frame, ombre d'appui supprimée sous les petits objets, ombres des petits objets coupées au niveau le plus bas.
- **Cuisson du sol** : ~30 % plus rapide (bruit ignoré loin des bords).
- Test : `node tools/test-reel-perf.js`.

## La nouvelle histoire (2/3 : prologue → Main de Dieu → l'Ombre → l'île en cendres)
- **Menu « Nouvelle partie »** : *Histoire* (la nouvelle, recommandée), *Histoire (bêta)* (l'ancien scénario Mara / Eli / Célestin / Naïa, mis de côté mais intact) et *Bac à sable seul*.
- **Création du héros** : au tout début, écran « Crée ton joueur » (nom obligatoire + avatar complet). Échap ne le ferme pas. Le nom remplace `{nom}` dans tous les dialogues.
- **Prologue** : réveil sur deux bottes de foin, Gabin (« ??? ») te réveille, deux choix de réponse, puis souvenir (flashback) avec le Collectionneur et le titre du jeu.
- **Acte 1 · Découverte** : petites tâches de tuto (bois, pierre, planches) → Gabin trouve un village et pose un établi → le vieux portail est brisé : il faut lui apporter 8 planches, 6 pierres, 2 lingots de cuivre → au lobby Gabin appuie sur le bouton rouge → monde inconnu → une ombre capture Gabin → retour sur l'île.
- **Chapitre 1 · Les zones d'ombre** (monde ouvert) : aucun ordre imposé. Jalons du carnet (touche L) : battre l'Homme du Réel (masque), 3 fragments du multivers, Astrolabe, Calculateur, 5 lingots d'obscurium. Tout cela fabrique **La Main de Dieu** à l'établi, qui se tient en main devant le bouton rouge : elle le remplace (dessin doré, menu « Un monde au hasard / Le Monde de l'ombre »).
- **Le Monde de l'ombre** (livraison 2) : une fois la Main posée, le menu du bouton propose « Le Monde de l'ombre » (dimension de l'histoire, graine 7201, plaines et roche sombres). Rien n'oblige à y aller tout de suite. Trois secondes après l'arrivée, **L'Ombre** apparaît (tirade, invulnérable ~7 s).
- **Le boss final** (`src/systems/sagaboss.js`) : ~2600 PV (×1,6 par joueur de plus), 3 phases (66 % / 33 %), toutes les attaques sont télégraphiées et esquivables au dash (Espace) : onde de choc, charge, **spirale arc-en-ciel**, **piliers de lumière** (sous toi et autour), **nova** à 3 anneaux (phase 3). Très dur même en armure d'obscurium. Elle ne meurt pas : à 10 % elle se fige.
- **La possession** : scène « Vas-y, tue-moi ! » / « Non, je ne peux pas ». Gabin, possédé, détruit l'île : champs réduits en cendre, ~40 % des arbres arrachés, village effacé (seuls **Odile** et **Gaspard** survivent ; les autres villageois et les héros du mode bêta disparaissent), toute l'île se teinte de suie (ta maison ne brûle qu'à l'écran), puis la pluie tombe (4 h de jeu, imposée par l'histoire) et étape « Les cendres » : « Je peux pas y arriver tout seul ».
- **Réparations (4 déc)** : les scènes ne se règlent plus sur des durées estimées mais sur la fin réelle de la lecture (l'interface envoie `sagaDone`) : plus d'attente avant les choix. Les choix de l'histoire s'ouvrent à droite, la barre de celui qui parle reste visible, et ils attendent la fin de la scène en cours. Les bulles (touche F sur Gabin…) se ferment avec **X** ou un clic/toucher, et la même réplique n'est plus empilée. Le flashback du Collectionneur se joue dans la vraie Galerie (même sol, même estrade, même Collectionneur, avec Gabin et ton avatar de dos). Le portail est **brisé** (nouveau sprite : linteau cassé, pilier fendu, lierre, plus de spirale) jusqu'à sa réparation. Annonce « Quête : … » dès la fin de l'introduction (avant, la 1re quête n'était jamais annoncée ; le conseil « bloqué » plantait pour les étapes de la nouvelle histoire). **Main de Dieu en bac à sable** : posée sur le bouton rouge, elle le remplace (drapeau `flags.godHand`). Test : `node tools/test-saga-ui.js` (15).
- **Flashback (5 déc)** : le Collectionneur y est le personnage aux cheveux blancs (son avatar, de face sur l'estrade), plus l'ancien grand sprite.
- **Chapitre 2 · Les deux voisins (livraison 3/3)** : après les cendres, « Deux mois plus tard » : la dernière maison (celle d'Odile) est cernée de clôtures, le vieux portail est **couvert de lianes** (nouveau sprite, inerte), Odile et Gaspard portent une **armure de mithril**. Amitié par le commerce : chaque demande du jour accomplie auprès d'eux (touche F, 1 par jour et par habitant) = +1, 2 chacun suffisent (`SAGA.NEED`). Scène « amis » → **rêve** : l'éditeur d'avatar s'ouvre (« La femme de ton rêve », commande `sagaWoman`), la scène du rêve (Gabin possédé parle par sa bouche) → réveil : le portail s'éveille → au lobby, la Main de Dieu montre la **Cybercité de l'an 3000** (rencontre) → scène finale avec Gabin devant la Main → étape `fin`. Ensuite le lobby reçoit un **portail d'or** (= Astrolabe : revisiter) et un **portail blanc** (= Calculateur garanti : couleur et minerai voulus, 600 tirages). Fonds de scène procéduraux : `cendres`, `reve`, `cyber`. Test : `node tools/test-saga3.js` (18).
- **La Main de Dieu réparée (4 déc)** : le bouton rouge n'est plus qu'un tirage au hasard. Posée sur le bouton (histoire ou bac à sable), la Main ouvre un **écran de choix** : 1 ou 2 types de monde (10), jusqu'à 3 couleurs (ou « naturelles »), jusqu'à 3 minerais, nombre de donjons (aucun / normal / nombreux / très nombreux = 0 / ×1 / ×3 / ×8 la densité d'entrées). Ce qui est laissé vide est tiré au hasard. Boutons « Au hasard » (l'ancien bouton) et, dans l'histoire, « Le Monde de l'ombre ». Un monde choisi a une graine réservée (≥ 1,5 milliard) dont les réglages sont dans `flags.hand` (sauvegardés, recréés au chargement : `I.hand.sync`) ; retour possible via l'Astrolabe. Fichiers : `systems/hand.js`, `ui/hand-ui.js`, `world/dimgen.js` (`I.HAND`). Test : `node tools/test-hand.js` (14).
- **Pas fait** : musique et voix de ces scènes (tu les intègres) ; la Cybercité n'est qu'une vision (pas un monde jouable).
- Fichiers : `src/content/saga-data.js` (personnages, scènes, quêtes, objet), `src/systems/saga.js` (hôte), `src/systems/sagaboss.js` (l'Ombre), moteur de scènes commun `src/ui/story-ui.js`. Tests : `node tools/test-saga.js` (29 vérifications), `node tools/test-saga2.js` (18), `node tools/test-saga3.js` (18).

## La Cybercité (an 3000) — livraison 1 : la ville
- **Accès** : la Main de Dieu (écran de choix du lobby) a un bouton **« La Cybercité (an 3000) »**. On en repart par la **Borne de retour** (place centrale, halo vert) vers le lobby. Monde fixe, jamais sauvegardé (comme la Galerie) : `world.cyber`, id `'cyber'`.
- **La ville** (`src/world/cyber-world.js`) : 224 × 160 cases, 7 × 5 îlots séparés par des **avenues de 10 cases** (trottoirs de 2 cases avec liseré néon dans la bordure, 6 cases de bitume, double ligne jaune, lignes blanches pointillées, passages piétons, lignes d'arrêt, plaques d'égout, coins de carrefour dallés, feux de circulation qui changent de couleur, abribus à pub, voitures garées), une place centrale (globe holographique, 4 écrans géants, borne). Personne, **rien de naturel**. ~90 immeubles de 5 à 20 cases de large, dont des **gratte-ciel** (façades jusqu'à 14 cases, couronne avec héliport, antenne à feux rouges, arêtes et bandeaux néon) surtout près du centre, des tours fines par trois, des écrans de façade, des hologrammes, des distributeurs, ~600 lampadaires néon, des flaques.
- **12 marques inventées** (`src/content/cyber-data.js`, inspirées de vraies) : KOLAX, AIRSTRIDE, POMMETECH, AMAZZON, NETFLUX, McBYTE, TESLAR, SOLSTAR, GOGOL, STARBYTE, RED BOLT, SHANEL-9. Chacune a sa pub animée (128 × 64, dessinée par le code), son slogan et un texte quand on appuie sur **F** devant un distributeur ou un hologramme.
- **Rendu** (`src/rendering/cyber-art.js`) : sol et façades « cuits » en cache ; grille de LED, scintillement et glitch sur les écrans ; hologrammes qui tournent avec lignes de balayage et décalage RVB ; **reflets dans les flaques** (la scène recopiée à l'envers, ondulée par la pluie, plus traînées de lumière des néons/écrans/lampadaires, anneaux de pluie) ; néons qui vacillent ; bloom ; pluie ; vignette. Police pixel 3 × 5 intégrée.
- Test : `node tools/test-cyber.js` (génération, connexité, marques, entrée/sortie, interactions, sauvegarde, temps de dessin, captures dans `tools/shots/cyber-*.png`).
- À venir : l'amour de notre vie (rencontre dans la ville), puis le reste de la dimension cyberpunk.
- **La rencontre** : « elle » (la femme du rêve, avec l'avatar que tu as dessiné en histoire, sinon un avatar par défaut) est la seule présence de la ville. 3 rencontres à 3 endroits, dans l'ordre (la place, devant un écran de façade près de la place, près de la Borne de retour) : touche F devant elle, dialogue avec la barre du personnage. Ensuite elle reste sur la place et dit une phrase différente à chaque fois. Avancement : `progress.flags.love` (0 à 3).

## Menu triche / débogage (F3)
- **Ouvrir** : touche **F3** (ou `?debug` à la fin de l'adresse : ouvert au démarrage, avec un petit bouton « debug » en bas à gauche). Module : `src/ui/debug-ui.js`. Taper dans un champ du panneau ne fait pas jouer. **◀▶** change le côté du panneau.
- **Bandeau rapide (toujours visible)** : Soigner, Invincible, Traverse-murs, Jamais faim, Lobby, Cybercité, Midi, Nuit. Au-dessus, une ligne d'état : FPS, lieu, case, PV, heure.
- **Onglets** : *Joueur* (soigner, PV à 1, faim, mourir, +XP, vitesse ×1/2/4/8, heure et curseur, jour suivant, **temps figé / ×5 / ×20 / ×60**), *Objets* (recherche + catégories Outils, Armures, Meubles, Artefacts, Pierres, Graines, Rares, Lumières ; +1 / +16 / +64 ; 1 de chaque ; vider le sac), *Monde* (Île principale, Lobby, Cybercité, Galerie, Le Réel, dimension aléatoire ou par graine, id de lieu, téléportation, **faire apparaître des monstres** par espèce / niveau / nombre, les supprimer), *Histoire* (étapes en un clic, Main de Dieu, rencontre 0 à 3, scènes, drapeaux JSON), *Infos*, *Journal* (erreurs JS, promesses, console.error / warn), *Outils* (**rapport de bug à coller**, capture, état JSON, sauvegarde, rechargement).
- Les triches ne touchent que le joueur local (solo ou hôte) et ne sont jamais sauvegardées. Tests : `node tools/test-debug.js`.

## Combat : touches et musique
- **K (carnet), T (talents) et C (artisanat) ne s'ouvrent pas en plein combat** (message « Pas en plein combat ! ») : touché ou frappé il y a peu, monstre qui poursuit ou attaque à moins de ~14 cases, combat contre l'Homme. On peut toujours les fermer.
- **Donjons** : la musique de combat continue **dans les couloirs** entre les salles (seule la salle de départ reste calme). Tests : `node tools/test-combat-keys.js`.


## Mise en scène de l'histoire (acteurs) et texte éditable
- **Acteurs** (`src/systems/saga-actors.js`) : Gabin et l'Ombre sont de vrais personnages à l'écran, pas des images de scène. Gabin part vers le village (on le voit marcher), revient avec l'établi et le pose ; au lobby il suit le joueur, appuie sur le bouton rouge, et l'Ombre se lève, l'attrape et l'emporte sous nos yeux. L'hôte garde la liste dans `flags.saga.act` (sauvegardée) et émet `{type:'actors'}` toutes les 0,1 s ; l'écran (hôte ou invité) dessine la dernière liste (`I.actorView`, `renderer.js` : `drawActor`). Purement visuel : aucune collision. **Non testé : vue d'un invité en coop.**
- **Bandes noires** : elles se retirent quand c'est le joueur qui parle (`.turn` dans `story-ui.js` / `styles.css`) ; la dernière réplique du souvenir (« je m'en rappelle ») se passe maintenant sur l'île (scène `saga_flash_b`).
- **Carnet de quête** : « Quête en cours » lit désormais la quête de l'histoire (`encyclopedia.js`, `r_qst`).
- **Textes éditables** : `node tools/textes.js export [fichier.md]` écrit tous les textes (chapitres, scènes, répliques de Gabin, rencontres de la Cybercité, carnet de quêtes, annexe : ancienne histoire) sous la forme `Nom (id) : texte`. Après modification : `node tools/textes.js import fichier.md|docx` génère `src/content/textes-perso.js` (chargé en dernier, remplace les textes) ; `node tools/textes.js reset` revient aux textes d'origine. Version Word : `python3 tools/textes-docx.py fichier.md fichier.docx` (importable aussi). Test : `node tools/test-textes.js`. Hors export : les phrases des habitants et des marques de la Cybercité.
- Test de mise en scène : `node tools/test-mise-en-scene.js`.

## Cybercité : correctifs (pubs, flaques, lumières, voitures, performance)
- **Pubs** : textes qui se chevauchaient ou étaient coupés corrigés (AIRSTRIDE, POMMETECH, AMAZZON, McBYTE, TESLAR, SOLSTAR, STARBYTE).
- **Flaques** : le reflet est maintenant dessiné avec le sol (`ground()`), donc **sous** les personnages ; seules les traînées de lumière restent en passe finale (5 sources max par flaque).
- **Scintillement** : caméra arrondie à l'entier dans `ground()`/`post()`, bloom par réductions successives de ×2 (moyenne exacte) au lieu de ×4/×8 d'un coup, immeubles gardés 70 px hors écran, clignotement des néons plus rare et moins fort, vignette mise en cache.
- **Voitures** : aéroglisseurs sans roues (coupé effilé, navette, bolide à aileron), ombre au sol, halo de sustentation, flottement léger, phares et feux arrière lumineux.
- **Performance** (profil logiciel sans GPU) : 6,3 → 3,7 ms par image ; la passe finale passe de 5,8 à 1,4 ms.
## Sommeil, lit, rêve (mise à jour histoire 2)
- **Dormir** (utiliser un lit, la nuit ou si fatigué) : un voile noir apparaît puis disparaît (`#sleep-veil`, `I.sleep`, `src/systems/sleep.js`) comme si on s'endormait puis se réveillait. À chaque fois. Les lits redonnent un peu de vie/énergie (régénération).
- **Quête « Fabriquer un lit »** (étape `bed`, avant le rêve) : explique que les lits permettent de se régénérer un peu. Elle apparaît après la scène « amis ».
- **Quête de fatigue discrète** (`Q.dream`, `soft`) : plus de gros « allez dormir », juste une ligne discrète.
- **Le rêve se joue pendant le sommeil** (nuit conservée à 03:00, voile tenu jusqu'au réveil) : l'écran « la femme » n'arrive plus après le lever du jour.
- Test : `node tools/test-sommeil.js` (21 vérifications).

## Main de Dieu, portails, pierres doubles
- Main de Dieu : changer de sauvegarde remet à zéro le registre `I.HAND` et l'interface (`I.HandUI.reset()`) ; le bouton rouge accepte la Main n'importe où dans le sac. (Le bug exact n'a pas pu être reproduit : durci, à retester.)
- Tous les portails ont un nouveau look divin (anneaux dorés, étincelles, lumière chaude : `DIVINE` dans `renderer.js`).
- Pierres de double enchantement : bien plus fréquentes (butin de boss + « pitié » qui garantit une pierre après plusieurs boss sans) — `I.dungeon.doubleStone`.
- Les portails **blanc** et **or** de la fin seront supprimés dans la grosse mise à jour Chapitre 3.

## Import des textes (.odt / .docx / .md)
`node tools/textes.js import fichier.odt --base histoire-textes.md` : lit ton fichier modifié (ODT ou DOCX ou MD) et ne garde que les textes changés par rapport à `--base` dans `src/content/textes-perso.js`. `export` régénère le fichier à éditer, `reset` remet les textes d'origine. Attention : `tools/test-textes.js` finit par un `reset`.

## Tests instables connus
`tools/test-split.js` (touches du joueur 2) échoue parfois, passe à la relance : timing, pas une régression.

## Animations et caméra de l'histoire (mise à jour animations-histoire)
- **Caméra de cinéma** (`src/ui/cine.js`, `I.Cine`) : dans les scènes jouées sur le monde (réveil, village, portail, bouton, ombre, boss, réveil du rêve…), la caméra quitte le joueur et va vers une cible (joueur, Gabin, Ombre, portail, établi, paille, milieu), zoome, dérive lentement ou tremble, réplique par réplique. Tables `LIVE` (monde) et `BG` (fonds pleins) ; une directive = `{ at, z, drift, shake, hold, fx }`, la dernière reste valable pour les répliques suivantes. Effets d'écran : `eyes` (les yeux qui s'ouvrent), `flare`, `dim`, `pulse` (`#cine-fx`).
- **Tableaux animés** (`src/ui/saga-anim.js`, via `I.StoryAnim.add`) pour toutes les scènes à fond plein : souvenir (Galerie, oiseaux), Main de Dieu (portail qui s'ouvre, Gabin au fond de la lumière), possession (Ombre qui se dissout, Gabin soulevé, tentacules noirs), destruction (feu noir, maison, arbres-torches, survivants en mithril, pluie), chapitre 2 et amis (pousses, rayon de soleil, portail à lianes, Odile et Gaspard, le joueur s'endort sur la paille), rêve (la femme avance, glitch quand « l'autre » parle), Cybercité (pont, néons, vaisseaux, aube, mains jointes), fin (la Main, Gabin retrouve ses yeux, portails or et blanc). Bruitages ajoutés par réplique.
- Ajouter une caméra : une ligne dans `LIVE`/`BG` de `cine.js` ; ajouter un tableau : `StoryAnim.add(id, { draw(g, c, dt, lt) })` (voir `saga-anim.js`).
- Test : `node tools/test-cine.js` (29 vérifications, captures `tools/shots/cine-*.png`).

## Revue des textures (outil)
`node tools/textures-sheet.js` génère `textures-a-revoir.html` : toutes les textures du jeu (terrain, objets, icônes, avatar, personnages, armes, armures, créatures/monstres/poissons en exemples, Cybercité, ombres/lumières, photos du Réel) avec nom + identifiant, boutons « On garde / On change » et une zone de texte quand on change. « Exporter pour Claude » télécharge `textures-a-changer.md` (liste + bloc JSON). Test : `node tools/test-textures-sheet.js`.

## Textures refaites (retour de la revue)
Les 70 textures marquées « On change » ont été redessinées, avec plus de personnalité :
- **Nouveau module** `src/rendering/textures-v2.js` (chargé avant `sprites.js`, appelé juste avant la construction des icônes) : icônes refaites (coquelicot, coquillage, cristal, citrouille, figue de Barbarie, chou, tomate, fraise, grappe de raisin, melon, sauge, os, gelée, écailles, carapace, farine, œuf, lait, laine, fumier, poussière d'étoile, Main de Dieu), **11 sachets de graines** (un papier coloré + un emblème par plante), et objets du monde (tonneau, relais lunaire, Main de Dieu, gouvernail = barre à roue). Pour retoucher un sprite : modifier sa fonction dans ce fichier.
- `sprites.js` : portails cassé / lianes sans fond noir (le centre est vide, on voit à travers), minerais d'or et de titane plus contrastés (roche sombre + liseré), roche moussue avec une vraie mousse, cheveux « Couettes » (nœuds, boucles), accessoires du Collectionneur (monocle, oiseau, clés, besace — réservés à son avatar).
- `armor-art.js` (plastrons sans le point), `mob-art.js` (yeux précis des bêtes), `dungeon-data.js` (Braise éternelle plus rouge), `town-props.js` (sacs de grain).
- Aperçu agrandi : `node tools/shot-textures.js` → `tools/shots/textures-v2.png`.

## Arc, flèches et carquois
- **Arc** : 6ᵉ modèle de la Table du Forgeron (poignée → branches → corde). Les branches : bois, bambou, bâton, planche ou lingot ; la corde : uniquement de la corde. Il porte le nom et la couleur de ses branches. Clic = tire une flèche ; capacités R / G / V : *Tir en éventail* (3 flèches), *Flèche perçante* (1 flèche, traverse tout), *Pluie de flèches* (5 flèches, zone visée, étourdit).
- **Flèches** (`content/arrow-data.js`) : à l'établi, bois (2 bâtons + 1 fibre → 6) et une par métal (+ 1 lingot → 8) : cuivre, fer, argent, or, cobalt, mithril, orichalque, adamantite, titane, obscurium. Dégâts ×1 (bois) jusqu'à ×2,3 (obscurium) ; certaines traversent plusieurs créatures. Recettes métalliques découvertes avec le minerai, comme les outils.
- **Carquois** : amélioration du sac (établi, onglet divers) : +4 cases **réservées aux flèches**, rangées à part sous le sac (« Carquois »). Les flèches ramassées y vont en premier, on tire la 1ʳᵉ pile non vide (change l'ordre des piles pour choisir), le tri ne le touche pas. Technique : `inv.qv` = nombre de cases de carquois (les dernières), déduit de la taille du sac à la sauvegarde (28 / 36 / 48 / 64) ; les coffres n'en ont pas. Sans carquois, les flèches vont dans le sac normal.
- Test : `node tools/test-arc.js` (35 vérifications). Les tests forge / combat / crafting comptent désormais 6 modèles.
