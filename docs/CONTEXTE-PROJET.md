# Marble Run Gravity : contexte complet du projet

> **À l'attention d'une autre instance de Claude.** Ce document résume tout ce
> qui a été construit jusqu'ici, pour que tu puisses réfléchir au **game design**
> avec l'auteur du projet sans avoir accès à la conversation de développement.
> Il décrit l'intention, l'état actuel exact (avec les valeurs du code), les
> limites connues et les questions de design encore ouvertes.
>
> État décrit : commit `3dfb2f4` sur `main` (décembre 2026).

---

## 1. Liens

| Quoi | Où |
|---|---|
| Repo GitHub (public) | <https://github.com/Renaar/Marble-Run-Gravity> |
| Jeu en ligne (GitHub Pages) | <https://renaar.github.io/Marble-Run-Gravity/> |
| Branche de production | `main` (chaque push republie le site) |
| Branche de développement | `claude/marble-course-builder-rihx7x` (synchronisée avec `main`) |
| Branche servie par Pages | `gh-pages` (générée automatiquement, ne pas éditer) |
| Code brut, si tu peux lire des URL | `https://raw.githubusercontent.com/Renaar/Marble-Run-Gravity/main/<chemin>` (par ex. `js/elements.js`) |

---

## 2. Intention et source d'inspiration

L'auteur veut une **version numérique d'un jouet de parcours de billes
magnétique** : un jeu 2D **vu de côté**, gravité vers le bas, dans lequel le
joueur pioche des éléments dans une **banque d'éléments** et les place sur un
plateau pour construire un parcours.

### Le jouet de référence (l'image fournie au départ)

La référence est la boîte du *Magnetic Marble Run* de National Geographic
(« STEM Engineering », « A super puzzle for creative minds », « 75 piece set »).
Ce qu'on voit sur la boîte :

- un **plateau blanc vertical** au quadrillage clair, sur lequel les pièces
  tiennent par **aimants** ;
- des **rails noirs fins** : droits et légèrement inclinés, en **escalier**, en
  **S ondulé**, et un rail **flexible/crénelé** qui forme des courbes ;
- des **supports hexagonaux gris argent** (les aimants) aux extrémités des rails ;
- des **accessoires orange** : des **demi-anneaux** qui rattrapent la bille en
  bout de rail et la renvoient **en sens inverse** sur le rail du dessous
  (demi-tours), une **hélice à 3 bras**, des **entonnoirs** à anneaux, une
  **perche pivotante** lestée d'une boule, une **roue à aubes/dentée**, une
  **catapulte** (godet noir + bras orange), un petit **aiguillage** sous
  entonnoir ;
- une **cloche dorée** suspendue ;
- des **billes bleues** brillantes.

Sur le côté de la boîte, les « tricks » mis en avant sont : *Pole*,
*Catch and release*, *Catapult*, *Funnel & switch (change track direction)*,
et le slogan « Design amazingly intricate runs! ».

**Garde-fou :** le jeu s'inspire du *genre* (parcours de billes magnétique),
pas de la marque. On n'utilise ni le nom, ni le logo, ni la charte de National
Geographic. Le titre actuel est générique (« MARBLE RUN · parcours de billes »).
L'identité du jeu (nom, ton, univers) reste à définir.

### Ce que l'auteur a demandé jusqu'ici (dans l'ordre)

1. Le jeu de base : vue de côté, banque d'éléments, construction libre.
2. Plus d'éléments : explicitement un **convoyeur**, des **tiges** pour faire
   rebondir les billes, un **aiguillage** qui envoie à gauche ou à droite une
   bille venant du dessus, plus « d'autres éléments drôles et pertinents ».
3. **Publication sur GitHub Pages** et **jouabilité sur iPad**.
4. **Une couleur différente par bille**, et un **interrupteur d'affichage des
   trajectoires** (trace de la couleur de la bille) avec un bouton pour
   effacer les traces.

Ce qui en ressort : l'auteur tient à la **fidélité au ressenti du jouet**, à
des **éléments ludiques à découvrir**, à **l'iPad comme plateforme cible**, et
à des **retours visuels** qui aident à comprendre ce que fait le parcours.

---

## 3. État actuel : ce qui existe

Le jeu a deux modes, choisis sur un écran titre (bouton 🏠 pour y revenir) :

- **Mode créatif** (l'ancien bac à sable, inchangé) : aucun niveau, aucun
  objectif imposé, aucune contrainte de pièces. Le seul « but » est un
  compteur de billes arrivées dans un panier.
- **Mode incrémental** (spécification complète : `docs/MODE-INCREMENTAL.md`,
  code : `js/incremental.js`) : les billes rapportent des points au panier,
  selon les pièces touchées en chemin ; on achète des pièces, on les débloque
  dans l'ordre et on achète des améliorations (distributeur, lanceurs, valeur
  des billes, panier, billes dorées, niveaux de pièces, agrandissements de
  l'aire de jeu de 720 × 428 à 1280 × 760). Objectif final : remplir la
  piscine à billes (fin à 750 M points gagnés), avec 16 haut-faits qui
  débloquent des styles décoratifs. Sauvegarde séparée
  `marblerun.incr.v1`.

Le reste de cette section décrit surtout le mode créatif.

### 3.1 Fonctionnalités

- 18 types d'éléments à glisser-déposer depuis une palette.
- Physique temps réel (gravité, rebonds, frottement, collisions entre billes,
  éléments rotatifs entraînés par les billes, éléments motorisés).
- Lâcher de billes : bouton (depuis chaque lanceur), **distributeur
  automatique** (une bille toutes les 2 s), double-clic ou double-tap n'importe
  où sur le plateau.
- **Billes attrapables** à la souris ou au doigt, et lançables (la vitesse du
  geste est transmise, ×0,6).
- Chaque bille a une **couleur unique** : teinte `n × 137,508° mod 360`
  (angle d'or), saturation 72 %, luminosité 50 %.
- **Traces** : case à cocher qui affiche la trajectoire de chaque bille dans sa
  couleur (trait de 2,5 px, opacité 50 %). La trajectoire est enregistrée même
  quand l'affichage est coupé. Les traces des billes disparues sont gardées
  (40 au maximum), une téléportation coupe le trait, et un bouton efface tout.
- **Score** « 🏆 N au panier ».
- **Sons** synthétisés en WebAudio (aucun fichier) : pop au lâcher, tic aux
  impacts forts, ding de cloche, arpège de score, « warp » de portail, clic
  d'édition. Bouton muet.
- **Sauvegarde automatique** du parcours dans le `localStorage` du navigateur
  (un seul emplacement), et un **parcours démo** restaurable.
- Pause et reprise de la physique (on peut éditer pendant la pause).
- Interface en **français**.

### 3.2 Catalogue des 18 éléments (valeurs exactes du code)

Unités : pixels du monde (le plateau fait 1280 × 760) et secondes. *rest* est
la restitution (le rebond) ; *fric* est la perte de vitesse tangentielle par
contact et par sous-pas.

| # | Élément (id) | Comportement | Paramètres clés |
|---|---|---|---|
| 1 | **Lanceur** (`lanceur`) | Trémie en V d'où sortent les billes. Le bouton « Lâcher une bille » fait tomber une bille de *chaque* lanceur ; sans lanceur, la bille apparaît en haut au centre. | Ouverture d'environ 28 px ; point d'apparition 16 px au-dessus du centre. |
| 2 | **Rail** (`rail`) | Rail droit sur deux supports hexagonaux. | 140 px, incliné de 0,14 rad (≈ 8°) par défaut ; rest 0,12 ; fric 0,0012. |
| 3 | **Rail long** (`rail-long`) | Idem, avec un support au milieu. | 240 px. |
| 4 | **Virage** (`virage`) | Quart de cercle orange : réceptionne une chute et relance la bille à l'horizontale. | R = 80 ; rest 0,08. |
| 5 | **Demi-lune** (`demilune`) | Demi-cercle en U (half-pipe), la bille y oscille. **Ce n'est pas** le demi-tour du jouet (voir § 6). | R = 58 ; rest 0,08. |
| 6 | **Escalier** (`escalier`) | 5 marches, la bille rebondit de marche en marche. | Marches de 32 × 14 px ; rest 0,28. |
| 7 | **Entonnoir** (`entonnoir`) | Canalise vers un goulot. | 108 px en haut, goulot de 30 px, 84 px de haut. |
| 8 | **Aiguillage** (`aiguillage`) | Guides d'entrée en V + langue pivotante. Envoie la bille d'un côté, puis **bascule de l'autre côté dès que la zone se vide** (alternance D/G/D/G). Commence vers la droite. | Langue de 52 px inclinée de ±8 px ; zone \|x\| < 32, −24 < y < 28. |
| 9 | **Convoyeur** (`convoyeur`) | Tapis roulant animé : le tapis du haut a une vitesse de surface qui entraîne les billes, même à contre-pente. Le **miroir inverse le sens**. | 160 px ; tapis à 140 px/s ; fric 0,12 ; rest 0. |
| 10 | **Booster** (`accelerateur`) | Rail motorisé à chevrons qui propulse dans son sens. | 100 px ; 520 px/s ; fric 0,2. |
| 11 | **Roue** (`roue`) | Roue libre à 3 bras munis de godets, mise en rotation par le poids et les impacts des billes. | Bras de 46 px + rebord de 16 px ; inertie 25 000 ; amortissement 0,9995 par sous-pas ; ω max 4 rad/s. |
| 12 | **Hélice** (`helice`) | Croix **motorisée** qui tourne en continu et projette les billes. Les impacts ne la ralentissent pas. | Croix de 88 px ; ω constant 2,4 rad/s ; rest 0,35. |
| 13 | **Bascule** (`bascule`) | Planche sur pivot avec rebords, penche sous le poids. | 156 px ; rebords de 12 px ; inertie 30 000 ; butées à ±0,38 rad (≈ ±22°). |
| 14 | **Trampoline** (`bumper`) | Propulse vers le haut (normale de sortie d'au moins 420 px/s si l'impact dépasse 40 px/s). | 56 px ; rest 0,9 ; fric 0. |
| 15 | **Tige** (`tige`) | Picot fixe sur lequel les billes rebondissent (façon pachinko). | Rayon 7 ; rest 0,75. |
| 16 | **Portail** (`portail`) | Les portails vont **par paires, dans l'ordre de pose** (1↔2, 3↔4…). La bille entre dans l'un et ressort de l'autre **en gardant sa vitesse**. Un portail sans partenaire est grisé. | Capteur r = 15 ; délai de 0,5 s avant de pouvoir repasser ; 3 couleurs de paire qui tournent (violet, bleu ciel, rouge). |
| 17 | **Cloche** (`cloche`) | **Non solide** : elle tinte et se balance quand une bille passe à plus de 100 px/s. | Capteur r = 18 ; animation de 0,5 s. |
| 18 | **Panier** (`panier`) | Bac d'arrivée. Une bille compte +1 quand elle est à l'intérieur avec une vitesse inférieure à 120 px/s (une seule fois par bille). Animation « +1 » et son. | 84 × 60 px. |

Ordre dans la palette : Lanceur, Rail, Rail long, Virage, Demi-lune, Escalier,
Entonnoir, Aiguillage, Convoyeur, Booster, Roue, Hélice, Bascule, Trampoline,
Tige, Portail, Cloche, Panier.

### 3.3 Le parcours démo

La chaîne principale va du lanceur (en haut à gauche) au panier : Lanceur →
Rail long (où passe la cloche) → Escalier → Virage → Rail long → Entonnoir →
Panier. Elle amène **100 % des billes au panier** (6/6 en test). Autour, des
éléments posés « à découvrir », sur lesquels on lâche des billes par
double-clic : demi-lune, aiguillage, roue, deux tiges, bascule, convoyeur,
hélice, trampoline, et **une paire de portails** (un au sol, un près du
lanceur) qui renvoie en haut les billes perdues.

### 3.4 Commandes

**Ordinateur**
- Glisser une carte de la palette vers le plateau (si on la lâche hors du
  plateau, la pose est annulée).
- Clic sur un élément : le sélectionner, puis le glisser pour le déplacer.
- **Molette** : rotation fine (0,06 rad ≈ 3,4°). **R / Maj+R** : ±15°.
  **F** : miroir. **Suppr / Retour arrière** : supprimer. **Échap** :
  désélectionner.
- **Flèches** : déplacement de 2 px (10 px avec Maj).
- **M** : aimant activé / coupé. **Alt** pendant un glisser : pose libre.
- **Espace** : pause / reprise.
- Double-clic sur une zone vide : lâcher une bille.
- Clic sur une bille : l'attraper et la lancer.

**Tactile (iPad)**
- Palette : geste vertical = défilement, geste horizontal = sortir une pièce
  (`touch-action: pan-y` sur les cartes, seuil de 10 px).
- Bouton **🧲 Aimant** en haut de la palette (état mémorisé). Une pièce
  collée pivote sur son point d'accroche.
- Toucher un élément : panneau flottant ⟲ ⟳ ⇆ ✕ (pas de 15°).
- **Double-tap** sur une zone vide (moins de 350 ms, moins de 40 px d'écart) :
  lâcher une bille.
- Zoom par pincement et sélection de texte désactivés.

### 3.5 Interface

- **Barre du haut** : logo, Pause/Reprendre, Lâcher une bille, case
  Distributeur auto, Retirer les billes, case Traces, Effacer les traces |
  Parcours démo, Tout effacer (avec confirmation), son, score.
- **Palette à gauche** : 208 px de large, 18 cartes sur 2 colonnes, avec
  aperçu dessiné. Sous 900 px de large, elle passe à 120 px sur 1 colonne.
- **Plateau** : monde fixe de 1280 × 760 mis à l'échelle pour tenir dans
  l'espace disponible (avec des bandes vides si les proportions diffèrent).
  Fond blanc, quadrillage de 32 px.
- **Pied de page** : aide-mémoire des commandes.
- **Style visuel** proche du jouet : rails `#2b2724`, pièces orange `#d3752b`,
  supports gris `#c6cad1`, or `#e0a927` pour la cloche, accent jaune `#ffcc00`
  dans la barre.

---

## 4. Architecture technique

- **HTML5 Canvas et JavaScript vanilla, sans dépendance et sans étape de
  build.** Les scripts sont chargés dans l'ordre par des balises `<script>`
  et partagent des globales (`DEFS`, `Game`, `SFX`, `setupUI`,
  `DEMO_COURSE`…). L'instance du jeu est exposée en `window.game`, ce qui est
  pratique pour déboguer.
- Code et commentaires en **français**.

```
index.html          Page, barre d'outils, panneau de sélection
css/style.css       Habillage, adaptations tactiles
js/elements.js      Banque d'éléments : géométrie de collision + dessin (DEFS)
js/game.js          Moteur : physique, capteurs, rendu, sons (SFX), score, traces
js/ui.js            Palette, glisser-déposer, sélection, clavier, tactile, boutons
js/main.js          Parcours démo, sauvegarde auto, boucle requestAnimationFrame
docs/screenshot.png Capture utilisée dans le README
.github/workflows/deploy-pages.yml   Publication sur gh-pages
```

### 4.1 Le contrat d'un élément (`DEFS[type]`)

```js
{
  label, selR, preview, defaultAngle,
  polylines(el) -> [{ pts:[{x,y}...], rest, fric,
                      rotating?,  // tourne avec el.theta (roue, bascule, hélice)
                      boost?,     // vitesse normale minimale en sortie (trampoline)
                      belt? }],   // vitesse de surface tangentielle (convoyeur, booster)
  circles(el) -> [{x, y, r, rest}],   // colliders circulaires fixes
  draw(ctx, el),                      // dessin en coordonnées locales
  dynamic, inertia, damping, maxOmega, limits, motor,  // éléments rotatifs
  init(el),                           // état propre (ex. aiguillage : dir)
  // capteurs, lus par des méthodes dédiées de Game :
  spawn (lanceur), sensor (panier), bellSensor (cloche),
  switchZone (aiguillage), portal + sensorR (portail)
}
```

**Point important pour faire évoluer le design :** la géométrie de collision
est générique, mais les **comportements spéciaux** (capteurs, téléportation,
bascule de l'aiguillage, score) sont **codés en dur** dans des méthodes de
`Game` : `checkSwitches`, `checkPortals`, `checkBells`, `checkScoring`.
Ajouter un nouveau type d'interaction (bouton déclencheur, élément activable,
couleur de bille filtrée…) demande de toucher à `game.js`. Un système
générique de « déclencheurs et actions » n'existe pas encore.

### 4.2 Modèle de données

- **Élément** : `{id, type, x, y, angle, flip, theta, omega, inertia, ring}`,
  plus `dir`/`swWas` (aiguillage), `pairIndex`/`pairActive` (portail) et
  `dings` (cloche).
- **Bille** : `{x, y, vx, vy, r: 9, color, colorDark, colorLight, scored,
  held, portalCd, trail: [[x, y] | null, ...]}`.
- **Sauvegarde** : `localStorage['marblerun.course.v1']` contient un tableau
  de `[type, x, y, angle (3 décimales), flip 0|1]`. Seule la **disposition**
  est sauvée : ni les billes, ni le score, ni l'état des éléments.

### 4.3 Moteur physique

| Paramètre | Valeur |
|---|---|
| Gravité | 1500 px/s² |
| Vitesse max d'une bille | 1500 px/s |
| Rayon d'une bille | 9 px |
| Demi-épaisseur des rails pour la collision | 3 px (rayon effectif de contact : 12 px) |
| Sous-pas par image | 4 ; le pas de temps d'une image est **variable**, plafonné à 1/30 s |
| Billes simultanées | 80 au maximum (la plus ancienne disparaît) |
| Seuil anti-tremblement | rebond forcé à 0 si la vitesse normale est inférieure à 60 px/s |
| Bille contre bille | masses égales, restitution 0,35 |
| Traces | un point tous les 7 px, 600 points maximum par bille |

- Intégration explicite (la vitesse d'abord, puis la position), correction de
  pénétration, impulsion normale avec restitution, et frottement tangentiel
  multiplicatif.
- **Les billes glissent, elles ne roulent pas** : il n'y a ni vitesse angulaire
  ni moment d'inertie de bille.
- **Éléments rotatifs** : le couple transmis vient de l'impulsion de contact,
  en coordonnées généralisées (`τ = −J · ∂P/∂θ`, la dérivée étant calculée par
  différence finie). Les éléments motorisés imposent leur ω.
- **Pas de détection de collision continue** : à 60 fps, une bille parcourt au
  plus 6,25 px par sous-pas, moins que le rayon de contact de 12 px. Cela tient
  aujourd'hui, mais c'est fragile si on augmente les vitesses ou si on ajoute
  des pièces très fines.

### 4.4 Déploiement

Un push sur `main` déclenche le workflow `deploy-pages.yml`
(`peaceiris/actions-gh-pages@v4`), qui copie la racine du repo (sans
`.github`) sur la branche `gh-pages`, servie par GitHub Pages. Une première
tentative avec `actions/deploy-pages` avait échoué parce que le jeton du
workflow n'a pas le droit de créer le site Pages par l'API.

### 4.5 Tests

**`tests/run-tests.js`** (Playwright, Chromium headless, `node tests/run-tests.js`)
contient 23 tests de bout en bout : écran titre et retour 🏠, démo du mode
créatif (toutes les billes au panier), points qui montent, formule de valeur,
achat du distributeur, bille attrapée qui ne vaut rien, achat et revente
exacts, déblocage dans l'ordre, sauvegardes indépendantes, nouvelle partie,
agrandissement qui garde les positions relatives, limite de 30 billes et
double-clic, 5 tests sur la cloche révisée et 6 sur la piscine et les haut-faits. Avant ce mode, la vérification se faisait avec des scripts
ponctuels non versionnés.
Ils ont confirmé que : la démo met 6 billes sur 6 au panier, l'aiguillage
alterne bien, le convoyeur (et son miroir), le booster, la tige, les portails
et l'hélice se comportent comme prévu, la roue et la bascule bougent, le
glisser-déposer, la sauvegarde auto et la suppression marchent, les couleurs
sont uniques et les traces s'affichent et s'effacent. Le tout sans erreur
JavaScript.

**Le jeu n'a jamais été testé sur un vrai iPad.**

---

## 5. Limites connues et dette (à garder en tête pour le design)

**Gameplay**
- Mode créatif : aucun objectif, niveau ni condition de victoire. La
  progression existe seulement dans le mode incrémental.
- Le score n'est **jamais remis à zéro**, sauf par « Parcours démo » (« Tout
  effacer » le garde). Il n'est pas sauvegardé.
- Inventaire illimité, sans contrainte de pièces. Le jouet en a 75, et cette
  contrainte fait partie du puzzle.
- Les billes s'empilent dans le panier jusqu'à la limite de 80.

**Édition**
- Ni annuler, ni rétablir.
- Aimant entre pièces (points `anchors` de `DEFS`, rayon de capture 18 px),
  désactivable. Pas d'aimantation sur la grille ni d'alignement d'angle.
- Les éléments peuvent se chevaucher (pas de collision entre eux).
- Un seul emplacement de sauvegarde, pas d'export, pas de partage par URL.
- Après « Tout effacer », recharger la page fait réapparaître la démo, car une
  sauvegarde vide est ignorée au chargement.
- Le monde est fixe (1280 × 760) : pas de zoom, pas de défilement.

**Physique**
- **Non déterministe** : le pas de temps suit la cadence d'affichage, donc un
  même parcours peut se comporter un peu différemment d'une machine à l'autre.
  C'est **critique si on fait des puzzles** à solution exacte ou des défis
  partagés : il faudrait passer à un pas fixe.
- Pas de roulement réel (les billes glissent).
- Déplacer un élément au milieu des billes les repousse brutalement, sans
  physique.

**Interface et iPad**
- La barre du haut passe sur deux lignes vers 1360 px de large. Sur iPad
  (1024 à 1366 px), elle sera chargée.
- L'aide du pied de page parle de « double-clic » même sur tactile.
- Les aperçus de la palette sont statiques : on ne voit pas l'animation du
  convoyeur, de l'hélice, etc.
- Sur iOS, le son WebAudio ne démarre qu'après un premier geste. C'est géré,
  mais non vérifié sur l'appareil.

---

## 6. Écarts avec le jouet de référence

Pièces ou mécaniques du jouet **pas encore reproduites** :

| Pièce du jouet | Rôle | Remarque |
|---|---|---|
| **Demi-anneau « demi-tour »** | Rattrape la bille en bout de rail et la renvoie **en sens inverse** sur le rail du dessous | C'est **la** pièce emblématique des parcours en zigzag du jouet. Notre « Demi-lune » est un half-pipe ouvert vers le haut, ce n'est pas la même chose. |
| **Catapulte** (*catch and release*) | Un godet attrape la bille ; le poids fait basculer un bras qui relance la bille | Mécanique de type déclencheur et stockage d'énergie. |
| **Perche** (*pole*) | Levier pivotant lesté d'une boule | Proche de la bascule, avec un effet pendule. |
| **Rail ondulé en S / rail flexible** | Courbes libres | Nos rails sont droits ; seul le virage est courbe. |
| **Roue à aubes / dentée** | Variante de la roue | Notre roue a 3 bras. |
| **Entonnoir + aiguillage combinés** (*funnel & switch*) | Changer la direction de la piste | Nous avons deux éléments séparés. |

Autres idées déjà évoquées pendant le développement, **non décidées** :
looping, canon, **xylophone musical** (des lames qui jouent une note au
passage), **mode puzzle avec objectifs**.

---

## 7. Questions de game design ouvertes (point de départ de la discussion)

Rien de ce qui suit n'est décidé. C'est la matière à explorer avec l'auteur.

1. **Bac à sable, puzzle, ou les deux ?** Faut-il un mode « défis » à côté du
   mode libre ? Dans ce cas : quels types d'objectifs (amener N billes au
   panier, faire sonner la cloche, toucher des cibles, réaliser une réaction
   en chaîne façon Rube Goldberg, atteindre un temps de parcours précis…) ?
2. **Contraintes de pièces** : un budget ou un inventaire par niveau, fidèle
   aux « 75 pièces » du jouet ? Des pièces fixes, imposées par le niveau ?
3. **Notation** : des étoiles selon le nombre de pièces utilisées, le temps,
   les bonus (cloche, cibles) ?
4. **Couleur des billes comme mécanique** : la couleur unique par bille existe
   déjà. Pourrait-elle devenir un enjeu (paniers ou aiguillages par couleur,
   tri) ? Ou doit-elle rester purement visuelle ?
5. **Traces comme outil de puzzle** : elles aident à comprendre et à ajuster
   un parcours. Faut-il les intégrer au flux de résolution (comparer une trace
   « solution » à la sienne, rejouer la dernière tentative) ?
6. **Déclencheurs et interactions** : faut-il des éléments activés par une
   bille (bouton qui met en marche un convoyeur, porte qui s'ouvre, catapulte) ?
   Cela suppose un système générique de déclencheurs (voir § 4.1).
7. **Types de billes** : lourde, rebondissante, magnétique, de taille
   différente ?
8. **Ergonomie de construction sur iPad** : aimantation sur la grille,
   points d'accroche entre les pièces façon « supports magnétiques », menu de
   rotation plus rapide ? Comment rendre le placement agréable au doigt ?
9. **Partage** : parcours encodé dans l'URL, galerie, défis entre amis ?
10. **Public cible et ton** : enfants, familles, amateurs de puzzles, usage
    éducatif (forces, énergie, trajectoires) ? Ce choix oriente tout le reste
    (difficulté, textes, quantité d'éléments).
11. **Identité** : nom du jeu, univers visuel, et jusqu'où s'éloigner de
    l'esthétique « jouet sur tableau blanc ».
12. **Déterminisme** : si l'on fait des puzzles ou du partage, faut-il passer
    à un pas physique fixe en priorité ? (C'est un prérequis technique, voir
    § 5.)

---

## 8. Historique

| Commit | Contenu |
|---|---|
| `85aa35a` | README initial (repo vide) |
| `a866cdc` | Jeu de base : 12 éléments, moteur physique, éditeur, sauvegarde, démo |
| `a32ef9c` | Fusion de la PR #1 dans `main` |
| `9565215` | +6 éléments (aiguillage, convoyeur, booster, tige, hélice, portail), support tactile, workflow Pages |
| `9b93f5d` / `9eb7949` | Fusion dans `main`, puis passage de la publication par la branche `gh-pages` |
| `3dfb2f4` | Couleur unique par bille, traces de trajectoire et bouton d'effacement |
| `3c0cbc2` | Ce document de contexte |
| `af7cf56` | Aimant entre les pièces, palette au doigt (branche `claude/aimant-palette`) + correctifs |
| `428ab20` | Écran titre, mode incrémental (`js/incremental.js`), tests Playwright |
| `76213c6` | Cloche du mode incrémental révisée après un test en classe (multiplicateur plafonné, prix doublés à partir de la demi-lune) |
| (suivant) | Objectif final « piscine à billes » (fin à 750 M), 16 haut-faits et styles décoratifs, variété affichée au panier |
