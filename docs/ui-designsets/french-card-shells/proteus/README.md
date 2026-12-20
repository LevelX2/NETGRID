# Proteus : cartes françaises sans titre

Ce dossier livre les 154 cartes Proteus en WebP sans perte (756 × 1056),
avec l’illustration d’origine de NETGRID, le cadre normal, le texte de
règles français, les types, les symboles et les valeurs. Seule la ligne du
titre est vide. Ces images ne sont pas activées dans le jeu.

Les 154 CardSpecs de `packages/cards/src/specs/proteus/` fournissent les
titres et les règles dans `text.localizations.fr`. Le catalogue
`apps/web/i18n/card-rule-translations/proteus.fr.json` reprend ces règles
à l’identique. Chaque routine imprimée commence sur sa propre ligne par
une étoile que le moteur de rendu remplace par le symbole commun.
Les routines citées dans une capacité restent dans le texte de celle-ci.
Les illustrations ne sont ni recadrées manuellement ni remplacées. Le manifeste relie chaque image à sa
Printing ID, son illustration, sa spécification, le texte français et ses
empreintes. Le titre à poser se trouve dans le champ `title`.

## Vérification et finition

Depuis la racine du dépôt, après installation des dépendances du projet :

```sh
node --import tsx scripts/render-french-card-shells.mjs proteus --render
node --import tsx scripts/render-french-card-shells.mjs proteus --check
node --import tsx scripts/render-french-card-shells.mjs proteus --finish
```

Le rendu intermédiaire utilise Chromium via Playwright. La validation
vérifie les 154 appariements, la taille et le format du WebP, les empreintes
et la police minimale. Le rendu interdit un titre visible ou une
superposition des mots imprimés, indépendamment de la validation des
fichiers existants.

L’option `--finish` pose les titres avec Impact sur les cartes complètes
et met à jour les entrées françaises des neuf manifestes d’images.
Après une modification des CardSpecs, vérifiez aussi les empreintes
`printedSpecSHA256` dans ces manifestes et les éditions allemande et
anglaise. Contrôlez visuellement les cartes complètes avant d’activer
le catalogue local avec `corepack pnpm assets:activate`.
