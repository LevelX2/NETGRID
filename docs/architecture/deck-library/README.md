# Deckbibliothek

`docs/architecture/deck-library/` enthält Architektur- und Konzeptunterlagen zur lokalen Deckbibliothek.

## Enthaltene Artefakte

- `local-file-deck-library-2026-05-07.md`
- `standard-deck-guide-validation.md`
- `format-validation.md`: gemeinsame Profil- und Corp-Agenda-Validierung
- [Klassische Formate: aktive Planung](classic-format-support-plan.md):
  Unlimited, Revised Constructed und 1/15, gemeinsame Prüfung in den
  Editoren und verbindliche Formatwahl im Match; noch nicht implementiert.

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
