# Chrysalid Matrix : cartes françaises sans titre

74 cartes françaises, avec les illustrations NETGRID d’origine, les
cadres normaux, les symboles et les valeurs. Les seules zones laissées
vides sont les bandeaux de titre. Ces WebP sans perte (756 × 1056) ne sont
pas activés.

Les 74 CardSpecs fournissent les titres, les règles et les libellés de capacité en français dans `text.localizations.fr`. Le jeu et les images utilisent la même source.

Le fichier complémentaire `rules.fr.json` est vide. Le manifeste relie chaque image à son identifiant d’impression, à son illustration, à son titre et aux empreintes des sources.

## Vérification et finition

Depuis la racine du dépôt, utilisez Chromium avec Playwright, Barlow Condensed pour les règles et Impact pour les titres. Après toute modification du texte, régénérez les cartes sans titre, vérifiez les sources puis composez les titres.

```sh
node --import tsx scripts/render-french-card-shells.mjs chrysalid-matrix --render
node --import tsx scripts/render-french-card-shells.mjs chrysalid-matrix --check
node --import tsx scripts/render-french-card-shells.mjs chrysalid-matrix --finish
```

Contrôlez les titres longs et les retours à la ligne sur les cartes complètes. Après vérification des images et des empreintes, exécutez `corepack pnpm assets:activate` pour actualiser le catalogue du navigateur.
