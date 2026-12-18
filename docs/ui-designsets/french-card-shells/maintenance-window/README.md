# Maintenance Window : cartes françaises sans titre

Cette livraison prépare 165 nouvelles cartes françaises en WebP sans
perte (756 × 1056). La carte Argus déjà publiée en français n’est ni
rendue ni écrasée ; elle reste dans le manifeste actif d’origine. Les
bandeaux de titre sont vides ; tous les autres éléments sont composés.

`rules.fr.json` contient 165 nouveaux textes de règles et 62 nouveaux
textes d’ambiance. Les valeurs et la logique de jeu restent celles des
CardSpecs. Les pions Reconstruction et Virus Chaos y sont des intitulés
éditoriaux, pas de nouveaux mécanismes.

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

Depuis la racine du dépôt :

```sh
node --import tsx scripts/render-french-card-shells.mjs maintenance-window --check
```

Localement, posez le titre indiqué dans `manifest.json` avec Impact.
Vérifiez les titres longs, puis choisissez séparément si vous souhaitez
publier les images. Les traductions historiques, les CardSpecs, les
manifestes actifs et le rendu DE/EN ne changent pas ici.
