# Repeat Intrusion Patterns : cartes françaises sans titre

154 cartes françaises, avec les illustrations NETGRID d’origine, les
cadres normaux, les symboles et les valeurs. Les seules zones laissées
vides sont les bandeaux de titre. Ces WebP sans perte (756 × 1056) ne sont
pas activés.

Les 154 titres et textes de règles français proviennent du champ
`text.localizations.fr` de chaque CardSpec. Les renvois dans les règles
reprennent le titre français. Les noms propres et les mots identiques
dans les deux langues conservent leur orthographe. Le catalogue
complémentaire `rules.fr.json` est donc vide.

Après une modification, régénérez les cartes depuis la racine du dépôt.
L’option `--check` permet aussi de vérifier les fichiers sans les modifier.

```sh
node --import tsx scripts/render-french-card-shells.mjs repeat-intrusion-patterns --render
node --import tsx scripts/render-french-card-shells.mjs repeat-intrusion-patterns --check
node --import tsx scripts/render-french-card-shells.mjs repeat-intrusion-patterns --finish
```

Le manifeste contient les 154 titres à poser avec Impact, ainsi que les
liaisons aux sources et les empreintes des fichiers. Vérifiez le rendu des
titres et des règles avant d’exécuter `corepack pnpm assets:activate`.
