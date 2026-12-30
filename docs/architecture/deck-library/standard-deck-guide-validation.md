# Standarddeck-Guide-Validierung

Stand: 2026-12-27

## Sprachvertrag

Das Manifest `standard-deck-guides-2.0.0.json` verwendet
`netgrid-standard-deck-guides-v2`. Jeder Guide enthält `contentByLocale` mit
verpflichtendem Englisch (`en`) und optionalen weiteren Sprachen. Fehlt der
englische Inhalt oder ist ein Sprachinhalt unvollständig, ist der Guide
`invalid`. Kartentitel und Karten-IDs müssen in allen Sprachvarianten identisch
sein. Die Oberfläche darf für eine fehlende Sprache ausschließlich auf den
fachlich festgelegten englischen Inhalt zurückfallen.

Im Fließtext steht `{deckName}` für das eigene Deck. Ein Verweis auf ein
anderes Standarddeck verwendet dessen ID, etwa
`{deckName:standard_runner_rd_express}`. Der Dialog setzt beide Namen aus dem
[Namenskatalog](../../../apps/web/i18n/standard-deck-names.json) in der
gewählten Oberflächensprache ein. Bei französischer Oberfläche bleiben
die Namen auch innerhalb englischer Absätze französisch und tragen
`lang="fr"`. Die Kartentitel in `keyCards` bleiben davon unberührt.

## Laufzeitvertrag

Beim Serverstart werden Standarddeck-Anleitungen ausschließlich gegen den
Deckquellhash und den Strategieprofil-Eingabehash geprüft. Die Laufzeit
berechnet dafür keine `buildDeckStrategyProfile`-Profile.

Der Eingabehash bindet den normierten Deckquellhash an
`DECK_STRATEGY_PROFILE_ANALYSIS_REVISION`. Fehlt er oder weicht er ab, bleibt
der Guide sichtbar, aber mit dem Status `stale`. Das ist absichtlich
fail-closed; ein alter Guide wird nicht stillschweigend als aktuell ausgegeben.

## Siegwege im Standarddeck-Dialog

`corepack pnpm generate:first-blood` erzeugt neben den vorberechneten
Kartenfakten eine [öffentliche Kurzfassung](../../../apps/web/features/decks/standard-deck-plans.generated.ts)
für jede aktive Standardliste. `corepack pnpm check:first-blood` vergleicht
beide Ausgaben mit der Berechnung aus dem aktuellen Katalog. Im Browser
genügen Deck-ID, Listenfassung und Seite für die Zuordnung zur geöffneten
Anleitung. Das Öffnen löst keine Anfrage und keine neue Analyse aus.
Die bestehenden Prüfungen der Anleitung bleiben erhalten.

Die [Deckanalyse](first-blood/first-blood.md#siegwege) liefert die Hauptwege
und gleichrangigen Kandidaten. Der Dialog bündelt Spielweisen mit demselben
Ziel. Er kennzeichnet auch dann die Unsicherheit, wenn mehrere Ziele nur
bedingt erkennbar sind. Einzelbeiträge und Nebenwege zählen hier nicht als
weitere Hauptziele. Die bisherigen Strategieangaben erscheinen, soweit
vorhanden, getrennt als Schwerpunkte. Deckzweck und redaktionelle Texte
bleiben erhalten.

Bei einer einzigen direkten Quelle für Schlechte Publicity nennt der Dialog
deren Anzahl und Kartennamen, sofern die Anleitung sie als Schlüsselkarte
führt. Bei TRQ 14 sind das zwölf Faked Hit. Die Möglichkeit, Punkte ohne
Run zu erzielen, gilt für diesen Weg. Sie sagt nichts darüber aus, ob der
Runner die Kosten und den Schaden der ganzen Folge tragen kann. Die
[KI-Hinweise für die konkrete Partie](first-blood/deckauswahl.md)
stehen in der Deckauswahl vor dem Startknopf.

## Pflege-Gate

`corepack pnpm check:standard-deck-guides` berechnet die vollständigen
Strategieprofile und vergleicht weiterhin deren Ausgaben mit
`sourceAnalysisHash` sowie den hinterlegten Strategiezuordnungen. Dadurch
bleibt auch eine vergessene Revisionserhöhung im Gate sichtbar.

Der Befehl prüft vorab mit `corepack pnpm check:first-blood` die
[getrennten Kartenbefunde](first-blood/first-blood.md#kartenfakten)
aller aktiven Listen. Bei Änderungen der Faktenlogik
`FIRST_BLOOD_REVISION` erhöhen. Nach Änderungen an Listen, Regeln,
Karten oder Hints die betroffenen Befunde prüfen und bei Abweichungen
mit `corepack pnpm generate:first-blood` neu erzeugen. Das Skript schreibt
`data/decks/first-blood-v1.json` und
`apps/web/features/decks/standard-deck-plans.generated.ts`. Die Guide-Hashes und
die redaktionelle Freigabe bleiben davon unabhängig.

Bei einer semantischen Änderung von `buildDeckStrategyProfile` oder einer
verwendeten Strategiequelle wird
`DECK_STRATEGY_PROFILE_ANALYSIS_REVISION` erhöht. Nach redaktioneller Prüfung
aktualisiert:

```text
corepack pnpm check:standard-deck-guides -- --write-analysis --reviewed-at=YYYY-MM-DD
```

Die einmalige Migrationsoption `--write-analysis-input-hashes` schreibt nur
Eingabehashes für bereits gegen das vollständige Profil verifizierte Guides;
sie bestätigt keine veraltete Analyse nachträglich.

## Abgleich mit dem KI-Spiel

`guideStatus: available` bestätigt, dass die Anleitung zum Deckstand passt.
`analysis.reviewStatus: observe` kennzeichnet eine Spielidee, deren Umsetzung
weiter beobachtet wird. Im Match leitet `buildAiDecisionInput` aus dem eigenen
Deck-Snapshot das Strategieprofil ab. Der Planer bewertet mit diesem Profil,
dem sichtbaren Spielstand und den angebotenen Aktionen sein aktuelles Ziel.
Ob er eine Kartenkombination vorbereitet und ausführt, lässt sich an diesen
einzelnen Entscheidungen prüfen.

Für „Doppelte Buchführung“ 0.1.0 enthält Paarung 843 in
`reproduction_json.guidedExample` eine solche Stellung. Nach 14 gespeicherten
Aktionen liegen drei Marker auf Virus Test Site und Project Zurich ist in HQ.
Auf Stand `a7180a402` installiert die schwere Corp-KI Zurich in einen neuen
Remote, spielt den Expert, verschiebt alle drei Marker und wertet für zwei
Punkte. Übernimmt sie erst nach der Installation, erreicht sie mit derselben
Umbuchung ebenfalls den gespeicherten Replay-Hash `fnv1a:1d13be8d`. Vor der
Korrektur wählte sie beim früheren Einstieg Sleeper vor HQ und beendete den
Zug mit null Punkten (`fnv1a:6a4f901d`). In beiden Fällen war schnelles
Werten die aktive Strategie. Die freie Nutzung des Expert ist in den
Paarungen 843–844 und 850–851 ausgewiesen.
