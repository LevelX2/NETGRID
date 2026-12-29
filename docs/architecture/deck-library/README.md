# Deckbibliothek

Die Deckbibliothek verwaltet persönliche Decks und Standardlisten.
Hier sind die gemeinsame Bearbeitung, die Regelprüfung und die Analyse
von Decks beschrieben. Wie aus den Karten einer Person die Decks einer
konkreten Begegnung entstehen, erklären die [Deckmodi](../deck-modes/README.md).

## Deckverwaltung

- [Lokale Deckbibliothek](local-file-deck-library-2026-05-07.md) und
  [Decks im Konto](../../runbooks/account-alpha-operations.md#bedienvertrag-im-deckeditor)
- [Standarddeck-Anleitungen und Validierung](standard-deck-guide-validation.md)

## Deck-Editor und Regeln

- [Liste und Tisch](../ui/ui-structure-guide.md#deckeditorlayout) und
  [Bedienprüfung in Firefox](../../runbooks/deck-editor-local-check.md)
- [Klassische Formate und Validierung](format-validation.md) für Unlimited,
  Revised Constructed und 1/15, einschließlich Agendapunkten, Unique und
  der Prüfung gegen den vereinbarten Kartenpool.

## Deckanalyse

- [Deckbau](deckbuilding.md) und [First Blood](projekt-first-blood-phase-2.md)
  erklären die Strategie und das Zusammenspiel der Karten einer Liste.
- Das [Decklabor](deck-lab.md) ist der Einstieg für KI-Messreihen,
  Referenzgegner und die Untersuchung von Fehlpartien. Das
  [Runbook](../../runbooks/deck-lab.md) beschreibt Betrieb und Wiederanlauf.

## Deckleistung in Auswahl und Editor

[Deckleistung messen und beurteilen](deck-performance.md) erklärt das
Messziel, die bisherigen Vergleichsreihen, die Grenzen der Kennzahlen und
die offenen Fragen für die Weiterarbeit.

Über „Deckleistung“ öffnet sich die Auswertung für das ausgewählte Standarddeck
oder ein eigenes Deck. Im Kontomodus beziehen sich die Messungen auf den
gespeicherten Stand. Vor dem Abruf geänderte Entwürfe speichern. Die
Zufallsauswahl hat noch keine feste Liste. Sie zeigt deshalb keinen Abruf an.

Deckauswahl und Editor zeigen für jede der fünf Kennzahlen den Durchschnitt
als blau schraffierten Balken wie im [Ergebnisdialog](deck-performance.md#deckleistung-nach-spielende).
Beim Tempo bedeutet ein kürzerer Balken einen früheren Start. Aufklappen
zeigt den genauen Wert, die Einheit und die Erklärung der Kennzahl.

`POST /api/decks/performance` liest beim Öffnen über den Deckschlüssel die
fertige Wertung aus `deck_performance_summaries`. Der Abruf liest keine
Partienzeilen. Die Antwort enthält für „KI“ und „Mensch“ jeweils höchstens eine
Zusammenfassung mit den [fünf Kennzahlen und Fallzahlen](../../runbooks/ai-selfplay-evidence-registry.md#kennzahlen-in-messfassung-3).
Die Abfrage startet keine Partie und gibt keine Einzelspiele, Gegnerlisten,
Spielernamen, Seeds oder Listenhashes zurück.
Der Entwicklungscheckout liest die zentrale Registry. Jede Windows-Installation
und der private Linux-Server lesen ihre eigene dauerhafte Messdatei. Neue
[KI-Referenzen für Standarddecks](../../runbooks/ai-selfplay-evidence-registry.md#installierte-versionen-und-referenzpartien)
ergänzen beim Start die Partien dieser Installation. Ausgeschlossene
Code-Stände bleiben bei der Wertung unberücksichtigt. Der tägliche Abruf
vom VPS läuft weiterhin in Richtung der lokalen Registry. In Gegenrichtung
enthält das private Linux-Paket die [geprüften KI-Partien aus dem Decklabor](../../runbooks/deck-lab.md#automatischer-abgleich).

- Bei Standarddecks prüft der Server Katalog-ID, Version und Listenhash.
  Kontodecks lädt er unter der angemeldeten Konto-ID. Für die Dateien der
  lokalen Gastbibliothek sind nur im lokalen Profil die eigene ID, die Seite,
  die Identität und die Kartenzahlen der gewählten Liste zulässig.
  Eine Kopie mit neuer ID und eine inhaltlich veränderte Liste übernehmen
  keine Ergebnisse der Vorlage.
- Maßgeblich ist, wer das gewählte Deck gespielt hat. „Mensch“ umfasst alle
  menschlichen Spieler dieser Liste. Jede Steuerung zeigt die Gesamtzahl der
  Partien und zählt jede unterschiedliche gegnerische Kartenliste einmal.
  Bei einer bis vier Partien weist der Dialog auf die geringe Datenbasis hin.
- Beim Speichern und Importieren berechnet die gemeinsame Messlogik die
  Kennzahlen aus den ausgewählten Partien der betroffenen Decks.
  Spielformat, Punkteziel, KI-Stärke, Gegnersteuerung und Softwarestand
  teilen die Anzeige nicht weiter auf. Die detaillierte Auswertung per CLI
  behält ihre Vergleichsgruppen.
- Der Dialog bevorzugt eine überprüfte Nachmessung der Fassung 3 gegenüber
  Fassung 2 desselben Spiels. Beide Datensätze bleiben für die getrennte
  historische Auswertung per CLI erhalten. Fehlende Werte erhalten einen Hinweis,
  eine gemessene Null eine Markierung am Nullpunkt. Abweichende Fallzahlen
  und ausgebliebene Starts stehen direkt an der Kennzahl. Ohne vergleichbare Partien erscheint ein eigener Hinweis.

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

### Deckzweck und Strategie

[Projekt First Blood](projekt-first-blood.md) dokumentiert die Bestandsaufnahme
für Runner und Korp. [FB-01](first-blood-fb-01.md) ordnet die bestehenden
Ziele ein und legt die Referenzfälle fest. [FB-02](projekt-first-blood.md#erster-auswertungsschritt)
wertet Kartenfakten für Standarddecks und eigene Listen nach denselben
Kriterien aus. [FB-03](first-blood-fb-03.md) ordnet Siegwege und
Kartenrollen ein. [FB-04](first-blood-fb-04.md) prüft, welche Teile
eines Siegwegs für eine bestimmte KI belegt sind. [FB-05](first-blood-fb-05.md)
beschreibt die Anzeige in Standardanleitung und Editor sowie den KI-Hinweis vor dem Start.
Die [Abnahme in FB-06](first-blood-fb-06.md) schließt Phase 1 ab.
Zugriffsersatz und ICE-Unterstützung sind korrigiert. Phase 1 ließ die KI unverändert.
Anleitungen bleiben Standarddecks vorbehalten.

[FB-07](first-blood-fb-07.md) und [FB-08 mit der ersten Abnahme in
FB-14](first-blood-fb-08-fb-14.md) sind abgeschlossen. Der
[Arbeitsplan für Phase 2, Fassung 3](projekt-first-blood-phase-2.md)
grenzt die Aufgaben der Deckanalyse ein. [FB-09](first-blood-fb-09.md)
belegt den Bedarf des Runners bei der indirekten Suche und zeigt,
welche Informationen zur Korp bereits vorliegen. [FB-10](first-blood-fb-10.md)
zeigt, wie die Handentwicklung den möglichen Zugang zum Chip im Versuch
liest. Die [Abnahme des Deckwissens](first-blood-fb-14-deckwissen.md)
führt die Gegenproben und die offenen Fragen zur Spielwirkung zusammen.
Den Einsatz im Spiel verantworten die Runner-KI und die
Korp-Planung mit [Meister](../ai/projekt-meister.md#zusammenarbeit-mit-first-blood).

Die [interne Übersicht](deck-purpose-classification.md) unterscheidet Turnier-,
Allround-, Einsteiger-, Fun-, Experimental- und Kartentestdecks. Bei unklarer
Absicht bleibt der Zweck offen. Deckauswahl und Editor zeigen die Hauptklasse,
wenn neben dem Namen oder der Feldbezeichnung Platz ist. Die Anleitung
nennt Deckzweck, Strategie, Schwierigkeit und Tempo. Die gemessene
Deckleistung bleibt eine eigene Anzeige.

Die [Daten für die Anzeige](../../../apps/web/features/decks/standard-deck-purpose.ts)
sind an Deck-ID und Version gebunden. Bei Änderungen an Katalog, Anleitung
oder Einstufung die Daten erneut abgleichen. Interne Begründungen und
offene Kandidaten bleiben außerhalb des Webclients.

Bei einer neuen oder geänderten Liste die [Zuordnung](deck-purpose-classification.json)
mit der aktuellen Deckversion, Kartenmenge und Anleitung abgleichen. Der
[Deckbau-Skill](../../../.agents/skills/netgrid-deckbau/SKILL.md) beschreibt
die Prüfung und die Auswertung nach der [Methode](deck-purpose-method.md).

[Deckbau und Decklabor](deckbuilding.md) verbindet die Klassifikation
mit der Prüfung an konkreten Partien und beschreibt den Klassenfilter.

### Neues Standarddeck anlegen

Lege für jedes neue Standarddeck bei der Aufnahme in den aktiven Katalog
unter seiner `standardDeckId` im [Namenskatalog](../../../apps/web/i18n/standard-deck-names.json)
einen Namen auf Deutsch (`de`), Englisch (`en`) und Französisch (`fr`) fest.
Übersetze redaktionelle Zusätze und behalte historische Originaltitel und
Personennamen gemäß dem [Sprachvertrag](../localization/translatable-ui.md#standard-deck-names) bei.

Der [Katalogtest](../../../apps/web/i18n/standard-deck-names.test.ts) prüft
für alle aktiven Standarddecks, ob die drei Namen vorhanden und nicht leer sind.

## Chrysalid Matrix und Repeat Intrusion Patterns

[Acht Standarddecks in Revised Constructed](chrysalid-rip-standard-decks.md)
stellen pro Set zwei Runner- und zwei Korp-Spielweisen vor.

## Wartungsfenster in Revised Constructed

Die [sechs Decklisten im Vergleich](maintenance-window-standard-decks.md)
zeigen die Stückzahlen für drei Runner- und drei Korp-Decks. Jedes enthält
45 Karten ausschließlich aus `maintenance-window`. Jede Korp spielt
18 Agendapunkte. [Katalog](../../../data/decks/standard-deck-catalog-1.0.0.json)
und [DE-/EN-Anleitungen](../../../data/decks/standard-deck-guides-2.0.0.json)
führen Stückzahlen, Eröffnung, Spielplan und Grenzen.

| Seite | Deck | Version | Was trägt den Plan? |
| --- | --- | --- | --- |
| Runner | Umweg übers Archiv | 1.2.0 | Geisterstadt sammelt bei Archiv-Runs Marker für Umgehungen. Rückholfaden birgt Programme. Dreibrücken bezahlt Besuche verschiedener Zentralen. Elster fängt verbrauchte Programme auf. |
| Runner | Restwert-Express | 1.2.0 | 13 Hardwarekarten, vier Verkäufe und drei Werkstätten versorgen Spindel S-2. Die zweite Wirbelsäule spart Aktionen. Für Frisch zusammengesteckt bleibt ein eigenes Installationsziel auf der Hand. |
| Runner | Gestohlenes Feuer | 1.0.0 | Fünf Prometheus, fünf Belegschaftskassen und drei Für geleistete Dienste machen den Universalbrecher zum Kern. Panorama oder Durch die Funken nutzen ein bezahlbares Zugriffsfenster. Lazarus IX schützt die Investition. |
| Korp | Noch eine Tür | 1.2.0 | 16 ICE. Mika Noll und Restpostenbörse speisen das Archiv. Servicebucht und Schrottfresser konkurrieren um die besten Stücke. Drei 3/2-Agenden schaffen frühe Wertungen. |
| Korp | Zoll oder Zunder | 1.2.0 | 14 ICE. Zwei Nemesis-Abwehrzentralen ergänzen Bitte ausweisen. Verschleiß bereitet Einsatzprotokoll vor. Vier Außendienstbudgets finanzieren den Aufbau oder bestrafen Tags. |
| Korp | Schichtwechsel | 1.0.0 | 15 ICE. Sechs 3/2-Agenden und vier Linie Neun ermöglichen schnelle Wertungen. Nordkai Leasing und Altes Serverrack finanzieren die zweite Verteidigungslinie mit Jormungand, Tribunal und Möbius. |

Die sechs Listen zeigen 42 verschiedene Runner- und 46 verschiedene
Korp-Karten, darunter alle zwölf neuen Karten. Zuvor waren es 27 und 33.
Sibyl und Bauplan nach Maß bleiben in Unlimited vertreten. Über alle
Standarddecks steigt die Zahl verschiedener Wartungsfenster-Karten von
96 auf 113. Die fünf Unlimited-Listen behalten ihre Stückzahlen.
Die folgenden Messungen beziehen sich auf frühere Fassungen.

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
