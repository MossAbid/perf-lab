# Assets — Salle 3D

Inventaire des ressources de la Salle (`#/salle`) et de leurs licences. Tout nouvel asset embarqué s'ajoute ici.

| Ressource | Emplacement | Provenance | Licence |
|---|---|---|---|
| three.js 0.186.1 (cœur et module) | `salle/vendor/three.core.min.js`, `salle/vendor/three.module.min.js` | paquet npm `three@0.186.1`, minifié avec esbuild, imports réécrits en relatif | MIT — `salle/vendor/LICENSE-three.txt` |
| `RoomEnvironment` | `salle/vendor/RoomEnvironment.js` | `three/examples/jsm/environments/` (même version) | MIT (three.js) |
| `BufferGeometryUtils` | `salle/vendor/BufferGeometryUtils.js` | `three/examples/jsm/utils/` (même version) | MIT (three.js) |
| Athlète (maillage skinné, squelette) | `salle/athlete.js` | généré en code, aucun modèle externe | œuvre originale du dépôt |
| Pièce et équipement (rig, rack, banc, haltères, kettlebells, rameur, assault bike, wall balls, anneaux, seau de craie, arbres à disques, tableau, horloge) | `salle/room.js`, `salle/gear.js` | modélisés en code | œuvre originale du dépôt |
| Cartes PBR (bois, caoutchouc, béton, acier, peinture, parpaings) | `salle/textures.js` | générées en canvas à l'exécution, aucun fichier image | œuvre originale du dépôt |
| Sons (disques, craie, clic, ambiance) | `salle/audio.js` | synthétisés en Web Audio, aucun fichier son | œuvre originale du dépôt |
| Police de l'interface et des textures (disques, tableau) | `fonts/` | Zen Kaku Gothic New, déjà utilisée par l'app | SIL Open Font License 1.1 |

Aucun modèle glTF, image ou fichier son externe. Poids total de la Salle : 969 Ko brut, 262 Ko compressés gzip (dont three.js 196 Ko), sous le budget de 5 Mo du brief.

Le prototype de référence `ref/perf-lab-3d-reference.html` (three.js r128 chargé en UMD) n'est pas servi par l'app : il sert seulement de référence fonctionnelle.
