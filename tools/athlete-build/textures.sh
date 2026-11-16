#!/bin/bash
# Textures MakeHuman (CC0) → formats web. À lancer depuis la racine du dépôt, après build.mjs.
# Les cheveux passent en niveaux de gris ramenés à une luminance moyenne de 0,5 : la couleur vient de l'éditeur.
set -e
A=.mh/base; D=.mh/src/makehuman/data; O=salle/body; TMP=$(mktemp -d)
j(){ ffmpeg -v error -y -i "$1" -vf "scale=${3}:${3}:flags=lanczos" -q:v "$4" "$2"; }
w(){ cwebp -quiet -q 82 -alpha_q 90 -resize "$3" "$3" "$1" -o "$2"; }
hair(){ # <source.png> <sortie.webp>
  local mean
  mean=$(ffmpeg -v error -i "$1" -vf "scale=256:256,format=rgba,hue=s=0" -f rawvideo -pix_fmt rgba - | node -e '
    const c=[];process.stdin.on("data",d=>c.push(d)).on("end",()=>{const b=Buffer.concat(c);let s=0,a=0;for(let i=0;i<b.length;i+=4){s+=b[i]*b[i+3];a+=b[i+3];}console.log(Math.max(.08,Math.min(1,2*s/a/255)).toFixed(3));});')
  ffmpeg -v error -y -i "$1" -vf "format=rgba,hue=s=0,colorlevels=rimax=${mean}:gimax=${mean}:bimax=${mean},scale=768:768:flags=lanczos" "$TMP/h.png"
  cwebp -quiet -q 72 -alpha_q 70 "$TMP/h.png" -o "$2"
}
j $A/skins/textures/young_lightskinned_male_diffuse.png $O/skin.jpg 2048 3
j $A/clothes/male_casualsuit06/male_casualsuit06_normal.png $O/suit_n.jpg 1024 3
j $A/clothes/male_casualsuit06/male_casualsuit06_ao.png $O/suit_ao.jpg 1024 4
j $A/clothes/shoes05/shoes05_diffuse.png $O/shoes.jpg 1024 3
hair $A/hair/short04/short04_diffuse.png $O/hair-court.webp
hair $A/hair/short01/short01_diffuse.png $O/hair-degrade.webp
hair $A/hair/ponytail01/ponytail01_diffuse.png $O/hair-chignon.webp
w $A/eyebrows/eyebrow001/eyebrow001.png $O/brows.webp 512
w $A/eyelashes/eyelashes01/eyelashes01.png $O/lashes.webp 512
w $D/eyes/materials/brown_eye.png $O/eye.webp 512
rm -rf "$TMP"
