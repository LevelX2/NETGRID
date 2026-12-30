# Runbooks

Wiederholbare lokale Betriebs-, Diagnose-, Wartungs- und Arbeitsabläufe.

- [Tests auswählen und ausführen](testing.md)
- [Ein Planmodul der Corporation prüfen](corp-plan-module-review.md) – Gegenproben mit Oldboy Bot und Maestro Bot.
- [Deck-Editor in Firefox prüfen](deck-editor-local-check.md) – persönliche Decks, Standarddecks und Sealed in Liste und Tisch.
- [Maintenance-Control-Plane betreiben](maintenance-control-plane.md)
- [Account-Alpha betreiben](account-alpha-operations.md)
- [Internet-Beta, Spielerplätze und Spielunterbrechungen verwalten](closed-beta-player-access.md)
- [Vorlagen für Impressum, Datenschutzerklärung und Nutzungsbedingungen](datenschutz-vorlage.md)
- [Lokale NETGRID-Daten übertragen](netgrid-local-transfer.md)
- [Chrysalid Matrix und Repeat Intrusion Patterns](imported-expansion-cards.md) – Kartenquellen, Regelanschlüsse und Bildzuordnung.
- [NETGRID-Bilder im Arbeitsbereich bereitstellen](card-asset-workspaces.md) – Spiel, Studio und Bildproduktion.
- [NETGRID-Bildbestand sichern und prüfen](netgrid-asset-migration.md) – Rücksicherung und Abnahme der Paketumstellung.
- [Kartenbild-Veröffentlichung vorbereiten und unabhängig abrufen](card-asset-publication.md) – lokale Kandidaten und getrennte, freigabepflichtige Kontoschritte.
- [Gebundene Bildauswahl und CI vorbereiten](card-asset-delivery.md) – inkrementeller Bezug und getrennte Bildbasen.
- [Decklabor betreiben](deck-lab.md) – Bestand prüfen, Serien steuern, Fehlpartien und Wertung abgleichen.
- [KI-Selbstspiel-Evidenzregistrierung](ai-selfplay-evidence-registry.md)
- [KI-Paarungsmatrix aus vorhandener Evidence](ai-pairing-matrix.md)
- [NETGRID auf GitHub veröffentlichen und die Release History pflegen](github-releases.md)
- [Linux-Spielserver betreiben und prüfen](linux-release-output.md#betrieb-prüfen) und [private Betriebsunterlagen ablegen](../decisions/documentation-structure.md#private-dokumentation)
- [Windows-Releaseoutput erzeugen und prüfen](windows-release-output.md)
- [Windows-Updates](windows-updates.md)
- [Windows-Diagnosepakete](windows-diagnostics.md)

## Laufzeit der KI-Entscheidungscheckpoints

Im Projektstamm `corepack pnpm exec tsx scripts/benchmark-ai-checkpoints.mts`
ausführen. Drei feste Szenarien laufen nacheinander im selben Node-Prozess.
Je Szenario folgen auf einen Aufwärmlauf fünf Messungen. Bei einer verletzten
Erwartung oder abweichenden SHA-256-Werten des vollständigen JSON-Ergebnisses
innerhalb eines Szenarios endet der Lauf mit Fehler.

Die Millisekunden umfassen den gesamten Aufruf von `runAiDecisionCheckpoint`
einschließlich Validierung, zweimaligem Eingabeaufbau, Wiederherstellung,
KI-Entscheidung, Engine-Ausführung und Erwartungsprüfung. Einlesen, JSON-Parsing
der Datei und Hashbildung liegen außerhalb des Zeitfensters.
`processPeakRssKiB` ist der Spitzenwert des residenten Speichers des gesamten
Prozesses einschließlich Start und Aufwärmen. Einzelne Entscheidungen und
Spielerwartezeiten lassen sich daraus nicht ableiten.

Median und Spannweite auf demselben Rechner unter vergleichbarer Last prüfen.
Vor einem Vergleich Node-Version, Arbeitsstand (`dirty`), Eingabe- und
Ergebnishashes abgleichen. Abweichende Ergebnisse zuerst fachlich klären.
