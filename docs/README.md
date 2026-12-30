# NETGRID-Dokumentation

Stand 29.12.2026

`docs/` enthält ausschließlich die aktuell relevante Projektdokumentation.
Historische Arbeitsstände, abgeschlossene Releasepakete und Reviews bleiben
über die Git-Historie zugänglich, soweit sie versioniert waren.

## Engine und Spieler

Die technischen Grundlagen von Project Lion sind in zwei Dokumenten beschrieben.

- [Spielerisolation – was Mensch und KI sehen und entscheiden dürfen](architecture/engine/player-contract.md)
- [Stapelverarbeitung – wie die Engine unterbrochene Aktionen fortsetzt](architecture/engine/execution-stack.md)

## Technische Leitfäden

Den [aktuellen Stand und die nächsten Entscheidungen](entwicklungsstatus.md)
ergänzen fünf englische Leitfäden.

| Thema | Inhalt |
| --- | --- |
| [Oberfläche, Karten und Tooltips](architecture/localization/translatable-ui.md) | Sprachwahl, sichtbare Informationen, Aktionsmenüs und Decknamen |
| [Deckbau und Decklabor](architecture/deck-library/deckbuilding.md) | Deckzweck, Kosten, Erfolgsbeobachtung und Vergleich |
| [Chrysalid Matrix und Repeat Intrusion Patterns](runbooks/imported-expansion-cards.md) | Quellen, Kartenkennungen, Regelauslegung und [Galerie](set-design/expansion-gallery.md) |
| [Maintenance Window · Wartungsfenster](set-design/sets/maintenance-window/brief.md) | Setidee, Spielmechaniken, Grenzen und Bildsprache |
| [Kartenbildverwaltung](architecture/card-images/README.md) | Bildquellen, Produktion und [Paketverwaltung](architecture/card-images/netgrid-asset-management.md) einschließlich Wiederherstellung |

## Aktive Projekte

- [Better Tests](architecture/better-tests/better-tests.md) bündelt die laufende
  Testüberarbeitung, stabile Erwartungen, wirtschaftlichen Testaufbau und
  die Nachpflege seit der ursprünglichen Inventur hinzugekommener Tests.
- [Decklabor](architecture/deck-library/deck-lab.md) verbindet KI-Vergleiche,
  laufende Fehlerprüfung und die [Auswertung der Deckleistung](architecture/deck-library/deck-performance.md).
- [Enemy – Den gegnerischen Spielplan erkennen](architecture/ai/projekt-enemy.md)
  beschreibt die geplante Untersuchung von Angriffen auf Außenforts und
  der Nutzung von Tags für Schaden.
- [First Blood – Strategische Deckanalyse](architecture/deck-library/first-blood/first-blood.md)
  beschreibt Fähigkeiten, Partner und Engpässe der eigenen Deckliste.
- [Chronik-Rework](architecture/localization/chronik-rework/Projektblatt.md)
  beschreibt die geplante gemeinsame Darstellung für Live-Spiel und Replay.
- [Projekt Meister – Oldboy Bot und Maestro Bot](architecture/ai/projekt-meister.md)
  bündelt die gemeinsame Corp-Planung, die Weiterentwicklung von Maestro
  und die noch offenen Fragen zur Spielstärke.

## Bereiche

- [Architektur](architecture/README.md) und [Entscheidungen](decisions/README.md) für Projektbeschreibungen, Fachverträge und Grundsatzentscheidungen
- [Spielerverwaltung](architecture/live-match/spielerverwaltung.md) für Konten, Spielerplätze, gespeicherte Partien und Wiederaufnahme
- [Deckmodi](architecture/deck-modes/README.md) für Constructed und Sealed sowie [Deckbibliothek](architecture/deck-library/README.md) für Verwaltung, Editor und Analyse
- [Runbooks](runbooks/README.md) für Prüfung, Betrieb und Wartung
- [Wiki](wiki/Home.md) für Spielende und Betreiber, etwa die [Grundprinzipien der KI](wiki/How-the-AI-makes-decisions.md)
- [Quellen](source/README.md), [Spoilerlisten](spoiler/README.md) und [Setdesign](set-design/README.md) für Karten, Originalmaterial und Setentwurf
- [Activities](activities/README.md) für offene und laufende Aufgaben
- [Entwicklungsstatus](entwicklungsstatus.md) für den aktuellen Stand und die zuständigen Projektseiten

## Dokumentation pflegen

Die [Dokumentationsstruktur](decisions/documentation-structure.md)
ordnet die Fachbereiche, Projektordner und Dateinamen. Die
[Aufbewahrungsrichtlinie](decisions/documentation-retention.md) erklärt,
wie ein Projekt von der ersten Planung bis zum Abschluss auf derselben
Seite fortgeschrieben wird und welche zusätzlichen Unterlagen bleiben.

## Release- und Review-Evidence

Für größere Release- und Migrationsvorhaben kann während der Arbeit ein
eigener Plan sinnvoll sein. Prüfberichte, Benchmarks und Freigaben bleiben,
solange eine aktuelle Entscheidung oder Prüfung davon abhängt. Erkenntnisse
in die zuständige Quelle übernehmen. Vor dem Entfernen entbehrlicher
Unterlagen das [Löschverfahren](decisions/documentation-retention.md#löschverfahren)
einschließlich der ausdrücklichen Freigabe für den konkreten Umfang beachten.

Paarungs-, Metaserien- und Selbstspielberichte sowie zugehörige
Korrekturberichte liegen lokal unter `docs/Berichte/`. Für die
[Berichtsablage](runbooks/ai-selfplay-evidence-registry.md#berichtsablage-ohne-regelmäßigen-mailversand)
gelten die jeweiligen Fachvorgaben.

## Current-State-Regel

Für jeden fachlichen Zusammenhang gibt es eine führende Quelle.
Der [Projektstand](decisions/documentation-retention.md#ein-führendes-dokument-je-projekt)
muss ohne die früheren Aufgabenlisten, Chatverläufe oder Prüfprotokolle
verständlich sein. Die Historie versionierter Unterlagen bleibt in Git.
