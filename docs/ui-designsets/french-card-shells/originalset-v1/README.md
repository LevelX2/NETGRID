# Originalset : cartes françaises sans titre

Ce dossier livre les 374 cartes Originalset en WebP sans perte (756 × 1056),
avec l’illustration d’origine de NETGRID, le cadre normal, le texte de
règles français, les types, les symboles et les valeurs. Seule la ligne du
titre est vide. Ces images ne sont pas activées dans le jeu.

Les textes de `apps/web/i18n/card-rule-translations/originalset-v1.fr.json`
sont réutilisés tels quels. Dans les règles de glace, une étoile de routine
intégrée à un paragraphe est simplement déplacée au début d’une ligne pour
être affichée avec le symbole commun. Les illustrations ne sont ni
recadrées manuellement ni remplacées. Le manifeste relie chaque image à sa
Printing ID, son illustration, sa spécification, le texte français et ses
empreintes. Le titre à poser se trouve dans le champ `title`.

## Vérification et finition

Depuis la racine du dépôt, après installation des dépendances du projet :

```sh
node --import tsx scripts/render-french-card-shells.mjs originalset-v1 --check
```

Le rendu intermédiaire est reproductible avec l’option `--render`, un
Chromium Playwright et la police Barlow Condensed installée. La validation
vérifie les 374 appariements, la taille et le format du WebP, les empreintes
et la police minimale. Le rendu interdit un titre visible ou une
superposition des mots imprimés, indépendamment de la validation des
fichiers existants.

Posez localement le titre indiqué dans le manifeste dans le bandeau libre
avec Impact, vérifiez les noms longs, puis utilisez séparément le chemin
normal de publication si l’activation est souhaitée. Aucune source
d’illustration ni aucun manifeste d’images actif n’est modifié ici.

Le texte d’ambiance français manquant d’Accounts Receivable est fourni
séparément dans `rules.fr.json`. Les 374 règles françaises historiques
sont conservées sans modification. Les sous-types historiques
`code gate` et `DecKrash` sont normalisés pour le choix du cadre et
l’affichage seulement, sans modification de la carte.
