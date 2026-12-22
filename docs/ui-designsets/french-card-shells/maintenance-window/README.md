# Maintenance Window : cartes françaises sans titre

Cette livraison prépare 165 nouvelles cartes françaises en WebP sans
perte (756 × 1056). La carte Argus déjà publiée en français n’est ni
rendue ni écrasée ; elle reste dans le manifeste actif d’origine. Les
bandeaux de titre sont vides ; tous les autres éléments sont composés.

Les 166 CardSpecs fournissent les titres et les règles en français dans `text.localizations.fr`, y compris la version de « Halle de réserve Delta » qui permet de choisir des glaces du HQ et des Archives. Les 62 textes d’ambiance des cartes à composer proviennent également des CardSpecs. Les pions Reconstruction et Virus Chaos conservent leurs effets de jeu.

Le fichier complémentaire `rules.fr.json` est vide. Le manifeste relie chaque image à son identifiant d’impression, à son illustration, à son titre et aux empreintes des sources.

## Illustrations

Les 160 illustrations disponibles sont liées aux empreintes du manifeste
de production. Cinq cartes (MW-C69, MW-C71, MW-C72, MW-C74 et MW-R73)
n’ont plus de PNG original séparé dans le dépôt. Le motif d’origine a
donc été extrait de leur WebP anglais actif, en recadrant sans perte une
zone sans titre, texte ni cadre. Les recadrages sont plus serrés que le
motif de production, mais aucun motif n’a été remplacé ou recréé.
`crop-provenance.json` liste les fichiers source, coordonnées et
empreintes. Pour chaque PNG, la comparaison pixel par pixel avec son
rectangle source n’a trouvé aucune différence.

## Vérification et finition

Depuis la racine du dépôt, utilisez Chromium avec Playwright, Barlow Condensed pour les règles et Impact pour les titres. Après toute modification du texte, régénérez les cartes sans titre, vérifiez les sources puis composez les titres.

```sh
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --render
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --check
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --finish
```

Contrôlez les titres longs et les retours à la ligne sur les cartes complètes. Après vérification des images et des empreintes, exécutez `corepack pnpm assets:activate` pour actualiser le catalogue du navigateur.

## Révision typographique et Argus

Cette révision s’applique après les correctifs typographiques français
d’Originalset, Proteus, Classic, Chrysalid Matrix et Repeat Intrusion
Patterns. Elle conserve les anciens fichiers sans modification visuelle
requise. Le manifeste relie également ces fichiers à leurs CardSpecs
actuelles lorsque seul le hachage de la source a changé.

La révision d’Argus reste séparée dans `../maintenance-window-argus/`.
Les commandes ci-dessous ne touchent ni les 165 autres cartes ni la
carte Argus active.

```sh
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --render-argus
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --check-argus
```

Pour composer localement le titre d’Argus en Impact et mettre à jour sa
référence française active, utilisez ensuite la finition séparée.

```sh
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --finish-argus
```
