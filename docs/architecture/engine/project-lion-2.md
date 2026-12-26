# Project Lion 2 – Unterbrochene Spielaktionen zuverlässig fortsetzen

**Planfassung 2 vom 26.12.2026 · Vollständig abgenommen und lokal in `main` integriert**

Die [Gesamtabnahme](#lion-18--gesamtabnahme) führt die Ergebnisse des
[Restprogramms](#restprogramm-ab-61d0c86bb8) zusammen. Die
[zweite lokale Übernahme](#übernahme-des-restprogramms) umfasst LION-13
bis LION-18 einschließlich A-05 und A-06.

Die erste Lieferung umfasst **LION-12a bis 12c und die Teilabnahme LION-18a**.
Die Engine schließt beim Run-Beginn jeden Marker samt seinen Reaktionen
ab, bevor der nächste Marker, die Annäherung oder der Zugriff beginnt.
Die [Teilabnahme](#teilabnahme-18a) gilt für die geprüften Abläufe
auf `codex/project-lion-2`. Die [lokale Übernahme](#lokale-übernahme)
führt die Prüfungen am gemeinsamen Stand. Die ursprünglichen Fehlerbeschreibungen und
der Startprompt dokumentieren die Ausgangslage vor dieser Lieferung.

[Arbeitsstand](#arbeitsstand) · [17 Reviewentscheidungen](#entscheidungen-zu-allen-17-befunden) ·
[Regeln und Architektur](#regeln-und-architektur-für-die-erste-lieferung) ·
[Prüffälle](#reproduktion-und-befunde) · [Arbeitsaufträge](#arbeitsaufträge) ·
[Aufwand](#aufwand-und-grenzen) · [Startprompt](#startprompt-für-einen-neuen-chat)

## Arbeitsstand

| Schritt | Voraussetzung | Stand | Ergebnis oder nächster Nachweis |
| --- | --- | --- | --- |
| [Lion 1](project-lion.md#lokale-übernahme) | LION-01 bis 11 mit 01a und 01b | Abgeschlossen | Lokaler Merge `e2368b0682` einschließlich fünf nachgeprüfter Korrekturen. |
| Diagnose und Planfassung 1 | Zusammengeführte Engine | Abgeschlossen | F1 bis F3 auf `e2368b0682` mit synthetischen Spielstellungen beobachtet. |
| Review A und Review B | Identische Prüffassung 1 auf `60358295c2` | Abgeschlossen | Acht Regel- und neun Architekturbefunde. Beide Instanzen halten LION-12 nach Anpassungen für startklar. |
| Gemeinsame Auswertung | Beide Berichte und Gegenproben | Eingearbeitet | Planfassung 2 grenzt die erste Lieferung ab. Die Auswertung ist keine Abnahme des künftigen Codes. |
| [LION-12a](#lion-12a--fehler-sichern) | Startauftrag für die erste Lieferung | Abgenommen | [Vorher-Nachweise](#nachweis-12a) auf `15b4a32f22`. |
| [LION-12b](#lion-12b--rückkehr-und-belege-korrigieren) | 12a geprüft | Abgenommen | [Schadensfolge und Belege](#nachweis-12b). |
| [LION-12c](#lion-12c--übergänge-nachweisen) | 12b geprüft | Abgenommen | [Übergänge und Kosten](#nachweis-12c). |
| [LION-18a](#lion-18a--erste-lieferung-unabhängig-abnehmen) | 12a bis 12c | Abgenommen | [Teilabnahme und Grenzen](#teilabnahme-18a). Hier endet der Startauftrag. |
| [Lokale Übernahme](#lokale-übernahme) | Separater Übernahmeauftrag | In `main` | Merge `52a30530c3` mit dem Decklabor-Stand `5fc45cb704`. |
| [LION-13](#lion-13--tag-schaden-ohne-run-marker) | Eigener Folgeauftrag | Untersuchung abgenommen | [Untersuchung B-08](#nachweis-lion-13). Korrektur in [13b](#lion-13b--tag-schaden-korrekt-fortsetzen). |
| [13b bis 16](#restprogramm-ab-61d0c86bb8) | LION-13 | Abgenommen | Tag-Schaden und bezahlte Folgen korrigiert, getrennte Rückwege und Listen geprüft. |
| [A-05](#a-05--herkunft-und-ersatz-des-schadens) und [A-06](#a-06--korp-reihenfolge-am-run-beginn) | Gesonderter Folgeauftrag | Abgenommen | Korp-Ersatz und Reihenfolge gemischter Marker. |
| [LION-17](#lion-17--zustände-und-speicherbedarf) | Geänderte Varianten | Abgenommen | Zuordnung und Messung am Produktstand. |
| [LION-18](#lion-18--gesamtabnahme) | Teilabnahme und Restprogramm | Abgenommen | Alle acht Schritte abgeschlossen. |
| [Übernahme des Restprogramms](#übernahme-des-restprogramms) | Separater Übernahmeauftrag | In `main` | Merge `4dc5251dae` mit zwölf gezielten Integrationsfällen. |

Nach einem Start je Schritt Status, Revision, Belege, Reviewurteil,
Korrekturen, Nachprüfung und Restpunkte hier nachführen. Eine angenommene
Empfehlung ist noch kein behobener Fehler. Eine Teilabnahme schließt
weder Folgeaufträge noch das gesamte Projekt ab.

### Nachweis 12a

Basis `15b4a32f22` wie im Vergleich mit `60358295c2`. Plan aus dem Hauptcheckout
mit SHA-256 `D09FEC62A9BBCD50BD4E29A08A95E3A073071505D1A795DD36B2024DAD0C99E7`
übernommen. Die folgenden Beobachtungen gelten für diese Engine vor 12b.
[Diagnose](../../../tests/project-lion/marker-diagnosis.ts) mit
`corepack pnpm exec tsx tests/project-lion/marker-diagnosis.ts` auf dem
12a-Commit wiederholen. Die [Stellungen](../../../tests/project-lion/marker-fixture.ts)
verwenden die Sollwerte der fünf CardSpecs aus der Grundtabelle.
Jede Zeile enthält nach jeder Aktion Version, Hand, Hirnschaden, Tags,
Credits, Klicks, Zufallsdifferenz, Sieger, Run, Phase, Annäherung, Wahl,
Optionen, Seite, Angebote, D/A, Art, Pakete in Reihenfolge, Restkopien,
Endauftrag, Stapel, Schadensnummer, Markerposition, Anzahl und weitere Effekte. JSON vor Antworten und Replay gegen Endhash.

- F1 bei allen fünf Quellen, mit 214 und 396 auch nach Quellenwahl.
  Direkt stets Korp-Sieg. Bei 439 und 467 mit persönlichem Halt öffnet
  nach Pass die Apotheke mit einer bzw. null Karten. Ziehen rettet,
  Verzicht tötet. Bei 679 ersetzt der eingereichte HQ-Run nach dem
  Ziehen Run 6 durch Run 8. Bei 342 steht die Annäherung schon während
  der Ziehwahl fest.
- F2 mit Halt oder Hardware fehlt der Markerbeleg beim Treffer, die
  Ziehantwort erzeugt 0/0. Ohne Apotheke liefern zwei Pässe bei 439
  nacheinander 2/2 und 4/4. F3 nach Verzicht und letztem Pass fehlt
  der tödliche Beleg trotz Korp-Sieg. Auch diese Fehler spielen deterministisch ab.
- Nach 373 oder 724 öffnet mit einer Restkarte und wartender zweiter
  Apotheke bereits die nächste Prävention. Bei 724 wird der Tag-Schaden
  zusätzlich 439 zugerechnet. Nach 1226 bleibt der gebundene Endauftrag
  neben der nächsten Prävention stehen, Pass tötet. Laut 1226 endet der
  Run, laut 732 und Erstschadenvertrag sind die Ansprüche bereits entstanden.
  Deren Vorrang folgt der Planentscheidung. Die Registrierung in
  `runner-counter-effects.ts` liefert die Eingabe, keine Regel zur Wahl.
  Die Mastiff-Erwähnung der Errata betrifft A-05 separat.
- [Kontrollen](../../../tests/project-lion/marker-controls.test.ts) 6/6 grün
  einschließlich zweier regulärer Yank-Zugriffe und Replay. Keine Produktänderung.
  Nachschätzung für 12b 2,5–3 Tage einschließlich Ereignisvertrag,
  zusätzlich etwa 0,5 Tag für die gemeinsame Präventionsdarstellung.
  Sprach- und Projektionsprüfungen in 12c. Gesamtspanne etwa 5,5–8,5 Tage.
- Unabhängiges Review 12a verlangte Korrekturen am Aufbau und Protokoll.
  Für die Assets 1004 und 1005 schützt nun ICE 439 F&E. Diagnose inklusive
  aller Quellen und Restposition erneut ausgeführt, Befunde unverändert,
  alle Endhashes gleich zum Replay, erneut 6/6 Kontrollen. Separate
  Sollproben rot für F1 (erste Wahl), F2 (2/2 am Pass) und F3 (2/1
  beim letzten Pass). Mischfall 439 und 467 meldete als Gesamtart Hirn.
  Nachprüfung abgeschlossen, kein offener Befund für 12a.

### Nachweis 12b

Ausgang `104b9dc79a`. Die drei roten Sollproben werden in
[Schadensfällen](../../../tests/project-lion/marker-damage.test.ts) geprüft,
ergänzt um [Verschachtelungen und beschädigte Kopien](../../../tests/project-lion/marker-nested.test.ts)
und den zweiten regulären Run nach zwei Yank-Zugriffen. Der erste
Präventionspass kann bloß einen weiteren Pass öffnen. Der Test wartet
auf den tatsächlichen Abschluss. Die künstliche Gegenreihenfolge vertauscht
nur den Eingang der Regel und stellt ihn vor der ersten Antwort zurück.
Kein Korp-Angebot. Der alte Rückweg und alle vier Aufrufe sind aus
Produktcode und Tests entfernt.

Das unabhängige Review verlangte Nacharbeit. Betrag und Fenster, laufende
Ziehzahl, Restkopien und tatsächlicher Run-Endauftrag sind jetzt unabhängig
gebunden. Ein fehlendes Fenster darf keine Hauptaktion ermöglichen. Die
Eingangsprüfung für andere Aktionen ist auf wartende Aufträge begrenzt.
Aufschübe von 1049 erscheinen einzeln in Wirkungsreihenfolge mit der
Markerquelle. Die statische Nachprüfung bestätigte die Änderungen und
benannte noch einen Endauftrag ohne Quelle. Auch dieser wird abgewiesen.

Nachprüfung mit 69 Markerfällen, 99 Engine-Fällen zu Stapel, Erstschaden,
Choice-Auflösung, öffentlichen Belegen, Bezahltem Stresstest und Schlaghund,
drei gezielten bisherigen Run-Fällen und dem ersten HTML-Fall für 342.
Shared und Engine typgeprüft, Engine-Struktur, Choice-Zugriff und Paketgrenzen
grün. Die Sprach- und Transportprüfung ist in [12c](#nachweis-12c) dokumentiert.

### Nachweis 12c

Ausgang `2a5353ab5f`. [Spielereingaben](../../../tests/project-lion/marker-players.test.ts)
über die menschliche Angebotsbindung, den Testspieler und die native
KI-Eingabe mit vorgegebener Entscheidung verglichen. Das prüft Wissen,
Kosten, Auswahl, Zustandswechsel und Replay, keine Strategiegüte. Falsche
Seite, Version, Aktion, Ziele und Optionen, Wiederholung, falsche Wahl
im nächsten Fenster und fehlende Credits bleiben ohne Wirkung.

Die [SQLite-Proben](../../../tests/project-lion/stack-persistence.test.ts)
starten mit einer vorbereiteten Stellung und eigenem Journal. Nach jeder
Aktion Wiederöffnung, Reconnect beider Seiten, Vergleich mit dem nativen
Lauf und Replay einschließlich Zufallsbelegen. Ersatz, Prävention, 679,
privater Abwurf, beide Apotheken, Steuer, 373, 724, 1226, Korp-Verteilung
und zweites Paket abgedeckt. Bei 373/397 oben auf dem Stapel bleiben
die Korp-Sichten bis zur Offenlegung gleich, auch mit persönlichem Halt.

Undo war nach verdecktem Handverlust gesperrt, nach der Ziehung in die
Steuerfrage jedoch möglich. Neu gezogene Karten setzen jetzt die
[Informationssperre](../maintenance/action-persistence-contract.md#unterbrochene-aktionen).
Eine spätere öffentliche Verteilung ohne neue Karte ist rücknehmbar.
Die zweite Antwort verwendet denselben Wurf. Alte Matchversion abgewiesen.

Die [HTML-Chronik](../../../apps/web/app/chronicle-marker-render.test.tsx)
prüft Live- und Replay-Ereignisse aus beiden Sichten in DE/EN/FR und
beiden Detailstufen. Die zusätzliche doppelte Zerstörungsmeldung von 342
im ausführlichen Modus entfällt. Geprüft sind auch 340, Verzicht, Ziehen,
Mischschaden und Flatline. Keine Browserabnahme oder Altdatenmigration.

Das unabhängige Review hat eine private Instanzkennung in der öffentlichen
Apothekenantwort nachgewiesen. Die Wahlkennung bezeichnet jetzt Zug,
Antwortnummer und Zustandsversion. Die Engine prüft die Kopie separat.
Die Nachprüfung bestätigt die Trennung. Beide Antworten, Crash und
Steuer sind zusätzlich auf die konkrete Kennung in Korp-Sicht,
Angeboten, KI-Eingaben, Serverantworten, Reconnect und Replay geprüft.
Im Ereignistest die bereits auf der Basis vorhandene private
`actorReferences`-Bindung in der exakten Erwartung ergänzt.

Nach der Korrektur 118 Fälle zu Markern, Spielern, Sicht und Persistenz,
78 Engine-Fälle zu Ereignissen, Erstschaden, Bezahltem Stresstest und
Schlaghund sowie 23 Webfälle grün. Dazu Typprüfungen für Engine und Web.
Die zusätzliche SQLite-Probe mit Crash und 525 sperrt Undo auch beim
zweiten Kartenzugang. Die fünf Auszahlungen sowie die TRAP- und
Schlaghund-Kontrollen aus 12b und dem SQLite-Lauf bleiben gültig.
Kein offener Befund des unabhängigen Reviews.

#### Messreihe

Für 18a nach den letzten Korrekturen wiederholt. Größen, Tiefen und
Schrittzahlen stimmen in allen 14 Reihen mit 12c überein. Die Tabelle
nennt die Zeiten der Abschlussmessung.

[Messprogramm](../../../tests/project-lion/measure-markers.ts) mit
`node --require tsx/cjs tests/project-lion/measure-markers.cjs --reference`
und anschließend ohne `--reference`. Der [Starter](../../../tests/project-lion/measure-markers.cjs)
liest für den Vergleich die geänderten Engine- und Shared-Quellen aus
`104b9dc79a` nur im Messprozess. Node 24.22.3, zehn Warmläufe und sieben
Blöcke à zehn Folgen. Zeit je Folge in ms als Median mit Minimum und
Maximum der Blockmittel. JSON in UTF-8 mit leerem Journal von der
Ausgangslage über sämtliche Halte bis zum Ende. Die Tiefen betreffen
Ausführungsstapel und `tagAvoidanceDrawFrames` an den Aktionsgrenzen.

| Fall | Schritte | ms (min–max) | Tiefe Ausführung / Tag | Bytes in Reihenfolge |
| --- | ---: | --- | --- | --- |
| Ohne Marker 12a | 1 | 4,145 (3,547–4,689) | 0 / 0 | 16235 → 16704 |
| Ohne Marker neu | 1 | 3,951 (3,760–4,502) | 0 / 0 | 16235 → 16704 |
| Zweimal Pass 12a | 3 | 6,485 (5,949–7,494) | 0 / 0 | 16103 → 18522 → 18794 → 17066 |
| Zweimal Pass neu | 3 | 6,480 (5,917–6,957) | 1 / 0 | 16103 → 18678 → 18961 → 17077 |
| Pass, Ziehen, Pass 12a | 4 | 7,828 (7,737–8,376) | 0 / 0 | 16258 → 18649 → 18238 → 18920 → 17192 |
| Pass, Ziehen, Pass neu | 4 | 8,768 (8,515–9,359) | 1 / 0 | 16258 → 18805 → 18393 → 19087 → 17203 |
| Direkt | 2 | 5,804 (4,639–7,732) | 1 / 0 | 16265 → 18353 → 17164 |
| Persönlicher Halt | 4 | 7,246 (7,002–7,565) | 1 / 0 | 16304 → 18136 → 18392 → 18418 → 17203 |
| Crash | 4 | 7,175 (6,971–7,968) | 2 / 0 | 16900 → 19055 → 19866 → 18993 → 17799 |
| Ersatz bis Lampenwahl | 6 | 8,929 (8,561–9,471) | 1 / 0 | 16940 → 19535 → 19623 → 19145 → 18577 → 18405 → 17797 |
| 373 | 8 | 11,632 (11,372–12,623) | 2 / 0 | 16978 → 19572 → 19228 → 19420 → 20494 → 19123 → 19322 → 19817 → 17925 |
| 724 | 8 | 12,609 (12,034–17,179) | 2 / 0 | 17182 → 19776 → 19432 → 19625 → 21125 → 19551 → 19750 → 20245 → 18352 |
| 1226 | 7 | 11,822 (10,443–13,041) | 2 / 0 | 17245 → 19839 → 19496 → 19688 → 20828 → 19465 → 19664 → 17686 |
| Korp-Verteilung | 4 | 8,183 (7,490–11,679) | 2 / 0 | 17747 → 19844 → 20629 → 19855 → 19049 |

Die drei Vergleichspaare erreichen jeweils dasselbe ICE mit gleicher
Hand, gleichen Credits und null bzw. vier Zufallsschritten. An den
vergleichbaren Markerhalten kommen 155 bis 167 Bytes hinzu. Die
Tag-Reaktionen parken hier keine weitere Ziehung auf dem Tag-Stapel.
Die Folge mit Apotheke dauerte im Median 0,940 ms länger. Die zwei
Pässe lagen 0,005 ms, der normale Run 0,194 ms unter der Vergleichszeit.
Das sind lokale Stichproben, keine allgemeine Laufzeitgrenze.

### Teilabnahme 18a

Geprüft wurde die erste Lieferung vom Ausgang `15b4a32f22` über
`104b9dc79a` (12a), `2a5353ab5f` (12b) und `2c71b47bb1` (12c) bis
zu den im Abnahmecommit nachgeprüften Korrekturen. Der unabhängige
Reviewer hat die folgenden Ergänzungen ausgelöst.

- Bei **Mastiff vor Tangle mit 1049** konnte der spätere Aufschub
  die Quelle des tatsächlichen Treffers überschreiben. Jetzt gehören
  1/1 Hirnschaden zu 467 und die drei aufgeschobenen Punkte zu 1005.
  [Beide Wirkungsfolgen](../../../tests/project-lion/marker-damage.test.ts)
  sind einzeln belegt.
- **724 ohne Präventionsfenster** hatte einen Einzeleffekt, aber keine
  Aktionssumme. Jetzt zählen auch allein abgeschlossene Tag-Schäden.
  Nach der Steuer 2/2 bzw. tödlich 2/1 aus 724, kein neuer Markerbeleg
  bei offener zweiter Apotheke. Der [SQLite-Test](../../../tests/project-lion/stack-persistence.test.ts)
  sperrt Undo nach dem Abwurf. Die Gegenprobe mit einer 724 und 525
  ohne Marker ändert keine Reihenfolge.
- [Import und erste Antwort](../../../tests/project-lion/marker-nested.test.ts)
  prüfen die Bindung der Markerfenster an Seite, Entscheidung und Version.
  Die Korp konnte vorher in einer beschädigten Kopie den Runner-Pass
  einreichen. Eine fremde Zugfortsetzung ist während der Markerreaktion
  unzulässig. Eigene Zusatzproben zeigten fehlende Ereignisquelle oder
  Nutzdaten und eine verfälschte öffentliche Apothekenkennung. Der Import
  weist auch sie mit Diagnose ab und die Antwort bleibt wirkungslos.

| Entscheidung | Abnahme und Grenze |
| --- | --- |
| A-01, B-01 | F1, beide Einstiege, letztes Paket, HQ/F&E, 679 und abgewiesener Zweit-Run in [12b](#nachweis-12b). |
| A-02, B-04 | F2, getrennte Beträge und Handbewegungen, Mischtypen, 234, 1049, 1279 und direkter 724-Treffer. |
| A-03 | [12c](#nachweis-12c) und HTML-Nachprüfung für 724. 342 wird genau einmal als Kosten genannt. |
| A-04 | F3, tödliches erstes, mittleres und letztes Paket sowie tödliche Kindwirkung, keine Folgeaktion. |
| A-07 | Alle fünf Arten mit und ohne Halt. [Zwei reguläre Yank-Zugriffe](../../../tests/project-lion/marker-controls.test.ts), zweiter Run und Verfall. |
| A-08 | Leerer Stack, Crash, 525, zweite Kopie, private Optionen und verdeckte Zwillinge in 12b/12c. |
| B-02 | 373, 724, Zahlung, Verzicht und zweite Apotheke vor dem nächsten Paket einschließlich Speicherung. |
| B-03 | 1226 mit und ohne ICE, einer und zwei Kopien, gebundenem Ende und abgewiesener fremder Run-ID. |
| B-05 | Beschädigte Eltern und Kinder, Restbetrag, Reihenfolge, Wahl und Run-Endauftrag. Auch Bezahlter Stresstest vor der Korp-Verteilung. |
| B-06 | Ein Rückweg mit höchstens zwei belegten Einträgen in der [Messreihe](#messreihe). Die drei Lion-1-Aufrufer bleiben funktionsfähig. |
| B-07 | [Inventar](#welche-daten-die-engine-behalten-muss) der Ausgangsrevision erhalten. Die Markerfortsetzung ist im Run und Stapel gebunden. |
| B-09 | [Messreihe](#messreihe) mit Vergleich gleicher Arbeit, Speicher je Halt und beiden Stapeltiefen. |

**Bei der Teilabnahme zurückgestellt** wurden drei weitere Entscheidungen.

- **A-05** betrifft das fehlende Korp-Ersatzangebot von Agenda 64.
  Keine Korrektur oder Abnahme dieses Angebots.
- **A-06** betrifft die Korp-Wahl zwischen verschiedenen gleichzeitigen
  Quellen. Die Engine verarbeitet die vorgegebene Folge. Die künstlich
  umgekehrte Eingabe prüft die Ausführung. Die endgültige Regel und
  eine echte Wahl bleiben offen.
- **B-08** betrifft den Vorrang bei Ziehsteuer und Tag-Schaden ohne
  Run-Marker. Die gemeinsame Belegkorrektur entscheidet diese Frage
  nicht. [LION-13](#lion-13--tag-schaden-ohne-run-marker) bleibt separat.

**Urteil.** Der unabhängige Reviewer befürwortet die Teilabnahme nach
den Korrekturen. Er bestätigte die Ablehnung von sieben manipulierten
Fenstern und vier reguläre Gegenproben. Auf dem korrigierten Stand
bestanden 95 Marker-, Spieler- und SQLite-Fälle, 115 Engine-Fälle und
23 Webfälle. Enthalten sind die drei Lion-1-Aufrufer, die gemeinsame
724-Projektion sowie die HTML-Chronik in beiden Sichten und Detailstufen
für DE/EN/FR. Engine und Web typgeprüft, Engine-Struktur, Choice-Zugriff
und Paketgrenzen grün. Die Zahlen überschneiden sich mit den früheren
Nachweisen und werden nicht über Pakete addiert.

F1 bis F3 und die Zusatzfälle im beauftragten Umfang sind abgenommen.
Kein offener Befund zu Ausgang, Rückweg, Beleg oder Sichtschutz in
diesem Umfang. Keine Aussage zu allen möglichen Kombinationen,
keine Browser- oder Gesamtabnahme. Der Startauftrag endete mit dem
lokalen Abnahmecommit `1c51da3bbf`.

### Lokale Übernahme

Auf gesonderten Auftrag wurde `main` auf den geprüften Merge
`52a30530c3` vorgezogen. Der gemeinsame Stand enthält LION-12a bis
LION-18a und die Änderungen des Decklabors bis `5fc45cb704`.
Die Ereignisbildung, die Typ-Exporte und der Sichtschutzvertrag ließen
sich konfliktfrei zusammenführen.

Zwei [Ereignistests](../../../packages/engine/src/game/events/build-event.test.ts)
setzten die auslösende Seite mit der zahlenden Seite gleich. Der
korrigierte Aufbau prüft die eigene Runner-Aktion und eine Korp-Reaktion
getrennt. In beiden Fällen erhält allein der Runner die Kennung der
unterbrochenen Aktion. Die öffentliche Undo-Sperre für neu gezogene
Karten bleibt davon unabhängig.

Am gemeinsamen Stand bestanden 235 gezielte Tests. Davon entfielen 34
auf Engine-Ereignisse, Zahlungsfenster und Kartenreferenzen, 100 auf
Marker, Spieler, Sichtschutz, SQLite, Undo und Replay, 88 auf die
KI-Fortsetzungen bei Run-Beginn und Zahlung sowie 13 auf die HTML-Chronik.
Shared und Engine bestanden die Typprüfung. Engine-Struktur, Choice-Zugriff
und Paketgrenzen waren grün. Für unveränderte Pfade gelten die Nachweise
der Teilabnahme. Die Übernahme umfasste LION-12 und 18a.

### Nachweis LION-13

**Umfang.** Untersuchung von B-08 auf `2ac3543897`. Der bestehende Worktree
wurde vor der Arbeit von `52a30530c3` per Fast-Forward auf lokales `main`
gebracht. Karten, produktive Engine und Speicherformat blieben unverändert.

**Regelentscheidung für NETGRID.** Die
[Notfallvollmacht 724](../../../packages/cards/src/specs/maintenance-window/mw_c53_emergency-mandate.card-spec.ts)
reagiert auf den ersten tatsächlichen Tag-Erhalt je Seitenzug. Jede Kopie
verursacht ein [eigenes Schadensereignis](damage-runtime-architecture.md#schaden-nach-dem-ersten-tatsächlichen-tag-erhalt).
Laut [Erstschadenregel](../card-rules/first-damage-draw.md#ausführung-und-unterbrechungen)
warten weitere Treffer auf die Entscheidung aller gebundenen Apotheken
und die vollständige Abwicklung angenommener Ziehungen. Auch die
[Zwischenziehung von 732](../../../packages/cards/src/specs/maintenance-window/mw_r52_all-night-pharmacy.card-spec.ts)
unterliegt [525](../../../packages/cards/src/specs/originalset-v1/onr_v1_313_city-surveillance.card-spec.ts).
Die [Errata zu City Surveillance](../../source/Netrunner%20Errata%201.70.md)
bestätigen die Steuer je tatsächlich gezogener Karte. Die Priorität
folgt aus den NETGRID-Verträgen.

Damit gilt nach `take_tag` und tatsächlichem Empfang die Folge **erstes
Paket abschließen → 732 samt eigener Steuer → nächstes Paket → äußere
Ziehung fortsetzen**. Die äußere Quelle ist schon beantwortet. Ein innerer
Tag löst die Agenden nicht erneut aus. Vermeidung verbraucht den ersten
Empfang nicht. Bei Flatline fallen alle offenen Folgeaufträge weg.

**Beobachtung mit unveränderten Regeln.** In den
[SQLite-Fällen](../../../tests/project-lion/stack-persistence.test.ts)
beginnt der Runner ohne Run und Marker mit zwei Handkarten, einer installierten
Apotheke und aktiver 525. Die Stellungen sind vorbereitet. Ab `draw_card`
werden angebotene Aktionen gespielt. Nach jedem Schritt prüft ein neu geöffneter
Dienst Zustand, Hash, Zufall, Replay und Reconnect beider Seiten.

| Weg | Beobachtete Folge |
| --- | --- |
| Eine oder zwei 724, äußere Steuer bezahlt oder Tag mit regulärer 373 vermieden | Hand drei, null Tags, kein Treffer. Ein Credit bzw. die 373 verbraucht. |
| Eine 724, Empfang und Ziehen | Nach 2/2 bei Hand eins öffnet 732. Hand zwei nach dem Ziehen. Ein Tag und ein Credit bezahlt oder zwei Tags ohne Zahlung. Kein weiterer Treffer. |
| Zwei 724, direkt oder mit 340 und zweimal Pass | 2/2 und 2/1, drei Zufallsziehungen und Flatline. Direkt endet die Partie auf `take_tag`. Nach dem ersten Pass wartet 732 bei Hand eins, während schon die zweite Prävention offen ist. |
| Zwei 724, anfangs leere Hand, Pass bei 373 | Erster Treffer 2/1 tödlich. Kein zweiter Treffer, keine Ziehung, keine offene Fortsetzung. |

**Zusatzprobe mit einer 724.** Bei der aktivierten Dreifachziehung von
732 kostet die Aktion einen Klick und einen Credit. Nach dem Tag für
Karte eins und dem Treffer von 2/2 wartet die Apotheke. Die Engine
zieht und versteuert erst Karte zwei und drei, dann die zusätzliche
Karte der Apotheke. Insgesamt vier gezogene Karten, vier ausgegebene
Credits samt Aktivierung, ein Tag und vier Karten auf der Hand. Das
zeigt, wo die äußere Ziehung heute fortgesetzt wird. Für eine laufende
aktivierte Mehrfachziehung ist die Reihenfolge weniger ausdrücklich
festgelegt als zwischen zwei Treffern. Für die Umsetzung empfehle ich,
auch hier die Apotheke vor der nächsten äußeren Karte abzuschließen.

**Ursache.** Die [Schadensliste](../../../packages/engine/src/game/damage/tag-damage-reactions.ts)
geht nach dem Beleg sofort zur nächsten Quelle. Die
[Apotheke](../../../packages/engine/src/game/damage/first-damage-rewards.ts)
wartet auf freie Felder für Ziehung und Tag-Auftrag. Beide bleiben bis
zum Ende der Liste besetzt. Eine Wartebedingung auf die Apotheke allein
würde den Rückweg sperren. Im [umgekehrten Markerfall B-02](../../../tests/project-lion/marker-nested.test.ts)
gehört die Ziehung bereits zum Erstschaden. Dort muss die Tag-Folge zuerst
enden, damit der Runner über die nächste Apotheke entscheiden kann.

**Kontrollierter Versuch.** Nur [im Versuch](../../../tests/project-lion/tag-priority.test.ts)
parkt ein Vitest-Spy die äußere Ziehung, ihren Tag-Auftrag und die restliche
Schadensliste nach dem ersten Paket. Die normalen Karten, Angebote,
Kosten, Treffer und Abwürfe bleiben wirksam. Die sechs Zweige verwenden
JSON vor jeder Antwort und Replay mit demselben Eingriff. Das ist kein
SQLite-Nachweis für einen neuen produktiven Zustand.

- Direkt und mit 340 führt Verzicht auf 732 weiter zur Flatline.
  Nach Ziehen und einem Credit oder einem weiteren Tag entsteht
  **2/2 und 2/2**. Vier Abwürfe, Hand leer, kein Sieger. Die Partie geht
  weiter. Ein späterer Runner-Sieg wurde nicht untersucht.
- Der Versuch zeigt zugleich zwei Fehler einer bloßen Rückgabe an die
  [bisherige Steuerfortsetzung](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts).
  Beim direkten Abschluss überschreibt die äußere Antwort im selben
  Ereignis die innere Zahlung mit `tag` und null bezahlten Credits.
  Bei einem inneren Tag zählt die Differenz zum alten Tag-Bestand für
  die äußere Quelle zwei statt eines Tags. Diese Befunde gelten für
  den Versuch. Der Produktionspfad erreicht diese Zwischenziehung noch nicht.

**Getrennte Kontrolle mit künstlicher 373.** Nur die
[Testvariante](../../../tests/maintenance-window/repair-reactive-group/avoidance-draw-fixture.ts)
zieht bei Vermeidung zwei Karten im Run. Nach dem Marker zieht 732,
zweimal wird bei 525 ein Tag gewählt und mit je einer 373 vermieden.
SQLite erhält die drei verschiedenen Ziehkennungen, beide geparkten
Ereignisse samt Quelle, Index und Tag-Auftrag und die Ziehzahlen
außen bis innen von 1/1/1 über 1/1/2 zu 1/2. Drei weitere Steuerzahlungen
kosten jeweils einen Credit. Vier zusätzliche Karten, null Tags,
anschließend Annäherung. Der [Spezialstapel](../../../packages/engine/src/game/damage/tag-avoidance-followup.ts)
bleibt für Vermeidung erhalten. B-08 hat bereits einen tatsächlichen Empfang.

**Vorgabe für 13b zum Abschluss der Untersuchung.** Am Abschluss jedes Pakets die neue Erstschadenbindung
von einer schon laufenden Ziehung unterscheiden. Restquellen, ursprüngliche
Ziehung und einmaligen Tag-Empfang vor der Zwischenziehung gebunden
aufbewahren. Den Steuerbeleg je Entscheidung erhalten, auch bei gemeinsamem
Abschluss. Danach die Versuchsanordnung durch native Prioritätsprüfungen
ersetzen und die neue Bindung nach SQLite, bei beschädigten Rückwegen
und in der Chronik aus beiden Sichten prüfen.

**Unabhängige Review.** Die lesende Gegenprüfung des Standes auf Basis
`2ac3543897` ergab keine blockierenden Befunde für die Untersuchung.
Beide Hinweise sind eingearbeitet. Der Test prüft die drei anfänglichen
Ziehzahlen bei der künstlichen 373 jeweils gegen eins und die Handzuwächse
separat. Bei der bezahlten 732 protokolliert er die bereits versteuerten
äußeren Karten beim Öffnen der Apothekenwahl. Beide Fälle wurden gezielt
nachgeprüft. Die Abnahme gilt für die Untersuchung. B-08 war auf diesem Stand in der Engine offen.

**Gezielte Prüfungen.** 24 ausgewählte Root-Fälle einschließlich B-02,
B-08, SQLite, TRAP und künstlicher Vermeidung sowie 45 Engine-Fälle
für Erstschaden, Notfallvollmacht, TRAP und die gesonderte Tag-Folge am
Zugende. Typdiagnostik der drei geänderten TypeScript-Dateien und
Formatprüfung ohne Befund. Bei ausführlicher Ausgabe zeigt der Versuch
je Ereignis Steuerentscheidung, bezahlte Credits, der Steuer zugerechnete Tags
und tatsächlich hinzugefügte Tags aus.

```powershell
corepack pnpm exec vitest run --config vitest.root.config.mjs tests/project-lion/stack-persistence.test.ts tests/project-lion/tag-priority.test.ts tests/project-lion/marker-nested.test.ts tests/maintenance-window/repair-reactive-group/runner-engine.test.ts -t "LION-13|synthetic 373|B-08|tag branch|terminal 724|regular non-marker|single tax reaction|generic tag avoidance|reopens every marker|prevents Undo across 724|paid TRAP" --silent=false --reporter=verbose
corepack pnpm --filter @netgrid/engine exec vitest run src/index-tests/mechanics/trap-damage-return.test.ts src/index-tests/mechanics/maintenance-window-emergency-mandate.test.ts src/index-tests/mechanics/maintenance-window-first-damage.test.ts
corepack pnpm --filter @netgrid/engine exec vitest run src/index-tests/releases/card-release-smokes-v123.test.ts -t "Silver Lining advancement history"
```

## Restprogramm ab 61d0c86bb8

Der Folgeauftrag umfasst acht Schritte im bestehenden Worktree
`codex/project-lion-2`. Jeder Schritt setzt den vorherigen geprüften
Stand voraus. Die Zeilen benennen zugleich das Ziel des Paketcommits.
Je Schritt die betroffenen Pfade prüfen, eine frische unabhängige Review
einholen, relevante Befunde korrigieren und nachprüfen. Die Diagnose von
13 bleibt am damaligen Commit reproduzierbar. Keine Integration, kein
Push, keine Bereinigung und keine breiten Testläufe.

| Schritt | Abnahmekriterium |
| --- | --- |
| 13b · Tag-Schaden fortsetzen | B-08 nativ, Steuer und Abwürfe je Quelle, beschädigte Bindungen, SQLite, Replay und Chronik. |
| 14 · Bezahlte Folgen prüfen | Nach Credit-Ersatz richtige Wahl, Seite und Version, keine doppelten Kosten. |
| 15 · Getrennte Rückwege prüfen | Trace und Aardvark, Zerstörungskosten und Installation mit gezielten Kontrollen zu Abbruch, Zahlung und Folgewahl. |
| 16 · Listen prüfen | Wartung, Installation und Abgänge behalten Quellen und Reihenfolge über Unterbrechungen. |
| A-05 · Korp-Schadensquelle binden | PDCA nur für verbleibenden Korp-Schaden nach Schutz, Abwürfe und Ersatz korrekt. |
| A-06 · Gemischte Marker ordnen | Echte Korp-Wahl nach Runner-Quellen, gleichartige Kopien automatisch, beide Run-Einstiege, Spieler, KI und Chronik. |
| 17 · Zustandszuordnung abschließen | Geänderte Varianten und Speicherbedarf am Endstand prüfen. |
| 18 · Restprogramm abnehmen | Unabhängig gegen Plan und Nachweise prüfen. Änderungen seit der Teilabnahme abdecken, Grenzen benennen. |

Für 14 bis 16 gilt die [fachliche Eingrenzung](#weitere-arbeit-außerhalb-der-ersten-lieferung).
Ein nachgewiesener Fehler wird an der zuständigen Stelle behoben.
Unveränderte korrekte Abläufe behalten ihre eigenen Zuständigkeiten.

### LION-13b · Tag-Schaden korrekt fortsetzen

Auf Basis `61d0c86bb8` löst die Engine [B-08](#nachweis-lion-13)
jetzt [nativ](../../../tests/project-lion/tag-priority.test.ts).
Die frühere Versuchsanordnung entfällt. Bei zwei 724 folgt auf 2/2
die Wahl der Apotheke. Nach Zahlung oder einem weiteren Tag überlebt
der Runner 2/2 mit leerer Hand, nach Verzicht endet 2/1 tödlich.
Eine bezahlte Dreifachziehung hält vor Karte zwei an. Die äußere
Entscheidung wird beim tatsächlichen Empfang verbucht. Die innere
Zahlung bleibt im selben Ereignis wie der zweite Treffer sichtbar.

Die unabhängige Review identifizierte vier Lücken. Die Korrekturen
binden Restziehung und Steuerquellen, prüfen auch beide aktiven
340-Fenster, ordnen verschachtelte Tags ihrer Quelle zu und halten
den Abschluss einer durch Danshi ausgelösten Ziehung bis zur zweiten
Karte an. Nachgeprüft mit beschädigten Zuständen vor Import und
Antwort, 448 am Zugbeginn und Lizenz 1282. [SQLite](../../../tests/project-lion/stack-persistence.test.ts)
prüft beide Seiten vor und nach der Zwischenzahlung einschließlich
Replay. Der Spezialstapel für die künstliche 373 bleibt erhalten.

35 gezielte Root-Fälle, 70 Engine-Fälle und 29 Webfälle einschließlich
[Chronik](../../../apps/web/app/chronicle-marker-render.test.tsx) in
DE/EN/FR aus beiden Sichten. Shared, Engine und Lion-Testdateien typgeprüft.
Struktur, Choice-Zugriff und Paketgrenzen grün. Die Nachreview bestätigte
alle vier Korrekturen.

### LION-14 · Bezahlte Folgen

Ausgangsstand `04e5679436`. [Drei Gegenproben](../../../tests/project-lion/paid-returns.test.ts)
erfassten zwei Fehler. Nach Lucidrine, erfolglosem Run und Hirnschaden
öffnete die Engine zwischen den zwei Anika-Erträgen bei Investment Firm
die bereits ausgesetzte Apotheke erneut (`run_end_reward_choice_conflict`).
Außerdem akzeptierte der Import gleichzeitig Zieh- und Abwurfrest
derselben bezahlten Aktion. Jetzt bleiben beide Rückwege gegenseitig
ausgeschlossen. Die Apothekenwahl wartet auf den letzten Ertrag und
erhält ihre neue Versionskennung. Beim Wartungsertrag blieb die
Trace-Reaktion des Runners korrekt erhalten.

Die unabhängige Review verlangte zusätzlich eine Prüfung der ausgesetzten
Quelle und Rückkehrseite. Die gemeinsame [Bindungsprüfung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
lehnt falsche Definition und Seite beim Laden und vor der Antwort ab.
Alte Version und alte Wahlkennung getrennt geprüft. Nach Wiederaufnahme
genau eine Karte, ein Aktionsverbrauch und bei Umleitung von einem der
vier Credits drei neue Poolcredits. 8 Root- und 44 Engine-Fälle einschließlich
Korp-Ziehtransaktion, Abwurf, Runner-Ereignis, Aktionsfähigkeit und Replay.

### LION-15 · Getrennte Rückwege

Ausgangsstand `e579714e36`. [Fragmentation Storm](../../../tests/project-lion/trace-program.test.ts)
behält nach Run-Ende den erfolgreichen Trace über Korp-Zielwahl und
Runner-Schutz. Erst danach gilt die Runsperre für einen Credit. Bei
Cinderella sind Trace und Run schon vor dem Hardwareziel geschlossen.
Die unabhängige Review verlangte eine native Gegenprobe bei Verzicht
auf Aardvark. Beide Zweige zahlen drei Credits genau einmal. Nur beim
Verzicht erhält Worm seine Stärke von +1. Beide schließen den Rückweg.

Beim Testadapter entfällt die Erhöhung nach verhinderter Selbstzerstörung.
Mystery Box, Reservetausch, Bio-Feedback und Programmtausch behalten
ihre eigenen Folgen. Beim bezahlten Tausch ist eine erforderliche
Speicherwahl von der unmittelbar möglichen Installation getrennt.
[Second Spine](../../../packages/engine/src/index-tests/maintenance-window/second-spine.native.test.ts)
behält beim Speichern beide Aufträge derselben Quelle. Vor der Überlastung
endet allein die Handinstallation, bei Verzicht enden beide. 17 Root-
und 71 Engine-Fälle einschließlich Replay. Keine Produktänderung.

### LION-16 · Reihenfolge der Listen

Ausgangsstand `7ff505a4b8`. [Wartung](../../../packages/engine/src/index-tests/mechanics/maintenance-window-back-online.test.ts)
bindet die beiden Verschleißquellen vor dem Bonus-Run. Nach dem
ersten Abgang und dem Speichern bleibt nur die zweite Kopie. Auf
Empfehlung der unabhängigen Review ist nach deren Verzicht auch
das konkrete legale Run-Angebot geprüft. Bei der [Neuinstallation](../../../packages/engine/src/index-tests/mechanics/runner-installation-rewards.test.ts)
bleiben aktive und übrige Quelle über jede Crash-Unterbrechung getrennt.
Die Ziehmengen 1 und 3 sind Testvarianten. Der Wartungsauftrag bleibt leer.

[Mateo](../../../packages/engine/src/game/run/chrysalid-mateo.native.test.ts)
belegt zwei geordnete Pakete einer abgegangenen Quelle, einschließlich
Schutz, Speichergrenze und Abbruch nach Flatline. Kein Nachweis beliebiger
gleichzeitiger Abgänge. Ergänzende Fälle zu mehreren Kelp Tanks, Lizenzen,
Vorrücken, Murphy-Würfen, Reserve, Korp-Installationsmarkern und
Fortabgängen. 64 Engine- und 5 Root-Fälle bestanden. Die Review ergab
keinen Änderungsbedarf an der getrennten Erfassung der Listen.

### A-05 · Herkunft und Ersatz des Schadens

Ausgangsstand `f9819a84af`. [Agenda 64](../../../packages/cards/src/specs/proteus/onr_proteus_006_please-dont-choke-anyone.card-spec.ts)
und die Errata zu *Please Don't Choke Anyone* geben dem Runner Vorrang.
Die Engine bindet die Korp-Quelle an die registrierte Markerdefinition.
Die Wahl speichert die verbleibende Menge am bisherigen Paket. Ereignis,
gewertete Agenda, Optionen, Version und Rückkehrseite müssen zusammenpassen.
Der Markerzuwachs ist eine eigene öffentliche Änderung auf der Agenda.

[Alle fünf Typen](../../../tests/project-lion/marker-pdca.test.ts) mit 0 bis
zum vollen Ersatz geprüft. Nach 340 bleibt bei Cerberus ein Punkt, nach 342
bei Mastiff keiner. Vollersatz verbraucht weder Karte noch Zufallsziehung
und löst die Apotheke nicht aus. SQLite mit Restbetrag und Replay geprüft.
Die unabhängige Review deckte zusätzlich auf, dass ein Fehlwurf von Rifle
über denselben Aufruf wie eine Operation fälschlich PDCA anbot. Mit Wurf 5
reproduziert, am Erzeuger korrigiert und zusammen mit Paid Stress Test
gegengeprüft. Auch der zuvor fehlende öffentliche Auswahlbeginn ist jetzt
mit Quelle und Restbetrag belegt. Zweitprüfung ohne offenen Befund.
8 Root-, 11 Engine- und 14 Web-Fälle einschließlich Beginn, Verzicht,
Teil- und Vollersatz in DE/EN/FR für beide Sichten, live und im Replay.

### A-06 · Korp-Reihenfolge am Run-Beginn

Ausgangsstand `e6319aa76c`. Nach den [Timingregeln](../../source/Netrunner%20Errata%201.70.md)
zu gleichzeitigen Wirkungen (Zeilen 164–175) hat der Runner Vorrang.
Die fünf CardSpecs lösen pro Marker ein eigenes Paket aus. Bei mehreren
übrigen Typen wählt die Korp [das nächste Paket](../../../packages/engine/src/game/run/marker-order.ts).
Auch Cerberus, Mastiff, Cerberus ist legal. Gleiche Kopien derselben
Quelle allein laufen automatisch. Jede Antwort bleibt an Run, erfasste
Mengen und aktuelle Version gebunden. Die Engine verarbeitet erst Schutz,
PDCA und Erstschaden. Danach folgen gegebenenfalls die nächste Wahl,
Aufdeckung 679 und Annäherung. Der Run kostet weiterhin eine Aktion.

Die nummerierten Angebote, Skript und KI-Eingaben führen bei gleicher
Auswahl zum gleichen Hash. Unabhängig davon entscheidet der
[Verteidigungsplan](../ai/corp-plan-contracts.md#reihenfolge-der-marker-am-run-beginn)
im nativen KI-Test bei einer Handkarte für Cerberus, bei vier für Mastiff.
Das prüft die Reaktion auf einen vorgegebenen Run. Die freie Entscheidung
des Runners zum Run war kein Gegenstand dieser Prüfung.

Die unabhängige Review bestätigte Regel, Rückwege und Zuständigkeit.
Ergänzt wurden beide Chronikreihenfolgen sowie die erneute Wahl mit
erstem Treffer. Im Ereignis stehen die Pakete in Spielreihenfolge,
die Chronik zeigt den jüngsten Eintrag oben. 86 Root-Fälle zu Markern,
Schadensfolgen und Spielerangeboten, zusätzlich eine SQLite-Folge mit
PDCA, Apotheke, erneuter Wahl und veralteter Antwort. 3 Engine-, 7 Shared-,
3 KI- und 17 Web-Fälle bestanden. KI-Struktur und Hints, Engine-Struktur,
Choice-Zugriff und Paketgrenzen geprüft.

### LION-17 · Zustände und Speicherbedarf

Am Produktstand `46e976c264` zählt der TypeScript-Parser weiterhin
150 direkte Felder im `GameState`, davon 131 optionale und 46 optionale
mit Präfix `pending`. Die [frühere Zuordnung](#welche-daten-die-engine-behalten-muss)
bleibt als Vergleich erhalten. Die Änderungen liegen in bestehenden Varianten.

| Variante | Erzeuger und erwartetes Ergebnis | Gleichzeitige Arbeit, Abschluss und Verfall |
| --- | --- | --- |
| `pendingAddTagContinuation.receivedTags` | [Tag-Empfang](../../../packages/engine/src/game/damage/damage-event-resolution.ts) bindet auch `0` an die laufende Quelle. Bei später Bindung übernimmt [Ausspielen](../../../packages/engine/src/ability-engine/card-implementation-runtime-onplay.ts) das bereits entstandene Ergebnis. | `card_effect_on_play` hält nächsten Effekt und Credit-Index, `corp_start_turn` und `runner_start_turn` die Quelle und nächste Position, `successful_run_access_replacement` und `run_end_cleanup` die Run-ID, `end_turn_tag` die Quellenfolge mit Position und Zwischensumme. Nach Prävention und Tag-Schaden setzt die jeweilige Variante dort fort. Danach entfällt der Auftrag. Spätere Tags ändern seinen Betrag nicht. |
| `runner_draw_tax.receiptPublished` | Dieselbe Mutation verbucht den Empfang vor einer zweiten Ziehung. Kartenzahl, Steuerquellen und Ziehrest bleiben an die Ziehfolge gebunden. | Beim Schutzfenster neben `pendingTagDamageReactions.resolving`, während der Belohnung in `tagReturn`. Der [Ziehabschluss](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts) übernimmt nur den Rest. |
| `resolving.damageId` und `pendingFirstDamageRewards.tagReturn` | [Tag-Reaktionen](../../../packages/engine/src/game/damage/tag-damage-reactions.ts) binden den Treffer an seine Quelle. Bei Erstschaden parken verbleibende Quellen, ursprüngliche Fortsetzung und gegebenenfalls Ziehung und Tag-Abbau. | `tag_damage` oder `draw_tax_damage` wartet auf die letzte [Apothekenantwort](../../../packages/engine/src/game/damage/first-damage-rewards.ts). Die innere Ziehung belegt die aktiven Felder. Erst danach kehren äußere Ziehung und nächste Quelle zurück. Sieg beendet offene Folgen. |
| Ausgesetzte `pendingChoice` | [Erträge am Run-Ende](../../../packages/engine/src/game/economy/run-end-credit-rewards.ts) oder bei [Wartungseintritt](../../../packages/engine/src/game/economy/maintenance-entry-credit-rewards.ts) bewahren die ursprüngliche Antwortseite. | Während `pendingCorpCreditGainReplacement` entscheidet die Korp. Am Run-Ende bleiben `pendingFirstDamageRewards` und die Runner-Wahl in `pendingRunEndCreditRewards.suspendedChoice` gebunden. Beim Wartungseintritt wartet der offene Trace mit der Runner-Reaktion in `pendingMaintenanceEntryCreditRewards.suspendedChoice`. Nach letztem Ertrag aktualisiert die Engine die Version und bei der Apotheke die Kennung. Alte Antworten verfallen. Zieh- und Abwurfrest derselben bezahlten Aktion schließen einander aus. |
| `run.startDamage.order[].completed` | [Run-Beginn](../../../packages/engine/src/game/run/run-start-damage.ts) erfasst Mengen je Typ. Der abgeschlossene Anteil bestimmt die nächste Nummer. | Mehrere Typen öffnen `corp_run_start.marker_order` ohne Schadensaufruf. Ein offener Treffer hat stattdessen seinen Stapel und ggf. ein Ziehkind. Beim letzten Paket, angeforderten Run-Ende nach Reaktionen oder Sieg endet die Folge. |
| PDCA am Marker | Der [Schadensaufruf](../../../packages/engine/src/game/damage/damage-event-resolution.ts) bindet die gewertete Agenda an den positiven Rest und das Ereignis. | Neben `finish_damage` nur die Korp-Wahl mit dem unmittelbar bevorstehenden Schaden. Kein paralleles Schutzfenster. Nach Antwort wird nur der Rest aufgelöst. Die Entscheidung endet auch bei vollständigem Ersatz. |

[Messung](../../../tests/project-lion/measure-returns.ts) mit
`node --import tsx tests/project-lion/measure-returns.ts` im Worktree.
UTF-8-Bytes des jeweiligen JSON-Werts ohne umgebenden Feldnamen. Enthaltene
Werte nicht addieren. Die Größen hängen von Kartenkennungen und Listeneinträgen
ab. Sie messen weder Heap noch Datenbankseiten.

| Erreichter Halt | Bytes |
| --- | --- |
| Zwei 724, 525 und 340, erstes Schutzfenster | `resolving` 122, `receiptPublished` 84 |
| Apotheke nach diesem Treffer | Belohnung 863, darin `tagReturn` 623 |
| Data Raven am Zugbeginn | `tagReturn` 253, darin der Wert 1 für `receivedTags` mit einem Byte |
| Zwei Erträge am Run-Ende | Ausgesetzte Wahl 701, wiederhergestellte Wahl 701 |
| Zwei Cerberus, ein Mastiff | Erste Wahl 606 und Run-Rest 135, nach einem Treffer 606 und 151 |
| PDCA vor dem ersten Cerberus-Treffer | Wahl 728, Run-Rest 169, Stapel 207, Ereignis 532 |

Alle gemessenen Zustände wurden nach JSON-Rücklesung validiert und per
Hash verglichen. An den vier Endpunkten ist keiner der gemessenen
Rückwege mehr offen. 15 und 16 änderten keine gespeicherten Varianten.

Die unabhängige Review verlangte die genaue Zuordnung der gleichzeitig
offenen Zustände beim Credit-Ersatz. Run-Ende und Wartung sind getrennt
ausgewiesen. Die Messung prüft auch Korp-Wahl, Ersatzauftrag und wartende
Apotheke sowie den Verfall der Fenster. Nachprüfung erfolgreich, 14 gezielte
Fälle für Tag-Priorität und bezahlte Folgen bestanden. Die drei Dateien
für Messung, gemeinsamen Aufbau und bezahlte Folgen sind typgeprüft.

### LION-18 · Gesamtabnahme

Geprüft wurde `a1b90e084a` mit den nachstehenden Korrekturen im
Abnahmecommit auf `codex/project-lion-2`. Ausgang ist die
[lokale Übernahme](#lokale-übernahme) mit Abschlussvermerk `2ac3543897`.
Die [Teilabnahme](#teilabnahme-18a) trägt die unveränderten Nachweise
für F1 bis F3 und 14 der 17 Reviewentscheidungen. Die drei damals
ausgenommenen Punkte sind im Folgeauftrag geprüft.

| Nachweis | Revision | Ergebnis |
| --- | --- | --- |
| [B-08](#nachweis-lion-13) und [13b](#lion-13b--tag-schaden-korrekt-fortsetzen) | `61d0c86bb8`, `04e5679436` | Die Nachtapotheke kann den Runner vor dem zweiten Treffer retten. Die Zwischenziehung trägt ihre eigene Steuer. Der ursprüngliche Tag wird einmal verbucht. |
| [14](#lion-14--bezahlte-folgen) | `e579714e36` | Nach dem letzten Credit-Ersatz erhält der Runner die ausgesetzte Wahl zur aktuellen Version. Widersprüchliche Rückwege scheitern vor der Fortsetzung. |
| [15](#lion-15--getrennte-rückwege) und [16](#lion-16--reihenfolge-der-listen) | `7ff505a4b8`, `f9819a84af` | Die geprüften Trace-, Installations-, Wartungs- und Abgangsfolgen behalten ihre getrennten Zuständigkeiten. |
| [A-05](#a-05--herkunft-und-ersatz-des-schadens) | `e6319aa76c` | Nach Runner-Schutz darf die Korp nur den verbleibenden eigenen Schaden ersetzen. |
| [A-06](#a-06--korp-reihenfolge-am-run-beginn) | `46e976c264` | Die Korp bestimmt jeweils den nächsten unterscheidbaren Marker. Reaktionen schließen vor der nächsten Wahl ab. |
| [17](#lion-17--zustände-und-speicherbedarf) | `a1b90e084a` | Gespeicherte Rückwege, Größe, Wiederaufnahme und Verfall sind an vier Abläufen belegt. |

Die Paketnachweise einschließlich unabhängiger Reviews, Korrekturen und
Nachprüfungen stehen jeweils beim Schritt. Nach A-06 bestanden auch die
Typprüfungen für Shared, Engine, KI und Web.

**Befunde der unabhängigen Gesamtreview.** Bei 724 mit Schutzfenster
ließ sich in einer beschädigten Kopie die Menge von zwei auf 90 setzen.
Nach Pass gewann die Korp. Die Änderung der Art auf Hirnschaden erzeugte
zwei falsche Hirnschäden. Bei fehlender Reaktionsliste scheiterte der
Import bereits, die direkte Antwort verlor dagegen den zweiten Treffer.
Außerdem akzeptierte die Engine eine ausgesetzte Apothekenwahl ohne
Ziehoption. Drei gezielte Testfälle schlugen vor der Korrektur fehl.

- Der [aktive Treffer](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
  braucht den zugehörigen Auftrag und die gewertete Quelle. Art,
  Zufallsquelle und Restbetrag müssen übereinstimmen. `resolving.amount`
  hält den aktuellen Rest über Schutz und PDCA, die Folgequellen
  behalten ihre ursprüngliche Menge. [Beide 340-Fenster](../../../tests/project-lion/tag-priority.test.ts)
  lehnen verfälschte Stände beim Import und vor der Antwort ab.
  Nach regulärer Prävention bleibt ein ersetzbarer Punkt.
- Die [ausgesetzte Wahl](../../../tests/project-lion/paid-returns.test.ts)
  muss Ziehen und Verzicht anbieten. Eine unvollständige Wahl scheitert
  vor der Rückgabe. Die [Kombinationsfälle](../../../tests/project-lion/marker-pdca.test.ts)
  verbinden zwei 724 mit PDCA, Ziehsteuer und Apotheke. Mit gemischten
  Markern wartet die erneute Wahl auf beide Agenda-Entscheidungen.
  Beide Fälle enden mit einer Handkarte und einem Tag. Das Replay
  bestätigt jeweils den Endhash.

Die unabhängige Nachreview bestätigte alle vier Korrekturen. Auf dem
korrigierten Stand bestanden 48 gezielte Fälle aus sechs Lion-Testdateien
einschließlich SQLite, Replay und verschachtelten Rückwegen sowie 45
Engine-Fälle zu Notfallvollmacht, Erstschaden, Tag-Abbau und Ziehsteuer.
Die Engine und die drei ergänzten Testdateien sind typgeprüft.
Engine-Struktur, Choice-Zugriff und Paketgrenzen sind grün. Die erneute
Messung bestätigt sämtliche Werte und Endpunkte aus LION-17.

**Urteil.** Project Lion 2 ist im beauftragten Umfang abgenommen.
Alle 17 Reviewentscheidungen sind zugeordnet. Es bleibt kein offener
Befund zu Spielausgang, Rückkehr, Belegen oder Sichtschutz im geprüften
Umfang. Die Abnahme endete im Arbeitszweig mit `53abe92ee5`.

**Grenzen.** Die Abnahme bezieht sich auf die dokumentierten Kombinationen.
Zwei Mateo-Pakete stammen von derselben Quelle. Die künstliche 373 prüft
den Spezialfall der Vermeidung. Bei der Korp-KI ist die Reaktion auf einen
vorgegebenen Run geprüft. Die Sprachprüfungen betreffen die gerenderte
Chronik in DE/EN/FR. Kein Browser- oder Gesamttestlauf. Überschneidende
Testzahlen der Pakete werden nicht addiert.

### Übernahme des Restprogramms

Am 26.12.2026 wurde das lokale `main` per Fast-Forward auf den geprüften
Merge `4dc5251dae` vorgezogen. Gegenüber `53abe92ee5` unterscheiden sich
ausschließlich die drei README-Dateien. Sie stimmen mit `eea76f97f3`
überein. Der Abnahmecommit ist in `main` enthalten.

Am Merge bestanden zwölf gezielte Fälle aus vier Dateien. Der
[Spielervergleich](../../../tests/project-lion/marker-players.test.ts)
prüft Angebote, persönlichen Fensterhalt und verdeckte Karten.
Die [SQLite-Fälle](../../../tests/project-lion/stack-persistence.test.ts)
prüfen die Wiederaufnahme bei Zwischenzahlung und erneuter Markerwahl.
Die [Kombinationen mit PDCA](../../../tests/project-lion/marker-pdca.test.ts)
und die [Rückgabe der Apothekenwahl](../../../tests/project-lion/paid-returns.test.ts)
decken die Schnittstellen der letzten Korrekturen ab. Für alle übrigen
Pfade gelten die Nachweise der Gesamtabnahme.

## Grundlage und Nachweisgrenzen

Die folgenden Abschnitte halten die ursprüngliche Prüflage und die
Auftragsgrenzen der ersten Lieferung fest. Die [Gesamtabnahme](#lion-18--gesamtabnahme)
führt die späteren Entscheidungen und die zugehörigen Nachweise.

Beide Instanzen prüften dieselbe Planfassung 1 und den Code
`60358295c231e9fc95cdf273cbd4baa3b79d3073`. Die untersuchten Engine-,
Shared-, Karten- und Lion-Testdateien stimmten mit der ersten Diagnose
überein. Bis zum Abgleich auf `15b4a32f22` betrafen die Änderungen nur
Anweisungen und Release-Dokumentation. Beim tatsächlichen Start die neue
lokale Basis vergleichen.

Die Originale liegen lokal unter `docs/Berichte/Project-Lion-2/Planreview-1/`.
Der Ordner wird nicht versioniert. Die Dateinamen und die folgenden
Entscheidungen genügen zur Zuordnung in einem anderen Worktree.

| Original | Beitrag |
| --- | --- |
| `Prueffassung-1.md` | Bytegleiche Sicherung vor der Überarbeitung. Die relativen Links beziehen sich auf das ursprüngliche Verzeichnis `docs/architecture/engine/`. |
| `A-Spielregeln.md` | Unabhängige Regelableitung, native Fälle, Spieleransichten und gerenderte Chronik. |
| `B-Architektur.md` | Unabhängige Abläufe, manipulierte Zustandskopien, Schnittstellen, Alternativen und Aufwand. |
| `Auswertungsvorschlag.md` | Gemeinsame Gegenproben, darunter sechs Läufe zum Fensterhalt, acht Vergleiche mit nummerierten Angeboten und der tatsächlich ausgeführte zweite Run. |

SHA-256 der Prüffassung 1 lautet
`CCDB72F8E4B2018912618CAD0DAE6B69C3F13831B22FA97C9E19AE496F6F27B9`.
Die Aussagen zum bisherigen Verhalten stammen aus der Diagnose, den beiden
Prüfberichten und den Gegenproben. Beide Instanzen reproduzierten F1 bis F3.
Die Chronik wurde als HTML geprüft. Die damaligen Replays bestätigten
auch falsche Ergebnisse. Die Prüfungen belegen weder eine Fehlerhäufigkeit
noch einen Datenverlust durch SQLite. Die Nachweise für Wiederöffnung,
Undo, Kosten und den korrigierten Ablauf stehen aus.

## Entscheidungen zu allen 17 Befunden

Die Zuordnung verbindet die ursprünglichen Kennungen mit dem jeweiligen
Abnahmekriterium. Blockierende Punkte aus B-01 bis B-05 und A-02 sind im
[Arbeitsvertrag für LION-12](#regeln-und-architektur-für-die-erste-lieferung)
entschieden. Für A-06 beschränkt sich die erste Abnahme auf die sichere
Ausführung einer gegebenen Reihenfolge.

| Kennungen | Entscheidung und Grund | Nachweis |
| --- | --- | --- |
| A-01, B-01 | Übernehmen. Beide Einstiege und auch der letzte Marker müssen warten. Die frühe Phase `approach_ice` beweist keine korrekte Annäherung. | [Run-Fortschritt](#run-fortschritt-und-erreichbarkeit) mit Lampenwahl, ungeschütztem Fort und tatsächlich abgewiesenem zweiten Run. |
| A-02, B-04 | Übernehmen. Die spätere Ziehantwort ist keine Schadensquelle. Die Summe einer Aktion darf keine älteren Treffer nochmals enthalten. | [Paket und Aktion](#paket-und-aktion) mit direktem und unterbrochenem Doppeltreffer, Mischfall und Ersatz. |
| A-03 | Übernehmen. Die gerenderte Chronik verwechselt die als Kosten zerstörte Hardware mit Mastiff. Die nötige Korrektur der gemeinsamen Darstellung gehört zur Lieferung. | [Chronik](#chronik-und-sichtschutz) mit 342 sowie dem Unterschied zwischen Vollprävention und falschem Nulltreffer. |
| A-04 | Übernehmen. Ein unterbrochener tödlicher Treffer braucht seinen Quellenbeleg auch nach Entfernung des Runs. | [Spielende](#spielende-und-angefordertes-run-ende) am ersten, mittleren und letzten Paket. |
| A-05 | Als eigenen Fehler anerkennen und separat zurückstellen. Das fehlende Korp-Angebot hat eine eigene Ursache in der Zuordnung der Schadensquelle. | [Korp-Ersatz](#zusatzentscheidungen-zu-korp-effekten) mit Agenda 64, Restschaden und Gegenproben. |
| A-06 | Die Registrierungsreihenfolge begründet keine Spielregel. Als Regelziel die Korp-Wahl für unterscheidbare gleichzeitige Korp-Effekte vorsehen. Neue Wahl und deren Regelabnahme separat planen. | [Gemischte Marker](#zusatzentscheidungen-zu-korp-effekten) jetzt ohne Vorgriff auf die Reihenfolge prüfen. |
| A-07 | Übernehmen. Alle fünf Definitionen verwenden dieselbe Schleife. | [Grundfälle](#grundfälle-mit-zwei-markern) und ein regulärer Mehrfachzugriff im selben Zug. |
| A-08 | Übernehmen. Eine angenommene Ziehung kann leer, ersetzt, steuerpflichtig oder privat unterbrochen sein. | [Ziehungen](#ziehungen-und-tag-reaktionen), Handbewegung und [verdeckte Vergleichsfälle](#chronik-und-sichtschutz). |
| B-02 | Übernehmen in 12. Der nachgewiesene Tag-Umweg unterbricht einen laufenden Marker und darf die zweite Apotheke nicht überspringen. | [Echte Fälle mit 525, 373 und 724](#ziehungen-und-tag-reaktionen). Der Konflikt ohne Marker bleibt bei 13. |
| B-03 | Übernehmen mit ausdrücklicher Planentscheidung. Ein angefordertes Run-Ende lässt die Partie weiterlaufen. Bereits verdiente Ziehentscheidungen bleiben gebunden. | [Reißleine 1226](#spielende-und-angefordertes-run-ende) mit einer und zwei Kopien, Verzicht und fremder Run-ID. |
| B-05 | Übernehmen. Auch das Fehlen eines erwarteten Eltern- oder Kindeintrags muss vor der ersten betroffenen Antwort auffallen. | [Beschädigte Kopien](#bindung-und-beschädigte-kopien) einschließlich des Bezahlten Stresstests. |
| B-06 | Begrenzten Stapel wählen. Das Ziehkind benutzt ihn bereits. Ein zweiter unabhängiger Entscheider für den Rückweg entfällt. | [Ein Rückweg](#ein-rückweg-für-beide-einstiege) und Messung der tatsächlich belegten Tiefe. |
| B-07 | Inventar behalten, Aufgaben ergänzen. Ein Feld kann mehrere Rückgaben enthalten oder eine ausgesetzte Wahl halten. | [47 Felder](#welche-daten-die-engine-behalten-muss) und zulässige Kombinationen je betroffener Variante. |
| B-08 | Als nächste Untersuchung nach 12 einplanen. Der beobachtete Konflikt besteht ohne Run-Marker. Die Priorität war bei der Planreview ungeklärt. | [LION-13](#lion-13--tag-schaden-ohne-run-marker) mit einer und zwei 724. |
| B-09 | Übernehmen. Die alte Pilotmessung und JSON allein decken die neuen Unterbrechungen nicht ab. | [LION-12c](#lion-12c--übergänge-nachweisen) und [Teilabnahme](#lion-18a--erste-lieferung-unabhängig-abnehmen) mit eigener Kostenschätzung. |

## Regeln und Architektur für die erste Lieferung

Die Engine bleibt alleinige Regelautorität. Mensch, KI und Testspieler
reichen nur aus `LegalActions` abgeleitete Entscheidungen ein. Der
[Spielervertrag](player-contract.md) gilt auch für Rückfragen und Simulation.
Der [Stapel](execution-stack.md) ist privat. Seine Inhalte, Reihenfolge und
Tiefe dürfen kein Teil der Spielerentscheidung werden.

### Ein Rückweg für beide Einstiege

1. [`continueRunStartAfterScoredToll`](../../../packages/engine/src/game/run/run-core-execution.ts)
   und [`resolveRunnerRunStartOrder`](../../../packages/engine/src/game/choices/pending-choice-resolution.ts)
   benutzen dieselbe Entscheidung über Halt, Abschluss und Abbruch.
   Vorbereitung, Quellenwahl, Kosten und Run-Zähler werden nicht wiederholt.
2. Beim Eintritt in die Markerfolge die fällige Anzahl je Typ und die für
   diesen Run geltende Reihenfolge einmal binden. Das ist eine Planentscheidung.
   Die Run-Regel führt genau eine Position nach Typ und laufender Nummer.
   Schadensart und Betrag ergeben sich aus der geprüften Kartendefinition.
   Prävention, Handgröße, Kosten und Gewinner jeweils am aktuellen Paket
   bestimmen. Keinen weiteren frei veränderlichen Katalogindex und keine
   fortlaufende Schadenssumme in den gespeicherten Zustand übernehmen.
3. [Die Markerschleife](../../../packages/engine/src/game/run/run-start-damage.ts)
   verwendet direkt und nach einem Fenster denselben Paketabschluss.
   Nur bei Unterbrechung einen typisierten Marker-Aufrufer auf
   `executionStack` legen. Er wartet entweder auf sein konkretes Ergebnis
   oder nach einmaliger Verbuchung noch auf seine Reaktion. Oberhalb ist
   höchstens die zugehörige `first_damage_draw`-Fortsetzung aktiv.
   Weitere Apotheken bleiben eine geordnete Liste. Die Tag-Vermeidung
   behält vorerst ihren eigenen Stapel.
4. [Stapeloperationen](../../../packages/engine/src/mechanics/execution-stack.ts),
   [Typen](../../../packages/shared/src/execution-stack.ts),
   [Treiber](../../../packages/engine/src/game/choices/advance-execution.ts)
   und [Bindungen](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
   gemeinsam anpassen. Nur bei tatsächlich gebundener Erstschadenreaktion
   deren Kennung verlangen. Ein verhinderter, späterer oder anderweitig
   abgeschlossener Treffer ist zulässig. Neben einem wartenden Marker
   keinen weiteren Marker oder fremden Aufrufer auf den Stapel legen.
   Ein bereiter Eintrag wird vor der Rückgabe einmal entnommen.
5. Die vier direkten Aufrufe von `resumeRunStartDamageIfReady` in
   [pending-choice-damage](../../../packages/engine/src/game/choices/pending-choice-damage.ts)
   und den überholten eigenständigen Rückweg `pendingRunStartDamageContinuation`
   durch diesen Empfänger ablösen. Bereitschaft nach einer Antwort
   **und** nach automatischer Arbeit prüfen. Nur der reguläre Abschluss darf
   `resumeRunAfterStartEffects` genau einmal auslösen.

Ein lokaler Ablauf mit eigenem Rückweg könnte die Grundfälle ebenfalls
lösen. Er müsste den wartenden Ziehstapel zusätzlich koordinieren. Die
gemeinsame Lösung vermeidet diese konkurrierende Entscheidung. Sie braucht
weder einen allgemeinen neuen Ablaufinterpreter noch einen Umbau anderer
Stapel. Die vorhandenen drei Aufrufer aus Lion 1 bleiben geschützt.

### Paket und Aktion

Ein Paket ist die Wirkung **eines** Markers. Eine Aktion ist ein akzeptierter
Spielerauftrag mit genau einem Versionsschritt und einem Ereignis. Eine
Aktion kann null, ein oder mehrere Pakete abschließen. Die Folge umfasst
alle tatsächlich abgeschlossenen Marker dieses Run-Beginns.

- [Schadensauflösung](../../../packages/engine/src/game/damage/damage-event-resolution.ts)
  oder [Ersatz](../../../packages/engine/src/game/damage/damage-replacement.ts)
  liefern beim Abschluss einen typisierten Ausgang. Tatsächlich erlitten,
  vollständig verhindert, ersetzt, ignoriert und aufgeschoben unterscheiden.
  Die Wirkung eines angekündigten Folgefensters ist noch kein Ergebnis.
- In der abschließenden Aktion genau einen zuordenbaren öffentlichen Beleg
  je Paket ausgeben. Bei Treffer oder Prävention den Markereffekt
  `runner_counter_run_start_damage` mit richtiger Quelle, Typ, Reihenfolge,
  tatsächlichem Schaden und Schadensabwürfen verwenden. Bei vollständigem
  Ersatz dessen eigenen Beleg nutzen. Keinen zusätzlichen Nulltreffer
  erfinden. Ein später fälliger Schaden hat einen eigenen Abschluss.
- `damageAmount` und `cardsTrashed` umfassen nur in **dieser Aktion** neu
  aufgelöste Schadensmengen. Kosten und andere Handbewegungen bleiben
  getrennt. Bei gemischten Typen oder Quellen darf keine einzelne Art oder
  Quelle die gesamte Summe beanspruchen. Handwerte müssen denselben
  Bezugsbereich beschreiben, sonst am Einzelpaket ausweisen. Die gesamte
  Markerfolge aus ihren einzelnen Belegen ableiten. Fehlende Ergebnisdaten an der Quelle beheben. Die spätere Ziehantwort
  darf sie weder liefern noch durch null ersetzen.
- Private Schadenskennung und öffentliche Zuordnung trennen. Die
  Eröffnungsversion allein unterscheidet mehrere direkte Pakete derselben
  Aktion nicht. Reihenfolge im Ereignis und öffentliche Quelleneffekte
  eindeutig halten. [Öffentliche Projektion](../../../packages/engine/src/game/events/public-damage-context.ts)
  und Empfänger an der gemeinsamen Grenze prüfen.

### Spielende und angefordertes Run-Ende

| Ausgang | Entscheidung und Abnahme |
| --- | --- |
| Regulär | Nächster Marker erst nach abgeschlossener innerer Arbeit. Nach dem letzten Marker dieselbe Regel für die Rückkehr zum Run. |
| Run-Ende angefordert | Nur ein gebundenes `run.endAfterPrevention` desselben Runs legitimiert diesen Abbruchpfad. Laufende Antwort und bereits gebundene Erstschadenansprüche abschließen. Keine neuen Marker, keine Annäherung, kein Zugriff. Bestehende Run-Bereinigung genau einmal ausführen. |
| Spielende | Den unmittelbar tödlichen Treffer samt Quelle genau einmal belegen, auch wenn der Run schon entfernt ist. Bei tödlicher Kindwirkung keinen früheren Treffer erneut publizieren. Alle abhängigen Fragen und Restaufträge schließen. Keine Aktion beider Seiten. |
| Ungültige Bindung | Ein verschwundener Run ohne erklärenden Abschluss oder eine fremde Run-ID sind Fehler. Vor Übernahme der Aktion strukturiert ablehnen. |

**Reißleine 1226.** Die [Karte](../../../packages/cards/src/specs/maintenance-window/mw_r63_not-my-address.card-spec.ts)
vermeidet einen Tag und beendet den Run. Der [Abschlussauftrag](../../../packages/engine/src/game/run/run-end-after-prevention.ts)
wartet auf die gebundene Antwort. Die [Erstschadenregel](../card-rules/first-damage-draw.md)
bindet jede damals aktive Apotheke unabhängig vom Run. Daraus folgt für
diese Umsetzung die folgende **Planentscheidung zur Priorität**. Nach der
laufenden Tag-Antwort die zugehörige Ziehung und alle bereits verdienten
Kopien in Reihenfolge abschließen. Währenddessen bleibt das Run-Ende
vorgemerkt. Danach genau ein erfolgloser Run-Abschluss und bei verfügbaren
Aktionen zurück zur Runner-Hauptaktion. Andere echte Spielendegründe haben
Vorrang. Die Berichte zeigen den Konflikt. Die Entscheidung über die zweite
Kopie ist eine fachliche Ableitung, keine bereits beobachtete Lösung.

Gegenprobe mit zwei Cerberus-Markern, zwei Handkarten, 340, 525, einer
Nachtapotheke und 1226. Nach Pass, Ziehen, `take_tag` und Reißleine ist der
Schutz verbraucht, der Runner hat null Tags und eine Handkarte. Heute kann
Paket 2 dennoch töten. Mit und ohne ICE, mit Verzicht auf 1226 sowie mit
zweiter Apotheke prüfen. Bei Verzicht gelten die tatsächlichen Tag-Folgen.
Bei zweiter Kopie deren Ziehung wahlweise bezahlen oder ablehnen. Kein
zweites Run-Ende auslösen.

**Flatline.** Tödliches erstes, mittleres und letztes Paket direkt und nach
Pass prüfen. Beispielsweise Cerberus mit einer Startkarte oder drei Markern
und tödlichem zweitem Treffer. Bei Mastiff mit leerer Hand ein Schaden,
kein zufälliger Abwurf und keine weitere Erhöhung des Hirnschadens.
Nur bis einschließlich des tödlichen Pakets Effekte und Zufall zählen.
Nach Laden oder Replay keine fortsetzbare Arbeit dieses Runs.

### Bindung und beschädigte Kopien

Bei offenem Marker muss außerhalb des entfernbaren Eintrags erkennbar sein,
welchen Aufrufer der laufende Vorgang erwartet. Ebenso muss die Phase der
Belohnung eine angefangene Ziehung mit Quelle und, soweit vorhanden,
Ziehfolgenkennung erkennen lassen. [`returnTo` und Schadensbindung](../../../packages/engine/src/mechanics/suspend-damage-caller.ts)
allein erkennen ein verlorenes Ziehkind nicht. Erwartung und tatsächlichen
Eintrag in beide Richtungen prüfen.

- Marker an Run-ID, `game_rule`, `counter:<Definition>`, Definition,
  Markertyp, Position, Phase und Schadenskennung binden. Keine erfundene
  Karteninstanz. Bereits abgearbeitete Kopien dürfen nicht erneut offen
  sein. Eine gültige eigenständige Ziehung oder durch Tag-Vermeidung
  geparkte Elternziehung bleibt zulässig.
- **Fachlicher Import** über [`validateGameState`](../../../packages/engine/src/game/validation.ts)
  und die [Erstschadenprüfung](../../../packages/engine/src/game/state-validation/first-damage-invariants.ts).
  **Antwort** vor dem Verbrauch der betroffenen Wahl in
  [`resolvePendingChoice`](../../../packages/engine/src/game/choices/pending-choice-resolution.ts)
  sowie am zuständigen automatischen Wiedereinstieg prüfen. Keine globale
  Gesamtprüfung im normalen Aktionspfad. [`decodeStoredGameState`](../../../apps/server/src/storage-sqlite.ts)
  dekodiert das Speicherformat. Ein erfolgreicher Decode belegt keine
  fachliche Abnahme. Importprüfung und Wiedereintritt getrennt nachweisen.
- In Kopien genau eine Bindung entfernen, verdoppeln, vertauschen oder
  ändern. Unter anderem am ersten Cerberus-Fenster Position 0 bzw. 2
  statt 1, Quelle 467 statt 439, fremde Run-ID, falscher Zug oder Zustand.
  Die frühere Manipulation der Summe auf 90 darf keinen Beleg mit 92
  erzeugen. Bei entfallenen Summen die Unabhängigkeit vom alten Wert zeigen.
- Nur das Kind `first_damage_draw` entfernen, einmal vor `pay_credit` mit
  525 und einmal bei `paidStressTestFixture(1, true)` vor `redirect_0`.
  Die frühere Probe verlor das Ziehergebnis trotz korrekter fünf Credits.
  Auch fehlenden Elternteil und vollständig entfernten Stapel prüfen.
  Fachlich beschädigte Bindungen beim Import und beim ersten betroffenen
  Übergang abweisen. Stand, Ereignisse und Zufallszähler bleiben bei
  Ablehnung unverändert. Journal und Hash bleiben für die gesamte Historie
  zuständig.

## Reproduktion und Befunde

Die ersten drei Fehler betreffen verschiedene Übergänge.
**F1.** Die direkte Schleife setzte nach einem überlebten Treffer trotz
offener Ziehwahl fort. **F2.** Die Wiederaufnahme las das Ergebnis aus der
nächsten Antwort mit einem Ersatzwert null oder trug ältere Beträge in die
neue Aktion ein. **F3.** Der tödliche Treffer entfernte den Run, bevor der
reguläre Rückweg seinen Markereffekt abschließen konnte. Die folgenden
Vergleiche unterscheiden diese Fehler. Ihre Sollwerte gelten auch bei
einer anderen internen Darstellung.

### Grundfälle mit zwei Markern

`D/A` bedeutet tatsächlich erlittener Schaden und zufällig dafür abgeworfene
Handkarten. Bei Handgröße `H` vor dem Treffer gilt `A = min(D, H)`. Nur
`D > H` führt zur Flatline. Voraussetzung ist der erste Schaden des
Seitenzuges mit einer aktiven [Nachtapotheke 732](../../../packages/cards/src/specs/maintenance-window/mw_r52_all-night-pharmacy.card-spec.ts).
Bei Annahme wird in dieser Tabelle genau eine Karte gezogen. Kein Schutz
wird eingesetzt. Die Marker wirken unabhängig vom angegriffenen Fort.

| Quelle und Code | Hand zu Beginn | Schaden je Marker | Hand nach Paket 1 → Ziehen → Paket 2 | D/A mit Ziehen | D/A bei Verzicht |
| --- | ---: | --- | --- | --- | --- |
| [Cerberus 439](../../../packages/cards/src/specs/originalset-v1/onr_v1_227_cerberus.card-spec.ts) · `cerberus` | 3 | 2 Netz | 1 → 2 → 0 | 4/4 | 4/3, Flatline |
| [Mastiff 467](../../../packages/cards/src/specs/originalset-v1/onr_v1_255_mastiff.card-spec.ts) · `mastiff` | 1 | 1 Hirn | 0 → 1 → 0 | 2/2 | 2/1, Flatline |
| [Baskerville 9](../../../packages/cards/src/specs/classic/onr_classic_005_baskerville.card-spec.ts) · `baskerville` | 3 | 2 Netz | 1 → 2 → 0 | 4/4 | 4/3, Flatline |
| [Lobe Yank 1004](../../../packages/cards/src/specs/chrysalid-matrix/cm_c004_lobe-yank.card-spec.ts) · `yank` | 1 | 1 Hirn | 0 → 1 → 0 | 2/2 | 2/1, Flatline |
| [Tangled Web 1005](../../../packages/cards/src/specs/chrysalid-matrix/cm_c005_tangled-web.card-spec.ts) · `tangle` | 5 | 3 Netz | 2 → 3 → 0 | 6/6 | 6/5, Flatline |

In allen fünf direkten Fehlerfällen kam die Flatline vor der Entscheidung.
Beim Überleben nach zwei Hirntreffern sind zwei Hirnschaden und im
Grundaufbau Handlimit drei zu erwarten. Beim tödlichen zweiten Treffer
bleibt es bei einem vorherigen Hirnschaden. Vollständige Prävention und
Ersatz erhalten die erste Gelegenheit. Erster tatsächlich erlittener
Schaden verbraucht sie auch ohne aktive Apotheke, bei Verzicht oder
Ziehung von null Karten. Ein neuer Seitenzug eröffnet eine neue Gelegenheit.

### Aufbau für beide Reviewer

1. Die [Mechanik-Fixtures](../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts)
   mit `MECHANIC_SMOKE_DECKS.damagePrevention`, `createGameAfterSetup`,
   `agendaPointsToWin: 99` und `toRunnerTurn` verwenden. Im Runnerdeck eine
   Kopie der Definition 732 vorsehen, vorhandene Einträge dieser Definition
   zuvor aus der Deckliste herausfiltern. Das Korpdeck um eine Kopie des
   angegebenen ICE ergänzen. Die Nummern sind Laufzeit-IDs der Definitionen.
2. Für Cerberus den Seed `spotcheck-cerberus-preventable-sources` und das
   Korpdeck `spotcheck_cerberus_preventable_sources_corp` verwenden. Für
   Mastiff jeweils `cerberus` durch `mastiff` ersetzen. Runner auf 40 Credits
   setzen, die 732 über `moveRunnerCardCopyToGrip` auf die Hand nehmen und
   mit `apply` und der angebotenen Aktion `install_card` installieren.
3. In der Vergleichsstellung mit `installRunnerHardwareForTest` bei Cerberus
   die 340 und bei Mastiff die 342 installieren. Für den direkten Pfad
   diese Hardware weglassen. Mit [setGripCount](../../../packages/engine/src/test-fixtures/first-damage-reward-fixture.ts)
   die Handgröße aus der Tabelle einstellen. Mit `setCardCounterForTest`
   auf `state.runner.identity` den Zähler `cerberus` bzw. `mastiff`
   auf 2 setzen. Über `putCorpIceOnServer` die 439 bzw. 467
   auf `rd` legen. Es gab in diesem Zug noch keinen Schaden.
4. Ausgangsstand kopieren. Über `apply` einen legalen `start_run` auf `rd`
   wählen. Über `applyChoice` jeweils für die angebotene Seite bei
   Prävention `pass`, bei `damage.first_suffered_draw` einmal `draw` und
   in einem getrennten Lauf `decline` wählen. Zum Vergleich vor jeder
   Antwort den Zustand als JSON speichern und wieder laden. Wenn keine
   Wahl erscheint, Zeitpunkt und Spielausgang protokollieren. Keine
   fehlende Wahl künstlich einsetzen.
5. Nach jeder Aktion Hand, Schadensart, Hirnschaden, Gewinner, Run-Phase,
   Wahlquelle, Paketnummer und Restauftrag aufzeichnen. Im öffentlichen
   Ereignis `damageAmount`, `cardsTrashed` und `resolvedEffects` je
   Schadensquelle getrennt auswerten. `replayEvents` ab der Kopie mit den
   neu entstandenen Ereignissen gegen `hashState` des Endstands prüfen.

**Wichtigster Paarvergleich.** Für Cerberus und Mastiff ohne Hardware
dieselbe vorbereitete Stellung kopieren. Über `applyAction` einmal ohne
verstärkten Halt und einmal mit `reinforcedWindowHold = { runner: true }`
spielen. Dieselbe Regelantwort wählen und sämtliche reinen Präventions-
und Ersatzfenster passieren, auch zusätzliche Pässe. Ziehen und Verzicht
als getrennte Verläufe prüfen. Die Gegenproben zeigten schon durch den
Halt unterschiedliche Sieger. Die Korrektur muss Wahlzeitpunkt, Ergebnis,
Schaden, Kosten und nächsten Schritt für dieselbe Antwort angleichen.
Ereigniszahl, Versionsnummern und Hashs dürfen zwischen den Wegen abweichen.

**Kontrollwerte.** Ohne weiteren Schutz vor Paket 2 genau zwei bzw. eine
Zufallsauswahl für den Schaden aus Paket 1. Mit fünf bzw. vier Startkarten
jeweils drei Handkarten bei der ersten Wahl. Im Grundaufbau nach einer
Installation und dem Run noch zwei Aktionen und 37 Credits. Während der
Apothekenwahl nur `resolve_choice` für den Runner. Nach dem letzten
Paket im unveränderten F&E-Aufbau nur `decline_rez` für die Korp. Bei
Flatline keine Angebote. Zusätzliche Karten können andere Angebote begründen.

### Run-Fortschritt und Erreichbarkeit

- **Beide Einstiege.** Ein und zwei Marker direkt sowie nach der Wahl
  eigener Runner-Quellen prüfen. Die [vorhandenen Einzeltests](../../../packages/engine/src/index-tests/originalset/per-card-followups.test.ts)
  liefern die Ausgangsfälle. Bei offener Apotheke weder `approachedIceId`
  noch Zugriff, neues Präventionsfenster für den nächsten Marker, `start_run`
  oder `end_turn`. Run-ID, Kosten, Zähler und aktive Seite verfolgen.
  Ohne ICE auf HQ bzw. F&E erst nach Abschluss zum Zugriff übergehen.
- **Lichtbogenlampe 679.** Ein Cerberus, Hand fünf, 732 und 679 regulär
  installiert, ICE vor F&E. Direkt nach `draw` blieben in der Gegenprobe
  Run 6 und Hauptaktionen gleichzeitig bestehen. Ein neu eingereichtes
  `start_run` ersetzte Run 6 durch Run 8. Mit 340 und Pass kam korrekt
  `runner_run_start.expose_ice`. Nach der Korrektur muss die
  [Aufklärungswahl](../../../packages/engine/src/game/run/run-start-exposure.ts)
  in beiden Fällen genau einmal zum ursprünglichen Run gehören. Auch eine
  direkt eingereichte unzulässige Zweitaktion muss unverändert scheitern.
  Die konkreten Nummern der Gegenprobe sind keine Testvorgabe.
- **Regulärer Erwerb.** Mindestens einen Fall mit 1004 oder 1005 dauerhaft
  sichern. Seed `lion2-a-yank`, Präventionsdecks wie oben, 732 und 351
  regulär installieren. Zwei Exemplare der gewählten Korp-Karte oben
  auf F&E, Hand eins bzw. fünf. Danach ohne Eingriff Run auf F&E,
  zwei Zugriffe mit R&D Interface, zweimal `decline_trash`, letzter Klick
  für HQ. Zähler 0 → 1 → 2, beide Marker schon im zweiten Run prüfen.
  Regulären Verfall am Zugende beibehalten. [Yank](../../../tests/chrysalid-matrix/lobe-yank/engine.test.ts)
  und [Prävention](../../../tests/chrysalid-matrix/martyr/engine.test.ts) liefern Kontrollen.

### Ergebnismatrix für Schaden und Quellen

| Gegenprobe | Abnahme |
| --- | --- |
| Zwei Cerberus ohne Apotheke, Hand fünf, 340, zweimal passen | Zwei Aktionen mit je 2/2. Kein zweiter Betrag von 4/4. Gesamt 4/4 statt rechnerisch 6/6. Direkt in einer Aktion bleiben 4/4 richtig. |
| Zwei Cerberus, Hand fünf, 340 schützt erst, Apotheke zieht | Erst 1/1, dann 2/2, Hand 5 → 4 → 5 → 3. Auf der Ziehantwort nur ein dort neu abgeschlossener Treffer. Ohne Zwischenwahl sind 3/3 in einer Aktion möglich. |
| Zwei Mastiff, Hand eins, 342 schützt erst | Erst 0/0 mit 342 als Kosten, dann 1/1. Eine Zufallsauswahl, ein Hirnschaden, Handlimit vier. Erst jetzt Apotheke, Hand eins oder null. |
| Schutz auf Paket 2 aufsparen | Im jeweiligen Grundfall nach Verzicht kann 340 bzw. 342 auf Paket 2 noch retten. Ergebnis Hand null, keine Flatline. |
| Notfall-Selbstkonstrukt 234, ein Cerberus, Hand eins | Bei Ersatz keine Apotheke und kein Schadenszufall. Verlorene Handkarte und Kosten separat. Nach Ersatzpass, Schutz durch 340 und Ziehen Hand eins. Bei zwei Markern den zweiten Treffer unabhängig prüfen. |
| Aufschub durch 1049 | Aufgeschobenen Netzwerkschaden als Aufschub führen. Erst die fällige tatsächliche Wirkung darf einen Schadensabwurf oder eine Erstschadenreaktion auslösen. |
| Je ein Cerberus und Mastiff, Hand fünf, direkt ohne Apotheke | Einzeleffekte 2 Netz und 1 Hirn. Gesamt 3/3 darf nicht als drei Hirnschaden erscheinen. Bei zwei Cerberus und einem Mastiff 4 Netz und 1 Hirn. |
| Gemischte Marker, Hand zwei, 342 und 732 | Wenn Cerberus zuerst kommt, zuerst die Ziehentscheidung bei Hand null abschließen. Erst dann darf die Mastiff-Prävention öffnen. Bei zuerst verhindertem Mastiff bleibt die Apotheke für Cerberus frei. |
| Terminaler Treffer | Die [Fälle für Spielende](#spielende-und-angefordertes-run-ende) müssen unabhängig von einem vorherigen Pass denselben letzten Quellenbeleg und Sieger liefern. |

### Ziehungen und Tag-Reaktionen

Jede damals aktive, offene, gerezzte und nicht überlastete Apotheke ist
in Instanzreihenfolge einmal berechtigt. Eine Bindung erlaubt noch keinen
Vorgriff auf ihre Entscheidung. Der normale [Ziehweg](../../../packages/engine/src/game/damage/first-damage-rewards.ts)
muss auch seine Steuer, Ersatzwahl und Abschlussreaktion beenden.

1. **Leerer Stack und Crash Everett 369.** Bei leerem Stack bedeutet `draw`
   null Karten. Ohne Schutz töten die zweiten Treffer der beiden Grundfälle.
   Mit zwei Apotheken und 369 im Cerberus-Fall zuerst zwei Karten ziehen,
   privat eine abwerfen, dann die zweite Kopie beantworten. Bei Verzicht
   auf die zweite Ziehung vier Schadensabwürfe und ein Crash-Abwurf.
2. **City Surveillance 525 und 373.** Zwei Cerberus, zwei Handkarten, 340,
   zwei Apotheken, aktive 525 und reguläre 373. Pass → Ziehen → `take_tag`
   → mit 373 vermeiden. Null Tags und eine Handkarte. Der nächste Empfänger
   ist die zweite Apotheke. Heute öffnet Paket 2 zu früh. Zweite Ziehung
   annehmen und bezahlen, dann vor Paket 2 zwei Karten, danach null.
   Bei Ablehnung erst durch Paket 2 Flatline. Beide Steuern direkt bezahlen
   als Gegenprobe. Keine Wiederholung der ersten Steuer.
3. **525 und gewertete 724 statt 373.** Wie zuvor mit vier Handkarten.
   Auf den ersten Tag kommen zwei Netzwerkschaden aus 724. Beim Pass dazu
   fällt die Hand von drei auf eins. Genau ein 2/2-Beleg der 724, kein
   zeitgleicher fiktiver Markertreffer. Danach die zweite Apotheke wie in
   Fall 2. Bei tödlicher Tag-Reaktion verfallen die wartenden Marker.
4. **Reißleine statt 373.** Den [gesonderten Run-Abschluss](#spielende-und-angefordertes-run-ende)
   prüfen. Im Vergleich zu 373 fehlt die Berechtigung, weitere Marker
   dieses Runs zu starten.

Zusätzliche Karten in den Ausgangsdecks vorsehen und über legale Angebote
installieren. 525 über `putCorpRootInRemote` aktivieren, 724 über
`scoreCorpAgendaForTest` werten. An Steuer, Tag, Folgeschaden und zweiter
Apotheke jeweils nach Speichern fortsetzen. Die [Tag-Antwort](../../../packages/engine/src/game/engine-runtime-internal/pending-choice-runtime-hosts.ts)
darf ihre eigene Arbeit einschließlich Reaktionen beenden. Erst danach
kehrt die laufende Ziehung zurück, anschließend die nächste Kopie und
zuletzt der Run. Keine wechselseitige Warteschleife erzeugen.

### Chronik und Sichtschutz

Die [gemeinsame Darstellung der Prävention](../../../apps/web/features/chronicle/model/event-details/prevention.ts)
erst nach der korrekten Bindung von Schaden, Schutz und Kosten anpassen.
Im beobachteten Fehlerfall meldete die Chronik die Zerstörung von Mastiff,
obwohl der Runner die Hardware 342 für die Prävention geopfert hatte.
Der beobachtete Fehler macht diese eng begrenzte Darstellungsarbeit in
LION-12 erforderlich. Die [Chronik](../localization/engine-presentation-boundaries.md)
für beide Seiten, Live- und Replay-Projektion, DE/EN/FR sowie „Kurz“ und
„Mit Regeln“ an den belasteten Verläufen prüfen. Bei 342 wird die Hardware
einmal zerstört, Mastiff bleibt die Schadensquelle. Bei voller Prävention
ist null richtig. Auf eine reine Ziehantwort folgt keine Meldung eines
früheren Nulltreffers. Teilprävention, Verzicht, Mischfall und letzten
tödlichen Treffer gegen Ereignisse und wirkliche Kartenbewegungen abgleichen.

Für die Sichtprobe dieselbe Cerberus-Stellung ohne Hardware auch mit
persönlichem Halt verwenden. Die verdeckten oberen Karten 373 und 397
vertauschen. Bis zur ersten regelgerechten Offenlegung dürfen sich die
entsprechenden Korp-Sichten und Angebote nicht unterscheiden. Nur der
Runner erhält seine privaten Optionen. Der später offene Heap kann
unterschiedliche Informationen begründen. Auf beiden Seiten
[Spielersicht, KI-Eingabe, Transport, Reconnect, Undo-Vorschau und öffentliches Replay](hidden-information-architecture.md)
auf private Kennungen, Ziehoptionen, neue Rückwege und Stapeldaten prüfen.

## Arbeitsaufträge

**Vorgehen nach einem ausdrücklichen Startauftrag.** Genau einen Schritt
bearbeiten. Zuerst seine Gegenprobe und den betroffenen Vertrag festhalten.
Danach mit den engsten aussagekräftigen Tests prüfen, einen frischen
unabhängigen Reviewer mit dem tatsächlichen Stand beauftragen, Befunde
bewerten, relevante Abweichungen korrigieren und nachprüfen. Nur zugehörige
Dateien nach `git diff --check` im Arbeitszweig committen. Fortschritt
mit Belegen im [Arbeitsstand](#arbeitsstand) nachführen. Das Review der
Planung ersetzt kein Review der Umsetzung.

### LION-12a – Fehler sichern

- Synthetische Ausgangsstellungen, echte angebotene Aktionen und die
  fachlichen Sollwerte getrennt festhalten. F1 bis F3, Halt ohne Hardware,
  beide Run-Einstiege, 679, 373, 724, 1226 und die fehlerhaften Belege
  reproduzieren. Alle fünf Markerarten einbeziehen. Den regulären Erwerb
  wenigstens einer Art vorbereiten.
- Fälle unmittelbar vor und nach den offenen Entscheidungen protokollieren.
  Beim Vergleich den tatsächlich ausführbaren nächsten Schritt prüfen.
  Keine fehlende Wahl künstlich einsetzen. Die Planentscheidung zur
  Reißleine und die Abgrenzung der Korp-Wahl mit den Quellen gegenprüfen.
- **Abnahme.** Vorher-Nachweise mit Revision, reproduzierbaren Stellungen,
  erwarteten Abweichungen und Kontrollen. Keine Produktänderung. Die Fehler
  nicht als dauerhafte Sollwerte festschreiben. Fixtures, Diagnose und grüne
  Kontrollen separat sichern. Rot belegte Solltests mit der Korrektur in
  12b grün einbringen. Aufwand vor 12b anhand der benötigten Eingriffe
  nachschätzen. Vorgeschlagener Commit `LION-12a Run-Start-Fälle und Gegenproben sichern`.

### LION-12b – Rückkehr und Belege korrigieren

- Beide Einstiege, Paketabschluss, Reaktion, Bindungen und alle Abbrucharten
  nach den [Architekturentscheidungen](#regeln-und-architektur-für-die-erste-lieferung)
  bearbeiten. Die echten Tag-Reaktionen innerhalb der Markerfolge gehören
  dazu. Ändert sich ein gemeinsamer Weg, gegen den unabhängigen Verlauf
  ohne Marker prüfen. Kein Umbau der allgemeinen Tag-Vermeidung.
- Schaden, Schutzobjekt und Kosten an ihrer Quelle binden. Bestehende
  Mechaniken für die [Chronik](#chronik-und-sichtschutz) gezielt korrigieren.
  Keine Sonderbehandlung in KI, Anzeige oder Matchdienst zum Ausgleich
  eines falschen Regelablaufs. Gemeinsame [Schadens-](damage-runtime-architecture.md),
  [Run-](run-runtime-architecture.md) und [Stapelverträge](execution-stack.md)
  im Umfang tatsächlich geänderter Pfade nachführen.
- **Abnahme.** Alle fachlichen Fälle aus der [Prüfmatrix](#reproduktion-und-befunde)
  im Umfang von 12 einschließlich echter und falscher Nullwerte, Abbruch,
  Gegenproben zu fehlerhaften Eingaben und beschädigten Kopien. Nachweis
  des einmaligen Rückwegs und der entfallenen konkurrierenden Aufrufe.
  Vorgeschlagener Commit `LION-12b Markerpakete und Reaktionen vor der Run-Fortsetzung abschließen`.

### LION-12c – Übergänge nachweisen

| Bereich | Gezielte Abnahme auf dem umgesetzten Stand |
| --- | --- |
| Spieler und Eingaben | Native Schritte mit [nummerierten Angeboten](../../../packages/engine/src/game/player-offer.ts) und [Einreichung](../../../packages/engine/src/game/apply-action.ts) je Seite vergleichen. [Mensch, KI und Testspieler](../../../tests/project-lion/player-contract.test.ts) bei gleicher Fenstersteuerung einbeziehen. Kosten, Seite, Zeitpunkt, Aktion, Version, Ziel und Wahl prüfen. Alte und doppelte Eingaben müssen ohne Wirkung scheitern. |
| Speicherung und Wiederverbindung | [Isolierte SQLite-Proben](../../../tests/project-lion/stack-persistence.test.ts) vor Prävention, Apothekenantwort, privatem Abwurf, Steuer, Tag bzw. Folgeschaden, Korp-Credit-Ersatz, zweiter Kopie und zweitem Paket. Pro erreichbarem Halt Wiederöffnung und Reconnect beider Seiten gegen das ununterbrochene Gegenstück prüfen. Bindungen im Kernzustand, Angebote, Zufallsbelege und nächste Aktion vergleichen. |
| Undo | Nach verborgenem Handverlust oder Ziehen sperren. An einem nachweislich öffentlichen Schritt ohne neue Informationsbarriere erlauben, früheren Zustand wiederherstellen, anders antworten und alte Matchversion ablehnen. Korp-Verteilung mit wartender zweiter Apotheke als Kandidat, tatsächliche Zulässigkeit nach [Persistenzvertrag](../maintenance/action-persistence-contract.md#unterbrochene-aktionen) prüfen. |
| Replay | Pro akzeptierter Aktion ein Versionsschritt und ein Ereignis. Für denselben Stand und Start Endhash, Zufallsprotokoll und Folgen vergleichen. Zwischen Revisionen und verschiedenen Fensterhalten die fachlichen Ergebnisse vergleichen. Kein Ziehen oder Würfeln wiederholen. Keine starre Bindung an historische Hashwerte. |
| Sicht und Darstellung | [Chronik und Sichtschutz](#chronik-und-sichtschutz) an den betroffenen Übergängen. Bei einer reinen HTML-Prüfung keine Browserabnahme behaupten. |
| Aufwand | Die [Pilotmessung](../../../tests/project-lion/measure-pilots.ts) um passende Fälle ergänzen oder gleichwertig messen. Alle Haltepunkte, maximale Tiefe von Ausführungs- und Tag-Stapel getrennt, JSON-Bytes ohne Journal, Übergangszahl, Median und Streuung bei gleicher Umgebung und Wiederholungszahl. Eine nichttödliche Folge gleicher Arbeit und einen normalen Run ohne Marker vergleichen. Ein zu früh beendeter Fehlerlauf ist keine Geschwindigkeitsreferenz. |

**Abnahme.** Nachweise für die neue Markerfolge mit festgehaltenen
Prüfgrenzen und [Lion-1-Kontrollen](project-lion-piloten.md). Bei Bezahltem
Stresstest müssen alle fünf Varianten genau fünf Credits einmal auszahlen.
TRAP behält die nächste Zugriffskarte. Schlaghund zerstört seine Quelle
genau einmal, sofern die Regel es nach dem Treffer noch verlangt.
Keine pauschale Migration alter Speicherstände. Vorgeschlagener Commit
`LION-12c Wiederaufnahme, Sichtschutz und Kosten der Markerfolge belegen`.

### LION-18a – Erste Lieferung unabhängig abnehmen

Ein frischer Reviewer vergleicht den kompletten Stand von 12a bis 12c
mit Planfassung 2. Zu jeder Entscheidung die zugehörigen Prüfungen und
offenen Ausnahmen zuordnen. In Zweifelsfällen den betroffenen Ablauf
gezielt nachstellen. Gültige Nachweise wiederverwenden. Korrekturen und
Nachprüfung vor dem Abschluss dokumentieren.

**Abnahme.** F1 bis F3 und die Zusatzfälle im beauftragten Umfang sind
belegt. Kein offener Fehler beim Spielausgang, Rückweg, Beleg oder
Sichtschutz in diesem Umfang. Die Zusatzthemen A-05, A-06 und B-08 mit
ihren Grenzen ausdrücklich separat ausweisen. Keine Aussage über die
vollständige Regelkonformität aller Markerkombinationen. Vorgeschlagener
Commit `LION-18a Erste Lieferung zu Lion 2 abnehmen`. Hier endet die
Umsetzung des ersten Auftrags. Kein automatischer Beginn von LION-13.

### Gezielte Einstiegstests für die spätere Arbeit

Die [Testregeln](../../runbooks/testing.md), der [stabile Testvertrag](../test-tiers-and-package-boundaries-2026-07-10.md#stabiler-testvertrag-statt-historischer-momentaufnahme),
die [Paketregeln](../../../packages/engine/AGENTS.md) und die
[Mechanikverträge](../../../packages/engine/mechanic-contracts.md) führen die
Auswahl. Die vorhandenen Einzeltests enthalten noch keine vollständige
Kombination mit der Nachtapotheke. Neue gezielte Fälle separat ergänzen.
Die folgenden Befehle sind Beispiele aus dem Repository-Stamm. Nur die
jeweils betroffenen Prüfungen auswählen.

```powershell
corepack pnpm --filter @netgrid/engine exec vitest run src/index-tests/originalset/per-card-followups.test.ts -t "resolves every (Cerberus|Mastiff) counter"
corepack pnpm --filter @netgrid/engine exec vitest run src/mechanics/execution-stack.test.ts src/index-tests/mechanics/paid-stress-test-return.test.ts src/index-tests/mechanics/schlaghund-damage-return.test.ts
corepack pnpm exec vitest run --config vitest.root.config.mjs tests/project-lion/hidden-damage-options.test.ts tests/project-lion/stack-persistence.test.ts
```

Bei geänderten gemeinsamen Typen die direkt betroffenen Paket-Typechecks
auswählen, etwa `corepack pnpm --filter @netgrid/shared typecheck` und
`corepack pnpm --filter @netgrid/engine typecheck`. Bei Änderungen der
Struktur oder Paketgrenzen `corepack pnpm check:engine-source-structure`
bzw. `corepack pnpm check:package-boundaries` verwenden. Bei Änderungen an
der Korp-Creditvergabe `corepack pnpm check:engine-credit-gain-boundary`
berücksichtigen. Fehlende neue Tests je Paket in der Tabelle nachtragen.
Kein breiter Testlauf oder Release-Build aus diesem Plan.

## Aufwand und Grenzen

Schätzung aus B-09 für eine eingearbeitete Entwicklungskraft in Personentagen.
Die Werte umfassen gezielte Nachweise und Dokumentation. Sie sind keine
Laufzeitprognose für einen Agenten.

| Arbeit | Personentage |
| --- | ---: |
| 12a · Reproduktion und Gegenproben | 0,5–1 |
| 12b · Paketabschluss, Bindung und Run-Ende | 2–3 |
| 12c · Wiederaufnahme, Sichtschutz, Chronikprüfung und Messung | 1,5–3 |
| 18a · Unabhängige Abnahme des ersten Umfangs | 0,5–1 |
| **Erste Lieferung gemäß Basisschätzung** | **4,5–8** |

Die Spanne enthält keinen eigenständigen Darstellungs- oder Serverumbau.
Die Korrektheit der Chronik gehört zur Abnahme. Für A-03 veranschlagt
Review A 0,5–1,5 Tage einschließlich Sprachprüfungen. Diese können sich
mit 12b und 12c überschneiden. Nach 12a den tatsächlich zusätzlichen
Aufwand für Darstellung und Ereignisvertrag benennen. Eine darüber
hinausgehende Erweiterung getrennt entscheiden. Die Schätzungen
einzelner Befunde nicht pauschal addieren.

### Zusatzentscheidungen zu Korp-Effekten

Die folgenden Zurückstellungen galten bis zum Folgeauftrag. Die Ergebnisse
stehen bei [A-05](#a-05--herkunft-und-ersatz-des-schadens) und
[A-06](#a-06--korp-reihenfolge-am-run-beginn).

**A-05 · Eigenständiger Fehler, zurückgestellt.** Bei gewerteter
[Bitte niemanden würgen 64](../../../packages/cards/src/specs/proteus/onr_proteus_006_please-dont-choke-anyone.card-spec.ts)
fehlt die Korp-Wahl für verbleibenden Markerschaden. `isCorpDamageSource`
erkennt die Quelle `counter:467` bzw. `counter:439` nicht. Die
[Errata](../../source/Netrunner%20Errata%201.70.md) nennen Mastiff
ausdrücklich. Die Herkunft an die wirkliche Definition binden, nicht jeden
Zähler als Korp-Quelle behandeln. Erst Runner-Prävention, dann nur für
verbleibenden Korp-Schaden die Korp entscheiden lassen. Gegenprobe
Mastiff nach Pass mit 0 oder 1 Ersatzpunkt. Bei Ersatz ein PDCA-Marker,
kein Handverlust, keine Apotheke und kein Schadenszufall. Nach 340 bei
Cerberus höchstens ein Ersatzpunkt. Nach 342 bei Mastiff und bei
Runner-Eigenschaden keine solche Wahl. Als eigenes Paket geschätzt
0,5–1,5 Tage. In 12 keine zusätzliche Korp-Entscheidung einführen.

**A-06 · Gemischte Marker.** Die [damalige Reihenfolge](../../../packages/engine/src/game/trace/runner-counter-effects.ts)
folgt der Registrierung. Die [Quellenhinweise](../../source/README.md)
geben aktuellen CardSpecs Vorrang. Die ergänzenden Timingregeln in den
Errata sprechen für die Wahl des jeweiligen Spielers bei gleichzeitigen
Effekten. Nach den eigenen Runner-Quellen soll die Korp bei unterscheidbaren
gleichzeitigen Korp-Wirkungen die Reihenfolge bestimmen können. Identische
Kopien brauchen keine leere Wahl. Die endgültige Regelentscheidung und
die Einführung einer neuen Spielerwahl bleiben gesondert zu beauftragen
(0,25 Tage zur Regelklärung, gegebenenfalls 1–3 Tage Umsetzung).

**Für die erste Lieferung** die bestehende Eingangssortierung
unverändert übernehmen und pro Run binden. Nur Reihenfolgetreue,
Paketgrenzen, Ergebnisarten und Belege abnehmen. Mit kontrollierten
Folgen beide Reihenfolgen prüfen, soweit die Regelkomponente sie
entgegennimmt. Eine künstlich vorgegebene Folge als solche kennzeichnen.
Keine heute fehlende Korp-Wahl als ausgeführten Spielzug oder die
Registrierung als endgültige Norm ausgeben.

### LION-13 – Tag-Schaden ohne Run-Marker

**Untersuchungsauftrag nach 18a, ursprünglich etwa 1–2 Tage.**
[Untersuchung und Umsetzungsvorgabe](#nachweis-lion-13). Ausgangsfrage aus der Planreview.
B-08 ist ein eigener, regulär erreichbarer Gegenfall. Zwei Handkarten,
eine Apotheke, aktive 525 und zwei gewertete 724, keine Marker.
`draw_card` erhöht die Hand auf drei. Nach `take_tag` entstehen zweimal
zwei Netzwerkschaden. Direkt endet die Partie. Mit 340 und zweimal Pass
steht nach dem ersten Treffer eine Apotheke in der Quellenliste, doch
die zweite Prävention wird zuerst angeboten. Beide Wege liefern 2/2 und
2/1. Ob eine steuerpflichtige Zwischenziehung hier vor der noch offenen
äußeren Ziehsteuer stattfinden darf, war die offene Regelfrage. Ein möglicher
anderer Sieger bleibt eine Hypothese.

Die [Tag-Schadensliste](../../../packages/engine/src/game/damage/tag-damage-reactions.ts)
zusammen mit der [geparkten Ziehung](../../../packages/engine/src/game/damage/tag-avoidance-followup.ts)
untersuchen. Eine zusätzliche Wartebedingung kann einen gegenseitigen
Stillstand verursachen. Mit einer und zwei 724, Vermeidung, tatsächlichem
Empfang, Abbruch und Wiederöffnung die Priorität klären. Äußere Steuer
einmal bezahlen. Den [künstlichen Ziehfall](../../../tests/maintenance-window/repair-reactive-group/avoidance-draw-fixture.ts)
mit veränderter 373 von den regulären Fällen trennen. Bestehenden Spezialstapel
bis zu einem belegten Vorteil erhalten.

### Weitere Arbeit außerhalb der ersten Lieferung

| Paket | Entscheidung |
| --- | --- |
| LION-14 | Bezahlte Folgen und ausgesetzte Wahl nur bei eigenem Befund untersuchen. Nach Credit-Ersatz die richtige Wahl, Seite und neue Version herstellen. Bereits gemeinsamer Einstieg für [Abwurf und Ziehen](../../../packages/engine/src/game/card-implementation/resume-card-effect-draw.ts). |
| LION-15 | Trace und Aardvark, Zerstörung als Kosten und Installation getrennt betrachten. Ein Trace kann den Run überleben. Ein Programmtausch kann eine neue Benutzerauswahl erfordern. Kein gemeinsamer Umbau allein wegen ähnlicher Feldnamen. |
| LION-16 | Listen nach Bedarf vergleichen. Die Tag-Schadensliste ist bereits 13 zugeordnet. Reihenfolge von Wartung, Installation und Abgängen bewahren. Gleiche Ziehlogik begründet keine gemeinsame Quellenreihenfolge. |
| LION-17 | Als laufende Zuordnung pflegen. Eigenständigen Umbau des gesamten GameState zurückstellen. Pro Änderung nur die betroffenen Varianten und ihren Speicherbedarf nachweisen. |

## Welche Daten die Engine behalten muss

Der [GameState](../../../packages/shared/src/game-state.ts) der Prüfgrundlage
hat 151 direkte Felder, 132 optionale und 47 optionale mit Präfix `pending`.
Die ursprünglichen 16 hervorgehobenen Felder waren eine Arbeitsaufteilung.
Sie bilden keine abgeschlossene Menge aller Rückwege. Die neun Namen
mit dem Suffix `Continuation` sind ebenfalls kein verlässliches Auswahlkriterium.
Die [ursprüngliche Bestandsaufnahme](project-lion-ablaeufe.md) erklärt
den Stand vor Lion 1. Die Tabelle hält die 47 Felder vor LION-12 fest.
Nach der Ablösung von `pendingRunStartDamageContinuation` hat der Typ
150 direkte Felder, davon 131 optionale und 46 optionale mit Präfix
`pending`. Gezählt an den direkten Typmitgliedern mit dem TypeScript-Parser.
Die Paketnummern ordnen den Prüfbedarf zu. Die Freigabe richtet sich nach dem Auftrag.

| Hauptaufgabe | Anzahl | Prüfbezug und Felder |
| --- | ---: | --- |
| Markerfolge mit Rückkehr | 1 | 12 · `pendingRunStartDamageContinuation` durch `run.startDamage` und `run_start_damage` abgelöst |
| Tag-Fortsetzung mit mehreren Varianten | 1 | 12 an der Tag-Grenze, danach 13 · `pendingAddTagContinuation` |
| Rückkehr | 2 | 14 · `pendingCardEffectDrawContinuation`, `pendingCardEffectDiscardContinuation` |
| Rückkehr | 5 | 15 · `pendingAardvarkBreakerContinuation`, `pendingTraceProgramTrashContinuation`, `pendingPreventableTrashCostContinuation`, `pendingRevealedStackProgramInstall`, `pendingRunnerProgramSwap` |
| Liste mit Rückkehr | 1 | 12 · `pendingFirstDamageRewards` |
| Phase mit Rückkehr | 2 | 14 · `pendingRunnerOnPlay`, `pendingCorpCreditGainReplacement` |
| Phase mit Rückkehr | 2 | 15 · `pendingTraceHardwareWreckerContinuation`, `pendingCorpHardwareTrashThenDamage` |
| Liste mit Rückkehr | 2 | 15 · `pendingRunEndTrashContinuation`, `pendingCorpMulticompile` |
| Tag-Folgen mit Zwischenstand und Rückgabe | 2 | 12 bei Markerbezug, sonst 13 · `pendingTagDamageReactions`, `pendingRunTagReceiptRemoval` |
| Reihenfolge vor den Markern | 1 | 12 · `pendingRunStartSourceOrder` |
| Präventionsliste | 1 | 16 · `pendingVirusCounterPrevention` |
| Liste mit ausgesetzter Wahl | 1 | 14 · `pendingRunEndCreditRewards` |
| Listen · Installation und Vergütung | 3 | 16 · `pendingRunnerInstallationRewards`, `pendingCorpMaintenanceRewards`, `pendingNormalAdvanceRewards` |
| Listen · Reserve und Abgänge | 5 | 16 · `pendingTrashedProgramReserve`, `pendingRunnerLicenseCorpTrash`, `pendingRunnerHardwareTrashCollateral`, `pendingRunnerOwnDepartureDamage`, `pendingRunnerDepartureReactions` |
| Listen · Wartung | 2 | 16 · `pendingNormalMaintenanceFollowup`, `pendingNormalMaintenanceRewards` |
| Liste mit ausgesetzter Wahl | 1 | 14 · `pendingMaintenanceEntryCreditRewards` |
| Listen · Korp und Aufdecken | 5 | 16 · `pendingCorpRootDepartures`, `pendingMurphyProgramChecks`, `pendingCorpProgramInstallMarkers`, `pendingScopedExposure`, `pendingSwappedIceRez` |
| Ziehtransaktion mit Fortsetzung | 1 | 14 · `pendingCorpDraw` |
| Wahl mit möglicher Ursprungsbindung und ICE-Phasen | 3 | 17 · `pendingChoice`, `pendingBrokenIceVirusCounterChoice`, `pendingCorpIceRedistribution` |
| Installation, Reserve und Rückkehr | 3 | 15 · `pendingRunnerReserveTrade`, `pendingRunnerStartGripInstall`, `pendingRunnerDrawInstall` |
| Modus und Auswahl | 2 | 17 · `pendingRunnerDeckHostSwitch`, `pendingRunnerInstalledMultiTrash` |
| Zähler | 1 | 17 · `pendingRunnerHackCounterDecay` |

- `pendingAddTagContinuation` hat 15 Varianten einschließlich eines
  terminalen Ausgangs. `pendingTagDamageReactions.resolving` hält selbst
  ein Ergebnis offen. `pendingRunTagReceiptRemoval` gibt die Seite zurück.
- `pendingCorpDraw` hat einen eigenen Empfänger mit acht Varianten.
  `pendingRunEndCreditRewards` und `pendingMaintenanceEntryCreditRewards`
  können eine ausgesetzte Wahl und die zurückkehrende Seite speichern.
- `pendingRunnerStartGripInstall` und `pendingRunnerDrawInstall` können
  gleichzeitig vorliegen. Eine technische Zusammenlegung darf ihre
  Eltern-Kind-Beziehung nicht ausschließen. `pendingRunnerReserveTrade`
  kann zum Zugbeginn zurückkehren. Die [gemeinsame Ziehlogik](../../../packages/engine/src/game/turn/normal-maintenance-rewards.ts)
  für Wartung und Installation behält getrennte Zustände.
- Bei jeder tatsächlich geänderten Variante Erzeuger, erwartetes Ergebnis,
  Abschluss, zulässige Nachbarn und Verfall dokumentieren. Wiederholte
  Aufrufe in [`applyAction`](../../../packages/engine/src/game/apply-action.ts)
  können nötig sein, wenn zwischenzeitlich neue Arbeit entstanden ist.

## Startprompt für einen neuen Chat

Der Text im folgenden Block ist zum Kopieren bestimmt. Die Umsetzung
beginnt erst mit dem Aufruf im neuen Chat. Im Projektplan sind alle
entscheidungsrelevanten Informationen enthalten.

```text
/Goal Setze Project Lion 2 ausschließlich für die erste Lieferung um. Arbeite LION-12a, 12b, 12c und die eigenständige Teilabnahme LION-18a in dieser Reihenfolge ab. Schließe nach 18a mit dem geprüften lokalen Arbeitszweig ab.

Lies zuerst im Hauptcheckout C:/Projekte/NETGRID die AGENTS.md, AGENTS.local.md, docs/codex/CODEX_STATUS.md, docs/runbooks/testing.md und den vollständigen Plan docs/architecture/engine/project-lion-2.md, Planfassung 2 vom 26.12.2026. Maßgeblich sind die dort entschiedenen 17 Reviewbefunde, die Prüfmatrix und die Abnahmebedingungen. Die drei Originalberichte unter docs/Berichte/Project-Lion-2/Planreview-1/ sind ergänzende lokale Belege. Beachte die betroffenen Paketregeln und Verträge.

Nutze paketprozess-worktree-goal. Vergleiche das aktuelle lokale main mit der Reviewbasis 60358295c2. Prüfe Eigentum und Zustand eines eventuell vorhandenen Zweigs und Worktrees. Lege andernfalls mit ./scripts/new-netgrid-worktree.ps1 -Name project-lion-2 -Profile AI den eigenen Worktree C:/Users/Lui/.codex/worktrees/project-lion-2/NETGRID auf codex/project-lion-2 an. Nur dort umsetzen. Falls der Plan noch uncommittet im Hauptcheckout liegt, übernimm ausschließlich die geprüfte Planfassung in den Arbeitszweig, ohne fremde Arbeit zu überschreiben. Den alten Lion-Worktree erhalten.

Sichere zuerst die Fehlerbilder ohne Produktänderung. Korrigiere danach die Markerfolge mit einem gemeinsamen Rückweg für beide Run-Einstiege, eindeutigen Paketbelegen und den vereinbarten Abbruchregeln. Prüfe alle fünf Markerarten, die echte Tag-Verschachtelung, Reißleine, beschädigte Bindungen, Chronik und die vollständige Teilabnahme laut Plan. Behalte die Lion-1-Gegenproben bei. Keine neue Korp-Wahl, keine Korrektur der Agenda 64 und keine Umsetzung von LION-13 bis 17.

Arbeite selbstständig ohne Routinefragen. Je Schritt gezielt prüfen, einen frischen unabhängigen Review-Agenten einsetzen, Hinweise bewerten, relevante Befunde korrigieren und nachprüfen. Arbeitsstand und Belege im Plan nachführen, git diff --check ausführen und jedes abgenommene Paket separat lokal committen. Kein breiter Testlauf. Bei einem echten Blocker nur den betroffenen Weg aussetzen und unabhängige Arbeiten innerhalb des aktuellen Schritts fortführen.

Berichte nach 18a Commitstand, Prüfungen, Reviewentscheidungen, Messwerte, Restpunkte und Grenzen. Keine Integration nach main, kein Push, keine Veröffentlichung, kein Deployment, keine Bereinigung.
```
