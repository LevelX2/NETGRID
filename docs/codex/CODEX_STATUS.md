# CODEX_STATUS

Stand: 2026-12-27

## Project Lion 3

Das Lion-Programm ist abgeschlossen. Die [Publicity-Prävention](../architecture/card-rules/runner-bad-publicity.md)
und der verstärkte Korp-Halt sind mit `40c863633e` lokal integriert.
Die [Stapelanalyse](../architecture/engine/execution-stack.md#grenzen-der-verschachtelung)
unterscheidet die zwei zulässigen Einträge im gemeinsamen Schadensstapel
von der Tiefe der gesamten Spielabfolge. Ein weiterer Umbau ist derzeit
nicht vorgesehen.

Die [Nacharbeiten LION-29 bis LION-33](../architecture/engine/project-lion-3-korrekturen.md#lion-33--gesamtabnahme-der-nacharbeiten)
sind unabhängig abgenommen und mit `d4526d4e2b` lokal integriert.
Die Korp-Vorschau
beachtet die Wissensgrenze vor möglichen verdeckten Reaktionen.
Publicity und Zugfortsetzungen nach Erstschaden sind an das private
Journal gebunden.

LION-19 bis LION-22 sind unabhängig abgenommen und mit `b4f616feb7`
[lokal integriert](../architecture/engine/project-lion-3.md#lokale-übernahme).
Der gemeinsame Stapel bleibt unverändert. LION-23 bis LION-28 sind
unabhängig abgenommen und mit `8f360c422e`
[lokal integriert](../architecture/engine/project-lion-3-korrekturen.md#lokale-übernahme).
Die
[Nachweismatrix](../architecture/engine/project-lion-3-korrekturen.md#nachweismatrix-zur-gesamtabnahme)
enthält die korrigierten Abgänge, Schadensbelege und unterbrochenen
Aktionen.

## Project Lion 2

Für **Lion 2**, **Projekt Lion 2** oder **Engine Lion 2** den
[Projektplan mit Arbeitsstand](../architecture/engine/project-lion-2.md#arbeitsstand)
öffnen. Planfassung 2 enthält die [Entscheidungen zu beiden Reviews](../architecture/engine/project-lion-2.md#entscheidungen-zu-allen-17-befunden).
LION-12a bis 12c sind mit der Teilabnahme LION-18a
[lokal in `main` integriert](../architecture/engine/project-lion-2.md#lokale-übernahme).
[LION-13](../architecture/engine/project-lion-2.md#nachweis-lion-13)
klärt die Priorität ohne Run-Marker. Der Runner darf nach dem ersten
Treffer die Nachtapotheke nutzen, bevor die nächste Notfallvollmacht
Schaden verursacht. [LION-13b](../architecture/engine/project-lion-2.md#lion-13b--tag-schaden-korrekt-fortsetzen)
setzt dies um. Die [Gesamtabnahme](../architecture/engine/project-lion-2.md#lion-18--gesamtabnahme)
und die [zweite lokale Übernahme](../architecture/engine/project-lion-2.md#übernahme-des-restprogramms)
belegen den Abschluss bis LION-18 einschließlich A-05 und A-06 in
`main` mit `4dc5251dae`.

## Project Lion – Engine Lion

Bei **Project Lion** oder **Projekt Lion** zuerst den
[Arbeitsstand im Projektplan](../architecture/engine/project-lion.md#arbeitsstand)
lesen. Die [Gesamtabnahme](../architecture/engine/project-lion.md#lion-11--gesamtprojekt-abnehmen)
führt zu den gültigen Verträgen für Mensch und KI, zum internen Stapel und
zu den geprüften Abläufen. Die [lokale Übernahme nach `main`](../architecture/engine/project-lion.md#lokale-übernahme)
umfasst die
[fünf Korrekturen aus der Nachprüfung](../architecture/engine/project-lion.md#nachprüfung-vor-der-übernahme)
und die gezielten Prüfungen am zusammengeführten Stand. Nachweise im Plan pflegen.

## Projekt First Blood

Der [Projektplan zur strategischen Deckanalyse](../architecture/deck-library/projekt-first-blood.md)
enthält die Bestandsaufnahme für 65 Runner- und 74 Korp-Listen sowie die
Ergebnisse beider Planreviews. [FB-01](../architecture/deck-library/first-blood-fb-01.md)
ist abgeschlossen. Die 24 Ziele und bisherigen Berechnungen sind zugeordnet.
Für 39 offene Listenfassungen und je einen unabhängigen Fall mit Gegenprobe
liegen Sollwerte vor. [FB-02](../architecture/deck-library/projekt-first-blood.md#erster-auswertungsschritt)
ist abgeschlossen. Für 139 Standarddecks sind die Kartenfakten vorberechnet.
Der Editor nutzt dieselbe Auswertung für Konto-, Gast- und Importlisten.
[FB-03](../architecture/deck-library/first-blood-fb-03.md) ist abgeschlossen.
Die separate Analyse erklärt fünf Siegziele, konkurrierende Spielweisen,
Kartenrollen und Grenzen anhand der 39 offenen Referenzlisten.
Die [Direktiven](../architecture/deck-library/first-blood-phasendirektiven.md)
berücksichtigen beide TRQ-14-Partien. Die spielende KI bleibt unverändert.
Die [Verwendungsart beim Markertransfer](../architecture/deck-library/projekt-first-blood.md#korrektur-vor-fb-04)
ist korrigiert. [FB-04](../architecture/deck-library/first-blood-fb-04.md)
ist abgeschlossen. Die private Auswertung trennt Aufbau, Übergang,
Abschluss und Ausweichen für Runner, Oldboy und Maestro. Für Fixer
und Express Shutdown sind konkrete Abschlusssituationen belegt.
[FB-05](../architecture/deck-library/first-blood-fb-05.md) ist abgeschlossen.
Der [Standarddeck-Dialog](../architecture/deck-library/standard-deck-guide-validation.md#siegwege-im-standarddeck-dialog)
zeigt Siegziele und Spielweisen aus FB-03 in DE, EN und FR. Bei 85 Listen
steht ein Ziel im Vordergrund, bei 18 konkurrieren mehrere und bei 36 ist
nur ein bedingter Weg erkennbar. Editor und Deckauswahl verwenden dieselbe
Kurzfassung. Für sichtbare Standardlisten und gespeicherte eigene Listen
steht der KI-Hinweis bei passendem Nachweis vor dem Startknopf. Die
Zufallswahl bleibt verdeckt. [FB-06](../architecture/deck-library/first-blood-fb-06.md)
schließt Phase 1 ab. Nach Korrekturen bei Zugriffsersatz, Aktivierung und
ICE-Unterstützung bestanden alle 18 Pflichtgruppen der neuen freien Listen.
Der Vergleich aller 139 Anleitungen grenzt verbleibende Lücken ein.
278 Profilvergleiche und 25 Entscheidungspaare einschließlich Wiederaufnahme
und Vorschau zeigen keine Verhaltensänderung. Der
[Einstieg in Phase 2](../architecture/deck-library/projekt-first-blood.md#möglicher-einstieg-in-phase-2)
ist geplant. Die spielende KI nutzt die neuen Befunde weiterhin nicht.

## Deckleistung

Der [Grundplan zur Deckleistung](../architecture/deck-library/deck-performance.md#grundplan)
verbindet die fünf Kennzahlen mit Gegnervergleichen und der Fehlersuche
im [Decklabor](../runbooks/deck-lab.md). Die Balkenanzeige ist in Auswahl,
Editor und Ergebnisdialog umgesetzt. Die
[Auswertung der 1.440 Referenzpartien](../architecture/deck-library/deck-performance.md#auswertung-der-vollständigen-referenzmatrix)
liegt vor: 144 Paarungen mit je zehn Spielen, zehn Kennzahlenmatrizen sowie
Originalblock- und Gegnersensitivitäten. Ein Vergleichskern mit vier Gegnern
je Seite und zwei zusätzlichen Belastungsgegnern ist vorgeschlagen;
Laborpläne bleiben unverändert. Nächste fachliche Schritte sind die
Festlegung des Gegnerkreises und die Eingrenzung von 56 ungeklärten
Runner-Wirtschaftszuordnungen innerhalb dieser Matrix. Unterschiedliche
Builds begrenzen kausale Aussagen; neue Partien wurden dafür nicht gestartet.
Die lokale Übergabe mit Datenstand, Dot-Auftrag und Startprompt steht im
Hauptcheckout unter `docs/Berichte/Deckleistung-Uebergabe-2026-12-21.md`.
Bei Fortsetzung zuerst Warteschlange, Deckwertung und Auftragsseite neu
prüfen. Den Stand einer Installation anhand ihres Serverbuilds und ihrer
Messdatei bestimmen.

Die am 21.12.2026 freigegebene
[tägliche Laborbetreuung](../runbooks/deck-lab.md#tägliche-laborbetreuung)
läuft lokal um 04:00 Uhr Europe/Berlin und ergänzt auf geschätzte 48 Stunden
Vorrat. Sie darf geprüfte Laborfixes lokal nach `main` übernehmen und neue
Fehlerpakete im Netgrid-Space einreihen. Nach der Ergänzung vom 23.12. gilt
für neue Fehlerbeseitigungen P2, solange die Testüberarbeitung noch als P3
wartet; bestehende Prioritäten werden nicht pauschal geändert.
Vor neuen Dot-Übergaben pusht
sie den geprüften `main`-Stand regulär nach `origin/main` und bindet den
Auftrag an den verifizierten GitHub-Commit. Erfolgreiche Starts bleiben
erhalten; Rückstau wird nur gemeldet. Kein Force-Push oder Deployment.

Ergänzung vom 24.12.: Derselbe auf 04:00 Uhr vorgezogene Job führt ab 25.12. zusätzlich
[1.000 gemischte Engine-Zufallspartien täglich](../runbooks/deck-lab.md#täglich-1000-engine-zufallspartien-mit-gemischten-decks)
auf dem aktuellen gebundenen `main` aus. Der erste Nummernblock 200000–200999
ist durch den zusätzlichen Sofortlauf vom 24.12. vollständig verbraucht;
am 25.12. nicht erneut gespielt; auch 201000–201999 ist inzwischen verbraucht.
Nächster freier Block laut dauerhaftem Nummernstand: 203000–203999.
Danach pro neuem Tagesblock plus 1.000; ein privater dauerhafter Nummernstand
verhindert doppelte Reservierungen. Ein Testprozess und maschinelle
JSON-Auswertung begrenzen den KI-Aufwand. Die Fälle zählen nicht zur
Deckwertung. Fehler gehen nach Ursache gebündelt als P2 an Dot; nach einem
geprüften Fix nur die offene betroffene Nummer nachspielen und einen
gezielten Regressionstest ergänzen. Der Sofortlauf auf dem isolierten
Checkout von `226aba792d` ist nach 28 Minuten 46 Sekunden mit **997 grünen
und drei roten Fällen** abgeschlossen: 200341 überschreitet das 60-Sekunden-
Zeitlimit, 200589 bricht an einem mehrdeutigen Bonus-Run-Owner ab, 200875
verletzt nach angebotenem „Ice and Data Special Report“ das Runner-Speicherlimit.
Vitest meldet korrekt Exitcode 1; alle 1.000 gemischten Fälle wurden genau
einmal gestartet und beendet, die 1.000 Standarddeckfälle nur übersprungen.
JSON und Fortschrittsjournal stimmen überein, keine Retries. Ein erneuter
Starteraufruf wurde vor jedem Teststart mit `DAY_ALREADY_RESERVED_DO_NOT_REPEAT`
abgelehnt; Nummernstand, Journal und Rohbericht blieben dabei unverändert.
Keine Deckwertung. Nach anschließendem ausdrücklichem Nutzerauftrag wurden
alle drei Diagnosepakete im Netgrid-Space auf Auftragsseite und Liste als
**BEREIT/P2** übergeben und zurückgelesen: [200341 – Zeitlimit](https://chatgpt.com/space/page_b67a2e2e58f081919f1ad432888c0851),
[200589 – Bonus-Run-Quelle](https://chatgpt.com/space/page_99a61750205481919565717ddc61228a)
und [200875 – Speicherlimit](https://chatgpt.com/space/page_9ec16918e8008191850e489443d23a31).
Gemeinsame Auftragsbasis ist der auf GitHub bestätigte Commit
`4d503f354d09cbd3e585773e41721d9d7a873bcd` / Build 12919; gegenüber dem
Originalteststand sind ausschließlich die beiden Dokumentationsdateien
geändert. Je Auftrag ein privater Originalbeleg mit Fehlermeldung, Journal,
Testquelle, Deckkatalog und Hashbindungen; alle drei Uploads bytegenau
bestätigt. Keine bestehenden Listeneinträge verändert oder umgeordnet,
keine neuen Nachspiele, keine lokale Abnahme vorweggenommen. Nach geprüftem
Fix nur die jeweilige offene Nummer und die ergänzte gezielte Regression;
die 997 Erfolge bleiben erhalten. Die fremde offene Linux-Dokumentation
bleibt ausgeschlossen; Prüfung und regulärer Push erfolgen aus einem
sauberen separaten Checkout des ausgewählten main-Commits. Der Nummernstand
wurde vor dem Start atomar auf `nextFirst: 201000` erhöht. Bericht,
Fortschrittsjournal und `Abschlusspruefung.json` liegen unter
`docs/Berichte/Decklabor/Betreuung/2026-12-24/Random-Play/`.

**GitHub-/Cloud-Zugriff bei Dot geklärt:** Dots Rückgabe vom 24.12. um 12:19 MEZ
belegt regulären HTTPS-Git-Fetch exakter Commits und vollständigen schlanken
sparse Checkout mit Git-/Dateihashes und Importprüfung, null Spielstarts.
Kein aktueller GitHub-Zugriffsfehler; der frühere lokale Cache war unvollständig,
eine damalige Zugriffsverweigerung bleibt unbelegt. Die manuelle Quellen-/
Base64-Übergabe ist pausiert und als Dauerlösung unnötig. Alle drei privaten
Seiten sind nachgeprüft. Für 200341, 200589 und 200875 gilt weiterhin Luis
ausdrückliche Nachspielsperre, auch nach vorbereitetem Fix: zunächst nur
statische Analyse beziehungsweise 0-Start-Quellen-/Importprüfung. Diese
neuere Grenze steht im Runbook und im gespeicherten täglichen Auftrag.

Die sieben früheren Laborrückgaben einschließlich Z12, gemeinsamer Z17-Fix,
Korp Master, Musterlabor und Lockdown V4 sind lokal abgenommen und integriert.
Ihre Originalstarts wurden erfolgreich und einmalig gewertet; die Nachweise
stehen lokal unter
`docs/Berichte/Decklabor/Betreuung/2026-12-22/Rueckgaben-Abnahme/`.
Erfolgreiche Originale bleiben auch bei weiterhin sichtbarem `review` erledigt.

Die 17 am Abend des 22.12. übergebenen Pakete mit 28 Originalfehlstarts
sind inzwischen geliefert; ihre aktuelle Priorität P2 bleibt erhalten.
Sechs unterschiedliche endgültige Patchfamilien sind am 23.12. lokal geprüft
und genau einmal in `f9410ec73dd706c9badb5aedbba9e6ddec18f8da`
(Build 12778) nach main übernommen und regulär nach origin/main gepusht;
der vollständige Remote-Commit ist bestätigt. 298 gezielte Regressionen
in 15 Dateien, begrenzte strikte Typprüfung (34 Wurzeln, null Fehler),
AI-/Engine-Struktur- und Ownerprüfungen bestanden. Kumulative Fassungen
ersetzen ihre Vorstufen; alte Patches nicht erneut anwenden.

**Fixintegration und Originalabnahme sind getrennt:** Paket 17 enthält
bereits Dots vollständiges reguläres Originalergebnis (127 Aktionen,
14 Messzüge, Replay gültig). Dieses wurde ohne Nachspiel genau einmal
gewertet und das Paket abgeschlossen. Die anderen 16 Pakete bleiben als
`FIX LOKAL GEPRÜFT · ORIGINAL OFFEN` ohne Haken geführt. Ein erster
unveränderter Originalnachlauf endete im Simulator regulär, scheiterte
anschließend an `lab_match_binding`: Die neue Simulation ersetzt die alte
seedhaltige Match-ID. Das private Prüfskript sicherte erst nach Validierung,
daher fehlt sein vollständiges Rohresultat. Keine Wertung; der Fall ist
gegen automatische Wiederholung gesperrt. Weitere 26 Originalnachspiele
wurden nicht gestartet. Die [Legacy-Messbindung](https://chatgpt.com/space/page_b73f8da90624819185f3286446252b53)
ist gesondert BEREIT · P3 beauftragt. Keine Ersatz-IDs, umgeschriebenen
Messwerte oder abgeschwächte Validierung verwenden.

Zusätzlich sind 18 weitere Originalfehlstarts aus Unlimited 02–03 in zehn
kleinen Paarungspaketen mit unveränderten privaten Eingaben als BEREIT · P3
im Netgrid-Space eingereiht und zusammen mit allen Rückgabeseiten und der
Liste zurückgelesen. Basis jeweils f9410ec73d / Build 12778; Fortbestand der
alten Fehler auf dieser neuen Basis ist noch ungeprüft. Vor vollständigen
Originalnachspielen gilt auch dort die Messsperre. Details und alle Links:
`docs/Berichte/Decklabor/Betreuung/2026-12-23/Abnahme/Dot-Uebergabe.json`.

Der gesicherte deduplizierte Laborabgleich hat am 23.12. 1.754 reguläre Spiele
ruhender Serien ergänzt; zusammen mit Dots vorhandenem Ergebnis sind das
1.755 neue Wertungen. Die zentrale SQLite-Datei enthält 9.818 Datensätze,
`quick_check=ok`. Diagnose- und Fehlpartien wurden nicht als neue Wertungen
importiert. Die vollständige 1.440er-Referenzmatrix bleibt erhalten; die
55 historischen erfolgreichen Restfälle benötigen weiterhin ihre vorhandenen
vollständigen Messbelege und werden nicht erneut gespielt. Der gestoppte
Langfall bleibt ausgeschlossen.

Die technische [Main-Startprüfung](../runbooks/deck-lab.md#main-prüfung-vor-dem-serienstart)
ist integriert und seit dem 23.12.2026 tatsächlich aktiv. Commit
`85d45bc05369aaa0c1c629013fa4f2c2db12c2b6` enthält die vorbereitete
Fassung fc6b4b12 und die aktuelle Legacy-/v2-Grenze. 21 gezielte
Serienstart-/Laborregressionen bestanden. Vollständig unbegonnene ältere
Reihen bekommen aktuelle seedfreie Match-IDs; Seeds, Decks, Profile,
Regeln, Etappen und Limits bleiben identisch. Begonnene Legacy-Originale
und deren gesonderte Nachlaufsperre werden dadurch nicht migriert.

**Kontrollierter Wechsel abgeschlossen:** Auf ausdrückliche Nutzerwahl
wurde die alte Serie01 nach der laufenden Partie geparkt. Sie bleibt auf
Build 12676 mit 240 regulären Spielen, zwei Fehlstarts und 118 offenen
Starts. Alle 240 vollständigen lokalen Messungen sind auditiert; keine
Erfolgswiederholung und keine Änderung der bisherigen Bindung. Sie sind
von den 55 historischen Fällen ohne vollständige Belege zu unterscheiden.
Der normale sync berücksichtigt die bewusst pausierte Teilserie nicht.
Auf ausdrücklichen Folgeauftrag wurden am 23.12. um 11:07 MEZ alle 240
vorhandenen Erfolge nach erneuter vollständiger Prüfung genau einmal zentral
übernommen: 240 neue Messungen, 480 Wertungsbeiträge beider Seiten und
aktualisierte, aus den Mitgliedszeilen gegengeprüfte Profile für zwölf Decks.
Quelle, Build 12676, Messwerte, Plan, Simulator und Originaldatenbank sind
unverändert; kein Nachspiel. Die Registry enthält danach 10.058 Spiele,
`quick_check=ok`, keine Fremdschlüsselfehler und keine ausstehende
Profilaktualisierung. Vor dem Schreiben wurde eine SQLite-Sicherung erstellt.
`Startpruefung/Teilimport-240-Ergebnis.json` bindet Auswahl, Prüfsummen,
Sicherung und Kontrollen. Zwei Fehlstarts und 118 offene Starts bleiben
ungewertet. Die Parkpause nicht automatisch aufheben.

Nur die 43 protokollierten Wechselpausen unbegonnener Reihen wurden
aufgehoben. Neuer Dispatcher und erster tatsächlicher Serienstart sind
bestätigt: Vorrat 02 ist vor seinem ersten Versuch an `805fdbc0ed`
(Build 12799) neu gebunden, einschließlich der inzwischen integrierten
PR77–81. Die ersten acht Partien sind regulär, vollständig auditiert und
fehlerfrei. Der neue Worker hat Match-ID-Fassung 2; alle Seeds und sonstigen
Spieleingaben der ursprünglichen unbegonnenen Reihe sind geprüft erhalten.

Danach wurden drei neue vollständige Normal/Normal-Reihen mit je 360 Starts,
frischen Seedgruppen und aktiven Standarddecks eingereiht. 95 von 108
Paarungen waren in der berücksichtigten bisherigen bzw. wartenden
RC-Planabdeckung noch nicht vertreten. Vor jedem Einreihen Fingerprint,
Main-Stand und Ressourcen geprüft. Um 10:43 MEZ bestehen 46 ausführbare
Reihen (eine laufend, 45 wartend) mit 16.552 offenen Starts einschließlich
der laufenden Partie. Schnellste vergleichbare vollständige Reihe der
letzten 48h: 360 Versuche mit 10,581914 s je Versuch. Das ergibt konservativ
**48,65 Stunden**. Geparkte Starts sind ausgeschlossen; keine Garantie
bei ausgeschaltetem Rechner. Vor jeder weiteren unbegonnenen Serie prüft
die neue Steuerung erneut den dann aktuellen sauberen lokalen main.

Prüf- und Wechselnachweise stehen lokal unter
`docs/Berichte/Decklabor/Betreuung/2026-12-23/Startpruefung/`;
`Abschlusspruefung.json` bindet alte Erfolge, neue Messungen, Warteschlange
und Vorratsrechnung. Die zwei Fehler des alten eingefrorenen Builds sind
dort separat gesichert, nicht nachgespielt und nicht gewertet.

**Laborbetreuung am 24.12.:** Die fünf gelieferten Rückgaben P2-03 bis P2-07
vom 23.12. sind lokal abgenommen. Vier unterschiedliche Patchfamilien sind
genau einmal in `3ce58fbb6d5f65d893d404df18359fe06ab8638c` / Build 12903
nach main übernommen und auf GitHub vollständig bestätigt. P2-04+05 wurden
nur als kumulativer Ersatz angewandt. Gemeinsam 137 gezielte Regressionen
in sechs Dateien, strikter Typecheck mit acht Wurzeln/null Fehlern,
KI-Strukturprüfung und generischer Karten-ID-Guard bestanden.
Die fünf noch offenen v2-Originalstarts wurden anschließend einzeln mit
unveränderten Eingaben regulär beendet, jeweils mit vollständigen Messungen,
gültigem Replay und gebundenem Endzustand. Das unveränderte Rohresultat wurde
vor jeder Validierung gesichert. Alle fünf sind nach SQLite-Sicherung genau
einmal gewertet; die Registry enthält 12.204 Spiele, Integrität und
Fremdschlüsselprüfung sind unauffällig. Der normale Etappenabgleich hatte
keine zusätzlichen ausstehenden Einträge. Keine erfolgreichen Partien
erneut gespielt. Die beiden Legacy-Pakete P2-01/02 bleiben BLOCKIERT, weil
Originalstellung beziehungsweise Aktionsjournal fehlen; ihre Sperre und die
übrigen Legacy-Nachläufe werden nicht automatisch freigegeben.

Zum Sichtungsstichtag 08:02 MEZ bestanden 27 weitere noch nicht beauftragte
Fehlstarts in 14 Paarungsgruppen. Sie sind mit vollständigen privaten Inputs
und SHA-Bindungen als **13 neue BEREIT/P2-Aufträge plus eine Ergänzung** im
bestehenden P2-04-Auftrag eingereiht und auf Seite und Liste zurückgelesen.
Dessen erster Originalfall ist erfolgreich abgeschlossen; nur b4-r6-c3 und
b9-r6-c3 sind als neue Zusatzfälle offen. Vier alte Auftragsseiten sind mit
Haken abgeschlossen. Der einzelne Timeout gilt zunächst als Betriebsbefund.
Alle 27 neuen Bindungen wurden ohne Spielstart geprüft. Basis der Übergaben
ist der auf GitHub bestätigte Fixcommit 3ce58fbb6d, Build 12903.
Ein erst nach dem Stichtag aufgetretener Fehler in Vorrat08/b10-r1-c6
(`missing_plan_module_coverage`, Runner/scheduler, Aktion 231) ist unverändert
in `Stand-Ende.json` gesichert und für den nächsten Abgleich vorgemerkt;
nicht nachgespielt und noch nicht als neuer Auftrag eingereiht.

Zehn neue 360er-Reihen mit frischen Seeds und Normal/Normal sind auf dem
geprüften Stand eingereiht; 289 von 360 Paarungen waren in der berücksichtigten
bisherigen und wartenden RC-Planabdeckung noch nicht vertreten. Vor jedem
Einreihen Plan/Fingerprint und Ressourcen geprüft. Um 08:30 MEZ sind
50 Reihen ausführbar, eine laufend und 49 wartend: 17.644 offene Starts,
konservativ **48,23 Stunden** bei 9,841443 Sekunden je Start aus der schnellsten
vergleichbaren vollständigen Reihe im 48-Stunden-Fenster. Vorrat08 läuft
unverändert auf Build 12902, Fall b10-r6-c3; Lebenszeichen 08:30:11 MEZ.
Unbegonnene Folgereihen erhalten vor ihrem Start erneut den aktuellen main.
Die bewusst geparkte Reihe01 bleibt paused mit 240 gewerteten Erfolgen,
zwei Fehlern und 118 offenen Starts; die 1.440er-Referenzmatrix bleibt erhalten.

Die [Dot-Auftragsliste](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
führt die aktuellen Seiten. Vollständige Prüfungen, Rohresultate,
Wertungs-/Vorratsnachweise und Übergaben stehen lokal unter
`docs/Berichte/Decklabor/Betreuung/2026-12-24/Abnahme/`.
Zwei inzwischen hinzugekommene fremde Maestro-Test-/Dokumentationscommits
und die fremde offene Linux-Dokumentation gehören nicht zum Laborauftrag.
Der bestätigte Labor-Fixstand auf GitHub bleibt 3ce58fbb6d; diese fremden
Arbeiten werden nicht durch die Laborbetreuung zusätzlich veröffentlicht.

**Laborbetreuung am 25.12.:** Fünf neue Patchfamilien einmal lokal in
`d17a457366dac2c1df3f322ed39b7bb88fc44988` / Build 12957 integriert; P2-12/P2-13
teilen denselben Fix. 114 gezielte native Tests in 14 Dateien, fokussierter
strikter Typecheck mit 14 Wurzeln/3773 Quelldateien ohne Fehler und
KI-/Engine-Strukturgates bestanden. Fünf bereits von Dot erfolgreiche
Originale ohne neues Spiel importiert; nur 17 weitere offene Originale
unverändert nachgespielt, alle regulär und einmal gewertet. Zusammen 22 neue
Wertungen, Registry 13685, Integrität/Fremdschlüssel unauffällig.
Elf Seiten/Listeneinträge nach lokaler Abnahme geschlossen und zurückgelesen.
Vier frische 360er-Reihen ergänzen 1440 Starts; Abschlussvorrat
17675 offene Starts, geschätzt 48,32 Stunden bei 9,841443 s/Start
aus der schnellsten vollständigen Vergleichsreihe im 48-Stunden-Fenster. Laufende
Serie und Erfolge bleiben eingefroren, Referenzmatrix mit 1.440 Partien bleibt erhalten.

Tagesblock 201000–201999 auf derselben gebundenen Revision einmal vollständig:
983 grün/17 rot, Exit 1, 1.170,17 s, JSON/Journal
und Quelle gültig, null Retries. Keine Deckwertung; nextFirst: 202000.
Die roten Installationszwilling-Befunde benötigen zuerst Prüfung ihrer
Verdecktheitsvoraussetzung; noch kein gemeinsamer Produktfehler belegt.

Neue Übergaben sind **VORBEREITET, nicht BEREIT**: fünf Laborpakete plus
eine gemeinsame Vorprüfung des Zufallstest-Prüfvertrags mit getrennten
Einzelbelegen. Kein Push, weil davor zwei fremde, nicht für den Laborpush
freigegebene Bildmigrationscommits liegen; GitHub-main bleibt 87c6c7e5ec.
Nach Freigabe/Veröffentlichung an denselben privaten Vorbereitungen
anknüpfen. Zwei fachliche Ownerentscheidungen und ein historischer Timeout
bleiben blockiert; Legacy-/alte Zufallstest-Nachspielsperren erhalten.
Vollständiger Bericht und Fortsetzung:
`docs/Berichte/Decklabor/Betreuung/2026-12-25/Bericht.md`.

**Laborbetreuung am 26.12.:** Keine neue Laborfixlieferung, kein Nachspiel
und keine erneute Patchanwendung; d17a457366 ist bereits in main enthalten.
Die Registry enthält 15847 Spiele (2162 zusätzliche automatische
Wertungen seit gestern); heutiger sync ohne neue Zeilen, Integrität und
Fremdschlüssel unauffällig. Die vollständige Referenzmatrix bleibt erhalten.

Die Main-Startprüfung sperrt Vorrat 14 wegen der geänderten Schlagzeilenjäger-
Liste 1.0.0→1.1.0. Der reine Planvergleich weist denselben Drift in den
wartenden Reihen 27/36/38 nach; deren 1.080 Starts werden nicht zum nutzbaren
Vorrat gezählt. Keine Listen, Seeds oder alten Erfolge umgeschrieben.
Zehn frische 360er-Reihen auf aktuellem main ergänzen 3.600 Starts. Nach Abzug
der bekannten Eingabeabweichungen 17699 nutzbare Starts, geschätzt
48,38 Stunden bei 9,841443 s/Start. Das zusätzlich erweiterte 72h-
Fenster erhält die schnellere frühere Vergleichsreihe als konservative
Sensitivität; jüngste 48h-Quote 26,604520 s/Start getrennt dokumentiert.

Tagesblock 202000–202999 auf
`1549e2a50892a0e06d77356f2c92b3dd9a7b9c35` / Build 13082: 987 grün/13 rot,
Exit 1, 1.224,18 s, JSON/Journal und Quellbindung gültig, null
Retries. Keine Deckwertung; nextFirst: 203000. Neue Installationszwilling-
Befunde ergänzen die vorhandene lokale Prüfvertrags-Vorbereitung; gemeinsame
Produktursache weiter ungeklärt. Die alten drei Nachspielsperren bleiben.

Die 17 neuen KI-Fehlstarts und fünf älteren Vorbereitungen sind am 26.12.
nach ausdrücklicher Nutzerfreigabe privat als 15 P2-Paarungspakete mit
22 Fällen an Dot übergeben. Hinzu kommt eine gemeinsame P2-Vorprüfung
des Installationszwilling-Prüfvertrags mit 30 getrennten Befunden aus den
Tagesblöcken vom 25./26.12.; zunächst null neue Vollpartien. 16 Seiten,
17 private Anlagen und alle offenen BEREIT/P2-Listeneinträge zurückgelesen.

Der zuvor dokumentierte Veröffentlichungsblocker ist geschlossen: Lui hat
die vier ausgehenden Commits einschließlich Chronikplanung und CI 430/431
ausdrücklich zum normalen Push freigegeben. GitHub-main
`d8363e8ef70e37020236027d18fdcab52f2e2e2b` / Build 13083 bestätigt.
Offene fremde Änderungen bleiben unberührt; kein Deployment. Keine
Originalnachspiele, Erfolgswiederholungen oder Aufhebung einer Sperre.
Die 0-Start-Prüfhilfe bindet die ursprünglichen Plan-Generatoren; deren
InputHash bleibt trotz später hinzugekommenem replayPolicy unverändert.
Führende Übergabe mit Seitenlinks und fortgesetzten Manifesten:
`docs/Berichte/Decklabor/Betreuung/2026-12-26/Dot-Uebergabe/Ergebnis.json`.
Fortsetzung: `docs/Berichte/Decklabor/Betreuung/2026-12-26/Bericht.md`.

**Lokale Abnahme der 16 P2-Rückgaben am 26.12.** Alle Auftragsseiten
und die Liste sind abgeglichen. Die [privaten Textanlagen](../runbooks/deck-lab.md#private-textanlagen-für-dot)
waren für Dot lesbar. Die gemeinsamen Patches wurden in `2be5014df1`
(Build 13140) jeweils einmal integriert. Vier reguläre Dot-Ergebnisse
ließen sich anhand der Ereignisprotokolle ohne neuen Spielstart bestätigen.
Von 18 offenen Laborfällen endeten 17 im ersten Nachlauf regulär.
Bei P2-03 vom 26.12. übernahm die KI eine veraltete Suchaktion in das
Zahlungsfenster. Nach der Korrektur in `f6cca04e62` (Build 13141) bestand
auch dieser letzte Fall. Alle 22 Messungen sind jeweils einmal gewertet.
Die 1.440 Referenzpartien und alle Nachspielsperren blieben unverändert.

Die 17 offenen gemischten Zufallsfälle vom 25.12. und die 13 vom 26.12.
bestanden jeweils einen gezielten Nachlauf ohne Deckwertung. Die Nummern
200341, 200589 und 200875 bleiben gesperrt. Der nächste Tagesblock beginnt
bei 203000. Der lokale Abnahmebericht liegt unter
`docs/Berichte/Decklabor/Betreuung/2026-12-26/Rueckgaben/Bericht.md`.


## Projekt Meister

Im [Projektplan für die Corp-KI](../architecture/ai/projekt-meister.md#arbeitsstand)
sind A0, A2 bis A5 und die [B1-Auswertung](../architecture/ai/projekt-meister.md#befund-auf-den-entwicklungsstarts)
auf zwei Entwicklungsstarts abgeschlossen. Mit Lion 3 blieben für Oldboy
und Maestro H alle 830 Befehle und die Planbindungen der 196 Entscheidungen
gegenüber `4d7e4d0c6f` unverändert. Alle acht Replays auf `da8498cd3e`
bestätigten die Verläufe. Keine belegte P3-Verdrängung und kein
zugelassener Suchweg nach Aufheben der HQ-Sperre in diesen Partien.
Für eine Aussage zur Spielstärke reicht die Stichprobe nicht aus.

[B2](../architecture/ai/projekt-meister.md#befund-der-80-starts) ist ausgewertet.
Nach der Korrektur der drei Diagnosefehler sind 79 von 80 Paaren vollständig.
Die Corp gewann 22-mal mit Oldboy und 21-mal mit Maestro H. Nur fünfmal
wechselte der Sieger. Bei Start 63 erreichte Oldboy erneut die Grenze
von 600 Befehlen. Beide Ergebnisse dieses Starts bleiben außerhalb des
Vergleichs. Alle 158 gewerteten Partien bestätigten beide Replays.
Die Ergebnisse belegen keinen Spielstärkeunterschied. Die Gegenprobe zur
HQ-Sperre änderte bei Start 37 die Wahl. Beide Verfahren verloren weiterhin.
Gemischte Zahlungswege bleiben bei A8.

## Lernende Corporation

Im Fortwahl-Piloten DOT-001 wechselte bei sieben von 80 Starts der Sieger.
Für das Haupttraining waren mindestens acht erforderlich. Im regulären
Spiel bleibt die klassische KI aktiv. Der [Arbeitsplan](../architecture/ai/corp-learning-plan.md)
führt die Auswertung der 80 Geldzüge. In jedem erreichte nur ein Angebot
die Strategiewahl. Die [Architekturprüfung](../architecture/ai/corp-linear-evaluation.md)
zeigt die Vorauswahl in allen zehn Modulen. Die optionale
[Entscheidungsdiagnose](../architecture/ai/corp-decision-diagnostics.md)
erklärt im privaten Simulator den Weg bis zum ausgeführten Befehl.
Der lokale Bericht steht unter `docs/Berichte/DOT-001/Bewertungsdiagnose.html`.
Im privaten Simulator gibt es eine lineare Bewertung für belegte
Zugenden und einen [Vergleich vor dem ersten Klick](../architecture/ai/corp-decision-diagnostics.md#geld-ziehen-und-operationen-vor-dem-klick)
für Geld, Ziehen und Operationen. Die optionale [Schutzsuche](../architecture/ai/corp-decision-diagnostics.md#bezahlbaren-schutz-vor-dem-ziehen-schätzen)
vergleicht den Geldklick mit dem bedingten Nutzen eines gezogenen ICE.
Sie trennt bezahlbaren Schutz von der Frist für die Agenda.
Lokale Berichte unter
`docs/Berichte/DOT-001/Geldzuege.md` und `docs/Berichte/DOT-001/Planvergleich.md`.

## Wartungsfenster in Revised Constructed

Die [Deckbibliothek](../architecture/deck-library/README.md#wartungsfenster-in-revised-constructed)
enthält zum Stand mit 166 Karten je drei reine Setdecks pro Seite.
Alle sechs haben 45 Karten, die drei Korp-Decks je 18 Agendapunkte.
Umweg übers Archiv, Restwert-Express, Noch eine Tür und Zoll oder Zunder
liegen in Version `1.2.0` vor. Gestohlenes Feuer um Prometheus und
Schichtwechsel mit Linie Neun und schwerem ICE ergänzen sie in Version
`1.0.0`. Die Listen verwenden zusammen 88 verschiedene Karten.

Die [480 Vergleichspartien](../architecture/deck-library/README.md#messung-mit-deckversion-110)
auf `2e57bb1f0` endeten regulär und bestanden die Replay-Prüfung.
Intern gewannen die Runner 104 von 160 Partien, zuvor 117 auf `59a473943`.
Restwert-Express fiel von 66 auf 54 Siege. Die KI spielte Hat noch Restwert
trotz legaler Gelegenheit in 135 Partien kein einziges Mal. Die spätere
KI-Änderung zur Verwertung von Suchhardware ist in der Messung nicht enthalten.

## KI-Testbestand: Runner-Nachbefunde behoben

Die 42 gemeldeten Fehlfälle in 27 Testdateien sind ursachenbezogen behandelt.
Zwei Produktivkorrekturen tragen die gemeinsamen Fehlerpfade: Eine reine
Installationsrabattquelle erhält durch einen beschreibenden Subtypmarker
keinen unabhängigen Economy-Zweck. Ein angebotener einfacher ETR-Break wird
vor verbleibendem allgemeinem Kreditverlust bezahlt; dieser Verlust ist auf
die danach vorhandenen Credits begrenzt. Native Gegenproben sichern
Ausführung, Kosten, Wirkung und Replay.

Die weiteren Anpassungen ersetzen veraltete Erwartungen und unvollständige
Fixtures durch aktuelle Karten-, Zonen-, Kosten-, Schutz- und Bindungsfakten.
Generierte Plan-, Step- und Action-IDs werden aus den aktuellen Angeboten
aufgelöst. Historische Sollhashes ohne aktuellen Vertragszweck sind aus den
betroffenen Fixtures entfernt; die nativen Aufbauten und Aktionsfolgen bleiben
inhaltlich erhalten, und Replay wird gegen den tatsächlichen Endzustand geprüft.
Führend sind die [Runner-Planverträge](../architecture/ai/runner-plan-contracts.md)
und der [Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md).

Der vollständige Drei-Shard-Lauf erfasste **11.858 Tests in 1.390 Dateien**.
Sechs zusätzliche Funding-Erwartungen und eine neue Nullcredit-Gegenprobe waren
in diesem Lauf noch rot. Die Funding-Vergleiche isolieren nun dasselbe Runziel,
behalten konkurrierende Bank-, Darlehens- und Basiscredit-Routen und filtern
Quellen anhand aktueller Karten- und Fähigkeitsfakten. Der Nullcredit-Fall prüft
das Engine-Zwangsfenster, der bezahlbare Break den Run-Window-Owner.
Die **623 Tests in 31 betroffenen Dateien** sind einschließlich des gezielten
Nachlaufs erfolgreich geprüft. KI-Typecheck, Struktur-, Erreichbarkeits-,
Paketgrenzen- und generischer Karten-ID-Guard sind ebenfalls geprüft.
Es entstehen keine neuen Turnierpartien oder Turnierwertungen.

## Modellcup: geprüfte Kartenbehandlung und Kontrollen

Die Corp-Handverwaltung bindet Installationsvarianten an eine Planidentität,
verwendet die vollständige nächste Pflichtziehung und bewertet Recycling
sowie bezahlten HQ-Erhalt vor der Payload. Die zweistufige ICE-Trashprävention
vergleicht Schutz und Verzicht im bestehenden Run-Owner anhand nativer
Nachherbretter und des verbleibenden finanzierten Runpfads. Quellenwartung,
Kartenverlust und bereits ausgegebene Runmittel bleiben berücksichtigt.
Die führenden Regeln stehen im
[Corp-Handvertrag](../architecture/ai/corp-plan-contracts.md#installationsrouten-pflichtziehreserve-und-hq-erhalt)
und im [Run-Schutzvergleich](../architecture/ai/runner-plan-contracts.md#kosten--und-pfadbewertung-bezahlter-trashverhinderung).

Alle acht Cup-Decks sind Unlimited-legal. Zwölf getrennte Kontrollpartien,
je eine pro gerichteter Paarung mit ursprünglichem Seed, endeten regulär:
3024 native Aktionen, vollständige Replay-/StateHash-Nachweise und kein
technischer Abbruch. Elf Sieger und sechs Endhashes stimmen mit den früheren
Partien überein; B-Runner gegen D-Corp, Spiel 1, gewinnt jetzt der Runner.
Die vorhandenen 120 Turnierresultate bleiben erhalten. Die Kontrollen
ersetzen keine komplette neue Turnierwertung. Ariadnes breitere strategische
Deckeinordnung bleibt begrenzt; daraus ist keine bessere Einzelentscheidung
in den bisherigen Kontrollstellungen bewiesen.

## TRQ-Standarddecks und Wundertüte

Die Bibliothek enthält 139 Standarddecks, darunter 62 freigegebene TRQ-Listen,
sechs Wartungsfenster-Decks in Revised Constructed und die zwei übernommenen
Einzeldeck-Sieger der zweiten Modellcup-Abgabe. Auftragstakt (Corp, 45 Karten, 18 Agendapunkte) und Drei Karten tief
auf Vorschuss (Runner, 45 Karten) behalten die exakten Turniermengen und sind
als Unlimited-Standarddecks mit DE-/EN-Anleitungen verfügbar. Quellenbindung
und historische Mengen der TRQ-Listen bleiben erhalten.
Panzer Division enthält die genehmigte zusätzliche Corporate Downsizing
(45 Karten, 18 Agendapunkte). Der gemeinsame Mystery-Box-Installationspfad
verarbeitet Trashschutz, Backup-Zielersatz und anschließende MU-Bereinigung
vor der Fortsetzung desselben gewählten Programms. Die drei davon abhängigen
Listen sind enthalten. Quellen und Abgrenzung stehen im
[Zeitschriften-Runbook](../runbooks/netrunner-periodical-sources.md), die
Kuration in der [Deckbibliothek](../architecture/deck-library/README.md).

## Einstieg

Für den aktuellen Projektstand gelten in dieser Reihenfolge:

1. `docs/architecture/README.md`
2. `docs/architecture/engine/README.md`
3. `docs/architecture/ai/README.md`
4. passende `docs/runbooks/` und `docs/activities/`
5. paketlokale `AGENTS.md`, Code, Tests und ausführbare Gates

Historische Statuschroniken, abgeschlossene Releasepakete, Prozesse und Reviews werden nicht als zweite Steuerungsschicht im Arbeitsbaum gepflegt. Dafür reicht die Git-Historie.

## Produktstand und Version

NETGRID ist eine private Version-0-Webanwendung mit deterministischer Rules Engine, lokalem/private-LAN-Multiplayer, SQLite-Storage, Deckbibliothek, Kartenkatalog, Replay-/Undo-Grundlage, Human-vs-Human, Human-vs-KI und KI-vs-KI-Analysepfaden.

Die sichtbare Produktversion ist `V1.0`; die fortlaufende technische
Buildkennung wird aus `git rev-list --count HEAD` ermittelt. Veröffentlichte
Stände verwenden technisch `1.0.<Buildnummer>`. Die private
Vorproduktionsumgebung erhält dadurch allein noch keine öffentliche Support-
oder Rückwärtskompatibilitätszusage. Führend ist
`docs/decisions/product-version-and-build-identification-2026-07-17.md`.

Es gibt derzeit keine dauerhaft führende monolithische Release-Roadmap. Aktuelle Arbeit wird über `docs/activities/inbox/`, `docs/activities/in-progress/`, den Current-State-Status und bei Bedarf einen explizit aktuellen Scope-/Releaseplan gesteuert. Nach Abschluss wird die historische Release-Evidence entfernt.

Die Engine ist alleinige Regelautorität. UI, Server und KI reichen nur angebotene `LegalActions` ein; die Engine revalidiert Zustand, Kosten, Ziel, Choice und Legalität vor der Ausführung. Hidden-Info-Schutz, Replay, StateHash und seedbasierter Zufall bleiben verbindliche Grenzen.

Unlimited, Revised Constructed und 1/15 sind als klassische Produktformate
in Deckbibliothek, beiden Editoren, Auswahl, Lobby und Match gebunden.
Die gemeinsame Prüfung bewertet jedes Format mit seiner eigenen Policy;
ungültige Entwürfe bleiben speicherbar und ausgewählte ungültige Listen
bleiben zur Korrektur sichtbar. Die ursprüngliche Unique-Auflösung erfolgt
nach Installation und Kosten durch die Wahl der verbleibenden Kopie.
Regeln, Originalquellen und aktuelle Schnittstellen führt der
[Formatvertrag](../architecture/deck-library/format-validation.md).

## Engine und Karten

Die Zusatzsets **Chrysalid Matrix** und **Repeat Intrusion Patterns** sind in
der gemeinsamen Set-Auswahl registriert. Die [Spoilerübersicht](../spoiler/README.md)
führt die Zahl der spielbaren Karten je Set. Die vier Matrix-Upgrades erweitern die generischen Trashschutz-,
Creditreserve-, Zugriffssperr- und Regionsanschlüsse einschließlich ihrer
KI-Fachowner. Alle übernommenen Karten besitzen eigene Illustrationen und
NETGRID-Vollkarten auf Deutsch und Englisch. Für alle 74 Matrix-Karten gibt es
zusätzlich ein privates Paket der englischen Originalbilder für den Browserimport.
Die [Übernahmeliste](../runbooks/imported-expansion-cards.md) führt die übernommenen und
noch offenen Karten mit ihren Quellkennungen.

Die drei ergänzten RIP-Karten (1110, 1113, 1127) führen eine generische
Wertungssperre im Installationszug und unverhinderbaren gedruckten Schaden
einschließlich nativer KI-, Sichtbarkeits-, Chronik- und Replayintegration.
Die Runner-Ergänzung (1198, 1199, 1258) bindet zustandsabhängiges Einkommen,
einen festen Run-Rezaufschlag und stapelbare Trashrabatte an dieselben Engine-,
KI- und Darstellungspfade. Dereks bezahlter Korp-Quellentrash erhält die normale
Trashverhinderung und ihre öffentliche Chronik.

Charon (636, MW-C10) ersetzt Drehkreuz / Turnstile in DE/EN und löst die
Namenskollision mit Turnstile aus Chrysalid Matrix; Werte und Regeln bleiben gleich.

Aktuelle generische Runner-Anschlüsse: Ziehaktivierungen quotieren Preisfolgen
und Handkapazität vor dem Draw; Run-Stärkebeiträge verwenden dieselbe
Engine-Ableitung wie die Begegnung. Optionale Runbeginn-Aufklärung bewertet
Preis und Reserve im vorhandenen Runplan und erhält dessen Parent durch
Betrachtung und Fortsetzung. Die strukturierten Preis-/Mengenfakten versorgen
auch nummerierte Angebote und die DE-/EN-/FR-Präsentation. Führend sind die
[Runner-Planverträge](../architecture/ai/runner-plan-contracts.md) und der
[gemeinsame Erweiterungsvertrag](../architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig).

Das zusätzliche Set **Wartungsfenster / Maintenance Window** ist über die normale
CardSpec-Discovery im Katalog, Deckbau und Spiel eingebunden. Den aktuellen
implementierten Bestand führt der generierte
[CardSpec-Importindex](../../packages/cards/src/generated/card-spec-import-index.ts).
Wartungsfenster umfasst **166 reguläre Karten** mit je 83 Karten pro Seite.
Der [Prüfbericht](../set-design/sets/maintenance-window/implementation-report-166.md)
führt die 62 geänderten und zwölf neuen Karten sowie die lokale Abnahme auf.
Der aktive Bildsatz umfasst je 166 Vollkarten in DE, EN und FR.
Alle sechs Sets sind mit [französischen Vollkarten](../architecture/card-asset-retention-2026-07-10.md#französischer-titelsatz) verfügbar.
Die 480 Vergleichspartien mit Deckversion `1.1.0` beziehen sich auf den
früheren Stand mit 154 Karten.
Die [Namenssystematik](../set-design/knowledge/naming-and-evidence.md#verbindliche-namenspalette-neuer-sets)
führt die bevorzugte Mischung und die Herleitung weiterer Namen aus Funktion
und Spielwelt.

Die 32 freigegebenen
Ergänzungen einschließlich der zuletzt ausgewählten 18 Grunddesigns sind mit
Code, eigener Illustration und vollständigen DE-/EN-Kartenbildern umgesetzt.
Die Abschlussprüfung bestätigt für diese 18 Karten die genaue CardSpec-/
Studioquellenbindung sowie alle 36 Kartenbilder in Studio und Spielmanifest.
Die vorhandenen Produktionsprüfungen sind abgeschlossen; die Feinabstimmung
der Spielbalance erfolgt anhand tatsächlicher Partien.
Ein Stempel reicht / One Stamp Will Do 720 (MW-C49), Kern & Söhne /
Kern & Sons 721 (MW-C50) und Linie Neun / Line Nine 722
(MW-C51) ergänzen die beschleunigte Entwicklung mit
nativer Engine-Ausführung, KI-Anbindung, lokalisierter Chronik sowie eigenen
Illustrationen und DE-/EN-Kartenbildern. Alle drei Karten dieses
Zusatzauftrags sind im Studio als implementiert abgeschlossen.
Linie Neun bietet normale Entwicklung und Entwicklung mit Zusatzmarkern
direkt im Zielkartenmenü an, mit tatsächlichen Gesamtkosten und unabhängig
wählbaren Kopien. Die Engine erhält die einzelnen Markerplatzierungen;
Menü, Aktionsliste und Chronik sind in DE/EN/FR fokussiert geprüft.
Nur eine Kleinigkeit / Just a Small Favor 718 (MW-R48) kostet beim Spielen
null Credits. Der Runner erhält einen Credit, zieht eine Karte und darf
eine eigene installierte überlastete Karte kostenlos warten. Native Ausführung,
KI-Ausspielen und KI-Ziehsteuerauflösung,
Revalidierung, Replay sowie die gerenderte DE-/EN-/FR-Chronik aus beiden
Sichten sind fokussiert geprüft. Ziehsteuer-Ergebnisse verwenden den
lokalisierten Quellnamen. Illustration und DE-/EN-Kartensatz sind vorhanden.
Koffer für alle Fälle / Just-in-Case Kit 715 (MW-R45) kostet bei der
Installation null Credits und erhält zwei Credits ausschließlich für normale
Wartung. Ein leerer Koffer wird sofort getrasht. Der Runner kann den Koffer
auch zur Verhinderung eines Fleischschadens trashen.
Native Zahlung und KI, Wartungsrabatte, Grenzen, Snapshot/Replay sowie
gerenderte DE-/EN-/FR-Chronik und Zahlungsmenüs aus beiden Sichten sind
fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Dr. Keens Diagnose / Dr. Keen's Diagnosis 713 (MW-R43) ergänzt einen
kontinuierlichen, kopienweise stapelbaren Bonus von +2 Stärke für aktive
installierte Icebreaker während Begegnungen mit verschlissenem ICE. Der gemeinsame
Modifier bindet aktuelle Marker und Aktivität einschließlich gehosteter
Programme und temporärer Begegnungen. Native Brech- und Reparaturaktionen,
KI-Ausführung, Replay sowie die gerenderte DE-/EN-/FR-Chronik sind fokussiert
geprüft; Illustration und DE-/EN-Kartensatz sind vorhanden. Den Regelvertrag führt
[Verschleiß und Reparatur](../architecture/card-rules/ice-strain.md).
Brechstange / Crowbar 710 (MW-R40) ergänzt den Wall-Gesamtbruch mit
Überlastung und normalem Stärkenvergleich. Sie verwendet generische
Breaker- und Wartungsfähigkeiten. Wirkung, Grenzen, Replay, native KI samt
vorherigem Stärkeschub sowie gemeinsame Menüs und DE-/EN-/FR-Chronik aus
beiden Spielersichten sind fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Stimmgabel / Tuning Fork 711 (MW-R41) ergänzt den Decoder mit begrenztem
Doppelbruch und Begegnungsstärke. Die gebundene Studiofassung verwendet die
generischen Breakerfähigkeiten; Stärkeaktivierungen bleiben unabhängig vom
Brechziel. Native KI, Kosten und Grenzen, Replay sowie gerenderte
DE-/EN-/FR-Mehrfachauswahl und Chronik sind fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Kreuzkupplung / Cross Coupling 709 (MW-C48) ergänzt den freiwilligen,
dauerhaften Positionstausch zweier gerezzter ICE zwischen Forts bei Runbeginn.
Jede aktive Kopie zahlt separat einen Credit. Marker und Überlastung bleiben
erhalten. Native Engine- und Defense-Ausführung, Replay sowie gerenderte
DE-/EN-/FR-Zielauswahl und Chronik sind fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Rechenzeit zu vermieten / Cycles for Lease 706 (MW-C45) erhält zu Beginn
des Runnerzugs zwei Credits. Jeder örtliche Runerfolg leert den Vorrat.
Die Korp erhält zu ihrem Zugbeginn den Rest. Auszahlungsgrenzen, native
KI-Reihenfolge, Snapshot/Replay und DE-/EN-/FR-Chronik sind fokussiert geprüft.
Mara Voss, Außendienst / Field Service 708 (MW-C47) ergänzt die wiederholbare
fortübergreifende Reparatur von einem oder zwei verschlissenen ICE für insgesamt
eine Aktion und zwei Credits. Einzel-/Doppelziel, ungerezzte und überlastete
Ziele, native Defense-KI, Replay sowie gemeinsame Zielmenüs und gerenderte
DE-/EN-/FR-Chronik sind fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Der KI-Vorbereitungspfad dieser globalen Zählerreparatur ist noch offen:
Installation und Rez erhalten trotz bekanntem nützlichem Verbraucher keine
passende Route. Den nativen Gegenfall und den generischen Anschluss führt der
[Corp-Planvertrag](../architecture/ai/corp-plan-contracts.md#offener-vorbereitungspfad-für-globale-ice-zählerreparatur).
Leibwächter 712 verwendet generische Breaker-, Wartungs- und Trashverhinderung.
Seine KI-Schutzwahl berücksichtigt bisher weder den angebotenen Verzicht noch
den Verlust des eigenen aktuellen Brechpfads durch Quellenabschaltung;
[der Runner-Planvertrag](../architecture/ai/runner-plan-contracts.md#kosten--und-pfadbewertung-bezahlter-trashverhinderung)
führt den nativen Runverlust-Gegenfall und die Korrekturrichtung.
Tiefenbohrer 664 verwendet die gemeinsame getaggte ICE-Geometrie für
installierte und temporäre Begegnungen. Native Dr.-Dreff-Wahl, KI-Pump und
-Bruch, Positionsgrenzen, DTO und Replay sind geprüft; den Vertrag führt die
[Run-Laufzeitarchitektur](../architecture/engine/run-runtime-architecture.md#gemeinsame-geometrie-positionsabhängiger-breakerstärke).
Kaltarchiv 675 verwendet einen durchgehend parametrisierten Rückholpreis und
die gemeinsame Runzahlung. Der Hand-Owner bewertet Quellenwartung,
Reparatur-/Recyclingbudget, Verzicht und die echte Pflichtziehfrist. Gebundene
Current-Step-Preise, mehrere Quellen und Pflichtziehungen, auslaufende Credits,
native Rettung, Replay sowie DE-/EN-/FR-Chronik und nummerierte Auswahl sind
geprüft; die [Corp-Planverträge](../architecture/ai/corp-plan-contracts.md#gebundene-zugriffsrücknahme-und-pflichtziehfrist)
führen Fakten, Ownership und Prüfgrenzen.
Die zusätzliche Prüfung von Aster B-3 668 und Betrieb auf Verschleiß 702
bestätigt die bestehenden generischen Vorrats-/MU- beziehungsweise
Counter-/Subroutinenpfade und ihre KI-Anschlüsse ohne neuen Befund.
Sanduhr / Hourglass 705 (MW-C44) ergänzt die Korp-Moduswahl zwischen
begrenztem Verlust einer Runner-Restaktion und eigener Überlastung mit
direktem Runende. Native Defense-Auswahl beider Modi, Runner-Bruch, Wartung,
unterbrochene Überlastungseinnahme, Replay und öffentliche DE-/EN-/FR-Chronik
sind fokussiert geprüft; Illustration und DE-/EN-Kartensatz sind vorhanden.
Spundwand / Sheet Pile 703 (MW-C42) ergänzt die freiwillige eigene
Begegnungsstärke mit verzögertem Verschleiß. Sie verwendet die bestehenden
Stärke-/Counterowner, einschließlich temporärer HQ-Begegnung. Native
Defense-Auswahl, Wiederbegegnung, Replay und öffentliche DE-/EN-/FR-Chronik
sind fokussiert geprüft; Illustration und DE-/EN-Kartensatz sind vorhanden.
Hinterausgang / Back Exit 700 (MW-C40) ergänzt die örtliche Rücknahme einer
eigenen Agenda oder Node nach Runerfolg und vor dem ersten Zugriff.
Der gemeinsame Hintcompiler und Defense-Owner bilden auch Installation,
Rezzen und Reparatur ab. Die aktuelle Rettung berücksichtigt gequotete
Zugriffsgefahr, freien und wiederkehrenden Zahlungszugang, tatsächlichen Preis,
verlorenen Ausbau und Quellenwartung; sichere oder überteuerte Rücknahmen
werden verworfen. Native Plan-/Step-/Routenfälle prüfen Vorbereitung, Rettung,
Verzicht und Replay. Überlastung, Wartung, private Zielwahl und gerenderte
DE-/EN-/FR-Chronik sind fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Betrieb auf Verschleiß / Running on Borrowed Time 702 (MW-C41) ergänzt eine
5/3-Agenda mit je gewerteter Kopie einer zusätzlichen letzten ETR-Subroutine
für verschlissenes, gerezztes, aktives ICE. Der Bonus gilt kontinuierlich mit dem
aktuellen Markerstand, auch außerhalb von Begegnungen. Ihre Reparatur entfernt fortübergreifend Verschleiß
für eine Aktion und einen Credit; die Defense-KI berücksichtigt dabei auch
wegfallende Subroutinen. Native Entscheidungen, Replay, Grenzen und gerenderte
DE-/EN-/FR-Chronik samt Zielmenüs sind fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Atlas 699 (MW-C39) ergänzt die freiwillige Runbeginn-Überlastung für +3 Stärke
an alle dann anderen ICE desselben Forts. Die bezahlten Zielbeiträge bleiben
bis Runende unabhängig von der Quelle bestehen. Native Defense-Auswahl,
unterbrochene Belohnungen, Replay und öffentliche DE-/EN-/FR-Chronik sind
fokussiert geprüft. Illustration und DE-/EN-Kartensatz sind vorhanden.
Falsch zugestellt / Wrong Address 693 (MW-R36) überträgt zwei Credits
von der Korp zum Runner. Die Korp muss aktuell mindestens zwei Credits
und ein installiertes ungerezztes ICE haben.
Der nächste Großauftrag 688 und Briefkasten Null 689 sind über dieselbe
normale Discovery und mit eigenen DE-/EN-Kartenbildern eingebunden.
Sicherheit zahlt sich aus 690 und Bis es raucht 692 sind einschließlich
Regelumsetzung, Illustration und vollständiger DE-/EN-Kartenbilder umgesetzt.
Maultier / Mule 691 (MW-C35) ergänzt den freiwilligen sofortigen Verschleiß bei
Begegnungsbeginn für eine zusätzliche erste Programmtrash-Subroutine.
Die reguläre CardSpec bindet die freigegebene Studiofassung; native
Defense-Auswahl, Zielwahl, Trashverhinderung, Replay und öffentliche Chronik
in DE/EN/FR sind fokussiert geprüft. Illustration und vollständige
DE-/EN-Kartenbilder sind ebenfalls vorhanden.
Lastregler 624 ist auch an die vorhandene Defense-KI angebunden: bedingte
Installation/Rezvorbereitung, aktueller Stärkeschub mit Begegnungsend-Verschleiß
und gezielte Reparatur aktiven gerezzten ICE. Native Auswahl, echte
Ausführung, private Fact-Grenzen und Replay sind fokussiert geprüft. Bonusende
und Verschleiß werden am selben Begegnungsabschluss aufgelöst; Derezzen
entfernt die Marker nicht, und ungerezztes örtliches ICE bleibt reparierbar.
Kalibrierstation / Calibration Station 672 (MW-C24) kostet vier Credits
zum Rezzen und ist auf eine Kopie pro Fort begrenzt. Die Korp wählt bei
jedem Rez die ICE-Sorte für den örtlichen Rezrabatt von zwei Credits.
Zu Beginn ihres Zuges darf sie einen Verschleißmarker von einem passenden
ICE an diesem Fort entfernen. Rezzes, erneute Auswahl, Run-/HQ-/Archiv-
fortsetzungen, Replay und native KI-Auswahl sind fokussiert geprüft.
Stellwerk ist die erste Region des Sets: Die Installation bezahlt sofort den
Pflicht-Rez und ersetzt eine ältere örtliche Region. Jede Runbeginn-Verschiebung
kostet weiterhin zwei Credits. Andere gewöhnliche Upgrades dürfen bleiben.
Störenfried / Troublemaker 687 ergänzt Chaos-Virusmarker nach Erfolgen mit
ICE-Passage. Ihr gemeinsamer offener Korp-Vorrat verteuert ICE-Rezzes um
einen Credit je vollständigem Paar; erst der ausgeführte Rez verbraucht
diese Paare. Vorrat und Kostenwirkung überdauern Programmverlust.
Narkose 686 derezzt unmittelbar nach vollständigem Brechen und Passieren
genau dieses ICE für zwei Credits und eigene Überlastung, während der Run
weiterläuft. Seine Wartung kostet eine Aktion und einen Credit.
Die gemeinsame Post-Pass-Derez-Familie unterstützt in der KI Credit-/Wartung
und Selbsttrash. Aktuelle Nutzung sowie bedingte Installation und Reparatur
verwenden nach vollständiger Quellenzahlung frisch abgeleitete Engine-Fakten;
relative ICE-Abhängigkeiten und Rigverluste erreichen die Restpfadbewertung.
Vertrag und native Regressionen führt der
[Runner-Planvertrag](../architecture/ai/runner-plan-contracts.md#vollständige-quellenkosten-und-restpfad-nach-post-pass-derez).
In dieser Reihenfolge 685 ergänzt einen F&E-Run mit privater Neuordnung der
obersten drei Karten vor den normalen Zugriffen.
Einmal durchwischen 684 ergänzt die freigegebene lokale Virusbereinigung oder
Nachschub mit verdecktem HQ-Unterlegen.
Tessa Ried, Disposition 683 ergänzt private F&E-Neuordnung mit anschließendem regulärem
Ziehen.
Die KI verwendet für Aktivierung und Vorbereitung einen quellgebundenen
Engine-Ziehhorizont mit Ziehersatz und vollständiger Pflichtreserve. Native
Grenzfälle bis zur nächsten Pflichtziehung und der generische Anschluss
stehen im [Corp-Planvertrag](../architecture/ai/corp-plan-contracts.md#pflichtziehreserve-bei-freiwilligem-hq-nachschub).
Auszahlung 681 übernimmt ihre Erfolgsalternativen aus der gebundenen
Make-Run-Fähigkeit. Zugriff und Credits werden getrennt bewertet; ein
unbenutzter Creditersatz verdrängt keinen günstigeren Basis-Run.
Die [Runner-Planverträge](../architecture/ai/runner-plan-contracts.md#projektion-optionaler-erfolgsalternativen)
führen Bewertungsbasis, Kosten-/Planbindung und native Regressionen.
Neuordnungs-/Ziehergebnisse und die Erfolgsalternativen erreichen die
öffentliche Chronik mit Quelle und tatsächlicher Folge in DE/EN/FR.
Die zusätzliche Generikprüfung von Spundwand 703 und Sibyl 642 ergab in den
geprüften Engine-/KI-Pfaden keinen neuen Mangel.
Auf Abruf 656 bezahlt ICE-Rezkosten automatisch vor anderen Quellen,
älteste Wertung zuerst. Altes Serverrack 657 bleibt ein freiwilliger endlicher
ICE-Rezvorrat. Beide verwenden den gemeinsamen Zahlungsplan. Pflichtverbrauch,
Restwahl, Replay und native KI sind fokussiert geprüft.
Wir nennen das Effizienz 638 ergänzt ihre drei Wertungscredits um zwei Credits beim
ersten eigenen Überlastungs-/Wartungseintritt je Seitenzug und gewerteter Kopie.
Wiederholung, Reparatur, fremde Karten und gestohlene Agenden umgehen die
Triggergrenze nicht. Normale Credit-Replacements, aktuelle Trace-/Choice-
Fortsetzung, native Defense-KI, Replay und DE-/EN-Kartenbilder sind fokussiert
angebunden. Die Werte bleiben vier Entwicklungsmarker und zwei Agendapunkte.
Lattice 629 und Wir nennen das Effizienz 638 ersetzen die doppelten früheren
Definitionen 621 und 623. Ein Testkarten-Flag oder separater Aufnahmeadapter
ist nicht erforderlich. Wartungsfenster ist eines von sechs regulär
wählbaren Sets. Die Poolauswahl gilt für Katalog, Deckbau, Matchstart
und Beitritt. Alle Kartentypen verwenden im Regeltext schwarze Credit-Münzen mit weißen,
zentrierten Beträgen, auch Programme und Icebreaker für Kosten und Gewinne.
Karten- und Tooltip-Sprache sind unabhängig von der Oberflächensprache
zwischen Deutsch, Englisch und Französisch wählbar. Fehlende Bildfassungen
oder Regeltextübersetzungen verwenden Englisch. Die separate Bildquellenwahl
bevorzugt standardmäßig NETGRID-Bilder oder auf Wunsch persönliche Importe.
Innerhalb der gewählten Sprache wird bei fehlender Zuordnung die andere Quelle
verwendet; Spielfeld, Katalog, Deckbau, Bildtooltips und Replays teilen diese
lokal gespeicherte Präferenz. Den Vertrag führt der
[persönliche Kartenbildimport](../architecture/card-images/personal-card-image-import.md#bevorzugte-bildquelle).
Browser und Spieloberfläche
skalieren das fertige Bild. Das
gemeinsame Trash-Symbol ist überarbeitet. Die 200 vollständigen deutschen und englischen Kartenbilder
verwenden die bestehenden Aktions-, Credit- und Selbsttrash-Symbole, asymmetrische
Kupferrahmen für Operations um ein helles Textfenster und Textumfluss um
Punkte-, Stärke- und Trashanzeigen.
Argus besitzt die kurze Überlastungs-/Wartungsfassung zusätzlich auf
Französisch. Die drei Fassungen nennen die Korp-Wahl und die Abschaltung der
Subroutinen ausdrücklich und verwenden denselben kleinen kursiven Hinweis.
Die eigenen Runnerkarten verwenden in allen drei Sprachfassungen
die am 05.12.2026 gewählten Typrahmen: gebürstete Metallkonsolen für Programme
und Icebreaker mit gleich großen, eingelassenen Technik- und Stärkeanzeigen,
dunklen Stahl mit Messing und kräftiger Warnleiste für Hardware,
olivgrüne runde Spangen und Kabelzüge für Ressourcen sowie Aubergine mit
sichtbarem Kupfersteg und Kontaktmodul für Preps. Brechziele aus den nativen
CardSpecs bestimmen Matrix-, Metallsegment- oder Radarprofil der Icebreaker. Die
vollständigen Bilder erhalten Illustrationen, Werte und aktuelle CardSpec-Texte.
Der normale Renderer verwendet dieselbe gemeinsame Rahmenquelle; Bestand und
Galerie führt die [Runner-Bildübersicht](../ui-designsets/runner-frames/README.md).
Die 80 Preps aus Originalset (43), Proteus (27) und Classic (10) besitzen
ebenfalls eigene Illustrationen und 160 vollständige DE-/EN-Kartenbilder
im gewählten Prep-Rahmen. Deutsche Namen und Regeln führen die regulären
CardSpecs; Englisch behält die Originaltitel. Identitäten, Engine-Regeln,
Kosten und KI-Planungsdaten sind unverändert. Die
[Prep-Galerie](../ui-designsets/runner-preps/README.md) und die aktualisierte
[Design- und Sprachübersicht](../ui-designsets/card-design-inventory.md)
führen Bestand, Bildbindungen und Prüfpfade. Auch die 105 Programme
einschließlich Icebreakern aus diesen drei Sets besitzen eigene Illustrationen
und 210 vollständige DE-/EN-Kartenbilder. Das reguläre Programm-Bildmanifest
bindet alle Fassungen an ihre aktuellen CardSpecs und tatsächlichen Bildhashes.
Die [Programmgalerie](../ui-designsets/runner-programs/README.md) führt beide
Sprachen und die nativen Brechprofile. 58 Programme verwenden die Konsole ohne
Stärke, 47 Icebreaker das jeweilige Zielprofil; KI-Segen / AI Boon druckt W6 / D6.
Auch die 40 Hardwarekarten aus Originalset (29), Proteus (6) und Classic (5)
besitzen eigene Illustrationen und 80 vollständige DE-/EN-Kartenbilder im
gewählten Hardware-Rahmen. Die [Hardware-Galerie](../ui-designsets/runner-hardware/README.md)
führt Bildbindungen, Namen und Prüfpfade. Auch die 66 Ressourcen aus
Originalset (40), Proteus (21) und Classic (5) besitzen eigene Illustrationen
und 198 vollständige DE-/EN-/FR-Kartenbilder im gewählten Ressourcen-Rahmen. Die
[Ressourcengalerie](../ui-designsets/runner-resources/README.md) führt Namen,
Bildbindungen und Prüfpfade. Alle 291 Runnerkarten der alten Sets sind damit
dreisprachig im eigenen Design vorhanden. Insgesamt sind 976 deutsche,
976 englische und 976 französische Vollkarten gebunden, zusammen 2928
Sprachfassungen.
Lichtbogenlampe verwendet denselben kurzen Aufbau in Deutsch und Englisch und
passt wieder in das normale Bild- und Textfenster. Die gemeinsame
[Mechanikregel](../architecture/card-rules/maintenance-state.md) definiert
Überlastung und Wartung für beide Seiten. Neue gemeinsame Kartenmechaniken
erhalten entsprechend einen aktuellen zentralen Regelvertrag.
Alle übrigen betroffenen Kartentexte verwenden nun ebenfalls Überlastung und
Wartung in Deutsch und Englisch; Boxenteam und Generalüberholung entfernen
Überlastungsmarker. Verschleißmarker und Reparatur bilden die eigene Mechanik
für stapelbaren Stärkeverlust auf ICE. Deutsche Kartentexte, Kartenbilder,
Aktions-/Wahltexte, Tooltips und Chronik verwenden einheitlich Verschleiß;
Englisch verwendet `wear counter` und `wear`; der technische Markertyp bleibt
`strain`. Statusanzeigen und Wartungsereignisse verwenden dieselben Begriffe;
Mechaniken, Kosten und Fähigkeits-IDs bleiben unverändert. Neue Bilder setzen
die vollständigen Regeln mit getrennten kleinen
Hinweisen in der festen Standardtextbox. Zu lange Texte werden redaktionell
gekürzt; eine automatische Vergrößerung ist nicht mehr vorgesehen.
Die frühere Prüfung des Standardfensters umfasste den damaligen Bestand
von 100 Karten in DE und EN. Die zwölf längeren Karten wurden gekürzt und neu gesetzt,
auch ihre bisherigen festen Textboxvergrößerungen sind entfernt. Mechanik,
Werte und Illustrationen bleiben erhalten. Die Wartungskurzform nennt nur
ihre Kosten; die Markerentfernung führt der gemeinsame Mechanikvertrag.
Chaos-Virusmarker werden als vollständiger Regelbegriff fett gesetzt.
ICE verwendet den gemeinsamen Typaufbau in Deutsch und Englisch.
Wall und Code Gate tragen weich eingeblendete Technikbereiche links,
Sentrys mit breitem Bild oben und vollständigem Regeltext darunter. Schwarze
Credit-Symbole mit weißen Beträgen, die helle Rezkostenzahl im grünen Kopfbereich
und die einheitliche Stärkeanzeige mit 64 Pixel Außenradius und 64 Pixel
Zifferngröße werden von gemeinsamen Rahmenquellen gezeichnet.
Datenknoten verwenden den ausgewählten Platinenmodul-Rahmen mit
dunkelgrüner Platine, asymmetrischen Busleisten und kantigen Anschlüssen.
Helix R-4 671 verwendet die am 03.12.2026
freigegebene kurze Variante 2: feste 23,5 Pixel Hauptschrift im normalen
Bildfenster, in Deutsch und Englisch. Die übrigen Nodes behalten mindestens
28 Pixel und den gemessenen Regelraum.
Aktentresor 674 erlaubt auch eine bezahlte Überlastung mit null HQ-Karten;
Passen bleibt kostenfrei. Seine knappen DE-/EN-Texte mit „bis zu 2“ passen
einschließlich Wartung und vollständigem Hinweis in die Standardtextbox.
Mungo trägt Sentry–Killer, Argus Sentry–Bloodhound; beide Untertypen stehen
auch auf den deutschen und englischen Kartenbildern. Dogcatcher kann Argus'
Subroutine über den bestehenden generischen Untertypenabgleich brechen.
Der
[Laufzeitvertrag](../architecture/card-rules/maintenance-window-pilot-contract.md)
führt Quellen und fokussierte Prüfungen. Die [sechs aktuellen Standarddecks](../architecture/deck-library/maintenance-window-standard-decks.md)
umfassen je drei Decks pro Seite mit jeweils 45 Karten.

Die frühere Kontrollpaarung 1009 betraf „Mobile Werkstatt“ und „Geplanter
Verschleiß“ in Version 0.2.0. Ihre 40 fehlerfreien Partien endeten 34:6
für Mobile Werkstatt, aufgeteilt in 18:2 und 16:4. Die folgenden Befunde
beziehen sich auf diese damaligen Listen und den damaligen KI-Stand.
Die gebundene Restaurierung bekannter Remote-Coverage trotz unbekannter
weiterer ICE ist korrigiert. Bei voller HQ-Agendakapazität kann die Corp einen
begrenzten finanzierten Wertungsversuch hinter vorhandener interaktiver ICE
beginnen; dieser Versuch behauptet keinen sicheren Schutz. 32 fokussierte
Tests, drei normale Originalseed-Kontrollen und die frische Serie sichern die
beiden Änderungen ab. Crowbar wird 23-mal normal gewartet. Die gesamte
Corp-Punktekonversion bleibt als SP-968 offen: Zehn speziell zugelassene
Agenden werden später gestohlen, 19 Partien bleiben ohne Wertung, eine endet
durch Deckout. Bedingter Mehrzugriff, bedingte Einkommensinvestition und
gemischte Reparaturfolgen bleiben weitere Prüfgrenzen. Die unveränderten
Decks sind damit noch nicht abschließend balanciert. Bericht und kompakte
Nachweise liegen lokal vor; die Kontrollserie wird getrennt von älteren
KI-Ständen in Registry und stabilem Backup geführt.

„Mauerwerk zum Werkspreis“ 0.4.0 führt ein Corp-Standarddeck mit 45 Karten,
20 Agendapunkten und 14 ICE ausschließlich der Sorte Wall. Drei
Kalibrierstationen und drei Chester Mix tragen örtliche Rez- beziehungsweise
Installationsrabatte. Zwei Exemplare von Linie Neun beschleunigen die normalen
Entwicklungen am Wertungsfort; ein Systematischer Stellenabbau bleibt als
unabhängiger Beschleuniger. Drei Personalabbau und drei Nachtschicht ersetzen
den bisherigen Bauplan nach Maß und eines von zwei Exemplaren von Einmal durchwischen. Ein Exemplar von
Einmal durchwischen bleibt als flexible Nachschub- und Virusantwort.
Boreas, Spundwand und Bastion treffen auf Kristallwall und Feuerwall:
gedruckt insgesamt 55 Rezkosten, mit einer örtlichen Kalibrierstation 27.
Zwei entwickelte Experimentelle KI bedrohen beim tatsächlichen Zugriff den
Wallbreaker; zwei Rezcredits bleiben nötig. 28 Karten stammen aus
Wartungsfenster. DE-/EN-Anleitung, Decklegalität und Matchstart sind geprüft.

Die Linienplanung verwendet eine aktuelle Korp-private Engine-Quote für
Kopienzahlungen, Fortgeschichte und vorbereitendes Rezzen. Der generische
Defense-Nachschub konsumiert nun auch vollständige Zonentransitionsquotes
zusammengesetzter Ziehoperationen. Bruttoziehen, Operationsverbrauch,
Pflicht-Rücklage, Handplatz und Deckout-Horizont bleiben getrennt. Defense
bindet dieselben zugelassenen Ziehfunktionen im Plan und in seiner Zuglinie;
Virusentfernung mit beiläufigem Kartenziehen bleibt beim Virusowner.
Der reale Originalzustand P1013/G6/D37 und sein vollständig wiederholter Seed
bestätigen Einmal durchwischen samt anschließender Pflicht-Rücklage. Die frühere
seltene Nutzung war damit teilweise eine echte KI-Lücke, nicht allein
situationsbedingt. Der bestehende Fall SP-432 führt diesen Nachweis.

Paarung 1014 umfasst 40 neue fehlerfreie Spiele gegen die unveränderte Mobile
Werkstatt 0.2.0: Runner 21, Korp 19; die beiden Hälften ergeben
11:9 und 10:10. Alle 11.963 Entscheidungen sind gebunden geprüft.
Die Linien liefern 47 bezahlte Bonusmarker und unterstützen
39 der 48 Wertungen im Installationszug. Die einzelne Einmal durchwischen
wird 19-mal ausgespielt; Nachtschicht 80-mal,
Personalabbau 39-mal gewertet. 40 native Replays bestätigen alle
Ereignishashes und beide Zufallsaudits; der Originalseed-Kontrolllauf bleibt
außerhalb dieser Population. Der frühere Korpstand von 18/40 wird nur
beschreibend verglichen: Decktausch und KI-Fix wirken gemeinsam. Bericht,
Registry und kompaktes Backup werden lokal gesichert. Die Investitionsplanung
für das bedingte Einkommen von Rechenzeit zu vermieten ist im gesonderten
Prüf-Worktree korrigiert und wartet dort auf die Integrationsfreigabe; diese
Korrektur ist nicht Bestandteil der genannten 40-Spiele-Population.

„Salazar Toll Road“ 1.3.0 ersetzt beide Minotaur durch je einen Keeper und
einen Mazer. Die Code Gates liefern feste Run-Ende-Subroutinen ohne
Positionsvorbereitung; Olivia kann jedes für zwei Credits rezzen, aber nur
ein ICE pro Run vergünstigen. Die Liste bleibt bei 45 Karten und
20 Agendapunkten. Deutsche und englische Anleitung sowie ihre Deck- und
Analysebindungen sind aktualisiert. Eine vergleichende Siegquote der neuen
Fassung ist damit nicht belegt.

„Sperrbezirk“ 1.3.0 enthält eine Superserum sowie je eine Priority Requisition
und Data Fort Reclamation. Die beiden Aufbauagenden liefern kostenlosen
ICE-Rez beziehungsweise einen neuen Remote aus bis zu vier HQ-Karten mit
zehn zweckgebundenen Installations-/Rezcredits. Das Originalset-/Classic-Deck
enthält 45 Karten und 21 Agendapunkte, acht Einkommenskarten und 15 ICE mit
vier Umleitern. Es verbindet geschützte
Agendawertung mit vorbereiteten gerezzten Umleitungszielen sowie der
Ziehsteuer von City Surveillance nach Indiscriminate Response Team.
Brain Drain, das Response Team, Shock Treatment und Sterdroid bleiben als
bisher nur hier vertretene Standarddeckkarten erhalten; vollständig entfernte
Kartentypen bleiben in anderen Standarddecks enthalten. Die DE-/EN-Anleitung
erklärt Aufbau, Kosten und Grenzen der Kombinationen. Die Tag-/Zugriffsfolge
ist mit Zahlungs- und Tagannahmefall einschließlich Replay geprüft. Eine
vergleichende Siegquote der neuen Fassung ist damit nicht belegt.

Als Standarddecks stehen „Amt für Umleitungen“ 0.3.0 (Corp),
„Redaktionsschluss“ 0.2.0 (Runner) und „Doppelte Buchführung“ 0.1.0 (Corp)
mit je 45 Karten zur Verfügung. Im gepaarten Vergleich der beiden
ursprünglichen Decks vom 19.11.2026 spielte jede Fassung auf schwerer KI-Stufe fünf
Seeds gegen jeweils dieselben zehn zufällig gezogenen Standardgegner. Alle
200 Partien endeten regulär und wurden per Replay bestätigt
(Evidence-Registry, Paarungen 783–822).

Das Amt gewann mit Red Herrings, einem dritten Quandary und Corporate
Downsizing neun von 50 Partien, die Erstfassung sieben. Die eigenen
Agendapunkte stiegen im Mittel von 2,42 auf 3,26. Aus HQ stahlen die
Runner 65 Agenden, zuvor 51. Redaktionsschluss gewann
mit zwei Identity Donor 45 von 50 Partien, zuvor 42. Die drei Flatlines
der Erstfassung durch Fleischschaden im Corp-Zug standen einer Flatline
durch Netzschaden bei einem Zugriff auf Setup! gegenüber. Ein Einsatz von
Identity Donor gegen Dead Channel ist im Spielverlauf belegt.

Im Siren-Nachtest spielte das unveränderte Amt 0.2.0 mit der überarbeiteten
Corp-KI dieselben 50 Seeds. Die reguläre Installation stieg von einem auf
35 Spiele. Zuvor kam der einzige Einbau aus dem Handmanagement, als die
Corp keine Agenda in HQ und nach dem Pflicht-Rez keinen Credit mehr hatte.
Mit der neuen Vorbereitung sank die Zahl der aus HQ gestohlenen Agenden
von 65 auf 56, die verlorenen Agendapunkte von 141 auf 127. In beiden
Serien kam es in 33 Spielen zu mindestens einem Diebstahl aus HQ.
Von 50 ins Spiel gekommenen Siren trashte der Runner 48 beim Zugriff auf
ihren Remote. Die beiden bezahlten Umleitungen betrafen R&D. Runs auf HQ
gingen von 206 auf 188 zurück. Gegen R&D Express gingen sieben Agenden
weniger verloren. Die Bilanz des
Amts stieg von neun auf 13 Siege. Alle Nachspiele endeten regulär mit
geprüftem Replay (Paarungen 823–832, SP-880, KI-Stand `0f2028ed6`).

Für Amt 0.3.0 ersetzen zwei Simon Francisco und ein Rasmin Bridger die beiden
Namatoki Plaza und den Falsified-Transactions Expert. Am 20.11.2026 spielten
beide Amtsfassungen dieselben 50 Seeds auf Stand `981d5ab17`. Alle 100 Replays
waren gültig, alle 50 Kontrollspiele von 0.2.0 reproduzierten den früheren
Endzustand. Mit 0.3.0 sanken die HQ-Diebstähle von 56 auf 54, die daraus
verlorenen Agendapunkte von 127 auf 118 und die Zahl der betroffenen Partien
von 33 auf 29. Die Runner stahlen 50 statt 44 Agenden aus Remotes, die Corp
gewann 12 statt 13 Partien. Simon kürzte zwei HQ-Zugriffe um je eine Karte.
Rasmin kostete die Runner im HQ acht Credits und beendete drei HQ-Runs
(Paarungen 833–842, SP-881/882).

„Doppelte Buchführung“ kombiniert drei Falsified-Transactions Expert mit
Virus Test Site als Markenspender. Eine mit dem Standarddeck gespielte
Regelsequenz bestätigt die Übertragung von drei Entwicklungsmarkern auf ein
frisch installiertes Project Zurich und die Wertung für zwei Punkte im selben
Zug. In zehn KI-Partien gegen R&D Interface Dig und Bit-Denial Lock kam
der Expert in jeder Partie auf die Hand. Nur in einer Partie lagen ein
entwickelter Spender und ein anderes entwickelbares Ziel aus, als die Corp
den Expert spielen konnte. Die KI spielte ihn keinmal und gewann eine der
zehn Partien (Paarungen 843–844).

„Nachtschicht am Sperrwerk“ 1.3.0 ersetzt je ein Exemplar von Hunter und
Annual Reviews durch Red Herrings und eine dritte Night Shift. Die Liste
enthält 45 Karten und 20 Agendapunkte. Beide Fassungen wurden auf KI-Stand
`d231c412d` mit den je 40 ursprünglichen Seeds gegen R&D Express, Purge
Window und Deep Market Engine gespielt (Paarungen 943–948). In den 119
Paaren mit zwei geprüften Endergebnissen gewann die Korp 19 → 18 Spiele.
Gegen Purge Window stieg die Zahl der Siege von 7 auf 11, gegen Deep Market
Engine sank sie von 11 auf 6. Niederlagen mit leerem R&D sanken insgesamt
von 22 auf 14. Gegen R&D Express steht in 39 Paaren je ein Korp-Sieg fest.
Der offene Seed 24 erreichte mit 1.3.0 bei 3:6 Punkten die Grenze von
8.000 Aktionen. Seit Zug 93 fiel kein weiterer Agendapunkt. Der offene
Spielstand ist per Replay geprüft und separat dokumentiert.

Seit `a7180a402` installiert die Corp in dieser Kontrollstellung auch
Project Zurich selbst. Der Score-Owner erhält die einzige finanzierte
Wertungsroute, wenn die Agenda im vorhandenen Remote ihren Markenspender
verdrängen würde (SP-883). Die zehn freien Vergleichsspiele gegen dieselben
Gegner mit denselben Seeds endeten mit identischen Endzustands-Hashes.
Der Expert war in allen zehn Spielen auf der Hand, wurde keinmal gespielt
und die Corp gewann erneut eine Partie (Paarungen 850–851). In der vierten
Partie gegen Bit-Denial Lock hätte die erste berechnete Umbuchung die
Verteidigungsreserve unterschritten. Bei der zweiten Gelegenheit wertete die
Corp den Markenspender Employee Empowerment direkt für drei Punkte.

„Dr. Dreffs letzte Visite“ ist als Standarddeck mit 45 Karten,
20 Agendapunkten und deutscher/englischer Anleitung verfügbar. Version 1.3.0
enthält je ein Reclamation Project und Corporate Shuffle sowie neu Red
Herrings und Data Masons. Zwei Data Wall werden durch Data Wall 2.0 und
eine Wall of Static durch Datacomb ersetzt. Zwei Marionette und ein Dieter
Esslin bleiben enthalten. Die Liste verbindet temporäre HQ-ICE-Begegnungen
mit Remote-Scoring und Recycling. Die Stichprobe von Version 1.3.0 gegen zehn
zufällig ohne Wiederholung ausgewählte Runner-Standarddecks endet mit
23:27 aus jeweils fünf Spielen: 50 reguläre Ergebnisse und 14.502 erfasste
Entscheidungen ohne technische Fehlerflags (Registry-Paarungen 445–454,
Quellstand `065bba78d`). Dr. Dreff erzeugte zehn zusätzliche Begegnungen,
darunter eine Marionette-Begegnung, die den Run beendete. Die temporäre
HQ-Rückkehr ist separat im Originalseed verifiziert. Ein Stärkevergleich zu
früheren Deckversionen ist ohne paarweise Kontrollspiele nicht belegt.
Die vertiefte Verlustanalyse findet 14 Niederlagen ohne eigenen Agenda-Score,
13 terminale Remote-Steals und vier Deckouts. Die daraus belegten KI-Befunde
SP-382/383 sind fokussiert behoben: Der Handplan bindet optionale Startdraws
an eine Engine-Vorschau mit kumulierten Zieheffekten, Handkapazität,
Pflichtdrawreserve und konkretem Bedarf. Regionsvergleiche berücksichtigen
auch die Funktionssignale der installierten Karte und verhindern dadurch den
teuren identischen Austausch. 122 KI- und 34 Engine-/View-Prüfungen sowie zwei
fehlerfreie Originalseed-Kontrollspiele mit deterministischem Replay sichern
die Pfade ab. Die 23:27-Bilanz bleibt die ursprüngliche Stichprobe vor den
Fixes; eine neue Deck-Siegquote oder eine Deckänderung ist damit nicht belegt.
Führend ist `docs/architecture/ai/corp-plan-contracts.md`.
Marionette und die verwandten deklarativen ICE-Rückkehrmodi lösen nach einer
Dr.-Dreff-Begegnung ihr Pass-Fenster vor dem Trash auf. Rückkehr, Zahlung,
Run-Ende, Sichtbarkeit und Replay sind fokussiert geprüft; führend ist
`docs/architecture/engine/run-runtime-architecture.md`.

Shell Traders kann beim letzten Counter auch volle zulässige Program-Hosts
als Installationsziel anbieten. Eine an den gewählten Host gebundene
Programmtrashwahl schafft dort Platz, ohne normale Runner-MU zu belegen.
Kapazität, Hostbindung und Installations-Lifecycle sind einschließlich
Zugbeginn und Replay geprüft; führend ist
`docs/architecture/engine/ability-contract-structure.md`.

Originalset, Classic und Proteus sind technisch spielbar. Kartenspezifische Autorenwahrheit wird über die zentrale CardSpec-Architektur konsolidiert.

Eigene deutsche Kartenbilder umfassen alle 47 Agenden, 44 Upgrades und
106 ICE aus Originalset, Proteus und Classic. Die Agenden verteilen sich auf
33 / 10 / 4 Karten, die Upgrades auf 26 / 13 / 5 Karten und die ICE auf
Originalset 60, Proteus 35 und Classic 11. Alle 56 Nodes liegen im gemeinsamen grünen Platinenrahmen vor:
Originalset 41, Proteus 11 und Classic 4. Alle 38 Operations sind vollständig:
Originalset 27, Proteus 8 und Classic 3. Sie verwenden den freigegebenen
asymmetrischen Kupferrahmen mit größerer linker Metallzunge, offener
Unterkante und durchgehender beiger Textfläche. Die ersten zehn Bilder sind
durch den freigegebenen vielfältigeren Motivsatz ersetzt. Alle 291 Karten binden
vollständige deutsche CardSpec-Texte und eigene
Illustrationen. Die ICE verwenden die gemeinsamen Sentry-, Wall- und
Code-Gate-Profile; variable gedruckte Stärke bleibt als X erhalten.
Den aktuellen Umfang führt die [ICE-Bildübersicht](../ui-designsets/originalset-ice/README.md).
Die [Node-Bildübersicht](../ui-designsets/originalset-nodes/README.md) führt
den vollständigen Bestand und dessen lokale Prüfungsgalerie.
Die [Operations-Bildübersicht](../ui-designsets/originalset-operations/README.md)
führt den vollständigen Bestand mit Originalkosten einschließlich X,
vollständigen deutschen Texten und vergrößerbarer lokaler Galerie.
Der gemeinsame Rahmen ist auch auf die Wartungsfenster-Operations
in Deutsch und Englisch übernommen; Einmal durchwischen erhält für beide
vollständigen Modi gemessenen zusätzlichen Textraum.

Der Corporation-Bestand ist für diese drei Sets vollständig: Originalset
187, Proteus 77 und Classic 27 Karten. Die 32 ergänzten Erweiterungsagenden
und -upgrades verwenden die gemeinsamen blauen und silbernen Rahmen,
vollständige deutsche CardSpec-Texte und eigene Illustrationen. Individuelle
Silhouetten, Farbakzente und Blickfänge sichern den Wiedererkennungswert;
Köpfe und entscheidende Gegenstände bleiben innerhalb des sichtbaren
Bildausschnitts. Ihre Aktionstexte sind an die vorhandenen Capability-IDs
gebunden. Die [Corporation-Bildübersicht](../ui-designsets/corporation-de/README.md)
führt Bestand, Renderweg und lokale Galerien der 32 Ergänzungen sowie aller
291 Karten.

Alle 106 ICE dieser drei alten Sets besitzen zusätzlich vollständige englische
Kartenbilder: Originalset 60, Proteus 35 und Classic 11. Die vorhandenen
Illustrationen und Sentry-/Wall-/Code-Gate-Rahmen sowie alle deutschen
Bilddateien bleiben erhalten. Englische Originalnamen und Texte führen die
CardSpecs; 36 Texte erhalten eindeutige Fähigkeits-/Subroutinenzeilen,
Trapdoor zusätzlich einen knappen vollständigen Wortlaut. Mechanik und
Planungsdaten ändern sich nicht. Die [englische ICE-Bildübersicht](../ui-designsets/corporation-ice/README.md)
führt Quellenbindung und Vergleichsgalerie. Die gemeinsame Bildauflösung
behält die separat registrierten Sprachfassungen; native Installation,
Rez-Varianten und Replay sowie gerenderte DE-/EN-/FR-Chronik aus beiden
Spielersichten sind fokussiert geprüft.

Auch alle 56 Nodes dieser drei Sets besitzen englische Vollbilder: Originalset
41, Proteus elf und Classic vier. Vorhandene Illustrationen, der grüne
Platinenrahmen und sämtliche deutschen Vollbilder bleiben erhalten. Die
CardSpecs führen 18 englische Satzkorrekturen und 22 englische
Fähigkeitslabels; Capability-IDs, Mechanik und Planung bleiben unverändert.
Die deklarierte Familie wird über `assets:render corporation-nodes`
vollständig erzeugt, geprüft und atomar aktiviert. Den Bestand und die
Vergleichsgalerie führt die [englische Node-Bildübersicht](../ui-designsets/corporation-nodes/README.md).
Native Installation und Rez sowie Replay und gerenderte DE-/EN-/FR-Chronik
aus beiden Sichten sind geprüft. Rezzes mit Agendapunktkosten nennen
den tatsächlich gezahlten Betrag und öffentliche Zusatzfolgen auch im
einfachen Chronikmodus. Damit sind alle 66 regulären Nodes zweisprachig.

Alle 47 Agenden dieser drei Sets besitzen ebenfalls englische Vollbilder:
Originalset 33, Proteus zehn und Classic vier. Die vorhandenen Illustrationen
und der gemeinsame blaue Rahmen werden übernommen. Neun englische Texte
erhalten Satzkorrekturen, 13 Fähigkeitslabels englische Aktionsnamen.
Die deklarierte Familie wird über `assets:render corporation-agendas`
vollständig geprüft und aktiviert. Quellen und Vergleichsgalerie führt die
[englische Agenda-Bildübersicht](../ui-designsets/corporation-agendas/README.md).
Native Installation, Entwicklung, Wertung, Zugriff, Diebstahl und Replay
sowie gerenderte DE-/EN-/FR-Chronik aus beiden Sichten sind geprüft.
Tatsächliche Punkte einschließlich Bonus stehen auch im einfachen Modus;
Theorem Proof nennt getrennt Programminstallation und spätere Wertung.
Damit sind alle 55 regulären Agenden zweisprachig.

Auch alle 44 Upgrades dieser drei Sets besitzen englische Vollbilder:
Originalset 26, Proteus 13 und Classic fünf. Die vorhandenen Illustrationen
und der silberne Geräte-Rahmen werden übernommen. 23 englische Texte erhalten
Satzkorrekturen einschließlich getrennter Regionsregeln und fünf
gleichbedeutender Straffungen; sechs Fähigkeitslabels stehen auf Englisch.
Die deklarierte Familie wird über `assets:render corporation-upgrades`
vollständig geprüft und aktiviert. Quellen und Vergleichsgalerie führt die
[englische Upgrade-Bildübersicht](../ui-designsets/corporation-upgrades/README.md).
Native Installation und Rez, verpflichtende Regions-Rezzes sowie Pavit
Bharats gültiges Fenster nach der letzten ICE sind samt Replay und gerenderter
DE-/EN-/FR-Chronik aus beiden Sichten geprüft. Alle 51 regulären Upgrades
sind damit zweisprachig. Die Engine bietet Pavit Bharat ausschließlich
im Bewegungsfenster nach dem letzten ICE des Quellforts zum Rezzen an.
Das gilt auch bei einer Installation aus dem Archiv.

Auch alle 38 Operations dieser drei Sets besitzen englische Vollbilder:
Originalset 27, Proteus acht und Classic drei. Die vorhandenen Illustrationen
und der asymmetrische Kupferrahmen werden übernommen. Acht englische Texte
erhalten Satzkorrekturen; vollständige Regeln und der englische Stimmungstext
von Accounts Receivable passen bei mindestens 32 Pixeln Regelschrift.
Feste, freie und variable X-Spielkosten stammen aus den CardSpecs.
Die deklarierte Familie wird über `assets:render corporation-operations`
vollständig geprüft und aktiviert. Quellen und Vergleichsgalerie führt die
[englische Operations-Bildübersicht](../ui-designsets/corporation-operations/README.md).
Alle 38 Karten sind aus vorbereiteten Testzuständen nativ ausgespielt und
Auswahlen samt Replay und gerenderter DE-/EN-/FR-Chronik aus beiden Sichten
geprüft. Der gemeinsame Aktions-ID-Owner bindet nun auch das Trace-Erfolgsziel;
Underworld Mole bietet mehrere legale Ressourcenziele ohne ID-Kollision an.
Damit sind alle 49 regulären Operations zweisprachig.

Bezahlbare Assets und Upgrades ohne besondere Rez-Timingbedingung können
in der Corp-Hauptphase auch nach der
letzten Aktion gerezzt werden, bis die Corp den Zug tatsächlich beendet.
Der Null-Klick-Zweig verwendet dieselbe Root-Rez-Kostenquote. Bel-Recycling
gegen Deckout und Remote Facilitys sofortige Extra-Aktion sind regressionsgeprüft.

Das interne `testset` ist im normalen Laufzeitprofil deaktiviert. Es wird in
Katalog, Deckdaten und Matchaufbau nur mit
`NETGRID_ENABLE_TEST_CARDS=true` angeboten; auch der nicht verlinkte
`/tutorial`-Prototyp ist daran gebunden. Generische technische Identitäten
liegen im separaten aktiven Systemset. Produktive Engine-, Server- und KI-Defaults
verwenden echte Originalset-Decks, während die synthetischen Demo-Decks nur
noch als explizite Mechanik-Fixtures in internen Tests bestehen.

Für die zentrale CardSpec-Registry gelten diese Paketgrenzen.

- `@netgrid/cards` ist die zentrale kartenspezifische Autoren- und Projektionsschicht;
- `@netgrid/cards/engine` liefert der Engine mechanische CardImplementation-, Runtime- und Source-Ref-Projektionen;
- `@netgrid/cards/planning` liefert der KI unveränderliche Regelfakten und Annotationen;
- `packages/engine/src/card-implementations/registry.ts` besitzt keine zweite manuelle Autorenregistry;
- Coverage ist Metadaten-/Auditlogik und bezieht Implementierungs-, Runtime- und Source-Informationen aus CardSpec;
- die Rules Engine bleibt alleinige Autorität für Legalität und Ausführung.

Führend:

- `docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md`
- `docs/architecture/engine/README.md`
- `packages/engine/AGENTS.md`

## KI

Corp-Scoring nutzt finanzierte Ein-ICE-Fenster und vergleicht Agendaeinbau,
HQ-Verbleib und konkrete Vorbereitung im vorhandenen TurnPlanner.
Wirksamer Schutz ersetzt die pauschale Zwei-ICE-Sperre; begründetes Restrisiko
bleibt als solches sichtbar. Native Engine-Projektionen berücksichtigen
Zugende, verbleibende Agenden, gemeinsame Runnerbudgets und vollständige
Reserven. Defense-Aufbau und spätere Wertung bewahren denselben Scoreparent.
Die Corp kann eine Agenda auch vor vollständiger Scorefinanzierung vorsorglich
in ein nachweislich sichereres vorhandenes Fort auslagern. Aktuelle Rezmittel
bleiben gebunden; Halten, weiches Funding und ein frisch finanzierter
Scoreabschluss folgen unter derselben Kampagne. Öffentliche Breaker und reale
Rezzahlungen lösen eine erneute Bewertung aus.
Verträge und Abnahmegrenzen führt die
[Corp-Agenda-Risikoprojektion](../architecture/ai/corp-agenda-risk-projection.md).

Corp-Defense wägt aktuelle ICE-Rezkosten gegen finanzierte Schutzwege anderer
agendagefährdeter Server ab. Die Reserve berücksichtigt Agendaverlust,
spielentscheidende Zugriffe, verbleibende Runnerklicks und öffentliche
Zusatzruns. Scorevorbereitung, Remote-Budget und verzögerte Economy verwenden
dieselben Schutzansprüche; eine geringere Zentralbedrohung verdrängt keine
höherwertige geschützte Score-Agenda. D7 aus Match 52de sowie Gegenfälle sichern
die Entscheidung ab. Führend ist
[Corp-Defense](../architecture/ai/corp-plan-contracts.md#4-corpdefend_servers).

Runner-Vorbereitung für bekannte blockierte Score-Remotes bleibt früh am
konkreten Remote-Parent gebunden. Dringliche Shell-Traders-Counterzahlungen
benötigen einen vollständig finanzierbaren Zugriffspfad; einzelne bezahlbare
Breaker-Schritte genügen nicht. Bei unbekanntem ICE wird das sichtbare
Programm-Investment mit aktueller Corp-Liquidität vor Run und Fortsetzung
neu bewertet. Corp-Economy darf eine redundant geschützte statische ICE-Schicht
für einen gebundenen Bedarf verwerten, mit Defense-Freigabe und erneuter
Prüfung nach jedem Verkauf. Dynamische Entfernungspfade ohne Engine-Quote
bleiben ausgeschlossen. Historische Runner-Punkte aus Match e553 und
fokussierte Engine-/Owner-Gegenfälle belegen diese begrenzten Fähigkeiten;
ein allgemeiner Spielstärkegewinn ist damit nicht gemessen. Führend sind die
[Runner-Verträge](../architecture/ai/runner-plan-contracts.md) und
[Corp-Economy](../architecture/ai/corp-plan-contracts.md#6-corpeconomy).

D153/D61 prüft die weiterhin ausführbare R&D-Sentry-Coverage getrennt von
der aktuell gewählten Forged-Activation-Orders-Aktion des HQ-Pressure-Parents.
Die frühere Kontrollannahme, dass verfügbare Coverage zwingend die globale
Aktionswahl gewinnen muss, ist aufgehoben. Coverage-Ziel, Draw-Route und
Planbindung bleiben geprüft; die fokussierte Suite ist grün. Die Regeln für
aktuelle Checkpoint-Bindungen, Budget-Gegenproben und Engine-Fortsetzungen
stehen in [Teststrategie](../architecture/test-tiers-and-package-boundaries-2026-07-10.md).
Corp-Scoring erhält seine Finanzierung gegenüber wirkungslosem Central-Ausbau und
weiteren reinen Abschreckungslayern. Öffentliche Shell-/Host-Vorbereitung und der
Engine-Basisklickhorizont beeinflussen den Remote-Schutz. Notfall-Scoreziele werden
nach finanzierter Zugriffsexposition statt ICE-Mengen verglichen. Die Regressionen
zu Match 41df und die aktuellen Verträge stehen in
[Corp-Scoring](../architecture/ai/corp-plan-contracts.md#2-corpscore_agenda).

R&D-Zugriffsfallen mit kostenloser Rez-Rückmischung besitzen jetzt eine
exakte Install-/Rez-Linie im bestehenden Ambush-Owner, einschließlich
begrenztem verdecktem Halten und Schutz reservierter Agenda-Orte. Defense
bindet geeignete geschützte Köder an eine finanzierbare ICE-/Encounter-Folge;
Economy schließt den begrenzten Bedarf. Geschlossene Rez-Fenster sind eine
verbindliche Planungsgrenze. Bei bereits leerem R&D bindet Ambush die legale
Install-/Rez-Rettung als dringliche Bedrohungsantwort vor gewöhnlicher
Score-Finanzierung; nach Auffüllen entfällt dieser aktuelle Nachweis. Der
Cleanup bewertet den Nutzen von Archives-Zugriffsfallen am tatsächlichen
Abwurfziel. Unabhängige Ambush-Vorbereitung löscht keine fremden
Agenda-Finanzierungsbedarfe mehr. Eigenständige Trace-Tag-Quellen erhalten
eine Engine-Quote mit kleinstem ausreichendem Gebot und gebundener Trace-
Fortsetzung. Vollständig mit Agendas überfüllte HQ darf Score durch eine
begrenzte verdeckte Score-Linie entlasten. Installierte ungerezzte Counterbanken
können für einen exakten Defense-Verbraucher profitabel vorbereitet werden;
die Zahlungsquote unterstützt mehrere nötige Counterauszahlungen. Der mehrzügige Contract-Aufbau aus HQ bleibt offen. Aktuelle Fort-Pass-
Verteidigung und variables Trace-ICE sind ausführbar; Runner unterscheidet
Gebühr und Run-Abbruch. Der Ambush-Owner bindet bezahlte Zugriffseffekte an
die private Engine-Choice und lehnt nachweislich leere Icebreaker-Counter-
Zahlungen ab. Kontrolle 415 umfasst 40 saubere Originalspiele und 40 getrennte
BBS-Variantenspiele. Corp-Siege 3 → 3, mittlere Punkte
1,20 → 1,53; derselbe Niederlagen-Satz wird separat verglichen.
Die Standardliste bleibt unverändert. Score-Finanzierung, Agenda-Risiko,
Contract-Erstaufbau und die Bluff-Mischung bleiben begrenzt abgenommen.
Ergebnisse und Testgrenzen stehen in
`docs/architecture/ai/hidden-node-capability-review.md`.

Die Corp erzeugt aus fehlenden HQ-Agendas keinen blinden Agenda-Suchauftrag.
Vorhandenes Handpotenzial, Economy und Defense werden ohne diesen künstlichen
Score-Parent entwickelt. Passives Runner-Einkommen nach erfolgreichen Runs
und begrenzte Corp-Guthaben werden mit Kosten, Reserven und begrenztem
Amortisationshorizont bewertet. Führend sind die [Runner-Entwicklung](../architecture/ai/runner-plan-contracts.md#5-runnerdevelop_board_and_hand)
sowie [Corp-Scoring](../architecture/ai/corp-plan-contracts.md#2-corpscore_agenda)
und [Corp-Economy](../architecture/ai/corp-plan-contracts.md#6-corpeconomy).

Die produktive KI ist Plan-first. Residente Planinstanzen, side-spezifische Scheduler, TurnPlanner, Commitment/Execution Lease, Kampagnenfortsetzung und eng gebundene Choice-Auflösung bilden den aktuellen Entscheidungsweg. Doctrine, Hints, Sensoren und Quotes liefern Information; sie besitzen keine parallele Action-Autorität.

Führend:

- `docs/architecture/ai/README.md`
- `docs/architecture/ai/target-architecture.md`
- `docs/architecture/ai/planning-architecture.md`
- `docs/architecture/ai/turn-campaign-planner.md`
- `docs/architecture/ai/change-compass.md`
- `packages/ai/AGENTS.md`

Weitere KI-Arbeit ist überwiegend Play-Strength- und Modulerweiterung. Neue Beobachtungen werden als kleine Activities und Regressionstests geführt, nicht als neue globale Heuristikschicht oder dauerhafte Reviewchronik.

Die aktuellen Grenzen von zweckgebundener Corp-Finanzierung und
zonenspezifischer Fallen-Vorbereitung sind in
`docs/architecture/ai/hidden-node-capability-review.md` abgegrenzt. Der
charaktererhaltende Hidden-Node-Vergleich begründet derzeit weder einen
Standarddeck-Tausch noch pauschale KI-Boni; die Originalliste bleibt
unverändert. Im aktiven Capability-Paket entsteht eine eng gebundene
zweckgebundene Economy-Finanzierung mit Rückgabe an den tatsächlichen
Verbraucher. Auszahlung → tatsächlicher Economy-Rez sowie Auszahlung →
Defense-Rez mit erhaltenem Parent und beendetem Support sind geprüft, letzteres
auch mit Mobile Barricade im unveränderten Original-Corpdeck. Ein bereits
rezzed und erschöpfter Contract wird für einen endlichen terminalen ICE-Rez-
Bedarf aufgeladen, bei Bedarf um einen allgemeinen Credit ergänzt und über
den Zugwechsel in Auszahlung/Rezzing überführt. Bedarf und Quelle werden
nach jedem Schritt neu geprüft; gespeicherte Counter sind keine Liquidität.
Erstinvestition und weitergehende Verbraucher bleiben begrenzt. Der 70er-
Vergleich vor dem abschließenden Main-Abgleich ergibt 0→1 Corp-Siege,
42→45 Corp-Punkte und 57→56 Nullscore-Niederlagen bei gültigen Replays ohne
Runtimefehler. Die neue Contract-Vorbereitung wurde darin nicht ausgewählt;
dieser kleine gemischte Systemeffekt ist kein allgemeiner Stärkennachweis.
Die Current-State-Review grenzt vorbereitete Capability-Fixtures von
Spielevidence und dem Integrationsstand ab. Die ehemals offenen 18
Main-Baseline-Erwartungsfehler waren veraltete Testbindungen an historische
Einzelaktionen, absolute Simulationspositionen und Vollspielstände. Sie sind
gegen die aktuellen Owner-, Executor-, Capability-, Legalitäts- und
Replayverträge neu gebunden. Der lokale Gesamttest vom 2026-09-08 ist vollständig
grün: 5.215 AI-Tests in 619 Dateien über drei feste Shards, 3.777 Tests der
übrigen Pakete, acht Spec-Tests, sieben Selfplay-Evidence-Tests und 15 E2E-Tests.
Discovery, AI-Strukturgates, Paketgrenzen, Typechecks und Gesamtbuild sind
ebenfalls bestanden. SP-082-Finanzierung, R&D-Protocol-Ordering und Test Spin
verwenden jetzt gezielt hergestellte Engine-Pfade statt vorausgesetzter
Vollspielverläufe. Dabei wurde zusätzlich ein echter Test-Spin-Fehler behoben:
direktes Ausspielen, Such-Choice, Coverage-MU-Freigabe und Runstart-Ordering
erhalten denselben exakt gebundenen Ursprung. Fehlende oder fremde Bindungen
bleiben fail-closed; Replay und StateHash sind für die Pfade geprüft.
Der E2E-Runner wartet nach Prozessende begrenzt auf die Dateifreigabe durch
Windows; ein dauerhaft gesperrtes Artefakt lässt den Befehl weiterhin scheitern.
Die finale unveränderte 40-Spiele-Population
der Metaserie enthält 10.851 Entscheidungen ohne technische Audit-Flags;
die 707 angewandten Choices sind gegen die LegalActions geprüft.
Für wachsende Kataloge und
Verhaltenssimulationen gilt der stabile Testvertrag aus
`docs/architecture/test-tiers-and-package-boundaries-2026-07-10.md`.

Historische Selfplay-Cycle-Reviews, Markdown-Matrix, Reporting-State und
versionierte HTML-Blockberichte wurden nach dem abschließenden idempotenten
Import vom 2026-08-30 entfernt. Führend sind die lokale SQLite-Registry, ihre
Sicherungen und `docs/runbooks/ai-selfplay-evidence-registry.md`.

Die Express-Shutdown-Metaserien (Registry-Paarungen 387, 395, 396) begründen
keinen automatischen Standarddeck-Tausch. Der Killkern konvertiert tatsächlich;
offene Arbeit betrifft geschützte Scorelinien, Archives-Schutz gegen sichtbare
HQ-Umleitung und rechtzeitige Runner-Vorsorge. Eine mögliche verdeckte
Tagabwehr ist weder eine sichere Abwehr noch ein garantierter Kill:
Versuchskosten und alternative Gewinnlinien bleiben gemeinsam zu bewerten.
Die verifizierten SP-251/252 korrigieren lokale Run-Dispositionsgrenzen und
die Engine-Trennung von Ressourcenpool und gedeckeltem Ausgabenbudget;
`planning-architecture.md` hält diese bestehenden Owner-Grenzen fest.
Die fokussierte Integration bestätigt beide Fixes und einen vollständig
aktions-/owner-/ressourcengleichen Exact-Replay. Die drei damals
mitgeprüften älteren Score-Erwartungen sind im aktuellen Testvertrag anhand
der verantwortlichen Root-/Support-Owner statt historischer Leaf-Aktionen
abgedeckt.

## Plattform und Betrieb

Beide Startwege prüfen die Browser-Origin-Freigabe und die ausgelieferte
Web-/Serverbindung. Der Entwicklungsstarter diagnostiziert veraltete
IP-Konfigurationen vor Wiederverwendung und führt nach OK im Hinweisdialog
den regulären Neustart direkt aus; der Windows-LAN-Launcher übernimmt
beim Prozessstart eine eindeutige neue private IPv4-Adresse in die
Kindprozessumgebung, ohne die geschützte Installationskonfiguration zu ändern.
Mehrdeutige oder fehlende LAN-Adressen scheitern sichtbar. Führend sind das
[lokale Runbook](../runbooks/netgrid-local-transfer.md#ip-wechsel-beim-lokalen-entwicklungsstart)
und der [Windows-Netzwerkvertrag](../architecture/windows/windows-installer-product-contract.md#netzwerkprüfung-beim-launcherstart).

Aktuelle Betriebs- und Wartungsverträge liegen unter `docs/runbooks/`:

- `account-alpha-operations.md`
- `maintenance-control-plane.md`
- `netgrid-local-transfer.md`
- `windows-release-output.md`

Ein installerneutraler Windows-x64-Produktoutput ist vorbereitet. Er trennt
statische Produktdaten, Entwicklungs-/Testbestände und veränderliche lokale
Daten durch einen positiven Releasevertrag. Web und Server laufen aus dem
geprüften Output mit einem externen `NETGRID_DATA_ROOT`; interne Testkarten,
Demo-Snapshots, Testspiele, Selfplay-Evidence und Entwicklungsdatenbanken
werden nicht ausgeliefert. Führend sind
`docs/architecture/windows/windows-release-boundary.md` und das zugehörige
Runbook. Ein auf .NET SDK 10.0.302 und WiX 7.0.0 gepinntes MSI-/Setup-
Installerskelett baut ausschließlich den auditierten Produktoutput, erfasst
die Runtime-Lizenzen und prüft die extrahierte Payload vollständig gegen das
Produktmanifest. Die offizielle Node.js-24.20.0-x64-Laufzeit und eine
selbstenthaltene .NET-Komponente richten einen validierten lokalen Datenroot,
geschützte Runtimekonfiguration, intern erzeugtes Tokensalz und getrennte
ACLs idempotent ein; Standarddeinstallation und Reparatur bewahren bestehende
Daten. Der selbstenthaltene Tray-Launcher startet Server und Webclient bei
Bedarf, verwendet eine Instanz, öffnet Spiel oder Maintenance, stoppt den
Server geordnet und versucht nach einem Prozessabbruch genau eine
Wiederherstellung. Startmenü und optionale Desktopverknüpfung sind im MSI
gebunden. Der selbstenthaltene Setup-Assistent bindet das eingebettete MSI per
SHA-256, führt durch voreingestellte oder benutzerdefinierte Werte und fragt die
Local-/Private-LAN-Freigabe ausdrücklich ab. Ports werden vor der Erhöhung
geprüft; LAN-Firewallregeln gelten ausschließlich im Windows-Profil „Privat“.
Die gewählte Spielaufbewahrung initialisiert die bestehende Storage-Policy
einmalig, ohne spätere Maintenance-Änderungen zu überschreiben. Der
selbstenthaltene First-Run-Assistent übergibt das zweimal verdeckt eingegebene
Maintenance-Passwort nur per stdin an die bestehende Authentifizierungs-CLI
und verweigert jede Überschreibung vorhandener Credentials. `simple` und
`protected` bleiben die einzige Account-Policy-Autorität; Private-LAN-
Self-Service ist freigegeben, während Maintenance und Policyverwaltung auf
Loopback bleiben. Der Launcher prüft ausschließlich GitHub Releases und bietet
Updates erst nach Zustimmung an. Release-Metadaten und Prüfsummendatei müssen
denselben SHA-256-Wert nennen; laufende Partien blockieren die Installation.
Nach kontrolliertem Stopp erzeugt der getrennte Updater inzwischen einen
geprüften Live-Datenroot-Snapshot einschließlich Decks, getrennter Kontendaten,
Sidecars und Kartenbildern; historische Backups und Installer-Caches sind
ausgeschlossen. Credentials und Runtimekonfiguration werden beim Restore
nicht überschrieben. Der Updater führt das MSI-Upgrade aus und startet erst
nach Healthcheck neu. Der neue Sicherungspfad ist komponentenweise geprüft;
direkte MSI-Versionswechsel sind inzwischen an denselben Snapshot-/Restore-
Owner und den gebundenen Verifier angeschlossen. Ihre Prüfung liegt vor dem
MSI-Transaktionsabschluss. Prozessverlust von Prüfer, MSI-Client,
Custom-Action-Host und Windows-Installer-Dienst sowie die gebundene Übernahme
verwaister Leases sind inzwischen in der isolierten Windows-11-Sandbox nativ
geprüft. Der native Vorintegrationskandidat 1.0.8226 besteht außerdem den
Bestands-Reparaturablauf einschließlich erhaltenem Maintenance-Zugang,
Healthcheck und Abschlussstart. Nach defensiver Integration des aktuellen
lokalen `main` ist der saubere Kandidat 1.0.8379 mit dynamischer Server-
Buildinformation und 10.909 vollständig auditierten Payload-Dateien gebaut;
alle lokalen Windows-Komponenten- und UI-Gates sind grün. Die bestätigte
native Bestandsreparatur auf 1.0.8379 ist ebenfalls grün: Setupabschluss,
echter MSI-Fortschritt ohne Überlagerung, erhaltener Maintenance-Zugang,
Abschlussstart sowie Client- und Server-Buildidentität sind belegt. Eine neue
saubere Offline-Sandboxmatrix belegt zusätzlich Standard-/Custom-
Frischinstallation, 8226→8379-Upgrade, Cache-Repair, Rückwechsel,
Deinstallation, Datenerhalt und ausdrückliche Datenlöschung in 16 grünen
Prüfbereichen. Das veröffentlichte GitHub-Prerelease 1.0.8379 wurde vom
installierten 8226-Launcher korrekt gefunden, geladen und hashgeprüft. Der
echte Lauf deckte vor jeder Produktmutation eine zu enge Neustartprüfung auf:
Der nicht erhöhte gefilterte Sandbox-Administrator wurde wegen
`TokenElevationTypeLimited` abgewiesen. Der Fix lässt Default und den nicht
erhöhten Limited-Kontext zu, hält Full und alle übrigen Sicherheitsgrenzen
weiterhin geschlossen und besteht 42 fokussierte native Prüfungen. Der daraus
erzeugte Kandidat 1.0.8383 besteht sämtliche Windows-Buildgates und wurde in
einer neuen Sandbox erfolgreich eigenständig installiert; die überarbeitete
Ersteinrichtungsentscheidung erscheint wie vorgesehen. Der gehärtete Updater
lehnt den historischen synthetischen Rollback-Harness vor jeder
Produktmutation korrekt ab; sein produktiver
Rollbacknachweis bleibt deshalb an den echten Launcher- und GitHub-Flow
gebunden. Als letzter lokaler Produktnachweis steht der echte GitHub-Updateweg
von 1.0.8383 auf einen höheren korrigierten Build aus; die Probe auf einem
getrennten Zielrechner folgt danach. Bei Fehlern werden Programm und Daten
soweit sicher möglich zurückgerollt,
andernfalls bleibt NETGRID klar diagnostiziert gestoppt. Alle Windows-
Oberflächen verwenden eine gemeinsame vollständige Sprachquelle für Deutsch,
Englisch und Französisch sowie das NETGRID-Icon. Die 3×3-Setup-Renderprüfung
deckt alle Sprachen bei 100, 125 und 150 Prozent ab. Der Launcher erzeugt auf
Nutzeraktion ein lokales, redigiertes Diagnose-ZIP ohne Datenbanken, Spiele,
Credentials, Tokens oder private Kartenbilder. Die installerunabhängigen
Produktvoraussetzungen sind umgesetzt: Releasebuilds tragen `V1.0` plus
fortlaufende Git-Buildnummer, die gespeicherte Retention-Policy wird beim
Backend-Start sofort asynchron geprüft, und lokale Installationen können ohne
zweites Accountmodell zwischen einfachem und geschütztem Spielerzugang
wechseln. Der Entwicklungsstart bleibt standardmäßig `invite_only`; der
Windows-Releaseoutput erhält `simple` als Ausgangswert. Das beschlossene Zielbild umfasst einen
klassischen per-machine Installer mit empfohlenem und benutzerdefiniertem
Setupweg, mitgelieferter Node-Laufzeit, bedarfsgestartetem Tray-Launcher,
lokalem oder Private-LAN-Betrieb, getrennten einfachen/geschützten
Spielerprofilen, sicherer Maintenance-Ersteinrichtung, GitHub-Updates nach
Zustimmung, Datensicherung/Rollback sowie vollständigem `de`/`en`/`fr`-
Branding. Führend sind
`docs/architecture/windows/windows-installer-product-contract.md` und der
Paketprozess WIN-I00 bis WIN-I08. GitHub Releases bleibt der einzige Kanal;
der Updater verwendet keinen weiteren Feed, Store oder eigenen Updateserver.

Der persönliche Kartenbildimport besitzt einen persistenten lokalen Store,
lokale und explizite gehärtete HTTPS-Quellen. Der Browser importiert
ZIP- oder Ordnerpakete für Originalset, Proteus, Classic und Chrysalid Matrix. Runtimepfade
bleiben vollständig netzwerkfrei; private Quellen und Paketausgaben sind aus
Git, CI und Hauptinstaller ausgeschlossen. Die lokale Maintenance-Oberfläche
unter `/maintenance/card-images` stellt Bestandsprüfung, Vorlagen, Prüfläufe,
Importe und Paket-Builds über eine verwaltete relative Inbox bereit. Sie ist
Loopback-only; mutierende Jobs verwenden die bestehende authentifizierte
Maintenance-Sitzung mit CSRF-/Origin-Prüfung ohne zweite Passworteingabe.
Führend ist
`docs/architecture/card-images/personal-card-image-import.md`.

Öffentliche Matchlisten innerhalb der privaten Anwendung, accountgebundene persönliche Historie, Live-Zuschauer und terminale Lern-Replays sind umgesetzt. Neue Plattformarbeit wird als aktueller Scope geführt und nach Integration in Status, Architektur, Entscheidung oder Runbook zurückgeführt.

## Designstudio

Studioquellen, installierter Server und dauerhafte Daten sind unter
`studio/` im primären NETGRID-Verzeichnis gebündelt. Die Kartenproduktion
verwendet drei feste Worker-Worktrees und `studio-production` für die gemeinsame Übernahme.
Der Controller speichert geprüfte Stufen auf dessen Branch. Die Übernahme
nach `main` beginnt auf ausdrücklichen Auftrag.

Das lokale Studio ordnet Grunddesign, Umsetzung und Kartenpool nach Set.
Grunddesign und Fachprüfungen können parallel laufen. Nach der Codeannahme
wird der Worker sofort frei. Eine Illustration kann bereits vor der
Codevergabe starten. Das Layout wartet auf beide Ergebnisse und verwendet
eine eigene Arbeitskopie. Der Controller meldet blockierte Warteschlangen
und wiederholt Modellüberlastungen begrenzt.
Die zentrale Produktionspause lässt begonnene Schritte auslaufen und sperrt
weitere Vergaben. Die Fortsetzung bindet wartende Aufgaben an die aktuelle
Modellwahl. Fehler bleiben zur Einzelprüfung stehen. Der Produktionsstatus
zeigt angeforderte und bestätigte Modelle getrennt. Bei der Codevergabe
werden unterschiedliche Seiten und Kartentypen bevorzugt. Gezielte
Typprüfungen verwenden einen lokalen Cache pro Paket und Worktree.
Die Kartenansicht verwendet die aktiven CardSpecs aus dem lokalen `main`.
Die Entwicklungsansicht ergänzt Produktionscommits und offene Entwürfe.
Setprüfungen binden Karten, Quellen und gemeinsame Kennzahlen an die
gewählte Fassung. Die Koordination führt die drei unabhängigen Fachberichte
zusammen. Aktive Umsetzungen sind direkt an der Karte markiert.
Bedienung und Betriebsdiagnose führen
der [Studiovertrag](../set-design/studio-contract.md) und das
[Runbook](../runbooks/set-design-studio.md).

## Aktuelle Arbeit

- Die Sonderprüfung zur Engine-/KI-Generik erfasste am 08.12.2026 alle Karten
  622, 624, 625, 626, 627, 628, 629, 630, 631, 632, 633, 634, 635, 636,
  637, 638, 639, 640, 641, 642, 643, 644, 645, 646, 647, 648, 649, 650,
  651, 652, 653, 654, 655, 656, 657, 658, 659, 660, 661, 662, 663, 664,
  665, 666, 667, 668, 669, 670, 671, 672, 673, 674, 675, 676, 677, 678,
  679, 680, 681, 682, 683, 684, 685, 686, 687, 688, 689, 690, 691, 692,
  693, 694, 695, 696, 697, 698, 699, 700, 701, 702, 703, 704, 705, 706,
  707, 708, 709, 710, 711, 712, 713, 714, 715, 716, 717, 718, 719, 720,
  721, 722, 723, 724, 725, 726, 727, 728, 729, 730, 731, 732, 733, 734,
  1216, 1217, 1218, 1219
  des damaligen Stands: **116 von 116 registrierten Karten**.
  Am 08.12.2026 wurden auf Main-Eingangsstand `4836d6862` die letzten sechs
  IDs 626, 631, 643, 645, 730 und 732 geprüft. Es gab keine weitere Ziehung.
  Die freigegebenen Korrekturen bis `33ea8e572`, einschließlich der vorherigen
  Runde, sind mit `4836d6862` lokal nach Main übernommen; beide Checkouts waren
  danach sauber. Die letzten beiden Befunde sind mit `f939d05e6` generisch
  behoben und nach ausdrücklicher Nutzerfreigabe lokal nach Main übernommen.

  **Ohne neuen funktionalen Befund im geprüften Umfang:** Sicherheitszone
  verwendet die gemeinsamen örtlichen Trashkostenmodifikatoren einschließlich
  Selbst-Ausnahme, kumulativer Quellen und sofortiger Neuberechnung. Defense
  quotiert den tatsächlichen Empfängernutzen und Rezpreis; Access übernimmt
  denselben Engine-Preis. Fechter bleibt eine parametrische Killer-Definition
  im gemeinsamen Breaker-, Pump- und Begegnungsbudgetpfad. Spurenverwischung
  führt genaue aktuelle Tagmengen einschließlich null durch die gemeinsame
  Entfernung und Defense-Fortsetzung. Nachtapotheke verwendet den gewöhnlichen
  bezahlten Ziehowner sowie die generische Erstschadensbelohnung; Development
  bindet Annahme/Verzicht, Kopien, leeren Stack und bezahlbare Ziehsteuer.

  **Korrigiert – Mungo (645):** Der Run-Owner vergleicht aktuelle native
  Zahlungs- und Verzichtsfolgen einschließlich aller gegnerischen Programmziele,
  neuem Rig, Restpfad und Zugriffspreis. Die Zahlung verwendet das gemeinsame
  vollständige Begegnungskostenmodell; der pauschale Schutzbonus entfällt.
  Mit 5 Credits verzichtet die KI auf Schutz und gewinnt nach tatsächlichem
  Corp-Programmtrash die bekannte Agenda mit Zusatzpreis 5. Mit 7 Credits
  bezahlt sie den Schutz, gewinnt ebenfalls und behält das Programm. Beide
  kontrollierten nativen Encounter-Fortsetzungen reproduzieren ihren Replayhash.

  **Korrigiert – Bezahlter Stresstest (730):** Aktuelle Engine-Quotes teilen
  Ausführung, Quellkosten, Prävention, Verbrauch und tatsächliche Auszahlung.
  Jeder Ressourcenbefund wird gegen alle möglichen Schadensabwürfe geprüft.
  Funding bewertet die eigenen Antwortvarianten am vollständigen Zielpfad und
  behält die gewählte Folge im bestehenden Economy-Executor. Zusätzlich ist
  die vorzeitige Verwerfung bekannter, nur unterfinanzierter Remote-Agenden
  behoben: Erst der vollständig finanzierte und erneut quotierte Pfad eröffnet
  den Parent. Die gemeinsame Zugrestsuche behält außerdem den vom Fachmodul
  materialisierten Kandidaten; ein Rohkandidaten-Lookup darf dessen konkrete
  Ergebnisbindung nicht verlieren. Die KI wählt den Stresstest nun frei und gewinnt den bekannten
  5-Credit-Zugriff ohne Schutz, mit Shield und mit vorher bezahlbarer Prävention.
  Ein tödlicher Kopf bleibt gesperrt; spätere Credits finanzieren keinen
  früheren Schutz. Root, Executor und aktuelle Choice-Bindung bleiben erhalten.

  **Nachweisumfang:** Alle 49 neuen regulären Regressionen bestehen:
  native Gewinner- und Gegenfälle, Quellen-/Choice-Bindung, positive
  DTO-Verträge, tatsächliche Präventionspreise und -verbräuche sowie sämtliche
  gegnerischen Programmziele. Der abschließende Engine-/Mungo-Lauf besteht
  mit 24 Fällen, die 9 gerenderten Chronikfälle in DE/EN/FR aus beiden
  Sichten ebenfalls. Shared-, Engine- und KI-Typverträge sowie die aktiven
  Struktur-, Hint-, Paket-, Abstraktions- und Credit-Gain-Gates sind geprüft.
  Die wiederverwendbaren Verträge und Nachweisorte stehen im
  [Runner-Vertrag](../architecture/ai/runner-plan-contracts.md#programm-schutz-und-eigen-schaden-als-finanzierung).

  Die freigegebene Main-Übernahme von `d87ac065a` und `f939d05e6` erhält auch
  die neueren Main-Änderungen bis `7e48d5fde`. Drei Importkonflikte wurden durch
  Erhalt beider Erweiterungen gelöst. Alle 57 gezielten Integrationsregressionen
  für Karten, DTO-Wiederverwendung und aktuelle Fortsetzungen bestehen ebenso
  wie Shared-/Engine-/KI-Typechecks und die aktiven Struktur-, Hint-, Paket-,
  Abstraktions- und Credit-Gain-Gates. Keine weitere Kartenstichprobe.
  Die generischen bereits korrigierten Empfangs-/Trace-/Fundingverträge führen
  der [Runner-Vertrag](../architecture/ai/runner-plan-contracts.md) und der
  [Corp-Vertrag](../architecture/ai/corp-plan-contracts.md).
  Die vorherige Korrekturrunde 644/691/652/701/709 verwendet ebenfalls
  deklarative CardSpecs und gemeinsame Engine-Owner.
  Maultiers optionale Subroutine bewertet jetzt die tatsächliche sofortige
  Verschleißfolge über den vorhandenen Begegnungsquote und Defense-Owner.
  Ein offenes Programm allein rechtfertigt keinen Verlust eines aktuellen
  Runstopps; verdeckte oder unvollständige Folgen bleiben unbekannt.
  Stellwerk und Kreuzkupplung teilen vollständig neu abgeleitete Brettquotes
  für Installation aus HQ, Rez und tatsächliches Runbeginnfenster. Der gemeinsame
  Defense-Vergleich berücksichtigt aktive Schutzwirkung, Spender, Positionsfolgen,
  Kosten und den Zeitpunkt einer drohenden Niederlage. Eine zusätzliche äußere
  Schicht kann den alten Positionsbonus entfernen; der native Gegenfall reicht
  bis zum tatsächlichen Zugriff. Der alternative Aufruf aus einer HQ-Auswahl
  verwendet dieselbe Bewertung. Grenzen und Tests führt der
  [Corp-Vertrag](../architecture/ai/corp-plan-contracts.md).
  Phantomsenders korrekt formatiertes Ergebnis wurde vom Chronikfilter
  unterdrückt. Die gemeinsame Ergebnisfamilie bleibt jetzt sichtbar und nennt
  bezahlten Selbsttrash sowie die gebundene Tracequelle in DE/EN/FR, aus beiden
  Sichten und in beiden Modi. Führend ist der
  [Präsentationsvertrag](../architecture/localization/engine-presentation-boundaries.md).
  Für Panorama 2.0 ergibt sich kein neuer funktionaler Befund. Seine freie
  Mehrfachzugriffsentscheidung, Wartung und bezahlte Runfortsetzung sind nativ
  abgesichert. Auch Phantomsenders defensive Installation wird ohne reduzierte
  Konkurrenzaktionen geprüft; die bekannte begrenzte Tracebewertung bleibt im
  [Runner-Vertrag](../architecture/ai/runner-plan-contracts.md) ausdrücklich benannt.
  Zwölf vorhandene Kartenprüfdateien liegen jetzt in regulären Engine-, KI-
  beziehungsweise `tests/specs`-Pfaden. Gemeinsame Fixtures bleiben erhalten.
  Die veraltete Unique-Erwartung prüft die bezahlte zweite Installation und
  beide echten Bereinigungswege. Keine Karten-ID steuert neue Produktivlogik.
  Die Korrekturrunde 648/726 ist unter `1b1f4e644`, die freigegebene vorige
  Runde 651/733/1216/677/692 unter `272524ce8` nach Main übernommen.
  Auch die anschließenden Korrekturen sind seit `4836d6862` integriert.
  Die thematische Korrekturprüfung besteht mit 192 KI-, 90 Engine-, 69 UI-
  und sechs CardSpec-Fällen. Engine-Typecheck,
  Struktur, Erreichbarkeit, Kartenabstraktion, Paketgrenzen, Testentdeckung,
  Hintreproduzierbarkeit und Hintmetadaten bestehen. Eigene temporäre
  Auswahl-/Spezifikationsexporte sind nach Metadatenabgleich entfernt.
  Die Korrekturen für 724/725 ergänzen die typisierten funktionalen Hints und
  die bestehenden Punish-, Defense-, Funding- und Run-Owner. Die Engine quotiert
  Erstempfangsschaden vor Zufallsabwürfen und den tatsächlichen Verbrauch der
  aktuellen Runzahlung. Native Regressionen sichern den gewählten Corp-Sieg,
  Runner-Selbsttag-Sicherheit, vorbereitete Mautkosten und verschachtelte
  Zahlungsunterstützung mit mehreren Quellen und anschließender erneuter Maut.
  Die aktuellen Grenzen führen der
  [Corp-Vertrag](../architecture/ai/corp-plan-contracts.md#schaden-beim-ersten-tatsächlichen-tag-erhalt)
  und der
  [Runner-Vertrag](../architecture/ai/runner-plan-contracts.md#örtliche-tagzahlung-und-erster-tag-erhalt).
  Die vier veralteten Testannahmen sind bereinigt: 625 prüft den wirklichen
  Development-Installationskopf, Zahlung, Einzigartigkeit und Einkommen erst am
  nächsten Runner-Zugbeginn; Positions-ICE-Tests rezzen die automatisch gerezzte
  Region nicht erneut. Die betroffenen nativen Kartenfälle liegen jetzt unter
  `packages/ai/src/runtime/` und `packages/engine/src/index-tests/mechanics/`,
  der Positionskartenvertrag unter `tests/specs/`. Sie werden damit regulär
  entdeckt. Gemeinsame Root-Fixtures bleiben für Web- und Pakettests erhalten.
  Kavitation kostet fünf Credits bei der Installation. Die kostenlose
  Aktivierung nach vollständigem Bruch nutzt die gemeinsame Kostenprüfung.
  Die KI berücksichtigt Restpfad und Installationsvorbereitung. Der nächste
  Großauftrag teilt die Engine-Ertragsableitung mit dem vorgelagerten
  Score-/Defense-Horizont. Wir kennen deine Freunde übernimmt die deklarierten
  Zielmengen im bestehenden Punish-Owner bis zur exakt gebundenen Choice.
  Börse am Südring zeigt keinen neuen Befund; die bestehende begrenzte
  Amortisationsbewertung bleibt maßgeblich.
  Die Befunde zu Dr. Keens Diagnose und Nur eine Kleinigkeit sind behoben:
  Zielgebundene Engine-Stärkefakten erreichen Runner-Pfad und Corp-Schutz,
  Begegnungsgrenzen entfernen bedingte Beiträge, und Geld-/Ziehfolgen teilen
  eine geordnete Ressourcenquote für Event und aktivierte Fähigkeit.
  Unterbrochene Runner-Effektfolgen setzen nach Drawchoices genau einmal fort.
  Der Brechstangen-Negativtest verwendet einen echten ICE-Wechsel.
  Mechanik, Grenzen und native Nachweise führt der
  [Runner-Planvertrag](../architecture/ai/runner-plan-contracts.md#zielgebundene-begegnungsstärke-und-geordnete-ziehsteuer).
  Kalibrierstation 672, Helix R-4 671, Wir nennen das Effizienz 638,
  Nur noch eine Datei 682 und Einmal einschalten, bitte 649 verwenden
  deklarative CardSpecs
  und gemeinsame Engine-Owner. Die funktionale HQ-Installation der
  Kalibrierstation reicht jetzt über echte Installation, Rez und Sortenwahl
  bis zur finanzierten ICE-Zahlung. Helix vergleicht den gequoteten Schutzverlust
  aller betroffenen Forts vor technischen Gleichständen. Die öffentliche
  Chronik nennt Derez, Quellenabschaltung und tatsächliche Preise auch nach
  einer Vorratswahl; private Gegenmodelle bleiben entfernt. Mechanik und
  Grenzen führt der
  [Corp-Planvertrag](../architecture/ai/corp-plan-contracts.md#funktionale-installation-für-sortengebundene-rezrabatte).
  Der Test für Karte 652 berücksichtigt ihren regulären automatischen
  Region-Rez und verfolgt die anschließende native Defense-Bewegung.
  Bei den übrigen drei Karten ergibt sich kein neuer funktionaler Befund.
  Der gemeinsame Quote-Vertragsfehler für Argus und Sanduhr ist korrigiert:
  Direkte Zahlung und
  Modus-Folgequotes teilen einen typvollständigen positiven Quellenvalidator.
  `availability` bleibt erhalten und wird gegen CardSpec, aktuelle Zone und
  Quellenzustand gebunden. Die regulären AI-Paketregressionen sichern beide ICE
  mit automatischen gewerteten und freiwilligen installierten Vorräten,
  Restbeträgen, Erschöpfung, ungültigen Quellenbindungen sowie der nativen
  Argus–Trace–Iris-Fortsetzung ab. Den aktuellen
  [Vorratsbindungsvertrag](../architecture/ai/corp-plan-contracts.md#vorratsbindung-in-modus-folgequotes)
  führen Produzenten, Consumer und Nachweise. Gemeinsame Typänderungen müssen
  auch verschachtelte DTO-Leser und native Mechanikkombinationen abdecken.
  Erstumsetzung und bestehende technische Abnahme verlangen weiterhin
  unterscheidende fachliche Gegenfälle zusätzlich zu Legalität und Planbindung; neue
  KI-Verhaltenstests liegen im regulären AI-Pakettestpfad.
  Die beiden fachlichen KI-Befunde der vorausgegangenen Fünferprüfung sind
  generisch korrigiert: Die
  [wertungsbedingte ICE-Auswahl](../architecture/ai/corp-plan-contracts.md#schutzbewertung-wertungsbedingter-ice-nachinstallation)
  verwendet dieselben Ganzfort-/Rez-Projektionen und Schutzbewertungen wie
  normale Installationen, einschließlich öffentlicher Breaker, vollständiger
  Preise und expliziter Trennung von finanziertem Schutz und Aufbau. Auch
  Bauplan nach Maß nutzt diesen Anschluss. Der
  [lokale Purge mit Draw](../architecture/ai/corp-plan-contracts.md#nachherhorizont-bei-lokalem-purge-mit-draw)
  erhält Engine-quotierte Pflichtdraws nach der Markerentfernung. Virus-Owner,
  gemeinsame Drawzulassung und Fristpriorität verwenden dieselben Nachherfakten;
  eine günstigere aktuelle Rettung verliert ihre Priorität nicht an einen
  teureren globalen Purge. Reguläre AI-Paketregressionen sichern vertauschte IDs,
  Finanzierungsgrenzen, DTO-/Optionsbindung, lokale Orte, konkurrierende Purges,
  native Ausführung und die tatsächliche nächste Pflichtziehung. Die bisherigen
  Draw-Fixtures erzeugen aktuelle native Zustände ohne historische Replay-Reparatur.
  Umsetzungsregeln verlangen ausdrücklich dieselbe fachliche Bewertung für
  alternative Aufrufarten und durchgängige Nachherfakten bei Effektfolgen.
  Bei Bastion und der inzwischen abgelösten Operation „Danke für Ihren Besuch“
  ergab die damalige Prüfung keinen neuen Befund. Kestrel verwendet denselben Austauschowner wie
  Modulwechsel; die dokumentierten Grenzen seiner strategischen Projektion
  bleiben ausdrücklich bestehen.
  Die vorausgegangene zufällige Fünferprüfung vom 06.12.2026 umfasst Bauhof Sieben 707,
  Störenfried 687, Der Vorstand sagt Ja 639, Charon 636 und Das lag hier noch 719.
  Die Auswahl stammt aus 49 zuvor ungeprüften Karten bei 104 registrierten
  Wartungsfenster-Karten (Seed `17309422367325446571`, Xorshift64\* mit
  Rejection Sampling und Fisher-Yates). Die CardSpecs und die Engine nutzen
  gemeinsame Mechanik-, Installations-, Zahlungs- und Drawpfade. Die vier
  fachlichen KI-Befunde und die Gruppenparameter-Lücke sind generisch behoben:
  Bauhof Sieben nutzt gemeinsame Engine-Grenzen für Ziehersatz, Handkapazität
  und folgende Pflichtdraws sowie die bestehende Defense-Fortbewertung.
  Den Vertrag und seine Grenzen führt der
  [Corp-Planvertrag](../architecture/ai/corp-plan-contracts.md#ziehhorizont-und-fortnutzen-gebündelter-hq-upgradeinstallationen).
  Störenfried teilt die kanonische Passageprüfung zwischen Engine und KI;
  seine persistente Pool-Rezregel akzeptiert unabhängig validierte Gruppen-
  und Preisparameter. Der
  [Runner-Planvertrag](../architecture/ai/runner-plan-contracts.md#passagebedingung-installierter-runerträge)
  führt auch die nativ korrigierte Actor-Rückgabe nach Virus-Purge-Erhaltung.
  Bei Das lag hier noch erreichen echte Installationsquotes und konkreter
  Coverage-Bedarf den gemeinsamen abschließenden Fit. Der passende Wallbreaker
  wird trotz günstigerem Decoder gewählt und erreicht den echten Zugriff.
  Den [Bewertungsanschluss](../architecture/ai/runner-plan-contracts.md#bewertungsintegration-freiwilliger-handinstallationen)
  führt derselbe Vertrag. Der Vorstand sagt Ja und Charon zeigen keinen neuen
  funktionalen Befund. Veraltete Namens- und Phasen-Fixtures sind ersetzt;
  die Ziehersatz-Chronik erhält ihre lokalisierbare Quellen-ID. Umsetzungsregeln
  verlangen wirksame Bedarfswerte, echte Choice- statt erfundener Actionbindung
  und native Fortsetzungen mit konkurrierenden Angeboten.
  Die gezielten Regressionen decken auch den eigenen Ziehersatz der nächsten
  Pflichtziehung, bezahlbaren Installationsverzicht und Nullziehungen ab.
  Das breite KI-Gate ist im Arbeitsstand nicht grün. Ein Vergleich von 22
  ausgewählten Testdateien mit dem unveränderten Ausgangsstand reproduziert
  127 Fehler in älteren Fixtures, Semantik- und Quoteverträgen; dieser Vergleich
  erklärt nicht pauschal sämtliche Fehler des breiten Laufs.
  Die vorausgegangene zufällige Fünferprüfung vom 06.12.2026 umfasst Notfallwagen 676,
  Nachschub für die Nachtschicht 628, Du warst nie hier 678, Nachtschwalbe 660
  und Auf Abruf 656. Die Auswahl stammt aus 46 zuvor ungeprüften Karten bei
  106 registrierten Wartungsfenster-Karten (Seed `583581879780859079`,
  Xorshift64\* mit Rejection Sampling und Fisher-Yates). Alle fünf verwenden
  deklarative CardSpecs und gemeinsame Engine-Mechaniken. Bei Nachtschwalbe
  und Auf Abruf ergibt sich in den geprüften Breaker-/Wartungs- beziehungsweise
  Wertungs-/Rez-Zahlungspfaden kein neuer funktionaler Befund.
  Die Korrekturen für Notfallwagen und Du warst nie hier erweitern denselben
  Run-Owner um vollständige aktuelle Quellenquotes, Verzicht, verbleibende
  Credits und bekannte Ziehsteuerfolgen. Normale Quellen konkurrieren über
  dieselben Fakten. Die aktuelle Preisableitung und der Payloadtransfer
  übernehmen ausschließlich die gebundene Option. Den Vertrag und seine
  Grenzen führt der
  [Runner-Planvertrag](../architecture/ai/runner-plan-contracts.md#bewertung-von-verzicht-und-verhinderungsfolgen).
  Nachschub für die Nachtschicht verwendet die gemeinsame Engine-Zonenquote
  für normalen Brutto-/Nettoverbrauch und den nächsten Pflicht-Bruttobedarf.
  Semantik, Projektion, Zulassung und Hand-Arbitration erhalten dieselben
  Fakten. Den Anschluss und die nativen Grenzfälle führt der
  [Corp-Planvertrag](../architecture/ai/corp-plan-contracts.md#gemeinsamer-ziehhorizont-normaler-nachschuboperationen).
  Regulär entdeckte AI-Paketregressionen prüfen die fachlich verschiedene
  Zahlung und den bezahlbaren Verzicht, andere deklarative Aufrufer,
  DTO-/Optionsbindung, Sichtbarkeit sowie native Fortsetzungen mit
  Replay/StateHash. Die Umsetzungsregeln verlangen diese Vergleiche bereits
  bei der Erstumsetzung, einschließlich einfacher Operationsaufrufer.
  Die gerenderte Chronik nennt tatsächliche Preise, Quellenabschaltung,
  Verzicht und nach Steuerunterbrechung abgeschlossene Ziehmengen aus den
  gemeinsamen öffentlichen Ergebnisrecords in DE/EN/FR und beiden Sichten.
  Die damalige zufällige Fünferprüfung vom 06.12.2026 umfasste Lastregler 624,
  Keil 630, Rechenzeit zu vermieten 706, Atlas 699 und Falsch zugestellt 693.
  Die Auswahl stammt aus 42 zuvor ungeprüften Karten bei 107 registrierten
  Wartungsfenster-Karten (Seed `1962496362832987771`, Xorshift64\* mit
  Rejection Sampling und Fisher-Yates über die nach Karten-ID sortierte Menge).
  Alle fünf verwenden deklarative CardSpecs und gemeinsame Engine-Mechaniken.
  Lastregler teilt Encounter-Stärke, verzögerten Verschleiß und gequotierte
  lokale Reparatur mit dem vorhandenen Defense-Owner. Keil nutzt die normale
  Breaker-/Pump- und Coverage-Planung; nativ bezahlt er bei fünf Credits
  zweimal den Stärkeschub und einmal den Bruch bis zum Zugriff. Bei vier
  Credits verschwendet er keinen Pump auf die unbezahlbare Gesamtfolge.
  Der damalige Test von Falsch zugestellt verwendete die frühere
  Installationsbedingung. Heute zählt der aktuelle Rezstatus.
  In diesen geprüften Pfaden ergibt sich kein neuer funktionaler Befund.
  Die Korrekturen für Atlas und Rechenzeit zu vermieten sind im Prüf-Worktree
  umgesetzt. Atlas teilt Engine-Übergang, Ganzbrettprojektion und positiven
  Validator mit dem vorhandenen Zustandskostenpfad. Defense vergleicht die
  verlorene Quellensperre, bekannte Zugriffschance und den ganzen Pfadpreis
  vor und nach Zahlung. Unbekannte veränderte Pfade bleiben ausdrücklich offen.
  Bedingtes Zugbeginn-Einkommen erhält ein gemeinsames mechanisches Profil,
  vollständige generierte Semantikeffekte und den funktionalen Economy-Aufbau
  ab HQ. Aktuelle historische Eligibility und künftige Amortisation bleiben
  unabhängig; spätere Zahlungen finanzieren keinen heutigen Rez.
  Den [Schutzvergleich](../architecture/ai/corp-plan-contracts.md#schutzvergleich-bei-runbeginn-stärkeübertragung)
  und den [Einkommensaufbau](../architecture/ai/corp-plan-contracts.md#aufbaupfad-für-bedingtes-zugbeginn-einkommen)
  führt der Corp-Planvertrag einschließlich Grenzen und nativer Regressionen.
  Die Cycles-for-Lease-Trash-Fixture verwendet den tatsächlichen Leave-Owner;
  ihre kontinuierliche Installationsbindung endet damit korrekt.
  Die Umsetzungsregeln verlangen unterschiedliche Rigs bei gleicher
  Empfängerzahl sowie echte Aufbau- und Zahlungsfolgen statt bloßer
  Aktivierungs-/Reihenfolgetests. Der Abschluss besteht 227 gezielte Tests
  in 16 Dateien einschließlich nativer Gegenpfade, gemeinsamer Schutz-/
  Payback-Bewertung und gerenderter Chronik. Die Typchecks für AI, Engine,
  Cards und Shared sowie Hintartefakt-, Metadaten-, Struktur-, Reachability-
  und Karten-ID-Prüfungen sind grün. Ein zusätzlicher thematischer Lauf
  trifft unabhängig davon die veraltete Trace-Bestandsassertion in
  `card-spec-ai-hint-generic-typed-translators.test.ts`: 26 erwartet,
  28 vorhanden. Ihre mechanischen CardSpec-Eingaben sind gegenüber der
  Prüfbasis unverändert; ein vollständig grüner AI-Gesamtlauf ist damit
  nicht belegt. Die ausdrückliche Integrationsfreigabe liegt vor.
  Der Abgleich übernimmt nur das eigene Delta oberhalb des Snapshots
  `18988ef3e`; die inzwischen gebündelte Vorarbeit bleibt eigenständig.
  Der aktualisierte Integrationsstand besteht 54 gemeinsame native
  Regressionen sowie die Engine-/AI-Struktur- und Paketgrenzprüfungen.
  Shared-, Cards- und Engine-Typecheck bestehen. Die im anschließenden
  AI-Typecheck erkannten drei Typfehler der Score-Kampagnen-Replayfixture
  sind im aktuellen Korrekturworktree durch den vollständigen Eingabetyp und
  geprüfte Kampagnenzugriffe behoben; ihre nativen Replayfälle bestehen.
  Die freigegebenen Atlas-/Rechenzeit-Korrekturen und die getrennten Pakete
  zur Verhinderungs-/Ziehlogik sowie zur lokalen Bereinigung sind nach `main`
  integriert (`f4433bd3f`). Die neue Stichprobe wird im separaten Branch
  `codex/card-generics-audit-round16-20261206` geprüft.
  Die am 06.12.2026 gezogene und am 07.12.2026 abgeschlossene Fünferprüfung
  umfasst Nachbild 662,
  Vesper H-4 641, Versiegelte Lieferung 723, Modulwechsel 653 und Wieder am
  Netz 694. Die Ziehung verwendet die nach ID sortierten 37 verbleibenden
  Karten bei 107 registrierten Setkarten, Seed `15593564760383864971`,
  Xorshift64\* mit Rejection Sampling und Fisher-Yates. Die früheren 70 IDs
  waren ausgeschlossen; es wurde nicht nach fachlichem Ergebnis nachgezogen.
  Alle fünf verwenden deklarative CardSpecs und gemeinsame Engine-Owner.
  Nachbild teilt Quellenentfernung und die exakt gebundene offene Heap-Suche
  mit der bestehenden Coverage-/Development-Planung. Kontrollen mit freier
  und voller MU erreichen nach tatsächlicher Quellenentfernung die normale
  Breakerinstallation und den Zugriff samt Agenda-Stehlen. Vesper H-4 erhält
  seine vier zusätzlichen Handplätze genau einmal über den allgemeinen
  Modifier und wird nativ als Defense-Unterstützung installiert. Modulwechsel
  teilt Austausch, normale Installationskosten und die Coverage-Planbindung
  mit Kestrel; seine dokumentierten strategischen Projektionsgrenzen bleiben
  ausdrücklich bestehen. In diesen geprüften Pfaden ergibt sich kein neuer
  funktionaler Befund.
  Die Korrekturen bleiben im Worktree
  `codex/card-generics-audit-round16-20261206` bis zur Integrationsfreigabe.
  Die damalige Prüfung der Ziehbelohnung von Wieder am Netz ist überholt.
  Heute bietet die Karte nach der ersten normalen Wartung im eigenen Zug
  über alle Kopien einmal einen optionalen Run ohne zusätzliche Aktion an.
  Der [Wartungsvertrag](../architecture/card-rules/maintenance-state.md#erster-normaler-wartungsabschluss)
  führt die Reihenfolge mit Fremdwartung. Versiegelte Lieferung trennt Zugriff und
  aktuelle Ziehaktivierung nach ihrer kanonischen Fähigkeit. Der bestehende
  Handowner nutzt dafür den gemeinsamen Zieh-/Zonenproduzenten nach echten
  Quellenkosten, einschließlich Ersatz und nächster Pflichtbruttoreserve.
  Den [Aufrufvertrag](../architecture/ai/corp-plan-contracts.md#aufrufzuordnung-gemischter-zugriffs--und-ziehfähigkeiten)
  führt der Corp-Planvertrag. Reine Ziehaufrufer mit anderen Mengen und Preisen
  verwenden denselben Pfad. Die veröffentlichte Zugriffsquelle bleibt über
  das Präventionsfenster bis zum tatsächlichen Ergebnis gebunden; Quelle und
  bezahlte Credits erscheinen auch im einfachen Chronikmodus in DE/EN/FR
  aus beiden Sichten. Den
  [Quellenvertrag](../architecture/localization/engine-presentation-boundaries.md#quellenbindung-bei-zugriffsschaden-und-verhinderung)
  führt der gemeinsame Präsentationsvertrag. Die Presentation-Regressionen
  für Lieferung und Kestrel verwenden den vorhandenen zugänglichen
  Creditsymbol-Adapter. Die Score-Kampagnen-Replayfixture verwendet den
  tatsächlichen Eingabetyp und prüft optionale Kampagnen vor Zugriff.
  Neue native Regressionen laufen regulär im AI-Paket und verfolgen Setup,
  Wartung, Quellenentsorgung, Draw und Choice bis zu Replay/StateHash;
  fokussierte Engine- und UI-Prüfungen sichern die gemeinsamen Grenzen.
  Die Erstumsetzungsregeln in AI-/Engine-AGENTS, Primitivvertrag und
  Implementierungsskill wurden entsprechend präzisiert. Die fokussierte
  Abschlussprüfung besteht 154 AI-, 90 Engine- und zwölf Webfälle sowie
  Shared-, Engine- und AI-Typecheck. Struktur, Paketgrenzen, generische
  Karten-ID-Regeln, Source-Reachability und reguläre Testentdeckung bestehen.
  Diese Prüfungen sind keine vollständigen Partien und belegen keine
  allgemeine Spielstärke.

- [GitHub-Fehlermeldungen aus NETGRID](../architecture/live-match/github-bug-reporting-plan.md)
  mit manueller Freigabe im Spiel, optionaler GitHub App für Servermeldungen
  und Schutz vor mehrfacher Veröffentlichung. Der lokale ZIP-Export bleibt ein Vorschlag.
- `docs/activities/inbox/`: offene kleine Findings und Nacharbeiten.
- `docs/activities/in-progress/`: aktuell beanspruchte Pakete.
- `docs/activities/done/`: nur kurzlebiger Abschluss-Slot; abgeschlossene Einzelpakete werden nach Rückführung des Ergebnisses entfernt.
- Die CardSpec-Umstellung ist technisch abgeschlossen; aktuelle Karten-/KI-Arbeit baut auf diesem Vertrag auf.
- Die Dokumentationsbereinigung folgt dem Current-State-Prinzip und entfernt historische Prozess-, Review- und Release-Evidence ohne aktuellen Vertrags- oder Gate-Nutzen.

## Zentrale Gates

Je nach Änderungsscope sind insbesondere relevant:

- Engine-Typecheck und paketnahe Engine-Tests;
- `corepack pnpm check:engine-source-structure`;
- `corepack pnpm check:engine-source-structure:selftest` bei Strukturguard-Arbeit;
- `corepack pnpm check:ai` und die einschlägigen AI-Struktur-/Hint-Gates bei KI-Änderungen;
- Releasegrenzen über `check:release-boundary`,
  `build:windows-release-output` und den isolierten
  `smoke:windows-release-output` bei Änderungen am Produktoutput;
- Replay-, StateHash-, Hidden-Info- und deterministische Zufallstests bei betroffenen Enginepfaden;
- `git diff --check` vor Abschluss eines Änderungsschnitts.

Vollständige Testshards werden nach Wirkung und vereinbartem Integrationscheckpoint eingesetzt; kleine Diagnosefixes beginnen mit dem engsten reproduzierenden Test.

Die eingegrenzte Integrationsprüfung bestätigt die Typprüfungen aller
Workspace-Pakete, E2E und Studio sowie Engine-/Karten-/KI-Struktur,
Paketgrenzen, Hint- und Registergenerierung, Lokalisierung, Testdiscovery und
Produktgrenzen. Zehn Bildfamilien binden 689 Karten; alle aktiven Bilddateien
sind versioniert. Die 76 ausgewählten Aktivierungs-/Renderprüfungen bestehen.
Die ausgewählten 381 Engine- und 348 KI-Paketfälle, die Web-/Chronikfälle
einschließlich der 32 aktualisierten Sprachprüfungen und alle 215 ausgewählten
Studiofälle bestehen. Der Studio-Firefoxfall besteht auch einzeln mit seinem
unveränderten Zeitlimit. Parametervarianten binden Planung, native Capability
und bezahlte Fortsetzung an dieselbe Testfassung; die zusätzlichen
Ziehsteuer-/Begegnungsfälle werden regulär im KI-Paket entdeckt.

Der Corrosion-Test prüft den realen Rabatt von Rig Doctor in zwei Stellungen.
Bei offenen Zentralservern beginnt der Runner einen Druck-Run. Bei einem
bekannten Wall-ICE vor HQ installiert der Coverage-Plan Corrosion für zwei
Credits. Beide Entscheidungen verwenden das vollständige legale Angebot und
werden bis zur Ausführung und zum Replay geprüft.

Der vollständige Lauf von `test:root` am 7. Dezember 2026 umfasst 196
Dateien und 1.669 Fälle. 1.657 bestehen. Die 12 Fehler in zehn Dateien
treten mit denselben Diagnosen bereits auf dem Ausgangsstand `76d891699`
auf. Dazu zählen die erwartete Setliste in `tests/specs/phase1-artifacts.test.ts`,
die Formatfixture in `tests/maintenance-window/catalog.native.test.ts` und
Kartenfälle zu Unique, Reparatur und Zahlung. Die beiden Fälle zur
Rig-Vorschau nach Programmentfernung bestehen im vollständigen Lauf.

Zwei weitere Gegenproben auf `main` (`d197031d3`) zeigen denselben offenen
Stand im Engine-Paket. Die 14 Fälle in
`post-install-rez-composition-background-variants.test.ts` stoppen gemeinsam
am erwarteten Fixture-Hash. `check:icebreaker-run-semantics` zählt 65 aktive
Icebreaker bei einem Sollbestand von 60. Der native Test der strukturierten
Break-Fähigkeiten für alle aktiven Icebreaker besteht.

Die breiten Gates sind nicht vollständig grün. Die Gegenprobe der 28 im
Kartenabschluss fehlgeschlagenen Engine-Dateien gegen `main` (`830f5f700`)
bestätigt 84 vorbestehende Fehler. Zwei zusätzliche Testbindungen an
Schadens-ID und explizite Link-Zahlung sind korrigiert; ihre 62 Fälle bestehen.
Die Gegenprobe der übrigen roten Web-Dateien bestätigt keine zusätzlichen
Fehler durch die Kartenintegration. Alle 57 Menü-/Chronikfälle der sechzehn
Karten und 149 Kartenfälle bestehen. Die getrennten Karten-/Katalogbefunde
zu Stimmungstext, Set-Auswahl und Regeltext bestehen ebenfalls auf `main`.
Die Engine liefert die an das aktuelle ICE gebundene Icebreaker-Stärke
in beiden Spielersichten. Die Webanzeige liest diese Projektion.
Der [UI-Vertrag](../architecture/ui/ui-structure-guide.md) führt Anzeige und Regression.
Der vor den letzten Korrekturen gestartete breite KI-Diagnoselauf meldete
1.183 Fehler in 352 Dateien. Die Gegenprobe der 15 fachlich angrenzenden roten
Dateien bestätigt dieselben 46 Fehler bereits auf `main` (`830f5f700`).
Die abschließenden 134 gezielten KI-Fälle einschließlich der registrierten
Studiokarten, Verhinderung und Fortsetzungen bestehen; ebenso die vollständige
Typprüfung und der Web-Build. Der breite Lauf ist damit kein grünes Gesamtgate.
Eine frühere Gegenprüfung gegen den unveränderten Eingangsstand bestätigte
1.108 vorbestehende Fehler in 258 KI-Testdateien;
dies ist eine Gegenprobe der roten Dateien, keine neue vollständige
Eingangs-Baseline. Häufige Ursachen sind
unvollständige Testzustände für `corpDevelopment`, `runnerTurnRunHistory` sowie
`corpTurnFlags.installedIceThisTurn` und `installedIceLastTurn`. Daneben bestehen
abweichende Registry-/Resolver-Erwartungen und weitere ältere Verhaltensfälle.
Diese Zahlen beschreiben historische Diagnoseeingänge. Die bekannten
Restbereiche sind anschließend gezielt ursachenbezogen bearbeitet worden;
sie liefern keinen aktuellen Fehlerzähler der vollständigen Suite.
Neue Quote-Verträge werden in betroffenen gespeicherten Testmodellen mit
Engine-abgeleiteten Fakten nachgeführt; fehlende Quotes erhalten keinen
produktiven Ersatzpfad. Aktuelle Zustandsmodelle deklarieren ihre Turnrecords
und Bedingungen ausdrücklich. Der Kartenstand für Kavitation, Großauftrag
und Wir kennen deine Freunde besteht die gezielten nativen Regressionen,
die Typprüfungen von Shared, Engine und KI sowie die Struktur-/Hint-Gates.

Der bekannte native Fehler in
`runner/run-window/meta-592-sequential-trace-continuation.native.test.ts`
ist durch einen aktuellen kleinen Engine-Aufbau ersetzt. Dem alten
Spielzustand fehlten Runhistorie, ICE-Installationsflags und Corp-Entwicklung;
seine historischen Validierungsclaims und der feste Endhash wurden entfernt.
Die Datei besteht mit 20 Fällen: 17 vorhandenen Ursprungskontrollen und drei
nativen Varianten mit jeweils zwei deterministischen Durchläufen. Zwei
Pocket-Traces behalten den tatsächlichen residenten Run-Parent; Chiba finanziert
die zweite Originalzahlung nur bei Bedarf. Eigenes ausreichendes Guthaben
erhält die Quelle. Seed und unbeteiligtes HQ-ICE variieren zusätzlich.
Die niedrigere Liquidität nach dem echten KI-Runstart ist eine ausdrückliche
Kontrollannahme; die Replay-Fortsetzung beginnt an diesem aktuellen Fenster.
Ein erzwungenes Engine-Fenster darf einen eigenen Ausführungsursprung haben,
ohne den residenten Parent zu ersetzen. Produktives KI-Verhalten wurde dafür
nicht geändert. Ausgeführt wurde ausschließlich die betroffene Testdatei.
Die anschließende Meta592-Suchgruppe behebt drei bestätigte Fehler in den
beiden nativen Tests für Suchquelle und gebundene Handreserve. Ein aktuelles
kontrolliertes Zustandsmodell ersetzt drei alte Engine-/KI-Snapshots;
Brett, verdeckte Zonen und öffentlicher Kontext des Reservefalls bleiben
erhalten. Die fehlenden Zugrecords sind ausdrückliche Modellannahmen.
Alle Inputs, Quotes und Checkpoints entstehen frisch. Eine temporäre
Stack-Antwort bindet sich an einen aktuell zugelassenen Remote-Parent und
wählt das vorgebundene Stack-Ziel statt eines ungeeigneten Heap-Programms.
Der native Kopf durchläuft auch sein tatsächliches Zahlungsfenster, bevor
Quellen- und Zielwahl beginnen. Alle 13 beschädigten Bindungen erhalten
denselben aktuellen positiven Kontrollfall. Die leere-Stack-Gegenprobe
isoliert die Handreserve zusätzlich bei gleichem Guthaben, Rig und
Restaktionen. Vier native Varianten mit je zwei Durchläufen prüfen
Wiederaufnahme, Quellenbindung und Replay; die Heap-Folge führt bis zum
Zugriff und Runende. Die 19 Fälle der beiden Dateien bestehen. Produktives
KI-Verhalten wurde dafür nicht geändert; weitere Testdateien liefen nicht.
Die Meta590-Handreservegruppe bereinigt vier bestätigte Fehler in zwei
Dateien. Das Finanzierungsmodell deklariert seine aktuellen Zugrecords;
ein neutraler Broker-Draw trennt den Handgewinn vom zufälligen Ziehen einer
neuen Breakerantwort. Suchkopf, echte Suchauswahl und die getrennte
Draw-/Einkommensreserve werden nativ geprüft. Die Endzugquote wird samt
verbleibendem Basiseinkommen ausgeführt, statt ihren Endbetrag als sofortige
Kartenauszahlung zu behandeln. Die beiden Untertypfälle verwenden aktuelle
kleine Engine-Aufbauten mit echter Zugriffsperspektive. Volle Angebote
belegen die fehlende Handreserve auch nach einer tatsächlich bezahlten
Konfiguration; eine neutrale Ziehaktion stellt die Zulassung her. Die globale
Wahl des bereits gedeckten Runs bleibt von der zugelassenen bezahlten
Alternative getrennt. Nur deren native Ausführung wird nach vollständiger
Zulassung auf ihren Parent fokussiert; nach Zahlung gelten wieder alle
Engine-Angebote. Beide Richtungen laufen mit aktuellem Checkpoint und
Replay bis zum tatsächlichen Runstart. Drei alte Eingabe-/Runtime-Snapshots
sind ersetzt. Die acht Fälle bestehen; produktives KI-Verhalten wurde
dafür nicht geändert.
Der anschließende Meta592-Fall zur künftigen Schadenszahlung ersetzt den
ungültigen nativen Zustand durch einen kleinen aktuellen Engine-Aufbau.
Die elf seitensicheren Unit-Zeugen bleiben erhalten und prüfen vor jeder
Mutation den gültigen positiven Fall. Der aktuelle Run beginnt durch die
KI mit einem echten Remote-Parent. Die auslösende Fatal-Attractor-Routine
ist eine ausdrücklich geskriptete legale Voraussetzung; Liquidität und
Poolbestand am folgenden Fenster sind deklarierte Kontrollbedingungen.
Zwei positive Varianten mit aktuellem Checkpoint sowie ein Fall ohne
zahlbaren Brechpfad laufen je zweimal nativ. Eingeschränkte Credits bezahlen
Banpei vollständig, ohne liquide Credits oder Handkarten zu verlieren;
der Gegenfall beendet den Run sicher. Prefix und kontrollierte Fortsetzung
prüfen jeweils ihren tatsächlichen Replay-Hash. Die Datei besteht mit
14 Fällen. Historische Runtime, Validierungsstempel, Endwerte und die
feste Sieben-Aktionen-Folge wurden entfernt. Produktives KI-Verhalten
wurde dafür nicht geändert.
Der isolierte Runner-Umsetzungsstand besteht die Typprüfungen von Shared,
Engine, KI und Web sowie 68 fokussierte Engine-/KI- und 71 UI-/Chroniktests.
Im aktuellen Hauptcheckout bestehen die 68 Kartenregressionen ebenfalls.
Die Programm-Bildintegration ist vollständig erzeugt und geprüft: 105
Originalillustrationen, 210 DE-/EN-Vollkarten und das reguläre Manifest.
Die vier Runtime-Daten- und vier Programm-Bildtests sowie der
Runtime-Daten-Paketbuild und die Produktgrenzenprüfung bestehen im
Hauptcheckout. Die laufende Weboberfläche liefert wieder HTTP 200 ohne
fehlenden Manifest-Import. Die aktuelle Web-Typprüfung besteht einschließlich
des normalen Entwicklungs-Chronikpfads.

Die regulären Paket- und Root-Tests entdecken die ursprünglichen
Wartungsfenster-Suiten jeweils an einem Ort. KI- und Engine-Suiten mit
eigenem Paketeinstieg liegen direkt dort. Die übrigen Settests laufen
über `test:root`. Suchpfade und Ausschlüsse führt der
[Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md).

Die aktuellen Nachbild-/Ressourcen-Trash-Fälle, der Wiedereinbau in
`tests/maintenance-window/corp-functions/asset.native.test.ts` sowie die nativen ICE-Grenzen
in `corp-functions/ice.native.test.ts` und die Defense-Aufbauten in
`system-housekeeping/defense.native.test.ts` bestehen in der eingegrenzten
Integrationsprüfung. Historische Replay-Sollhashes ersetzen dabei keine
aktuellen nativen Aufbauten.

Die gezielte KI-Testbereinigung aktualisiert sechs kontrollierte
Maintenance-/Rez-Finanzierungsmodelle samt Run-, Installations- und
Entwicklungsrecords. Sie ersetzt historische Gesamthashes und vollständige
Angebotsreihenfolgen durch die relevanten Brett-, Kosten- und Ownerbedingungen.
Die neun betroffenen Consumer bestehen mit 191 Tests; darunter sind
154 Fehlfälle des zuvor ausgewerteten AI-Shard-Laufs. Die letzten 52 Fälle
scheiterten im aktuellen Kontrolllauf an fehlenden Zugrecords. Aktuelle
Angebote, Kosten, Lebenszyklusbedingungen, HQ-Abbau, Quellenbindung und native
Fortsetzungen bleiben geprüft. Quotenbildung darf den aktuellen Ausgangshash
nicht ändern; gespeicherte historische Sollhashes und Angebotsreihenfolgen
ersetzen diese fachlichen Nachweise nicht.
Dies ist kein neuer Gesamtzähler der noch offenen Suite.
Die anschließende Corp-Installations-/Rez-Gruppe beseitigt 37 aktuelle
Fehlfälle in drei Testdateien. Zwei native Aufbauten verwenden wieder den
Engine-Zugbeginn statt einer isoliert überschriebenen Zugnummer. Das
Punktzahlungsmodell deklariert seine aktuellen Zugrecords und erzeugt seine
Inputs und Quotes frisch; historische KI-Pläne, Eingaben, Validierungsclaims
und Sollhashes wurden entfernt. Die Prüfung umfasst die verdeckte
Hintergrundquelle, fehlendes Punkteguthaben, genaue Zahlung eines
Agendapunkts, Ownerbindung und Replay. Mutationsreihen bestätigen vor jeder
Manipulation den gültigen positiven Fall. Die fünf thematischen Consumer
bestehen mit 77 Tests; produktives KI-Verhalten wurde dafür nicht geändert.
Die nächste Gruppe ersetzt drei veraltete reine Eingabe-/Runtime-Snapshots
für terminale Agenda-Horizonte durch drei kontrollierte aktuelle
Engine-Positionen. Alle 25 ursprünglichen Fälle scheiterten an fehlenden
aktuellen Risikoquoten. Die Nachfolger prüfen 30 Fälle einschließlich
aktueller Checkpoint-Wiederaufnahme, eines vorbereiteten längeren Parents,
vollständiger Installation und Advances bis zum Sieg sowie Replay.
Budgetgrenzen erzeugen ihre Quotes nach der tatsächlichen Guthabenänderung;
die Wahl der finanzierten kurzen Route wird getrennt von der Begründung
für die blockierte längere Route geprüft. Der Vergleich bereits
zugelassener unbekannter Schutzrouten bleibt ein deklarierter Unit-Fall;
eine frische native Position mit unbekanntem Schutz erhält dadurch keine
neue Zulassung. Mit den verwandten Score-Consumern bestehen 37 thematische
Prüfungen. Auch dafür wurde kein produktives KI-Verhalten geändert.
Die Vorbereitung-/Schutzgruppe aktualisiert vier weitere kontrollierte
Positionen für Installationsguthaben, punktbezahltes ICE-Staging, globale
ICE-Unterstützung und kostenfreies Brechen. Die 14 aktuellen Fehlfälle
innerhalb von 21 Tests entstehen aus fehlenden Zugrecords und ungültigen
nativen Fortsetzungen. Die Modelle deklarieren die Records einschließlich
des ersten Runner-Zugs ausdrücklich; vollständige KI-Inputs entstehen vor
jeder Entscheidung aus dem aktuellen Zustand. Punkte- und Riggegenfälle
erzeugen ihre abhängigen Quoten neu. Positive Gegenkontrollen und nicht
leere Planungszeilen verhindern beiläufig grüne Ablehnungsprüfungen. Die
21 Tests bestehen; mit der nativen Punktzahlungsgruppe bestehen 48
thematische Prüfungen. Historische Eingaben, Runtime-Pläne, Sollhashes und
Ereignispräfixe wurden durch die aktuellen Modelle ersetzt; produktives
KI-Verhalten wurde dafür nicht geändert.
Die D153-Runner-Gruppe aktualisiert zwölf kontrollierte aktuelle Positionen
mit ausdrücklich gebundenen Zugrecords und erhaltenem öffentlichen
Zugriffskontext. Die 18 ursprünglichen Fehlfälle sind beseitigt. HQ wird nach
beobachteten Handänderungen neu bewertet; gesättigte Wiederholungen und die
weiterhin fehlende R&D-Sentry-Antwort bleiben eigene Gegenkontrollen.
Die bis zum Zugriff ausgeführte Bank-Fortsetzung deckt zusätzlich einen
echten Run-Window-Fehlerkomplex auf: Freiwillige Schadensabwehr verliert die
vollständige Pflichtzahlung aus dem Blick, und ein unnötiger Vollbruch
zahlbarer ETR-Routinen kann einen bezahlbaren Restpfad sperren. Der bestehende
Owner erhält aktuelle Finanzierungslücken, bekannte Restpfadkosten und die
günstigste vollständige Zahlung nach der tatsächlichen Action. Zwei native
Bank-/Run-/Access-Ketten und ein ausdrücklich kontrollierter Budgetverlust
nach Runstart prüfen Owner, Handverlust, Zahlung und Replay. Mit den
verwandten Budget-, Reserve-, Preparations- und Score-Tests bestehen 124
thematische Prüfungen in zehn Dateien; dies ist kein neuer Gesamtzähler der
KI-Suite.
Die anschließende Meta557-Gruppe beseitigt die neun separat bestätigten
Fehler der gemischten und gestaffelten ETR-Zahlung. Zwei aktuelle kontrollierte
Modelle deklarieren die fehlende Runhistorie, Corp-Entwicklung und
Installationsflags; Brett, Guthaben und öffentlicher Beobachtungskontext
bleiben erhalten. Die acht nativen Entscheidungsfolgen durchlaufen DTO und
Wiederaufnahme mit einem im aktuellen Frame erzeugten Checkpoint. Jede
Fortsetzung erzeugt den vollständigen Input neu, validiert die Engine-Aktion
und prüft Kosten, Owner und Replay. Budgetgegenfälle ändern den Spielzustand
vor der Quotenbildung; beschädigte Quotes erhalten positive Gegenkontrollen.
Die 21 Fälle bestehen, mit den verwandten Budget- und D153-Prüfungen sind es
56 thematische Tests in fünf Dateien. In dieser Gruppe war keine Änderung
produktiver KI-Entscheidungen nötig. Die gespeicherten alten KI-Eingaben,
Runtime-Pläne und historischen Validierungsclaims wurden entfernt.
Die folgende Meta557-Gruppe beseitigt neun weitere bestätigte Fehler in den
nativen Tests für harmlose Encounter-Gruppen und rabattierte Root-/ICE-Rez.
Zwei aktuelle Modelle ersetzen die ungültigen alten Snapshots; das
Root-Modell wird gemeinsam vom KI- und Engine-Test verwendet. Der aktuelle
Reaktionsakteur ist ausdrücklich gebunden. Die Runner-Fortsetzung löst die
harmlose Gruppe kostenlos auf und zahlt erst die folgende Tax. Eine gültige
Gesamtquote für das Brechen beider Gruppen bleibt davon getrennt; ihr früher
erwartetes Fehlen war eine Folge des unvollständigen Inputs. Der Defense-Owner
führt die Root-/ICE-Kette mit realen Kosten aus; zwei und drei Credits prüfen
die tatsächliche Finanzierungsgrenze. Aktuelle Checkpoints, DTO, positive
Mutationskontrollen und Replay bleiben geprüft. Es bestehen 27 Fälle der
Gruppe sowie insgesamt 67 thematische KI- und zehn Engine-Prüfungen. Auch
hierfür war keine Änderung produktiver KI-Entscheidungen nötig.
Die nächste Meta557-Gruppe beseitigt 13 weitere bestätigte Fehler in den
Corp-Installations- und Runner-Vorbereitungstests. Sieben gespeicherte reine
KI-Eingaben werden durch gültige aktuelle Zustandsmodelle ersetzt. Bekannte
Karten und öffentlicher Entscheidungskontext bleiben gebunden; verdeckte
Zonen sind ausdrücklich verfasste Testannahmen und keine rekonstruierte
Historie. Frische Inputs und aktuelle Checkpoints ersetzen alte Quotes und
fest codierte Plan-IDs. Leere ICE-Angebote werden mit nicht leerem
Ausgangsangebot geprüft; Tesseracts tatsächliche Tax bleibt nach der
Installation in der Engine-Quote für den Zustand nach dem Rezzen erhalten.
Masterminds Schutzprofil erhält einen eigenen nativen Wirkungsnachweis;
der positive KI-Auswahlfall bindet zusätzlich eine tatsächlich gefährdete
Agenda in HQ. Zwei native Einkommensketten bezahlen erst die Installation
und danach beide Aktivierungen: Bedingtes Einkommen ist davor kein aktuelles
Guthaben. Die beiden Dateien bestehen mit 32 Tests; die sieben verwandten
Speicheropfer-Fälle waren bereits grün. Produktives KI-Verhalten wurde dafür
nicht geändert.
Mit den verwandten Meta557-Fortsetzungen bestehen 87 thematische Prüfungen
in sieben Dateien; dies ist keine neue vollständige KI-Baseline.
Die Coverage-Ermittlung zählt gewartete Rigkarten inzwischen nicht mehr als
aktive Breaker-Abdeckung. Ihr konkreter Bedarf erreicht damit den vorhandenen
Reparatur-Owner. Der native Matchpoint-Fall bindet das öffentliche Scoring
desselben Forts und führt Reparatur, Run, Break und Steal aus. Eine aktive
Antwort und eine legale, danach aber nicht mehr finanzierbare Reparaturlinie
sichern die Grenzen ab. Im aktuellen Hauptcheckout bestehen 76 thematische
Runner-Prüfungen in acht Dateien.
Der überholte synthetische Ereignisfall ist durch native Kontrollen ersetzt:
Ohne aktuelle garantierte Einnahmequote entsteht kein spezieller
Vorfinanzierungsbedarf; nach tatsächlicher Finanzierung spielt der gebundene
Handplan die nun legal angebotene Karte mit vollständiger Zahlung und Replay.
Das ist kein Nachweis einer eigenständigen KI-Vorfinanzierung unquotierter
Ereignisse. Der
[Testvertrag](../architecture/test-tiers-and-package-boundaries-2026-07-10.md)
führt die Anforderungen an aktuelle Modelle und native Fortsetzungen.

Konkrete Einstiege sind
`packages/engine/src/game/run/trace-run-end-action.native.test.ts`,
`packages/engine/src/game/access/bizarre-rez-regression.test.ts`,
`packages/engine/src/game/corp/scored-agenda/sequence-contract.test.ts` und
`packages/ai/src/run-analysis/finite-breaker-credit-loss.native.test.ts`.
Die fokussierten Regressionen des
[Markerplatzierungsvertrags](../architecture/card-rules/advancement-counter-placement.md)
sowie die betroffenen Typ-, Struktur-, Hint- und Lokalisierungsgates bestehen.

Die restliche bekannte KI-Testbereinigung verwendet vollständig aktuelle
Engine-Eingaben und ausdrücklich deklarierte Kontrollstellungen. Historische
Sollhashes, feste globale Aktionsköpfe und zufällige Folgespiele ersetzen keine
Prüfung der tatsächlichen Kosten, Coverage, Schutzchancen, Zahlungsquellen und
Ownerbindungen. Auch Bonus-/ausgegebene Agendapunkte, globale Viruspools und
Zugendpflichten bleiben in den Modellen erhalten. Negative Bindungsfälle
beginnen beim gültigen aktuellen Gegenfall und entfernen genau den geprüften
Nachweis.

Produktiv korrigiert sind die Kontinuität eines noch offenen Score-Funding-
Needs bei gleichwertigen Alias-Köpfen, die Weitergabe bedingter Breakerstärke
aus vollständigen Post-Rez-Quoten, der Klickschutz des letzten zertifizierten
Scorefensters sowie die technische Bewertung bekannter Umlenkungsroutinen
bei kostenloser Rez-Zielwahl. Die nativen Nachweise umfassen Zahlungen,
Fortsetzungen, Zugwechsel, Pflichtziehung, tatsächlichen Sieg und Replay.
Agenda-Abwurfkontrollen prüfen auch die gemeinsame Finanzierung von HQ und
R&D; einzeln bezahlbare Abwehr reicht dafür nicht. Bankfortsetzungen dürfen
Marker auszahlen oder direkt zur Agenda übertragen, müssen aber den echten
Abschluss und die zugesagte Liquidität erreichen. Plan- und Fähigkeitsbindungen
werden an aktuellen Ownern, Knoten und CardSpecs statt an alten ID-Texten geprüft.
Der lokale Bericht `docs/Berichte/2026-12-07_KI-Test-Ursachenpflege-Restfaelle.html`
ordnet alte Fälle ihren aktuellen Nachweisen zu. Diese Prüfgruppe führte
keinen eigenen Gesamtzähler; den aktuellen vollständigen Prüfstand nennt
der Modellcup-Abschnitt oben.

## Dokumentationsregel

Führende Dokumente beschreiben den heutigen Architektur-, Produkt-, Gate- oder Betriebszustand. Abgeschlossene Implementierungsprozesse, Releasepakete, Reviews, Zwischenstände, Benchmarks, Replay-/Trace-Rohdaten und alte Statuschroniken werden nicht vorsorglich konserviert. Git-Historie übernimmt die historische Nachvollziehbarkeit.

Retention: `docs/decisions/docs-retention-current-state-policy-2026-07-08.md`.
