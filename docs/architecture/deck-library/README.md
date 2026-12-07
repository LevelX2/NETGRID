# Deckbibliothek

`docs/architecture/deck-library/` enthält Architektur- und Konzeptunterlagen zur lokalen Deckbibliothek.

## Enthaltene Artefakte

- `local-file-deck-library-2026-05-07.md`
- `standard-deck-guide-validation.md`
- [Klassische Formate und Validierung](format-validation.md): Unlimited, Revised
  Constructed und 1/15, eigene Agenda-Policies, Unique, gemeinsame Prüfung in
  beiden Editoren und verbindlicher Format-/Poolkontext im Match.

## Zweck und Kuration der Standarddecks

Standarddecks sollen spielbare Konzepte vermitteln und den Kartenpool zum
Ausprobieren erschließen. Auch selten gespielte Karten sollen einen passenden
Platz in der Bibliothek erhalten. Die Kartenbreite wird über alle
Standarddecks verteilt; jedes einzelne Deck braucht einen verständlichen
Hauptplan und die Mittel, ihn auszuführen.

Bei einem Umbau wird deshalb mitgeprüft, welche Karten nur in diesem Deck
vorkommen. Solche Karten werden sinnvoll unterstützt oder erhalten einen
konkreten anderen Einsatzplatz. Bloße Aufnahme ohne erreichbare Bedingung,
finanzierbare Nutzung oder Beitrag zum Spielplan erfüllt den Testzweck nicht.
Diese redaktionelle Prüfung gehört zum Deckumbau und benötigt keinen
zusätzlichen Freigabeprozess.

## Historische TRQ-Listen

Der Katalog enthält 62 freigegebene Listen aus den 25 Ausgaben von Top Runners’
Quarterly, zusätzlich zu den bisherigen 60 Standarddecks. Alle haben gebundene
DE-/EN-Anleitungen. Heft, Seiten und PDF-Hash stehen als `source.periodical`
bei der Liste; ausgewählte offene Alternativen und die Panzer-Anpassung sind
explizit ausgewiesen. Nur Panzer Division wird um eine Corporate Downsizing
auf 45 Karten und 18 Agendapunkte ergänzt. Hohe Kopienzahlen und eigenständige
Varianten bleiben erhalten. Die bevorzugten Formate verteilen sich auf
48 Revised Constructed, 13 Unlimited und einmal 1/15; die gemeinsame Prüfung
ermittelt zusätzlich alle weiteren erfüllten Formate.

Quellenbestand, Regeln und Sichtung führt das
[Zeitschriften-Runbook](../../runbooks/netrunner-periodical-sources.md).
Die Anleitungen vermitteln die heutigen kanonischen Wirkungen einschließlich
Errata; historische Aussagen über geschützte Locks sind keine Regelautorität.
Eine gültige Liste oder gebundene Anleitung belegt keine gemessene Spielstärke
und keine vollständige Ausführung ihres Plans durch die KI.

## Profile für Standarddecks

`scripts/score-standard-decks.ts` erzeugt einen sortierbaren HTML-Bericht mit
zehn Kennzahlen für jede Seite. Die Rubrik und die Gewichte liegen in
`scripts/lib/standard-deck-scoring.ts`. Die Auswertung kombiniert den aktiven
Standarddeck-Katalog, strukturierte Kartenmerkmale und ausgewählte
Planungshinweise. Sie wird außerhalb des Spiels berechnet. Die Resultate
beschreiben den Deckbau und liefern keine Siegprognose.

```powershell
node --import tsx scripts/score-standard-decks.ts docs/Berichte/NETGRID-Standarddeck-Scoring.html
```

Nach dem Ausgabepfad können Deckimporte als zusätzliche Testprofile folgen.
Die Referenz für die Sondermechanik sind die aktiven Standarddecks derselben
Seite. Die optionalen Importe beeinflussen diese Referenz nicht. Pro Achse
stehen die Modellwerte und die beitragenden Karten im Profil jedes Decks.
