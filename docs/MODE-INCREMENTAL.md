# Mode Incrémental : spécification v1

> Destinataire : Claude Code (implémentation) et Loïc (validation).
> Statut : **valeurs de départ issues d'une simulation**, à réajuster en jouant.
> Le mode créatif (l'actuel bac à sable) reste **strictement inchangé**.

---

## 1. Intention

- On gagne des **points** avec les billes qui arrivent au panier, et on les dépense en **pièces** et en **améliorations** pour construire une machine qui rapporte toujours plus.
- **Actif, pas idle** : pas de gains hors ligne. Le jeu n'avance que lorsqu'il est ouvert.
- **Durée visée v1** : 2 à 4 heures pour « finir la boîte » (débloquer le portail). Prestige et autres ajouts plus tard.
- **Principe directeur** : la valeur vient du **trajet**, pas de l'arrivée. Un parcours long, varié et spectaculaire doit rapporter plus qu'un lanceur posé au-dessus du panier.

## 2. Boucle de jeu

1. Lâcher des billes (à la main, puis avec le distributeur).
2. Chaque bille se charge en valeur en touchant des pièces.
3. Elle encaisse sa valeur en arrivant au panier.
4. On dépense ses points : nouvelles pièces, exemplaires, améliorations, agrandissements du plateau.
5. On reconstruit un meilleur parcours, et on recommence.

Trois étapes dans une partie : **à la main** (0 à 5 min), **automatique** (le distributeur, puis plus de lanceurs), **optimisation** (multiplicateurs, billes dorées, plateau agrandi).

## 3. Valeur d'une bille (le cœur du mode)

```
V = (B + Σ a_pièce × 1,5^niv_type)        ← pièces touchées par CETTE bille
    × Π multiplicateurs touchés            ← hélice ×1,5 ; portail ×2
    × (1 + 0,15 × (types distincts − 1))   ← bonus de variété
    × 1,5^niv_panier
    × 10 si bille dorée
```

- **B** = valeur de départ (amélioration « Bille de valeur », 1 au début).
- **Une pièce ne compte qu'une fois par bille** (par instance, avec `el.id`). Deux escaliers différents comptent deux fois ; le même escalier, une seule fois. Sinon, une bille qui se balance dans la demi-lune rapporterait à l'infini.
- **Le bonus de variété** compte les *types* distincts de pièces à valeur touchés par la bille. Il est essentiel : sans lui, la simulation montre que le joueur entasse un seul type de pièce et ne débloque plus rien (cf. § 8).
- **Encaissement au panier seulement.** Une bille qui sort du plateau ou disparaît ne rapporte rien.
- **Pièces neutres (valeur 0)** : rail, rail long, entonnoir, lanceur, panier. Ce sont des raccords.
- **Contact** = collision avec un collider de la pièce, ou passage dans son capteur (cloche, portail). Le portail applique son ×2 au moment de la téléportation, une fois par paire et par bille.
- **Exemple** : une bille B = 1 touche une cloche (+5) et deux escaliers (+3, +3) → (1 + 11) × 1,15 (2 types) = **13,8 points**.

### Garde-fous
- **Bille attrapée à la main → valeur 0**, définitivement (affichée grisée). Sinon, on porte les billes au panier au doigt.
- **Billes lâchées seulement depuis les lanceurs.** Le double-tap sur le plateau lâche une bille depuis chaque lanceur, pas à l'endroit touché.
- **30 billes simultanées au maximum** dans ce mode (fluidité sur iPad). Faire grandir la *valeur* des billes, pas leur nombre.
- **Revente = remboursement intégral** du dernier prix payé, donc aucun profit possible par achat-revente. Indispensable pour qu'on ose expérimenter.

## 4. Économie : valeurs de départ

Prix d'un exemplaire = `C × g^n` (n = exemplaires possédés). Retirer une pièce rend `C × g^(n−1)`.
Le déblocage d'un type est un achat unique, et suit l'ordre du tableau (chaque type exige le précédent).

### 4.1 Pièces à valeur

| Type | Déblocage | Prix C | Croissance g | Valeur a |
|---|---:|---:|---:|---:|
| Tige | offert | 8 | 1,15 | +1 |
| Virage | 20 | 8 | 1,15 | +2 |
| Escalier | 100 | 40 | 1,15 | +3 |
| Cloche | 900 | 360 | 1,15 | +5 |
| Demi-lune | 3 500 | 1 400 | 1,15 | +8 |
| Aiguillage | 15 000 | 6 000 | 1,15 | +13 |
| Trampoline | 55 000 | 22 000 | 1,15 | +21 |
| Bascule | 140 000 | 56 000 | 1,15 | +34 |
| Convoyeur | 280 000 | 112 000 | 1,15 | +55 |
| Roue | 750 000 | 300 000 | 1,15 | +89 |
| Booster | 2 500 000 | 1 000 000 | 1,15 | +144 |
| **Hélice** | 13 000 000 | 5 200 000 | 2,2 | **×1,5** (max 4) |
| **Portail** (la paire) | 45 000 000 | 18 000 000 | 2,2 | **×2** (max 4 paires) |

Valeurs a = suite de Fibonacci (rapport ≈ 1,6 entre deux types). C ≈ 40 % du prix de déblocage.

### 4.2 Pièces neutres (disponibles dès le départ)

| Type | Prix | Croissance |
|---|---:|---:|
| Rail | 5 | 1,08 |
| Rail long | 8 | 1,08 |
| Entonnoir | 25 | 1,15 |

### 4.3 Améliorations

| Amélioration | Effet | Prix | Max |
|---|---|---|---|
| **Distributeur** | niv 1 : 1 bille / 3 s par lanceur ; puis intervalle ×0,85 par niveau | 40 × 3,2^niv | 10 |
| **Lanceur supplémentaire** (après le distributeur) | +1 lanceur à poser | 600 / 6 000 / 60 000 | 4 lanceurs |
| **Bille de valeur** | B +1 | 25 × 2,3^(B−1) | — |
| **Panier** | ×1,5 sur l'encaissement | 8 000 × 15^niv | 5 |
| **Bille dorée** (après la trampoline) | +3 % de chance par niveau, la bille vaut ×10 | 110 000 × 2,6^niv | 8 (24 %) |
| **Niveau de pièce** (par type) | ×1,5 sur la valeur de ce type | max(40, déblocage) × 12 × 5^niv | 3 |
| **Agrandissement 1** | aire de jeu 900 × 535 (cf. § 4.5) | 8 000 | — |
| **Agrandissement 2** | aire de jeu 1100 × 654 | 150 000 | — |
| **Agrandissement 3** | aire de jeu 1280 × 760 (taille du mode créatif) | 2 000 000 | — |

**Niveaux de pièce visibles** : bronze → argent → or (teinte de la pièce ou de ses supports). Chaque amélioration doit se *voir* sur le plateau.

### 4.4 Départ

- Aire de jeu de départ : **720 × 428** (le monde du jeu est plus petit, donc tout s'affiche en grand).
- Posés et gratuits : 1 lanceur (en haut à gauche), 3 rails, 1 panier (déplaçable, pas supprimable).
- **30 points** au départ, pour un premier achat immédiat.

### 4.5 Agrandissements (effet de dézoom)

- L'aire de jeu **grandit de tous les côtés à la fois**. Les pièces et les billes gardent leur taille dans le monde : à l'écran, tout rapetisse, comme si la caméra reculait. Le joueur a plus de place pour construire.
- Quatre tailles, toutes au même format que le plateau actuel (rapport ≈ 1,68) : **720 × 428 → 900 × 535 → 1100 × 654 → 1280 × 760**.
- Au moment de l'achat : décaler toutes les pièces et toutes les billes de (ΔL/2, ΔH/2) pour qu'elles restent centrées, puis **animer le dézoom** sur environ 1 s (interpolation de l'échelle d'affichage, départ rapide puis ralenti) avec un son. C'est un moment fort : il doit se voir et s'entendre.
- La plus grande taille est celle du mode créatif : les pièces ne deviennent jamais plus petites à l'écran qu'aujourd'hui, donc elles restent faciles à attraper au doigt.
- Pas de zone verrouillée : on construit partout dans l'aire de jeu actuelle.

## 5. Rythme visé (résultat de la simulation)

| Profil simulé | Fin de la boîte | Achats | Intervalle médian | 90 % des achats en moins de |
|---|---:|---:|---:|---:|
| Joueur efficace | **1 h 55** | ≈ 135 | 16 s | 2 min 30 |
| Élève moyen | **3 h 15** | ≈ 135 | 24 s | 4 min 15 |
| Élève qui galère | **4 h 35** | ≈ 135 | 36 s | 6 min |

Jalons du joueur efficace : distributeur 4 min · virage 5 min · 2ᵉ lanceur 7 min · cloche 16 min · agrandissement 1 16 min · trampoline 26 min · bascule 31 min · convoyeur 43 min · agrandissement 2 59 min · roue 62 min · booster 75 min · agrandissement 3 77 min · hélice 91 min · portail 117 min.

**Lecture** : les temps entre deux achats restent courts, et l'attente sert à construire. Les trous les plus longs entre deux nouveaux types sont en fin de partie (jusqu'à environ 25 min entre l'hélice et le portail), mais on achète des niveaux et des exemplaires entre-temps. Pour l'élève qui galère, certaines attentes dépassent 6 min : à surveiller en classe.

Le simulateur (`tools/econ-sim.py`, Python sans dépendance) permet de refaire ces calculs après un changement de valeur.

## 6. Interface

### 6.1 Écran titre (au lancement)

- Le nom du jeu, et **deux gros boutons** faciles à toucher :
  - **🎨 Mode créatif** · « Construis librement, toutes les pièces sont là. »
  - **⭐ Mode incrémental** · « Gagne des points, débloque des pièces, agrandis ta machine. » S'il existe une partie : **Continuer** (avec les points et le temps de jeu) et **Nouvelle partie** (avec confirmation, car elle efface la progression).
- **En fond, le parcours démo tourne au ralenti**, flouté ou assombri. Ça donne tout de suite envie de jouer, et le moteur existe déjà.
- Le premier toucher sur l'écran titre déverrouille le son sur iOS (`SFX.ensure()`), ce qui règle aussi ce problème.
- Pour un enfant qui ne lit pas encore, les icônes et les couleurs des deux boutons doivent suffire à les distinguer.
- **Bouton 🏠** dans la barre du haut, dans les deux modes : sauvegarder, puis revenir à l'écran titre.

### 6.2 Pendant la partie

- « Bac à sable » devient **« Mode créatif »** partout dans l'interface. Ce mode ne change pas.
- **Deux sauvegardes séparées** : le mode créatif garde `marblerun.course.v1`. L'incrémental utilise `marblerun.incr.v1` (disposition, points, améliorations, niveaux, taille de l'aire de jeu, statistiques). Sauvegarde automatique, comme aujourd'hui.
- **Compteur** à la place du score : `⭐ 12 450` et `📈 1 230 / min` (moyenne glissante sur 60 s). Grands nombres abrégés : 12,4 k · 3,6 M · 1,2 G.
- **Palette** : le prix sur chaque carte ; carte grisée si on ne peut pas la payer ; 🔒 + prix de déblocage si le type est verrouillé (un toucher sur la carte verrouillée propose de la débloquer). Glisser une carte = acheter et poser.
- **Bouton 🛒 Améliorations** : un panneau avec les améliorations du § 4.3, coût, effet et niveau actuel.
- **Valeur affichée sur chaque bille** (petit chiffre au-dessus) et « +N » au panier, qui existe déjà. Bille dorée : couleur or, pas sa couleur unique.
- **Fin de la boîte** : déblocage du portail → écran « Boîte terminée ! » avec le temps de jeu, la meilleure bille et le meilleur rendement. On peut continuer à jouer.

## 7. Notes d'implémentation (pour Claude Code)

- **Toutes les valeurs dans un seul objet `ECO`**, dans un nouveau fichier `js/incremental.js`, pour pouvoir rééquilibrer sans toucher à la logique.
- **Le prérequis technique principal : savoir quelles pièces une bille a touchées.** Ajouter `m.touched = new Set()` à la bille et y inscrire `el.id` dans la boucle de collision de `substep` (segments et cercles), ainsi que dans `checkBells` et `checkPortals`. Calculer la valeur au panier (`checkScoring`), ou l'accumuler en route pour l'afficher.
- `game.mode = 'creatif' | 'incremental'` : en mode créatif, aucune règle de ce document ne s'applique.
- **Taille du monde variable** : `WORLD_W` / `WORLD_H` sont aujourd'hui des constantes utilisées dans `game.js` et `ui.js` (mise à l'échelle, bornes du glisser, sortie des billes). Elles deviennent `game.worldW` / `game.worldH`, et `resize()` recalcule l'échelle d'affichage. L'animation du dézoom interpole cette échelle.
- **Écran titre** : une couche HTML par-dessus le canvas, et le moteur fait tourner le parcours démo derrière.
- Le pas physique fixe n'est **pas** nécessaire pour ce mode : on raisonne sur des moyennes.
- Tests Playwright à ajouter : lancer le mode, lâcher des billes, vérifier que les points montent ; acheter le distributeur ; vérifier qu'une bille attrapée rapporte 0 ; vérifier que vendre rembourse exactement ; vérifier que les deux sauvegardes restent indépendantes ; vérifier qu'un agrandissement garde les pièces à la même place l'une par rapport à l'autre ; écran titre → chaque mode → 🏠 → écran titre.

## 8. Ce que la simulation a appris (à ne pas défaire)

1. **Le distributeur doit être bon marché et arriver tôt** (environ 40 points). Sinon cliquer reste la meilleure stratégie, et personne n'automatise.
2. **Sans bonus de variété, le jeu se bloque** : des pièces anciennes bien améliorées valent plus qu'une pièce neuve, et le joueur ne débloque plus rien. Le +15 % par type distinct corrige ça.
3. **Les améliorations de type doivent rester à ×1,5 par niveau** (pas ×2), pour la même raison.
4. **L'équilibre est très sensible** : selon le prix des déblocages, une partie dure 30 minutes ou bloque pendant des heures. Ne modifier qu'une valeur à la fois.
5. **Les agrandissements valent mieux que des zones à débloquer** : la simulation donne des attentes un peu plus courtes, et tout s'affiche en grand au début de la partie, ce qui est plus lisible.
6. **Limite du modèle** : la place sur le plateau est modélisée grossièrement (10 pièces à valeur au départ, puis +6, +7 et +9 par agrandissement, à peu près comme la surface), et le comportement du joueur est simplifié. Les vrais tests en classe priment sur ces chiffres.

## 9. Hors périmètre v1

Prestige (« nouvelle boîte »), gains hors ligne, succès et objectifs, classement de classe, types de billes à comportement physique différent.
