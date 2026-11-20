#!/bin/bash
# Textures du pack Quaternius (CC0) → formats web. À lancer depuis la racine du dépôt, après hero.mjs.
# Les mèches passent en niveaux de gris : la couleur des cheveux vient de l'éditeur.
set -e
B=".hero/ubc/Base Characters/Textures"; H=".hero/ubc/Hairstyles/Textures"; O=salle/hero; TMP=$(mktemp -d)
j(){ ffmpeg -v error -y -i "$1" -vf "scale=${3}:${3}:flags=lanczos" -q:v "$4" "$2"; }
g(){ ffmpeg -v error -y -i "$1" -vf "hue=s=0,scale=512:512:flags=lanczos" "$TMP/g.png"; cwebp -quiet -q 80 "$TMP/g.png" -o "$2"; }
j "$B/T_Superhero_Male_Ligh.png" $O/skin-m.jpg 1024 3
j "$B/T_Superhero_Female_Light_BaseColor.png" $O/skin-f.jpg 1024 3
g "$H/T_Hair_1_BaseColor.png" $O/hair1.webp
g "$H/T_Hair_2_BaseColor.png" $O/hair2.webp
cwebp -quiet -q 90 "$B/T_Eye_Brown.png" -o $O/eye.webp
rm -rf "$TMP"
