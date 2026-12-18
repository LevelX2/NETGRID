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

## Chrysalid Matrix und Repeat Intrusion Patterns

[Acht Standarddecks in Revised Constructed](chrysalid-rip-standard-decks.md)
stellen pro Set zwei Runner- und zwei Korp-Spielweisen vor.

## Wartungsfenster in Revised Constructed

Die vier Standarddecks in Version `1.1.0` nutzen den Pool
`maintenance-window` mit 154 Karten. Jedes Deck enthält 45 Karten,
jede Korp spielt 18 Agendapunkte. Alle sechs neuen Karten sind jeweils
zweimal im angegebenen Deck enthalten. Die Spielanleitungen sind auf
Deutsch und Englisch verfügbar.

| Deck | Neue Karten | Entscheidung im Spiel |
| --- | --- | --- |
| Umweg übers Archiv | Fremdwartung | Wann lohnt sich die Wartung von Briefkasten Null vor einem Run, um beim Passieren von ICE Verschleiß zu erzeugen? |
| Restwert-Express | Diagnosechip, Materialprobe | Welche Hardware soll Materialprobe nach einem erfolgreichen Run kostenlos aus dem Stack einbauen? Der Diagnosechip schützt vor Aufspürversuchen, Aster finanziert weitere Runs. Die Werkstatt bringt verbrauchte Hardware aus der Ablage zurück. |
| Noch eine Tür | Austauschlager, Notbetrieb | Welches ICE soll aus HQ nach außen und welches aus dem Archiv nach innen? Für den Rez von Notbetrieb müssen neun Credits bereitstehen, etwa mit Hilfe von Auf Abruf. |
| Zoll oder Zunder | Wartungsrücklage | Soll der Entwicklungsmarker die Wartung von Argus um zwei Credits verbilligen oder bei der Wartung der Peilzentrale vor dem nächsten Aufspürversuch einen Credit sparen? |

### Messung mit Deckversion 1.1.0

Am 13.12.2026 liefen auf `2e57bb1f0` dieselben zwölf Paarungen und 480 Seeds
wie bei Version 1.0.0. In Revised Constructed spielten beide Seiten auf
`hard`. Alle Partien endeten regulär und bestanden die Replay-Prüfung.
Die Zahlen geben die Runner-Siege aus je 40 Partien an.

| Runner | Noch eine Tür | Zoll oder Zunder | Panzer Division | ASD / Corp War (Kreutzer) |
| --- | ---: | ---: | ---: | ---: |
| Umweg übers Archiv | 24 | 26 | 24 | 7 |
| Restwert-Express | 25 | 29 | 40 | 3 |
| Big Dig (modernisiert) | 14 | 24 | 34 | 7 |

Intern gewann Umweg übers Archiv 50 statt 51 Partien und Restwert-Express
54 statt 66. Restwert erzielte auf HQ und F&E der beiden Set-Konzerne in
424 statt 403 Runs einen Zugriff. Dabei sank die Zahl der Runs mit mehreren
Zugriffen von 151 auf 103 und die der gestohlenen Agenden von 130 auf 100.

Die KI installierte Fremdwartung trotz 103 Partien mit legaler Gelegenheit
nie und spielte Materialprobe in keiner der 116 Partien mit Angebot.
Sie installierte Wartungsrücklage in 24 Partien, rezzte und entwickelte sie
aber nie. Die Stärke dieser Fähigkeiten bleibt damit offen. Auch Hat noch
Restwert blieb ungespielt. Der Vergleich umfasst Änderungen an den Karten,
Listen und der KI. Die spätere Bewertung verbrauchter Suchhardware aus
`84ff38bf3` war noch nicht enthalten. Der Bericht mit den Einzelvergleichen
liegt lokal unter
`docs/Berichte/Wartungsfenster-480-v1.1.0-2e57bb1f0/Spielstaerke.md`.

### Frühere Messung mit Deckversion 1.0.0

Die lokale Spielstärkemessung vom 13.12.2026 auf `59a473943` prüfte
zwölf Paarungen mit je 40 unterschiedlichen Seeds in Revised Constructed
auf beiden Seiten mit KI-Stufe `hard`. Alle 480 Partien endeten regulär
und bestanden die Replay-Prüfung. Die Tabelle nennt die Siege der Runner
von jeweils 40 Partien.

| Runner | Noch eine Tür | Zoll oder Zunder | Panzer Division | ASD / Corp War (Kreutzer) |
| --- | ---: | ---: | ---: | ---: |
| Umweg übers Archiv | 24 | 27 | 32 | 14 |
| Restwert-Express | 33 | 33 | 40 | 7 |
| Big Dig (modernisiert) | 9 | 20 | 36 | 7 |

Bei 874 der 937 Runs von Restwert-Express auf HQ oder F&E von Panzer
Division war am Ziel zu Beginn kein ICE aktiv. Auch bei aktivem ICE
erreichte der Runner in 60 von 63 Runs den Zugriff. Für die Verteidigungsanalyse
zählen aktivierte ICE einschließlich Mietkauf und die tatsächlichen
Zugriffe. Die direkte Aktion `rez_ice` allein erfasst den Mietkauf nicht.
Die Ergebnisse gelten für diese Decks und diesen KI-Stand. Der Bericht
liegt lokal unter
`docs/Berichte/Wartungsfenster-Spielstaerke-2026-12-13-Nachmessung-Vergleich/Spielstaerke.md`.

## Panzerverbund

Die lokale Variante bewahrt die neun Agenden von Panzer Division und deren
18 Punkte. Von je 14 Exemplaren Colonel Failure und Rent-to-Own Contract
bleiben je fünf. Vier Data Wall, drei Mazer und zwei Banpei ergänzen den
Schutz. Neun Accounts Receivable finanzieren Aktivierungen und Wertungen.
Die historische Liste und ihr KI-Spielplan bleiben separat.

## Historische TRQ-Listen

Der Katalog enthält 62 freigegebene Listen aus den 25 Ausgaben von Top Runners’
Quarterly, neben 75 weiteren Standarddecks. Alle haben gebundene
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

## Übernommene Modellcup-Decks

Auf ausdrücklichen Nutzerwunsch
sind die beiden erfolgreichsten Einzeldecks der zweiten Modellcup-Abgabe mit
unveränderten Kartenmengen als Unlimited-Listen enthalten:

- **Auftragstakt** (`standard_corp_modellcup_auftragstakt`): 45 Karten,
  18 Agendapunkte; kleine Agenden, bezahlbares ICE und Linie Neun.
- **Drei Karten tief auf Vorschuss**
  (`standard_runner_modellcup_drei_karten_tief_auf_vorschuss`): 45 Karten;
  direkte Breakerabdeckung, Runfinanzierung und zentrale Mehrfachzugriffe.

Die Quell-Deck-IDs und Quellversionen bleiben bei `source` im Katalog gebunden.
Beide haben geprüfte deutsche und englische Spielanleitungen. Die Auswahl
beruht auf 20 beziehungsweise 19 Siegen aus je 30 Spielen gegen drei feste
gegnerische Decks im zweiten Modellcup; sie ist keine allgemeine Siegprognose.
Der lokale Ergebnisnachweis liegt unter
`docs/Berichte/2026-12-08_Modellcup-Revision2-120/`.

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
