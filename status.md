# Status — Perf Lab salle 3D
Date : 13/11/2026
Branche : feature/salle-3d (non poussée, `main` inchangé)

## Fait
- **Intégration** : mode « Salle » (`#/salle`) accessible depuis une carte de l'accueil. Les écrans existants sont inchangés. three.js et la scène se chargent à l'ouverture de la Salle seulement : l'app reste utilisable pendant le chargement.
- **Salle** : murs en parpaings, plateau en lames de bois, sol caoutchouc, fenêtre avec faisceau de lumière naturelle et poussière de craie, `RoomEnvironment` + PMREM, lumière principale à ombres + appoint. Équipement (12 en plus du plateau et du rig) : rack à squat avec J-hooks, banc, rangée d'haltères, kettlebells, rameur, assault bike, wall balls, anneaux suspendus au rig, seau de craie, 2 arbres à disques, tableau blanc, horloge. Matériaux PBR (couleur, normales, rugosité) générés en canvas.
- **Tableau blanc** : texture canvas rendue à partir de la séance réelle du jour (exercices, séries, charges ajustées, état de chaque exercice, score de récupération).
- **Athlète** : humanoïde à maillage skinné généré en code, tenue sobre (tee, short, chaussures d'haltérophilie), sans visage. Doigts refermés sur la barre, tête et regard qui suivent le mouvement, respiration et micro-ajustements au repos, ombres de contact sous les pieds.
- **Mouvements** : les 11 du prototype (snatch balance, overhead squat, pause front squat, tirage snatch, développé militaire, rowing, curl, tractions, toes to bar, hollow hold, planche lestée) + back squat, suspension, repli `idle` pour un exercice sans mouvement 3D. Correspondance exercice → mouvement par le nom de l'exercice, puis la clé `anim`, sinon `idle`.
- **Barre** : disques aux couleurs IWF avec le poids sur chaque face, chargement à ressort, flexion amortie pilotée par l'accélération verticale.
- **Thermostat** : agit en direct sur la température et l'intensité de la lumière, les disques sur la barre (100 / 90 / 80 %), les séries, la cible RPE et le tempo. Interrupteur « Garder la séance prévue ».
- **Séance** : validation des séries (craie, son de disques), RPE ressenti, repos animé entre les séries, fin de séance enregistrée dans l'historique.
- **Bol kintsugi** : 25 segments sur 5 semaines, alimenté par l'historique réel (journal des bibliothèques, séances de la Programmation, séances de la Salle). Fissure noire si la séance est manquée, réparation dorée animée si elle est rattrapée, terre crue pour une séance à venir.
- **Le reste** : intro 2D → 3D, sons Web Audio (ambiance de salle coupée par défaut, sur le bouton son), thème clair / sombre, qualité adaptative (élevé / moyen / léger, descend seule si les i/s chutent), `prefers-reduced-motion` (intro sautée, caméra sans dérive), caméra au clavier (flèches, plus / moins, zéro).
- **Données** : score du jour et historique de la Salle dans un blob `salle` par profil, ajouté à l'export / import et à la fusion des sauvegardes. Synchronisé dans la table `state` (clé `salle`) avec le compte de la Programmation pour le profil Moss. Aucun changement de `schema.sql`, `mergeDefaults()` intact.
- **Hors ligne** : cache `perflab-v28`, tous les fichiers de la Salle dans `SHELL`.
- **Tests** :
  - `tests/salle-kin.test.mjs` 13/13 : ce qu'un œil d'haltérophile vérifierait (mains sur la barre, pas d'interpénétration barre / tête / cuisses / tibias, barre au-dessus du milieu du pied, centre de masse dans la base d'appui, timing hanches / genoux, talons, genoux dans l'axe, bras verrouillés) ;
  - `tests/salle-data.test.js` 14/14 ;
  - `tests/e2e-salle.html` 38/38 en 390 × 844 et 1280 × 800, dont « aucune erreur console » ;
  - non-régression : les 6 suites existantes vertes, `tests/e2e.html` ALL-PASS.

## Choix techniques et justification (athlète, three.js, build ou non)
- **Athlète généré en code plutôt que glTF** : aucune licence à vérifier, quelques Ko au lieu de plusieurs Mo. Proportions calées sur ma propre cinématique (`salle/kin.js`, logique pure testée en Node), ce qui garantit les mains sur la barre et l'absence d'interpénétration. Un modèle externe aurait demandé un recalage os par os, sans garantie. Squelette à plat + os d'appoint à mi-rotation (avant-bras, épaules) pour des déformations lisses.
- **Segments des bras** : 0,31 + 0,28 m (prototype : 0,29 + 0,33) et prise de snatch à 0,57 m. Sinon les coudes sont pliés au départ du tirage et le rack avant est faux.
- **three.js 0.186.1 embarqué** dans `salle/vendor/`, version exacte, minifié avec esbuild, imports réécrits en relatif. Aucune dépendance à un CDN au moment de l'utilisation, la Salle marche hors ligne dès sa première ouverture.
- **Pas de build** : le dépôt reste déployable tel quel sur GitHub Pages. La Salle est un module ES chargé par `import()`.
- **Ni SSAO ni reflet planaire** : trop coûteux sur mobile. À la place, ombres de contact peintes et vernis sur le bois pour les réflexions légères.
- **Écarts au brief** :
  - cache v27 → v28 (le dépôt n'était pas en v2) ;
  - polices Zen Kaku Gothic New, la DA actuelle de l'app (Anton / JetBrains Mono ne sont plus utilisées) ;
  - les bibliothèques restant en LOCAL par choix d'architecture, la Salle de Souad reste locale, comme ses bibliothèques. Supabase fait foi pour le profil Moss.

## Licences des assets
Voir `ASSETS.md` : three.js et ses deux modules sous licence MIT, police sous OFL 1.1, tout le reste (athlète, pièce, équipement, textures, sons) est généré en code, sans fichier externe.

## Mesures (i/s mobile simulé, poids des assets, temps de chargement)
Chrome headless sur Mac M1, `tools/salle-perf.html` :

| | Téléphone simulé (densité 3) | Desktop 1440 × 813 |
|---|---|---|
| i/s élevé / moyen / léger | 60 / 60 / 60 | 60 / 60 / 60 |
| Pire image | 17 à 21 ms | 18 à 22 ms |
| Appels de dessin (élevé → léger) | 193 → 69 | 231 → 88 |
| Triangles (élevé → léger) | 210 000 → 53 000 | 258 000 → 74 000 |
| Construction de la scène | ~0,8 s | ~0,5 s |

- 60 i/s est le plafond de Chrome headless, pas une marge mesurée. La largeur ne descend pas sous 500 px en headless.
- Poids de la Salle : 969 Ko brut, 262 Ko gzip (dont three.js 196 Ko). Coque existante : 75 Ko gzip.
- Chargement en 4G : non mesuré. En théorie, ~340 Ko gzip au total à 1,5 Mo/s font moins de 1 s de transfert, plus ~1 à 2 s de construction sur iPhone. Estimation, pas une mesure.

## Non fait / limites connues
- Aucun test réel sur iPhone : i/s, temps de chargement et rendu Safari non vérifiés.
- Sync Supabase de la Salle et mise à jour du service worker sur une installation existante : écrites et testées unitairement, jamais exécutées en vrai.
- Rack avant : coudes encore un peu bas (limite géométrique des proportions). Épaules du tee un peu carrées au repos.
- Pas d'occlusion ambiante (SSAO) ni de reflet planaire du sol.
- La Salle illustre la séance de la Programmation mais ne la coche pas : elle se coche toujours dans « Ta semaine ».

## À tester sur iPhone
- Ouverture de la Salle depuis l'icône installée : temps de chargement, fluidité, niveau de rendu choisi automatiquement (bouton « Rendu »).
- Thermostat au doigt, validation de séries, fin de séance puis bol.
- Son (premier toucher nécessaire sur iOS), ambiance de salle.
- Thème clair / sombre, mode avion après une première ouverture (hors ligne).
- Profil Moss connecté : score et séance présents dans `state` clé `salle` après une séance.
- Mise à jour depuis la v27 installée : la nouvelle coque arrive sans réinstaller.

## Révision après le premier test iPhone (13/11)
Constat de Moss : très propre, mais inadapté pour suivre sa séance par rapport à « Ta semaine ». Le diagnostic a confirmé :
- **erreur de données** : la Salle résumait le bloc de force en « 6 × 3 à 95 kg » au lieu de l'échelle écrite (1 × 5 à 72,5, 1 × 3 à 85, 4 × 3 à 95) ;
- **règle de la Programmation enfreinte** : le thermostat baissait les charges de la Programmation (−10 / −20 %) ;
- **double saisie** : « Terminer la séance » ne cochait rien dans « Ta semaine ».

Choix validés par Moss : « Ta semaine » pilote, la récupération reste une information avec une suggestion, tout dans la même passe. Livré :
- bouton « Suivre en 3D » sur chaque bloc de force de la séance → mode bloc (`#/salle/b/<séance>/<bloc>`) : séries exactes une à une, charge de la série en cours sur la barre, repos du bloc en compte à rebours, annulation, reprise après interruption ; la dernière série coche le bloc dans le journal du cycle, et rien n'est noté ailleurs ;
- récupération du jour saisie en tête de « Ta semaine », jamais appliquée aux charges de la Programmation ;
- anneau de régularité (5 semaines) en bas de « Ta semaine », qui ouvre le bol 3D (`#/salle/bol`) ;
- vitrine `#/salle` : séance du jour à regarder et exemples, plus rien à cocher ; les programmes des bibliothèques n'y figurent plus ;
- cache v29. Tests : `salle-data` 18/18, `e2e-salle` 53/53 (téléphone et desktop), non-régression verte.

Pas encore fait : un lien « Suivre en 3D » pour les exercices des bibliothèques (ils se suivent dans leur propre écran, avec le RPE).

## Retours du test iPhone (15/11)
- La séance se suit sur l'écran classique : la Salle redevient une **démo du mouvement** (« Voir en 3D » sur chaque bloc de force et sur les fiches animées), à la charge écrite, avec les autres charges de l'échelle au choix. Plus aucune coche dans la Salle.
- Ouverture plus douce : la caméra est déjà cadrée sur l'athlète, sans travelling ni panneau qui le cache.
- Noms des mouvements en anglais, français entre parenthèses (contenu du cycle via `content/names-en.js`, exemples de la Salle). Le cycle est à réimporter. Les bibliothèques ne sont pas touchées.
- Troisième thème **Sable** (beige / brun), entre le clair et le sombre, contrastes vérifiés ; choix en trois pastilles sur l'accueil.
- Type de bloc à la verticale un peu plus grand (14 px).
- Coche d'un bloc : plus de trait horizontal, le filet vertical se remplit d'or au fil du geste.
- Puis, à la demande de Moss : plus aucune consigne de la Programmation dans la Salle (ni charges, ni séries, ni tableau du jour) ; le nom du mouvement seulement.
- Cache v31.

## Éditeur « Ton athlète » (niveau 1, 15/11)
Demande de Moss : le mannequin faisait « ridicule ». Niveau 1 retenu (personnaliser le corps généré en code, pas de modèle externe) : carrure, musculature, tour de taille (largeurs seulement, la taille et les segments ne bougent pas), teint (6), coupe (court, dégradé, rasé, chignon), couleur de cheveux (5), barbe (sans, courte, pleine), nez et arcades au lieu de la tête lisse, couleurs de tee, short et chaussures (8), bandeau, ceinture, genouillères. Bassin du short corrigé (il dessinait un « slip » de face). Un athlète par profil dans le blob `salle`. Tests : salle-data 20, e2e-salle 57. Écran à valider sur iPhone avant d'aller plus loin.

## Athlète réaliste (niveau 2, 16/11)
Demande de Moss : un corps plus réaliste, avec le créateur de personnage de Monster Hunter Outlanders comme niveau de référence.
- Corps humain MakeHuman (CC0) à la place de l'athlète généré en code : peau texturée, visage, yeux, sourcils, cils, tee, short, chaussures. `tools/athlete-build/` le convertit une fois pour toutes dans la pose de liaison et sur les os de `kin.js` : la cinématique, les 14 mouvements et leurs tests n'ont pas changé.
- Éditeur rebranché : carrure, musculature et tour de taille (cibles MakeHuman exportées en écarts de sommets, longueurs de segments intactes), trois coupes + crâne rasé, deux barbes, couleur des cheveux, teint, couleurs de tenue, bandeau, ceinture, genouillères. « Chignon » devient « Queue-de-cheval » (la clé enregistrée ne change pas).
- L'athlète généré en code reste le repli si `salle/body/` ne se charge pas.
- Poids : `salle/body/` 2,4 Mo. Mesures headless (densité 3), niveau élevé 45 i/s (60 avant), moyen 58, léger 58 ; à juger sur iPhone.
- Défauts connus : bord des cheveux net (découpe alpha), ourlet du short irrégulier, pouce non enroulé sur la barre, bras étirés de 22 % pour coller aux longueurs de `kin.js`, crâne rasé un peu inégal.
- Cache v36.

## Écran test du personnage stylisé (brief DA, 20/11)
Le corps MakeHuman est rejeté (« grinçant », personnalisation réduite à des couleurs, tee déchiré sous l'aisselle). Brief DA validé par Moss dans Claude Docs : personnage stylisé semi-réaliste, inventé, homme et femme dès le départ, sources gratuites seulement, récompenses et trophées plus tard.
- Source : pack « Universal Base Characters » de Quaternius (CC0), gabarits « Superhero » homme et femme. VRoid écarté : les seuls modèles CC0 sont des visages animé, hors brief.
- `tools/athlete-build/hero.mjs` convertit sur les os de `kin.js` comme pour MakeHuman ; la tenue (tee à liserés, brassière, short à ceinture contrastée, chaussettes) est taillée dans le maillage du corps : mêmes sommets, mêmes poids, elle ne se déchire pas et ne laisse pas passer la peau bras levés (vérifié en développé et en traction). Chaussures construites par le convertisseur.
- Deux rendus à départager sur iPhone : « Cel-shading » (aplats trois tons + liseré) et « Peint » (matières mates, sans liseré).
- Éditeur : Corps = personnage (homme / femme), rendu, aperçu (repos, squat, développé, traction) ; Visage = teint, coupe (homme : court, rasé ; femme : chignons, mi-longs, rasé), couleur, barbe (homme) ; Tenue = haut, short, chaussures et liserés. Curseurs de carrure et accessoires mis de côté pour cet écran.
- Poids : `salle/hero/` 1 Mo (contre 2,4 Mo). Mesures headless (densité 3) : 60 i/s dans les trois niveaux.
- Cache v37, `SALLE_V` 37.

## Prochaine action proposée
Moss juge l'écran test sur iPhone (copie Vercel) : style, allure, rendu préféré, tenue bras levés, fluidité. Si validé : catalogue de pièces, patchs, sac, puis système de récompenses. Merge sur `main` seulement avec son feu vert.
