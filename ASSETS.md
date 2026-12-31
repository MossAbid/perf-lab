# Assets — Salle

Inventaire des ressources de la Salle (`#/salle`) et de leurs licences. Tout nouvel asset embarqué s'ajoute ici.

| Ressource | Emplacement | Provenance | Licence |
|---|---|---|---|
| three.js 0.186.1 (cœur et module) | `salle/vendor/three.core.min.js`, `salle/vendor/three.module.min.js` | paquet npm `three@0.186.1`, minifié avec esbuild, imports réécrits en relatif | MIT — `salle/vendor/LICENSE-three.txt` |
| `RoomEnvironment` | `salle/vendor/RoomEnvironment.js` | `three/examples/jsm/environments/` (même version) | MIT (three.js) |
| `BufferGeometryUtils` | `salle/vendor/BufferGeometryUtils.js` | `three/examples/jsm/utils/` (même version) | MIT (three.js) |
| Personnage stylisé (écran test, 20/11) : corps homme et femme, coupes, barbe, sourcils, yeux | `salle/hero/m.{json,bin}`, `salle/hero/f.{json,bin}` | Quaternius, « Universal Base Characters » version Standard (https://quaternius.itch.io/universal-base-characters), `Superhero_Male_FullBody`, `Superhero_Female_FullBody`, `Hair_SimpleParted`, `Hair_Buzzed`, `Hair_BuzzedFemale`, `Hair_Buns`, `Hair_Long`, `Hair_Beard` ; converti par `tools/athlete-build/hero.mjs` (tenue et chaussures construites par le convertisseur) | CC0 1.0 (`License_Standard.txt` du pack) |
| Peau, mèches, yeux du personnage stylisé | `salle/hero/skin-m.jpg`, `skin-f.jpg`, `hair1.webp`, `hair2.webp`, `eye.webp` | même pack : `T_Superhero_Male_Ligh`, `T_Superhero_Female_Light_BaseColor`, `T_Hair_1/2_BaseColor` (passées en niveaux de gris), `T_Eye_Brown` | CC0 1.0 |
| Athlète réaliste (rejeté le 16/11, plus chargé par la Salle) : corps, poids de peau, variantes de l'éditeur | `salle/body/athlete.bin`, `salle/body/athlete.json` | MakeHuman : maillage de base `hm08`, cibles et squelette du dépôt `github.com/makehumancommunity/makehuman` ; converti par `tools/athlete-build/build.mjs` | CC0 1.0 |
| Peau | `salle/body/skin.jpg` | MakeHuman 1.2.0, `skins/textures/young_lightskinned_male_diffuse.png` | CC0 1.0 |
| Tee et short (maillage dans `athlete.bin`, cartes de plis) | `salle/body/suit_n.jpg`, `salle/body/suit_ao.jpg` | MakeHuman 1.2.0, `clothes/male_casualsuit06` (le jean est coupé en short) | CC0 1.0 |
| Chaussures et chaussettes | `salle/body/shoes.jpg` | MakeHuman 1.2.0, `clothes/shoes05` | CC0 1.0 |
| Cheveux (court, dégradé, queue-de-cheval) | `salle/body/hair-court.webp`, `hair-degrade.webp`, `hair-chignon.webp` | MakeHuman 1.2.0, `hair/short04`, `hair/short01`, `hair/ponytail01`, passés en niveaux de gris | CC0 1.0 |
| Sourcils, cils, yeux | `salle/body/brows.webp`, `lashes.webp`, `eye.webp` | MakeHuman 1.2.0, `eyebrows/eyebrow001`, `eyelashes/eyelashes01`, `eyes/low-poly` + `brown_eye.png` | CC0 1.0 |
| Athlète de repli (maillage skinné, squelette) | `salle/athlete.js` | généré en code, aucun modèle externe | œuvre originale du dépôt |
| Pièce et équipement (rig, rack, banc, haltères, kettlebells, rameur, assault bike, wall balls, anneaux, seau de craie, arbres à disques, tableau, horloge) | `salle/room.js`, `salle/gear.js` | modélisés en code | œuvre originale du dépôt |
| Cartes PBR (bois, caoutchouc, béton, acier, peinture, parpaings) | `salle/textures.js` | générées en canvas à l'exécution, aucun fichier image | œuvre originale du dépôt |
| Sons (disques, craie, clic, ambiance) | `salle/audio.js` | synthétisés en Web Audio, aucun fichier son | œuvre originale du dépôt |
| Police de l'interface et des textures (disques, tableau) | `fonts/` | Zen Kaku Gothic New, déjà utilisée par l'app | SIL Open Font License 1.1 |
| Police gothique des imprimés du vestiaire | `fonts/grenze-gotisch-700-latin.woff2` | Grenze Gotisch 700 (Renata Polastri, Omnibus-Type), sous-ensemble latin de Google Fonts | SIL Open Font License 1.1 |
| Imprimés et vignettes du vestiaire (gravure du bol, gothique, camouflage, rayures, numéro) | `salle/prints.js`, `salle/flat.js` | dessinés en canvas à l'exécution | œuvre originale du dépôt |

Les assets MakeHuman viennent de la version officielle 1.2.0 (`makehuman-community-1.2.0-macos.zip`, décembre 2020) et du dépôt GitHub : chaque fichier source porte la mention « This asset was explicitly released as CC0 in september 2020 ». Les copies de l'ancien miroir `assets/1.2/base` portent encore un en-tête AGPLv3 de 2016 : ne pas s'en servir. Barbe, crâne rasé, ceinture et genouillères sont des coques tirées de ce même maillage par le convertisseur ; le bandeau est construit en code. Aucun fichier son externe.

Poids total de la Salle : environ 2 Mo (dont personnage stylisé homme + femme 1 Mo et three.js 0,8 Mo brut), sous le budget de 5 Mo du brief. Le corps MakeHuman (`salle/body/`, 2,3 Mo) reste dans le dépôt mais n'est plus téléchargé.

Le prototype de référence `ref/perf-lab-3d-reference.html` (three.js r128 chargé en UMD) n'est pas servi par l'app : il sert seulement de référence fonctionnelle.

## Images de la Mobilité (`img/mob/`)
- 16 cartes : images générées par IA, fournies par Moss le 24/12/2026 (personnes fictives), converties en `.webp`.
- 33 positions (`img/mob/positions/`) : rendues par `node tools/mob-render.mjs` à partir de l'athlète de la Salle (Quaternius « Universal Base Characters », CC0) et d'un décor généré en code. Aucun logo.

Pour remplacer une image : déposer un fichier du même nom dans `img/mob/` (la correspondance est dans `mob-img.js`). Noter ici l'origine et la licence de toute image venue d'ailleurs.
| Salle en image : pièce de jour et de nuit, calques du matériel et des charges | `img/salle/v1/*.webp` | modélisée et rendue en code (`tools/salle-image/`, Blender Cycles), aucun modèle ni texture externe | œuvre originale du dépôt |
| Aperçus et vidéos des mouvements | non embarqués : chargés depuis `i.ytimg.com` et `www.youtube-nocookie.com` | vidéos YouTube de tiers (adresse dans le cycle), lues dans le lecteur officiel | restent la propriété de leurs auteurs ; conditions d'utilisation de YouTube |
