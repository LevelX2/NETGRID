# Repeat Intrusion Patterns : cartes françaises sans titre

154 cartes françaises, avec les illustrations NETGRID d’origine, les
cadres normaux, les symboles et les valeurs. Les seules zones laissées
vides sont les bandeaux de titre. Ces WebP sans perte (756 × 1056) ne sont
pas activés.

`rules.fr.json` contient 136 nouvelles traductions. Les 18 traductions
françaises déjà liées aux CardSpecs sont réutilisées sans modification.
Les nouvelles traductions et les images restent des sources de
finition : elles ne modifient ni les CardSpecs ni les images actives
DE/EN. Aucune action, règle de jeu, donnée de moteur ou de simulation
n’est modifiée.

Validez les fichiers depuis la racine du dépôt :

```sh
node --import tsx scripts/render-french-card-shells.mjs repeat-intrusion-patterns --check
```

Le manifeste contient les 154 titres à poser avec Impact, ainsi que les
liaisons aux sources et les empreintes des fichiers. Les titres sont les
noms de source d’après le glossaire du projet. Après la pose locale du
titre, vérifiez les noms longs puis utilisez, séparément, la procédure
habituelle de publication si vous souhaitez activer ces images.
