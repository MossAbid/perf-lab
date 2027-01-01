# CLAUDE.md — Perf Lab

## Projet
PWA de suivi d'entraînement hébergée sur GitHub Pages : https://mossabid.github.io/perf-lab/
Deux parties :
- **Bibliothèques** (Upper, Core, Lower, Hyrox, Pull-Up Lab, Pré Haltéro) : deux profils, Moss et Souad, progression par RPE.
- **Programmation** (profil Moss) : la programmation CrossFit sur mesure qui remplace WYS60 — cycles de 9 semaines, 4 séances par semaine en file ordonnée, charges calculées sur les max.
- **Salle** (en image, depuis le 31/12) : `#/salle` = une image de la pièce calculée d'avance (Blender), préparée pour la séance du jour de la Programmation : matériel de la séance posé en calques, barre à la charge de la série de travail (vrais max), tableau, un point par poste ; `#/salle/s/<séance>` = la même pour une séance donnée, `…/p/<poste>` = vue rapprochée et feuille du poste (charge, jauge face au max, vidéo YouTube, lien vers la séance). Séance faite aujourd'hui : la pièce passe à la nuit, rangée, avec la mobilité d'après séance. On n'y coche rien. Pas d'athlète 3D (abandonné par Moss le 31/12).
- **Vidéos** : le champ `video` d'un mouvement, s'il est sur YouTube, s'affiche en aperçu dans la séance, la fiche et la Salle ; au toucher, le lecteur officiel (`youtube-nocookie.com`) se charge sur place, un seul à la fois. Règles YouTube à garder : lecteur de 200 × 200 px au moins, rien devant, `referrerpolicy="strict-origin-when-cross-origin"`. Une vidéo hors YouTube reste un lien.
- **Ancienne Salle 3D** (gardée derrière `#/salle/3d`, lien discret dans la Salle) : *Ta semaine* reste le seul journal. `#/salle/3d` = vitrine (séance du jour à regarder, exemples, thermostat, bol kintsugi), on n'y coche rien ; `#/salle/b/<séance>/<bloc>` = démo du mouvement d'un bloc de force sans aucune consigne de la Programmation (ni séries, ni charges, ni tableau du jour ; la barre est juste chargée à la série de travail), ouverte par « Voir en 3D » dans la séance, et `#/salle/f/<mouvement>` depuis une fiche ; la Salle ne coche rien (choix de Moss, 15/11 : on suit la séance sur l'écran classique, la 3D est la démo et l'élément différenciant) ; `#/salle/bol` ouvre le bol ; `#/salle/avatar` = éditeur « Ton athlète » (corps : carrure, musculature, taille — largeurs seulement, jamais les longueurs de segments ; visage : teint, coupe, cheveux, barbe ; tenue : couleurs, bandeau, ceinture, genouillères), look par profil dans le blob `salle` (`avatar`, `PLSalle.normLook` / `setAvatar`, le plus récent gagne à la fusion). Le score de récupération Athlytic se saisit dans *Ta semaine* (ou la Salle) : il ne change jamais les charges de la Programmation, il affiche une suggestion (`PLSalle.cfTip`).

## Architecture (verrouillée, ne pas remettre en question sans discussion explicite)
- Schéma JSON à deux profils (Moss / Souad), chaque profil porte ses propres séances, charges, historique.
- **Bibliothèques** : logique de progression conditionnelle basée sur le RPE (Rate of Perceived Exertion) :
  - RPE ≤ 6 → progression de charge/volume
  - RPE 7-8 → maintien
  - RPE ≥ 9 ou douleur signalée → régression
- **Programmation** : pas de RPE ni de ressenti. Charges = max × % arrondi au 2,5 kg ; la progression vient de la périodisation du cycle et des semaines de test qui mettent à jour les max.
- Migration silencieuse des anciens JSON (legacy) vers le schéma courant, sans intervention manuelle ni perte de données historiques.
- Offline-first : les bibliothèques restent en mode LOCAL ; **Supabase n'est activé que pour la Programmation** (clés `CYCLE_SUPABASE_*`). Activer `SUPABASE_URL` ferait du compte le seul profil et masquerait Souad.

## Fichiers clés
- `index.html` : coque, scripts dans l'ordre `config.js → programs.js → progression.js → cycle.js → (CDN Supabase) → backend.js → cyclestore.js → salle-data.js → … → salle-calques.js → salle-ui.js → cycle-ui.js → app.js` (`cycle-ui.js` avant `app.js` : `boot()` route dès le chargement)
- `app.js` : moteur — routeur, rendu des bibliothèques, écran d'ajout, timer ; délègue les routes `#/cf…` à `CycleUI` ; titres saisis en capitales affichés en casse normale (`dcase`) ; le champ `accent` des programmes reste dans les données mais n'est plus affiché (DA Sumi : un seul accent, l'or)
- `app.css` : design + animations (section `/* ===== Programmation ===== */`, classes `cf-`) ; DA « Sumi » : toutes les valeurs dans `:root` (couleurs, accents `--cf-accent`/`--lib-accent`, phases `--phase-*`, polices `--f-*`, graisses `--fw-*`, tailles `--fs-*`, espacements `--sp-*`/`--gutter`, arrondis `--r-*`) : pas de couleur, police, taille, espacement ni arrondi en dur (vérifié par `tests/tokens.test.js`) ; trois thèmes : sombre (`:root`), sable (`:root[data-theme="sand"]`, beige / brun, demandé le 15/11) et clair (`:root[data-theme="light"]`), chacun redéfinit chaque couleur (contrastes des trois vérifiés), choix par les pastilles en pied d'accueil, choix gardé dans `localStorage["perflab.theme"]` (réglage de l'appareil, hors des données des profils et de l'export) et posé avant le premier rendu par le script en tête d'`index.html` (ses couleurs = `--bg` clair et sable)
- `progression.js` : règle RPE, paliers, validation & migration du schéma (logique pure, testée en Node)
- `cycle.js` (`PLCycle`) : format `perflab-cycle-v1`, validation, max et charges, semaine/file/rattraper-passer, scores, coche par bloc, stats (logique pure, testée en Node)
- `cyclestore.js` (`CycleStore`) : données de la Programmation, LOCAL ou CLOUD (tables `cycles`/`cycle_athletes`, blob `state` clé `cycle`), cache offline (`perflab.cf.cycle` = cycle actif, `perflab.cf.past` = anciens cycles, que `getCycles()` réunit pour Ton mois), file d'une opération
- `cycle-ui.js` (`CycleUI`) : écrans Ta semaine, Ton mois, Ton programme, Tes stats, Séance, Fiches mouvement, Tes max, Importer un cycle, connexion
- `backend.js` : couche local/cloud des bibliothèques — profils, auth, sync, cache offline, file d'attente
- `salle-data.js` (`PLSalle`, `PLSalleStore`) : logique pure de la Salle — zones du thermostat (charges, séries, RPE, tempo : exemples seulement, un exercice `fixed` de la Programmation garde ses charges), séries exactes d'un bloc de force (`seriesFor`, `blockSource`, `cycleSource`), repos (`restSeconds`), exemples `DEMO`, correspondance exercice → mouvement 3D (nom, puis clé `anim`, sinon `idle`), bol, fusion ; blob `perflab.p.<pid>.salle` = `{ v, ready, sessions, perWeek }`, synchronisé dans `state` clé `salle` pour Moss seulement (compte de la Programmation), local pour Souad
- `salle-ui.js` (`SalleUI`) : la Salle en image (`route`, `leave`) et les vidéos YouTube (`videosHtml(cycle, ids, big)`, utilisée aussi par `cycle-ui.js`) ; la logique pure est dans `salle-data.js` (`roomSession`, `roomFor`, `ROOM`, `posteOf`, `barLoad`, `layerFile`, `project`, `videoId`) ; `salle-calques.js` (`window.SALLE_CALQUES`) = cadres des calques en % de l'image, écrit par `tools/salle-image/calques.py` ; `img/salle/v1/` = `jour.webp`, `nuit.webp`, un calque par matériel, `rack-<kg>.webp` et `sol-<kg>.webp` par charge de 20 à 200 kg (disques seuls, posés sur `rack-20` = barre nue ou `sol-40` = barre et premier disque)
- `salle/` : module ES chargé à la demande par `app.js` (`import()`), jamais au démarrage — `salle.js` (`mount(root, ctx)` → `{ ready, unmount, debug }`, boucle, caméra, interface), `kin.js` (cinématique pure : IK, `MOTIONS`, `clearances`, `comZ`, testée en Node), `athlete3.js` (personnage stylisé de l'écran test du brief DA, 20/11 : corps Quaternius CC0 de `salle/hero/`, homme `m` et femme `f`, `loadHero(sex)` puis `createAthlete(look)`, même squelette et même API que `athlete.js` ; rendu `cel` (MeshToonMaterial + liseré) ou `peint` ; tenue taillée dans le corps, donc mêmes poids que la peau), `athlete2.js` (athlète réaliste MakeHuman, rejeté le 16/11, plus importé par la Salle : corps MakeHuman CC0 de `salle/body/`, `loadBody()` puis `createAthlete(look)`, même squelette et même API que `athlete.js` ; curseurs de corps = écarts de sommets, coupes / barbe / ceinture / genouillères = parties optionnelles du fichier), `athlete.js` (humanoïde généré en code, repli si `salle/hero/` ne se charge pas), `room.js` (pièce, équipement, lumières, tableau blanc), `gear.js` (barre, disques, bol, particules), `textures.js` (cartes PBR en canvas), `audio.js` (Web Audio), `salle.css` (classes `sl-`) ; `salle/vendor/` : three.js 0.186.1 embarqué (minifié, imports relatifs, licence MIT) — ne pas le remplacer par un CDN
- `programs.js` : programmes par défaut (semés à la première utilisation), champ `assign` pour le routage par profil
- `config.js` : clés Supabase (vide = mode LOCAL), `SUPABASE_*` pour les bibliothèques, `CYCLE_SUPABASE_*` pour la Programmation
- `schema.sql` : schéma Postgres à coller dans Supabase
- `sw.js` : service worker, cache `perflab-vX` (bump manuel après modif de la coque)
- `tools/salle-image/` : rendu de la Salle en image, hors de l'app (Blender en module Python `bpy`, Cycles) : `salle.py <day|night> <dossier> <échelle %> <échantillons> <éléments…>` rend la base et chaque élément dans son cadre, avec et sans lui ; `calques.py <rendus> img/salle/v1 78 salle-calques.js` en tire les calques transparents. Changer la pièce = tout relancer (environ 1 h sur 4 cœurs) et changer `v1` pour ne pas mélanger les caches
- `tools/validate-cycle.js` : vérifie un fichier de cycle ; `tools/e2e-run.mjs` : lance une page de test dans Chrome headless en temps réel ; `tools/salle-*.html` : planches de capture et de mesure de la Salle (`salle-shot.html?ex=pfs&t=.4…`, `salle-perf.html`) ; `tools/athlete-build/` : `hero.mjs` + `hero-textures.sh` = convertisseur Quaternius → `salle/hero/` (sources hors dépôt dans `.hero/ubc/`) ; `build.mjs` = ancien convertisseur MakeHuman → `salle/body/` (`node tools/athlete-build/build.mjs` puis `tools/athlete-build/textures.sh` ; sources hors dépôt dans `.mh/`, ffmpeg et cwebp requis ; à relancer si `BODY` ou `REST` de `kin.js` changent) ; `tools/serve.py` : serveur local (test + e2e) ; `tools/icon.html` : source de l'icône « Le trait » (commande de rendu des PNG en tête du fichier)
- `manifest.webmanifest`, `icons/` : métadonnées PWA
- `fonts/` : Zen Kaku Gothic New hébergée avec l'app (graisses 300/400/500/700, woff2 latin + latin étendu de Google Fonts, licence OFL) ; déclarées en tête de `app.css`, pré-cachées dans `SHELL`
- `tests/progression.test.js`, `tests/backend.test.js`, `tests/cycle.test.js`, `tests/cyclestore.test.js`, `tests/sw.test.js`, `tests/tokens.test.js` : tests Node ; `tests/fixtures/cycle-sample.js` : cycle d'exemple
- `tests/salle-data.test.js`, `tests/salle-kin.test.mjs` : tests Node de la Salle (le second est un module ES)
- `tests/e2e.html` : harnais e2e navigateur ; `tests/e2e-salle.html` : parcours de la Salle (accueil → montage → thermostat → séries → bol → sortie, aucune erreur console)
- `ASSETS.md` : provenance et licences des assets de la Salle

L'app réelle est une SPA unique (`index.html` + `app.js`), pas un multi-pages.

## Stack technique exacte
- Frontend 100% vanilla JS (pas de framework, pas de bundler, scripts classiques non-`module` chargés par balises `<script>`).
- CSS vanilla (`app.css`), pas de préprocesseur.
- Backend optionnel : Supabase — Postgres + Auth + Row Level Security, client chargé via CDN jsDelivr (`@supabase/supabase-js@2.118.0/dist/umd/supabase.js`, version épinglée, avec empreinte `integrity` SRI à recalculer si la version change), pas de dépendance npm.
- Aucun `package.json` / aucun outil de build.
- Tests : scripts Node purs avec `assert` + un harnais e2e HTML exécuté dans Chrome headless.
- PWA : `manifest.webmanifest` + `sw.js` (code HTML/CSS/JS en network-first borné à 3 s puis cache, relu sans le cache HTTP — GitHub Pages sert en max-age 600 — et coque réinstallée en `cache: "reload"` ; icônes, polices et client Supabase en cache-first ; seules les réponses `ok` sont mises en cache).

## Commandes réelles
- Pas de build : les fichiers sont directement déployables.
- **Déploiement** : `git push` sur `main` de `github.com/mossabid/perf-lab` → GitHub Pages. Uniquement avec l'accord de Moss.
- **Test local** : `python3 tools/serve.py 8000` puis `http://localhost:8000`.
- **Tests unitaires** : `node tests/progression.test.js && node tests/backend.test.js && node tests/cycle.test.js && node tests/cyclestore.test.js && node tests/sw.test.js && node tests/tokens.test.js && node tests/salle-data.test.js && node tests/salle-kin.test.mjs`.
- **Tests e2e** : `python3 tools/serve.py 8741` à la racine, puis `chrome --headless=new --virtual-time-budget=30000 --dump-dom "http://localhost:8741/tests/e2e.html"` → aucune ligne `E2E-FAIL` dans `#results`. (Avec `python3 -m http.server`, la file de 5 connexions fait échouer des scripts au hasard.)
- **e2e de la Salle** : même serveur, puis `node tools/e2e-run.mjs "http://localhost:8741/tests/e2e-salle.html"` (ajouter `1280 800` pour le desktop). Pas `--virtual-time-budget` : le temps virtuel n'attend pas `requestAnimationFrame` et la page s'arrête au montage. Mesures : `VERBOSE=1 DPR=3 node tools/e2e-run.mjs "http://localhost:8741/tools/salle-perf.html" 390 844`.
- **Vérifier un cycle** : `node tools/validate-cycle.js content/cycle-1.json`.
- Après une modification de la coque (`index.html`, `app.css`, `app.js`, `backend.js`, `config.js`, `programs.js`, `progression.js`, `cycle.js`, `cyclestore.js`, `cycle-ui.js`, icônes), incrémenter la constante `CACHE` dans `sw.js` (actuellement `perflab-v57`) **et** ajouter tout nouveau fichier au tableau `SHELL`. Après une modification de `salle/salle.js`, changer aussi `SALLE_V` dans `app.js` (version dans l'URL du module : sans service worker, Safari garde l'ancien en cache HTTP).

## Schéma des données
Aucun fichier `.json` de schéma dans le dépôt :
- Formats documentés en prose dans `README.md` (`perflab-profiles-v1`, programme v1, profils v2, cycle `perflab-cycle-v1`).
- Validation et migration : `progression.js` (bibliothèques), `cycle.js` (cycles).
- Côté serveur : `schema.sql` — tables `programs`, `progress`, `state` (bibliothèques ; `state` = un blob par clé libre) et `cycles`, `cycle_athletes` (Programmation, avec RLS ; `owner` recopié dans `cycle_athletes` pour éviter la récursion de RLS).

## Conventions
- Toute nouvelle fonctionnalité respecte le schéma à deux profils existant, pas de refonte de structure sans validation.
- Tout nouvel état persistant est ajouté à `exportAll` / `importProfilesDoc` (`backend.js`) **et** à `mergeProfilesDoc` (`progression.js`), en gardant l'ancien format tolérant : une clé absente d'un backup n'écrase jamais les données existantes. (Clés actuelles : `programs`, `progress`, `weeks`, `progression`, `log`, `micro` — héritée, `cycle`, `salle`.)
- La règle RPE ci-dessus est la source de vérité des bibliothèques ; ne pas la réinterpréter ni l'assouplir silencieusement, et ne pas l'introduire dans la Programmation.
- Noms des mouvements de la Programmation en anglais, français entre parenthèses (« Snatch (arraché) ») : posés au build du contenu par `content/names-en.js`.
- Programmation : séance ≤ 60 min hors blocs facultatifs ; metcons en deux niveaux RX et INT seulement ; pas de double unders ; contenu 100 % original (s'inspirer des principes de WYS, HWPO… jamais de copie de séances, noms ou vidéos).
- **Le contenu des cycles n'est jamais commité** (dépôt public) : dossier `content/` ignoré par git ; le contenu vit dans Supabase et le cache local.
- Prioriser la simplicité offline-first (PWA).
- Salle en image : les charges et les max affichés viennent toujours des données de l'athlète (jamais d'exemple en dur) ; un mouvement ajouté à la Programmation reçoit un poste dans `MOVE_POSTE` (`salle-data.js`), sinon il n'apparaît que dans la séance ; les images de `img/salle/` ne sont pas dans `SHELL` (pré-cachées sans bloquer l'installation, comme les photos).
- Salle : aucun suivi ni journal dans la Salle — la séance se lit et se coche dans *Ta semaine*. La pièce, l'équipement, les textures de la pièce et les sons sont générés en code ; l'athlète est le seul asset externe (MakeHuman, CC0) ; tout nouvel asset embarqué est noté dans `ASSETS.md` avec sa licence. Un mouvement 3D modifié doit garder `tests/salle-kin.test.mjs` vert (mains sur la barre, pas d'interpénétration, barre au-dessus du milieu du pied, bras verrouillés). Un fichier ajouté sous `salle/` va dans `SHELL` de `sw.js`.

## Notes
Le cahier des charges de la Programmation est un Claude Doc privé de Moss ; le plan d'implémentation v1 est dans `docs/superpowers/plans/` (local, non commité). Prochaines étapes prévues : passe esthétique, préparation multi-athlètes.
