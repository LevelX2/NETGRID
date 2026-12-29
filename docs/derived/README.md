# Abgeleitete Artefakte

Stand: 2026-12-29

`docs/derived/` ist nur noch ein Übergangsbereich aus einer älteren Dokumentstruktur. Neue Dokumente sollen hier nicht mehr abgelegt werden.

Dauerhafte Artefakte gehören direkt in ihren fachlichen Bereich:

- `docs/releases/` für aktuell relevante Release-, Requirement-, Gate- und Planungsartefakte;
- `docs/architecture/` für aktuelle technische Zielbilder und Verträge;
- `docs/reviews/` für aktuell benötigte Audit- und Review-Evidence;
- `docs/decisions/` für dauerhafte Entscheidungen;
- `docs/runbooks/` für wiederholbare Betriebs- und Diagnoseabläufe;
- `docs/activities/` für offene und laufende Arbeitspakete.

Für die Zuordnung gilt die [Dokumentationsstruktur](../decisions/documentation-structure.md).
Die [Classic-Deckfixture](classic-high-share-editable-decks-2026-07-01.json)
bleibt erhalten, solange der [Decktest](../../packages/decks/src/index.test.ts)
sie verwendet. Der Ordner kann nach Wegfall aller Abhängigkeiten und
ausdrücklicher Freigabe gemäß [Löschverfahren](../decisions/documentation-retention.md#löschverfahren)
entfallen.
