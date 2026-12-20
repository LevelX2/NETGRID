# Originalset : cartes françaises sans titre

Ce dossier livre les 374 cartes Originalset en WebP sans perte (756 × 1056),
avec l’illustration d’origine de NETGRID, le cadre normal, le texte de
règles français, les types, les symboles et les valeurs. Seule la ligne du
titre est vide. Ces images ne sont pas activées dans le jeu.

Les 374 CardSpecs fournissent les titres et les règles dans `text.localizations.fr`, ainsi que le texte d’ambiance de « Créances clients ». Le catalogue `apps/web/i18n/card-rule-translations/originalset-v1.fr.json` reprend ces règles à l’identique. Les routines imprimées commencent sur une nouvelle ligne et utilisent le symbole commun. Le rendu normalise les sous-types historiques `code gate` et `DecKrash` pour le choix du cadre et l’affichage.

Le fichier complémentaire `rules.fr.json` est vide. Le manifeste relie chaque image à son identifiant d’impression, à son illustration, à son titre et aux empreintes des sources.

## Vérification et finition

Depuis la racine du dépôt, utilisez Chromium avec Playwright, Barlow Condensed pour les règles et Impact pour les titres. Après toute modification du texte, régénérez les cartes sans titre, vérifiez les sources puis composez les titres.

```sh
node --import tsx scripts/render-french-card-shells.mjs originalset-v1 --render
node --import tsx scripts/render-french-card-shells.mjs originalset-v1 --check
node --import tsx scripts/render-french-card-shells.mjs originalset-v1 --finish
```

Contrôlez les titres longs et les retours à la ligne sur les cartes complètes. Après vérification des images et des empreintes, exécutez `corepack pnpm assets:activate` pour actualiser le catalogue du navigateur.
