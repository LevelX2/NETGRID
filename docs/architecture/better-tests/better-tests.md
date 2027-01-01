# Better Tests

Stand: 01.01.2027 · Laufende Testpflege mit Priorität **P3 – Hintergrund**.

Diese Seite führt Ziel, Entscheidungen, Arbeitsstand und nächste Schritte der
NETGRID-Testüberarbeitung. Bei einer Fortsetzung zuerst hier lesen. Die
[Testregeln](../../runbooks/testing.md) führen die Ausführung; der
[Testvertrag](../test-tiers-and-package-boundaries-2026-07-10.md#stabiler-testvertrag-statt-historischer-momentaufnahme)
führt die gemeinsamen Anforderungen an Aussagen und Teststruktur. Die
[Dot-Auftragsliste](https://chatgpt.com/space/page_ae24123ad2f0819189a1765a1b77790c)
steuert die einzelnen Arbeitspakete und deren lokale Abnahme.

## Zweck und Umfang

Tests sollen zugesagtes Verhalten zuverlässig erkennen und dabei möglichst
wenig Zeit und Pflegeaufwand beanspruchen. Eine zusätzliche Karte, ein neues
Set, eine andere generierte Kennung oder eine unabhängige Strategieänderung
soll einen Test nur dann brechen, wenn sich sein eigentlicher Prüfgegenstand
ändert. Ein gebrochener Ursachen-, Sicherheits- oder Datenvertrag muss
weiterhin sichtbar scheitern.

Better Tests umfasst bestehende und künftig hinzukommende Tests aller Bereiche:
Engine, KI, gemeinsame Pakete, Web, Server, Browser, Werkzeuge, Studio und native
Plattformprüfungen. Dazu gehören die fachliche Aussage, Aufbau und Isolation,
passende Teststufe, Discovery, CI-Kosten und die Wartbarkeit der Fixtures.
Frameworkwechsel und produktive Regel- oder KI-Änderungen brauchen einen
eigenen konkreten Auftrag.

Der bisherige Dot-Auftrag betrifft die Überarbeitung vorhandener Fälle. Er
erlaubt keine künstlich erzeugten neuen Testfälle, Wiederholungen bereits
gültiger Spielserien oder Produktänderungen, um eine Erwartung grün zu bekommen.
Neue fachlich nötige Regressionen aus anderen Entwicklungsaufträgen bleiben
möglich und erfüllen denselben Qualitätsmaßstab. Der spätere Auftrag zum
Abgleich der 311 hinzugekommenen Dateien erlaubt deren Einreihung als kleine
P3-Pakete, aber keine zusätzlichen Testläufe.

## Ausgangslage und bisheriger Ablauf

Der damalige Testbestand wurde als P3-Auftrag in den Netgrid-Space gegeben.
Die ersten 22 Pakete behandelten konkrete Verhaltensgruppen. Acht weitere
Bestandsaufträge TQ-23 bis TQ-30 gliederten die verbleibenden Bereiche in kleine,
einzeln abnehmbare Fachpakete. Ihr gemeinsamer ursprünglicher Ausgangsstand ist
`3301605ede1b59c2661b6a1f73c986fa0032fb61`. Viele spätere Rückgaben verwenden
`83a719d3eb020c6a2859586ee42117232724ca78`; für jede Abnahme gilt ihr tatsächlich
benannter Quellstand.

Dot prüft die fachliche Absicht und liefert entweder eine begründete Bestätigung
ohne Änderung oder einen gebundenen Testpatch mit Nachweisen. Codex prüft die
Rückgabe lokal, gleicht sie mit dem inzwischen fortgeschrittenen Code ab und
erhält jüngere Regressionen. Geprüfte Änderungen wurden nach ausdrücklichen
Übernahmeaufträgen in mehreren Runden nach `main` integriert. Die früheren
Zehnerrunden waren ein Arbeitsrhythmus; die fachliche Paketgrenze bleibt
Funktion, Schnittstelle oder Fehlerklasse.

Die erste Abnahme TQ-01 bis TQ-22 und die folgende Gruppe sind über
`5814bfe482bc1f3bc127cf2d83609a11c2cd4dd7` beziehungsweise
`5270b196712195355f07230e82231ecb2e83a2a7` in der heutigen `main`-Historie
nachgewiesen. Frühere Protokolle enthalten teils andere Commit-IDs. Bei einer
Abweichung die heutige Git-Zuordnung und betroffenen Dateiinhalte prüfen;
eine alte Meldung „noch nicht übernommen“ ist kein aktueller Befund.

## Maßstab für die fachliche Prüfung

Der [stabile Testvertrag](../test-tiers-and-package-boundaries-2026-07-10.md#stabiler-testvertrag-statt-historischer-momentaufnahme)
und die Regeln zum [wirtschaftlichen Testaufbau](../test-tiers-and-package-boundaries-2026-07-10.md#wirtschaftlicher-testaufbau)
führen die gemeinsamen Vorgaben. Ihre wesentlichen Auswirkungen auf dieses
Projekt sind:

| Prüfgegenstand                 | Tragfähige Erwartung                                                                                                                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vorhandene Sets                | Jedes ausdrücklich zugesagte Set bleibt vorhanden und korrekt zugeordnet. Ein siebtes Set darf diese Prüfung bestehen. Weitere aktive Einträge ebenfalls auf Gültigkeit und Eindeutigkeit prüfen.    |
| Abgeschlossener Kartenbestand  | Unabhängig festgehaltene Pflicht-IDs samt Typ und Setzuordnung erhalten. Neue Karten dürfen fehlende alte Karten nicht durch dieselbe Gesamtzahl verdecken.                                          |
| Aktion oder Choice             | Die aktuelle legale Variante mit Quelle und Ziel auflösen, ihre Bindung prüfen, ausführen und Kosten sowie Wirkung beobachten. Eine gespeicherte generierte ID allein belegt das nicht.              |
| Replay oder unveränderte Daten | Zustandsidentität und echte Inhaltsintegrität dürfen exakte Hashvergleiche verlangen. Der Hash muss genau den geprüften Gegenstand binden.                                                           |
| Darstellung                    | Tatsächliche Bedienung, vollständigen Inhalt, Lesbarkeit, Sichtgrenzen und notwendige Geometrie prüfen. Unabhängige Fontprofile oder Promptformulierungen sind keine automatisch gültigen Sollwerte. |
| Kosten und Ertrag              | Den Sollwert aus fachlichen Vorgaben unabhängig berechnen und tatsächliche Ressourcen sowie Zustandsänderungen prüfen. Die zu prüfende Prognose liefert nicht ihren eigenen Sollwert.                |

Eine Mindestanzahl oder ein großzügiger Teilvergleich genügt nicht als Ersatz
für fehlende Einzelprüfungen. Exakte Mengen bleiben richtig, wenn die Menge
selbst garantiert ist, etwa die Zahl gewählter Ziele in einem kontrollierten
Szenario. Für [abgeschlossene Setbestände](../test-tiers-and-package-boundaries-2026-07-10.md#kartenbestand-abgeschlossener-sets)
und Sicherheitsgrenzen gelten weiterhin ihre eigenen strikten Verträge.

Geeignete Gegenproben zeigen bei geänderten Assertions beide Seiten: Eine
fachlich harmlose Umordnung oder Erweiterung bleibt grün; eine gezielte
Verletzung der zugesagten Eigenschaft wird rot. Temporäre Änderungen danach
vollständig zurücknehmen. Ein grüner Lauf allein belegt keine ausreichende
Fehlererkennung. Bereits richtige Tests dürfen unverändert abgenommen werden.

## Erkenntnisse aus den lokalen Übernahmen

- Öffentliche Installationsreferenzen müssen an die konkret ausgewählte Karte
  gebunden werden. Interne Instanz-IDs und öffentliche Options-IDs sind
  verschiedene Schnittstellen; ein unscharfer Vergleich würde Fehler verdecken.
- Ein Tastaturtest muss die Eindeutigkeit der aktiven Zeile kontrollieren,
  wenn diese Eigenschaft zugesagt ist. Fokus und Detailanzeige allein erkannten
  eine zweite aktive Zeile nicht; die lokale Gegenprobe belegte das.
- Ein gültiger Bildnachweis benötigt gebundene Originalbytes. Fehlende
  ausgelagerte Bilder oder Browserumgebungen sind fehlende Voraussetzungen,
  kein Grund für Ersatzbilder oder abgeschwächte Erwartungen.
- Eine Produktionsprüfung braucht den heutigen tatsächlichen Produktionsweg.
  Ein früherer generischer Renderer kann selbst bei vollständigen Quellen andere
  Bytes erzeugen. Mindestschrift und vollständige Texte bleiben eigenständige
  Anforderungen.
- Längere Simulationen und vollständige Inventare brauchen eine passende
  Teststruktur. Bloß weniger Fälle zu prüfen, Limits zu erhöhen oder Dateien
  beliebig zu zerteilen belegt weder Stabilität noch Beschleunigung.

Eine projektweite CI-Beschleunigung durch die Testüberarbeitung ist bislang
nicht durch einen vergleichbaren Vorher-/Nachher-Lauf nachgewiesen. Vorhandene
Messungen zur [CI-Verteilung und Isolation](../test-tiers-and-package-boundaries-2026-07-10.md#laufzeitgewichtete-ci-shards)
gelten für die dort benannten Stände. Weniger Assertions oder mehr grüne Fälle
belegen für sich keine Zeitersparnis.

## Aktueller Bearbeitungsstand

Die Bestandsaufnahme vom 30.12.2026 trennt Aufträge, Dateien und ausgeführte
Varianten. Diese Einheiten sind nicht gegeneinander austauschbar.

Der Statusabgleich vom 01.01.2027 bestätigt **499 abgenommene Aufträge**:
329 ursprüngliche TQ-Aufträge, alle 169 verbliebenen ursprünglichen BT-Pakete
und zusätzlich **BT-171**. Offen bleiben **zwei Testqualitätspakete**:
TQ-24-F07 mit zwei nativen Linux-HTTP-Varianten und TQ-27-F44 mit den
Windows-Prüfungen 07/08. F07 ist mit gebundenen Buildmetadaten und vollständiger
R4-Vorprüfung wieder für Dot bereit. BT-171 ist vollständig lokal abgenommen.
F42 und F45 bleiben abgenommen und archiviert. BT-141 entfällt nach der
Entfernung seiner Testdateien und zählt nicht als Abnahme.

### Lokale Prüfung der 122 blockierten BT-Pakete

Im ersten Durchgang am 30.12.2026 wurden 117 von 121 Aufträgen lokal abgenommen. Für BT-149
genügten die vorhandenen Nachweise. Diese 118 Abnahmen betreffen 215
unterschiedliche Dateien. 93 Aufträge bleiben unverändert. In 25 Aufträgen
wurden 25 Testdateien geändert. Die Änderungen in `b89934395e`,
`d71cf32673` und `390601c4c3` wurden mit `b19d0b6857` lokal nach `main` übernommen. Die vorherigen 34
Abnahmen bleiben erhalten. Die drei zuvor offenen Teilbereiche neben BT-021 in
`human-ai-interruption.test.ts` sind jetzt ebenfalls abgenommen.

Das [Register](test-assignments.json) bindet Aufträge, ursprüngliche
Prüfsummen und geprüfte Fassungen. Die lokalen Einzelbelege liegen unter
`docs/Berichte/Better-Tests-Abgleich311/Lokal-121/Abnahme.md`.
Die ergänzende Nachprüfung auf `8586158676` umfasst 18 dieser Pakete mit
353 bestehenden Varianten in 41 Dateien: 84 gezielte Nachtests und 17 strikte
TypeScript-Einstiege ohne Diagnose. Die gebundenen Originalgegenproben wurden
wiederverwendet. Dies sind keine zusätzlichen Abnahmen. Nachweis:
`docs/Berichte/Better-Tests-Abgleich311/Teilpatch-Abnahme-20261230/Abnahme.json`.

Von 2.316
bestandenen Varianten der abgenommenen Aufträge wurden 2.273 lokal geprüft.
Darin sind 59 Browserfälle mit getrennten Playwright-IDs enthalten. Für BT-024
kommt ein [bestehender Linux-Nachweis](https://github.com/LevelX2/NETGRID/actions/runs/52484708188/job/162367676193)
hinzu. Die gezielte Typprüfung über 24 geänderte TypeScript-Dateien blieb
ohne Diagnose. Es gab keine neuen Testdeklarationen oder Produktänderungen.

Die Übernahme enthält 15 geprüfte Teilpatches. Lokale Korrekturen betreffen
unter anderem die Ereignisgrenze, die Profilmarkierung, den Zahlungsbeleg,
die vollständige Klickzahl und die Menüfolge beim Aufgeben. BT-092 prüft
beide erwarteten Operationen trotz eines zusätzlichen Grundgeldangebots
und verfolgt den Einbau bis zur Wertung derselben Agenda. Umordnung bleibt
zulässig. Eine fehlende Operation oder eine falsche Zuordnung schlägt fehl.

[BT-149](https://chatgpt.com/space/page_687227474e888191ae4e562830c508fc)
ist für die Testqualität abgenommen. Die unveränderte Datei bestand im
[Root-Job auf c29236255e](https://github.com/LevelX2/NETGRID/actions/runs/52484708188/job/162367676470)
mit 42 Fällen. Der Gesamtjob scheiterte anderweitig. Die 20 Standardpartien,
20 gemischten Partien und beide gemeinsamen Kontrollen bleiben erhalten.
Der Filter für gemischte Decks allein lässt beide Kontrollen aus.
Die vier vorhandenen Tagesberichte zu 203000 bis 206999 enthalten 3.998
Erfolge im ersten Lauf. 204472 bestand nach der Korrektur.
[206894](https://chatgpt.com/space/page_c6f8ba59b72c819197a9d4d39a6166cb)
bleibt ein gesonderter Engine-Befund. Für BT-149 wurde keine Partie gestartet.

### Abnahme der vier verbleibenden Aufträge

Die letzten vier Aufträge ergänzen 76 bestandene Varianten. 69 wurden lokal
geprüft, sieben stammen aus einem passenden Linux-Lauf. Die Teständerungen
aus `e36de3f8a5` und `b74a4522b3` sind mit `754f91e7de` in `main` integriert.
Nach dem Abgleich mit der jüngeren KI-Planung bestanden erneut alle 52 KI-
und 17 Berichtsvarianten. Alle 21 Quellen des Linux-Nachweises stimmen überein.
Die vier Aufträge ändern keine Produktlogik.

**BT-091** umfasst 52 Varianten. Die Handsuche verweigert den letzten
freiwilligen Zug aus F&E. Für Oldboy fehlt die Aktion im Planvergleich.
[Maestro H](../ai/projekt-meister.md) erfasst sie als legalen Befehl, lässt
die unbekannte Ziehung ohne Preis und wählt Geld. Die Wertungsprüfung
verwendet beide Agenden mit einer kleineren Hand. Der Verteidigungsfall
behält alle drei ICE-Angebote. Die vorherigen Zeitüberschreitungen entstanden
beim direkten Vitest-Aufruf mit fünf Sekunden. Der reguläre Paketbefehl
verwendet unverändert 30 Sekunden.

**BT-137** ist ohne Änderung abgenommen. Der [Linux-Lauf auf 63d04ca667](https://github.com/LevelX2/NETGRID/actions/runs/52408066967/job/162112937173)
enthält fünf Testfälle und zwei Unterfälle. 21 relevante Dateien stimmen
überein. Das belegt den Quell- und Teilauszug, Eigentümerrechte, die
unveränderte Wiederverwendung einer vorbereiteten Auswahl und den Abbruch
ohne Veröffentlichung. Die synthetische Bildauswahl prüft keine späteren
realen Bildbestände.

**BT-143 und BT-144** umfassen sechs und elf Fälle in
`scripts/lib/corp-decision-control.test.mts`. Sieben davon lesen je einen
frischen JSON-Ausschnitt aus `scripts/lib/fixtures/corp-decision/`. Die
Eingaben stammen aus den jeweiligen synthetischen Testfällen auf
`f7d920c020` mit erfolgreichem Replay und übereinstimmenden Kontrollläufen.
Zur Neuerzeugung die beiden Kontrollbelege und den rohen Strategieblock
aus `sample` vor der Berichtsausgabe übernehmen. Die durch den Test
benannten Fenster mit ihren Agendabelegen, Kostenfolgen, Prioritäten und
den jeweils zugehörigen Kontrollfenstern zusammenhalten. Das Register
bindet die sieben komprimierten Dateien an die Prüffälle.

Die heutige Erklärung prüft Befehle und Zuordnungen und erzeugt den Bericht
neu. Umgeordnete Angebote bestehen. Sieben falsche Befehle scheitern.
Die Eingaben belegen die Berichtslogik für die vorgegebenen Situationen.
Welchen Weg die heutige KI in einer freien Partie wählt, wird daraus nicht
abgeleitet. Die übrigen zehn Fälle verwenden weiter ihren bisherigen Aufbau.
Bei der Abnahme waren sechs Typdiagnosen in `corp-decision-markdown.mts` und
`corp-economy-report.mts` bekannt. Die Berichtstexte decken jetzt auch den
Einbau für den zweiten Folgezug, die Entwicklung vor der Virenbereinigung,
den aufgeschobenen Rez im Runner-Zug und den Ertrag umgeleiteter Credits ab.
Die gezielte Typprüfung einschließlich Serienbericht und die 17 Berichtsvarianten
bestanden. Die vier Textzuordnungen sind auf Vollständigkeit typgeprüft.

Die parallele Picasso-Fortschreibung von BT-145 bindet den bewahrten Bildteil
an den ausdrücklich gewählten Originalpfad. Die bisherigen Herkunfts- und
Byteprüfungen bleiben erhalten. Alle fünf vorhandenen Studio-Fälle bestanden
in der gezielten Nachprüfung. Das Register bewahrt die ursprüngliche Abnahme
und bindet die aktuelle Fassung aus 356263cbcf separat unter `currentReview`.

### Lokale Abnahme der neuen BT-Rückgaben

Am 30.12.2026 wurden 34 gelieferte Pakete mit 50 unterschiedlichen Testdateien
gegen den aktuellen lokalen Stand geprüft. Sämtliche Originalquellen entsprachen
noch exakt den gebundenen Auftrags-Hashes. 14 private, vollständig rückgelesene
Patches waren konfliktfrei anwendbar. Die lokale Nacharbeit ergänzt BT-075,
BT-155 und BT-156: Statt einer globalen Gruppenanzahl bleiben 13 ausdrücklich
benannte Decks erforderlich; drei absolute Zustandsnummern sind durch die
tatsächliche Fortsetzungsphase ersetzt.

| Bereich                             | Pakete | Grüne bestehende Varianten |
| ----------------------------------- | -----: | -------------------------: |
| Server                              |      6 |                         38 |
| KI                                  |     13 |                        183 |
| Engine                              |      1 |                         16 |
| Gemeinsame Pakete und Laufzeitdaten |      5 |                         57 |
| Werkzeuge                           |      4 |                         37 |
| Lion                                |      5 |                         90 |
| **Gesamt**                          | **34** |                    **421** |

Codecommit: `d852351f6734326833fddd2dd09895b39368f856`. 15 Pakete erfordern Änderungen
in 18 Testdateien, 19 bleiben fachlich begründet unverändert. Die Abnahme
erhält sämtliche bestehenden Deklarationen und Parametertabellen. 49 Dateien
sind vollständig abgenommen; in `human-ai-interruption.test.ts` ausschließlich
die drei BT-021-Varianten. Die anderen dort reservierten Aufträge bleiben offen.
Die drei Lion-Persistenzpakete teilen sich eine Datei mit zusammen 40 Varianten.

Für alle 18 geänderten Dateien blieb eine fachlich harmlose Beobachtungsvariation
grün, während eine gezielte Vertragsverletzung rot wurde. Nach dem bytegenauen
Rückbau sind die 234 bestehenden Varianten dieser Dateien wieder grün. Die
übrigen gültigen Ergebnisse wurden wiederverwendet. Eine gezielte strikte
Typprüfung der 16 `.ts`- und zwei `.mts`-Einstiege samt Imports meldet keine
Diagnose. Nach der parallelen RGE-14-Integration auf `594f57cd3b` sind
die 200 betroffenen nativen Varianten in 25 Dateien erneut grün; die berührte
strikte Typprüfung ist ebenfalls ohne Diagnose grün. Es gab keine Produktänderungen, neuen Fälle, Skips, Wiederholungen
gültiger Originalpartien oder vollständigen Paket-/Workspace-/E2E-Läufe. Eine
CI-Beschleunigung ist damit nicht gemessen.

Die Auftragsseiten enthalten die konkrete lokale Abnahme, der bestehende
Dot-Archivbestand die 34 bestätigten Einträge. Das Zuordnungsregister bindet
je Paket Commit, Prüfumfang und endgültige Dateihashes; seine aktuelle Fassung
steht auch auf der Quellseite im Space bereit. Originalrückgaben, native Logs,
Gegenproben und Rückbau- sowie Typnachweise liegen unter
`docs/Berichte/Better-Tests-Abgleich311/Rueckgaben-20261230/`.

Die bestehenden TQ-Pakete verteilen sich wie folgt:

| Gruppe                                                                                               | Stand und erforderlicher nächster Schritt                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [F44 · Windows-Gast](https://chatgpt.com/space/page_35d9effa29b8819197531c6a7b87207c)                | Ursachenfix und MSI-Logbindung in main `00f9d9c3f8`. Sechs Etappen weiterhin abgenommen. Der Nachfolger für den echten Launcher-Handoff ist lokal vorbereitet und gezielt geprüft; für 07/08 fehlen weiterhin geeigneter veröffentlichter Programmkandidat und tatsächlicher Marker-/Rollbacklauf. Gesamt-F44 bleibt offen und außerhalb des Archivs. |
| [F45 · Windows-Start und Update](https://chatgpt.com/space/page_4c69dc38e66481919722bd8eecec463e)    | Abgenommen in main: vier Originalsmokes grün; Launcher-Handoff und Integrität geprüft, Rollback ausdrücklich nur als Vertrag. Code `38d7c65c5a`.                                                                                                                                                                                                      |
| [F34 · Linux-Pakete](https://chatgpt.com/space/page_3e9c3613a11081919cf7ccd70919f8e3)                | Abgenommen und archiviert: neun Etappen; bestehende DEB-/nginx- und Linux-Release-Nachweise plus lokale Browser-/Setup-Prüfungen gebunden. Historische Linux-Artefakte sind keine neue aktuelle Releaseabnahme.                                                                                                                                       |
| [F35 · Messwerte und Sicherung](https://chatgpt.com/space/page_f5e1e9467e948191a2910e4dfe49c9b1)     | Abgenommen und archiviert: 21/21 einschließlich der drei zuvor fehlenden Originalbindungen; keine neuen Partien.                                                                                                                                                                                                                                      |
| [F37 · Korp-Studien](https://chatgpt.com/space/page_e56306dbb80c81919634083bf43452dc)                | Abgenommen und archiviert: 75/75 einschließlich Laufzeit-Freeze und Experimentbindung; kein Training.                                                                                                                                                                                                                                                 |
| [F38 · Korp-Bewertung](https://chatgpt.com/space/page_cf66d7fe79408191884ed32c01f562e7)              | Abgenommen und archiviert: 120/120 einschließlich korrigiertem Dreiwegevergleich in ad77b963fd. Zwei betroffene Fälle erneut grün; fehlender Installationsvergleich wird rot, vollständiger Rückbau und gezielte Typprüfung ohne Diagnose.                                                                                                            |
| [F42 · Rahmen und Kartenproduktion](https://chatgpt.com/space/page_753233f54d508191aa83af5f0790ddb5) | Vollständig in main: Operationsregression und MW-R22-DE-Kostenfix einschließlich gesichertem, attestiertem Bildrelease und unabhängigem inkrementellem Bezug. FR-Originale bleiben unverändert.                                                                                                                                                       |
| [F43 · Windows-Installation](https://chatgpt.com/space/page_b80186a1a3b081918a3457c200bc1078)        | Abgenommen und archiviert: alle fünf Etappen; 14 Node-Fälle, aktueller x64-Exportnachweis und Laufzeitprüfung sowie gebundene MSI-/CAB-/Programmdateien 12985. Kein Installer auf dem Host ausgeführt.                                                                                                                                                |
| [TQ-24-F07](https://chatgpt.com/space/page_0d64648ad8e88191bceaadcb705d6fe8)                         | R4 für Dot bereit; zwei native HTTP-Abschlüsse offen.                                                                                                                                                                                                                                                                                                 |

Der ergänzende Statusabgleich vom 29.12.2026 hat das bestehende Archiv und
alle 38 offenen alten Auftragsseiten erneut gelesen. Das Archiv enthielt dabei
280 als lokal geprüft beziehungsweise abgenommen gekennzeichnete TQ-Aufträge.
Die 13 zuvor noch in der Warteschlange abgehakten Einträge
TQ-25-F91–F101 und TQ-27-F04/F05 sind über `94b12f6cbe` in der heutigen
`main`-Historie enthalten und inzwischen ins bestehende Archiv übernommen.
Damit sind alle 293 abgenommenen TQ-Aufträge dort zugeordnet. Ihre aktuellen
Auftragsstatus wurden bestätigt; gültige Tests wurden dafür nicht wiederholt.
Eine neue vollständige Altlieferung ohne lokale Übernahme wurde nicht gefunden.

Die **fünf Teilpatches TQ-27-F34/F35/F37/F38/F43** sind inzwischen nach
ausdrücklichem Nutzerauftrag lokal geprüft und mit
`988c9db953d7d4c4ee33f4d63d25da3154aaa416` nach `main` übernommen.
Die hashgebundenen Originalrückgaben wurden gegen die aktuellen Quellen
geprüft; ihre 26 Testdateien erhalten alle bestehenden Deklarationen und
jüngeren Schutzprüfungen. Drei Dateien wurden zusätzlich ohne Änderung ihres
semantischen Syntaxbaums formatiert. Produktcode blieb unverändert.

| Teilabnahme | Testdateien | Lokal grüne Tests einschließlich Unterfällen |
| ----------- | ----------: | -------------------------------------------: |
| F34         |           3 |                                            3 |
| F35         |           3 |                                            3 |
| F37         |          10 |                                           10 |
| F38         |           8 |                                           19 |
| F43         |           2 |                                            2 |
| **Summe**   |      **26** |                                       **37** |

Zehn gezielte temporäre Vertragsverletzungen wurden rot, zehn harmlose
Varianten grün; nach jeder Gegenprobe war der rückgebaute Originalfall grün
und die Quelle bytegleich. Die Auswahl enthält ausschließlich die geänderten
vorhandenen Fälle, einschließlich aller elf Unterfälle des nativen
Draw-Funding-Falls mit Replay. Unveränderte gültige Dot-Nachweise bleiben
wiederverwendete Nachweise; es wurden keine neuen Testdeklarationen,
Trainingsserien oder breiten Testläufe erzeugt.

Bei der Teilabnahme zeigte die gezielte strikte Typprüfung der 13 geänderten
`.mts`-Dateien mit 4.047 Quellen keine neuen Diagnosen, aber zwei bereits
vorhandene TS7016-Meldungen am Registry-Import in `deck-performance-transfer.mts`
und dessen Test. Diese Ursache ist mit `93be1c94fd` behoben: Die native
Evidence-Registry hat eine `.d.mts` mit allen 25 Wert-Exports, konkreten
SQLite-/Auftrags-/Paarungs- und Audittypen. Unstrukturierte JSON-Felder bleiben
`unknown`; die Verbraucher erhalten keine pauschalen `any`-Typen. Der Transfer-Test
prüft ausdrücklich, dass der von SQLite gelesene abgeschlossene Auftrag existiert.
Die [Registry-Anleitung](../../runbooks/ai-selfplay-evidence-registry.md#typisierter-zugriff-aus-typescript)
führt die Pflege dieser Schnittstelle.

Derselbe gezielte strikte Umfang ist nach der Korrektur ohne Diagnose grün.
Ein temporärer Typvertrag akzeptiert die gültigen Aufrufe, weist sechs falsche
Datenbank-/ID-/Schema-/Ergebnistypen ab und gleicht die deklarierten Wert-Exports
vollständig mit dem nativen Modul ab. Zwei bestehende Registry-Fälle und der
betroffene Transfer-Fall sind grün. Compileroptionen und JS-Laufzeitmodul blieben
unverändert; ein vollständiger Paket-/Workspace-Typecheck wurde nicht gestartet.
Nachweise der Typkorrektur: `docs/Berichte/Better-Tests-Abgleich311/TS7016-Abnahme/`.
Formatprüfung und Diffprüfung sind grün. Die Quellenbindungen der Teilpatches,
Selektoren, Logs und Rückbau-/Baselinevergleiche liegen unter
`docs/Berichte/Better-Tests-Abgleich311/Altpakete-Abnahme/`.

Der Abgleich am 30.12.2026 bestätigt F34/F35/F37/F38/F43 als vollständig
abgenommene Testqualitätsaufträge. F35 und F37 waren bereits archiviert;
F34, F38 und F43 hatten fertige lokale Nachweise, aber noch keinen entsprechenden
Space-Abschluss. Vor dem Archivieren wurden die Git-Zuordnung und die nativen
Belege geprüft. Bei F38 ersetzt ein kontrollierter legaler Dreiwegevergleich
die zufällige Auswahl aus einem langen Simulationsverlauf. Die harmlose
Umordnung besteht; eine fehlende Installationsoption scheitert. Zwei gezielte
aktuelle Tests bestehen, die geänderte Datei samt Imports ist strikt typgeprüft.

Bei den TQ-Aufträgen fehlen noch der echte Windows-Launcher-Handoff mit
passendem Release für F44 und zwei Linux-HTTP-Varianten für TQ-24-F07.
F42 und F45 sind abgenommen. Die fünf ausstehenden BT-Abnahmen sind im
Register je Auftrag ausgewiesen.

Die vorige vollständige Paketabnahme umfasst sieben abgenommene und archivierte
Pakete: TQ-27-F32, TQ-30-F01/F10, TQ-23-F18/F27/F36 und TQ-27-F41. F32 benötigte
keinen Patch. Die übrigen sechs ergeben 58 Testdateien in
`c34d8d61a0363768ef5c828cd3b72e5aa65d93fa`, integriert über
`46a7c88355732504ccf491b48fd91fa6803fdde2`. Hinzu kommen 14 F42-Testdateien aus
`e60bfa489ed615de378dcda2f8a8ad3790645a3a`: zusammen **72 Testdateien dieser
Etappe**, keine Gesamtzahl aller bisherigen Projektänderungen.

Bei F42 sind Browser, Originalbilder und Schriften verfügbar. Die fünf
bestehenden Operationsfälle sind gezielt geprüft; ihre Korrektur liegt in
`955022f5b4` auf `main`. Sie verwendet gebundene Originalbytes und den nativen
DE/EN-Produktionspfad. Die unveränderten französischen Originaltexte von
MW-C29/C32 passen im zuständigen FR-Rohlingpfad mit Barlow Condensed bei
32/32,5 Pixeln. Der frühere 25,5/26-Pixel-Befund gehörte zu einem zusätzlich
aufgerufenen anderen FR-Pfad; er begründet keine Kartenänderung. Die Entwürfe
und die dazu gelieferte Dot-Nacharbeit werden nicht übernommen.

MW-R22 behält die ausdrücklich freigegebene deutsche Kostenkorrektur. Die
unverändert reproduzierte neue Fläche hat SHA-256
`126142abb442a1daf15cbf30a67e343345ea25022948646f00eeaeb49338eec5`
und 513.324 Byte. Die früheren Symbol-, Engine-, Firefox- und
Offline-Nachweise bleiben für diese unveränderte Korrektur gültig; beide
direkt benannten Symbolfälle sind erneut grün. Der neue lokale Plan
`assets-game-better-tests-f42-20261230` baut auf dem veröffentlichten v11-Index
auf, erhält 2.929 andere Bildbindungen und fügt nur diesen einen Hash hinzu.
Plan-SHA-256: `8e346099ba32d4a103808d8744438dce26e9956e558d5cdc1ebb6e743c4930cb`.
Genau Index und ZIP mit insgesamt 2.906.890 Byte sind vorbereitet.
Die konkrete Freigabe wurde erteilt. Die Sicherung, der unveränderliche Release 504301231, beide serverseitigen Digests und die GitHub-Attestierung sind bestätigt. Der normale unabhängige Bezug hat 2.393.316 Index- und 513.574 neue Bildbytes geladen, alle 2.930 aktuellen Bindungen geprüft und keine Fehler gemeldet. Integration nach main: `5c8bb1403f`. F42 ist vollständig abgenommen.

### Lokale Bearbeitung der 29 ausführbaren Altaufträge

Alle 29 beauftragten Pakete sind fachlich geprüft und nach `main` übernommen:
19 Browser- und zehn Windows-Pakete. Die vollständig erledigten Aufträge
sind auf ihrer bestehenden Seite abgenommen und im Dot-Archiv bestätigt.
Die folgenden Ergebnisse sind Teil der Gesamtzahlen oben. Bestehende Fälle
und Parametervarianten bleiben erhalten; native Prüffälle und einzelne
C#-Assertions werden als unterschiedliche Einheiten ausgewiesen.

Die ursprünglichen Falllisten begrenzen die Abnahme. Später hinzugekommene
Fälle in denselben Dateien werden dadurch nicht automatisch mitgezählt.
Bei F22 wurden zwölf unveränderte Abnahmen aus BT-167 bis BT-170 anhand
der einzelnen nativen Ergebnisse wiederverwendet; elf fehlende oder
veränderte Originalfälle wurden aktuell geprüft.

| Auftrag                                                                      | Ergebnis                      | Änderung und Nachweis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [TQ-27-F33](https://chatgpt.com/space/page_c11c8871a8048191807c55891485a533) | 64 Pester-Fälle grün          | Bereitschaftszeit und Status statt fester Meldungszahl; 45-s-Statusrhythmus 8/8 grün, falsche Startfreigabe 2/8 rot, Produktquelle bytegenau zurückgebaut. Code `9f2d4b07f2`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| [TQ-27-F46](https://chatgpt.com/space/page_1f8fa6ac485481919af9337c6ff4b22a) | 734 C#-Assertions grün        | Ersteinrichtung, Sprach-/Geometrieprüfung bei 120 DPI und Installationssperren unverändert tragfähig; kein Runtime- oder Auth-Aufruf. Code `bd898d5906`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [TQ-27-F47](https://chatgpt.com/space/page_17d7a7800bf48191b0be7adcfc31c3da) | 481 C#-Assertions grün        | Echte isolierte HKCU-/Mutex-/Kindprozessbelege binden Lease, PID, Startzeit, Wiederherstellung und Ablehnung; feste MSI-Namen sind Schnittstellenverträge. Code `bd898d5906`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| [TQ-27-F49](https://chatgpt.com/space/page_2bfe0dccd8fc8191a1e9d149fb199f97) | 74 C#-Assertions grün         | Der gemeinsam verwendete Rückgabecode-Test prüft reale eigene Kindprozesse auch unter .NET Framework 4.8, korrekten Besitzer und idempotente Freigabe. Code `bd898d5906`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [TQ-27-F48](https://chatgpt.com/space/page_2629dc5364b0819191ea32ca454ab937) | 1 nativer Prüfeinstieg grün   | Launcher-Netzbindung, tatsächlich gebundene Übergabe-/Prüfprozesse, Downloadintegrität und Dialoginhalt unverändert tragfähig; alle nativen Teilprüfungen im vollständigen Projektaufruf grün. Code `67ae935092`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| [TQ-27-F52](https://chatgpt.com/space/page_27b37b0997b08191b71e489112aa2ecf) | 123 C#-Assertions grün        | Manifest-Negativfälle wählen feste Fixture-Pfade statt Positionen; zusätzlicher früher Ordner und eingerücktes JSON 123/123 grün, fehlende Elternprüfung rot; vollständiger Rückbau. Code `67ae935092`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [TQ-27-F53](https://chatgpt.com/space/page_f7b6d55dfbf48191803c3c433e83e43b) | 1 nativer Prüfeinstieg grün   | Reale eigene Pipes und Kindprozesse prüfen Freigabe, Bestätigung, Session, MSI-Daten und ursprünglichen Benutzer; tatsächliche Ablehnung bei fehlendem Startprivileg bleibt erhalten. Code `67ae935092`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [TQ-27-F54](https://chatgpt.com/space/page_5a238db87e588191a90b39c2e89d108f) | 1 nativer Prüfeinstieg grün   | Setup-Cache, gebundene Recovery-Ablauffolge und Umgebungs-/Diagnoseverarbeitung unverändert tragfähig; reale eigene Dateien und kontrollierte Callbacks, kein UAC- oder Installerstart. Code `67ae935092`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [TQ-27-F50](https://chatgpt.com/space/page_74bbec01df8c8191b01c0ba1c26595c9) | 82 C#-Assertions grün         | Binärformat, Längen, unabhängige Inhaltsintegrität und ungültige Randfälle sind echte Bündelverträge; synthetische Quellen bleiben bytegleich, keine Installation. Code `5213421a91`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [TQ-27-F51](https://chatgpt.com/space/page_7787ec4d65988191a034b40e23016a61) | 2452 C#-Assertions grün       | Native Sprach-, DPI-, Geometrie-, Fortschritts- und Fehlerprüfungen in DE/EN/FR unverändert tragfähig; feste Binär-/DPI-Bezugswerte gehören zum jeweiligen Prüfkern, kein Installerstart. Code `5213421a91`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [TQ-30-F02](https://chatgpt.com/space/page_563006e20f5881919821d19937252c16) | 1 Firefox-Fall grün           | Popup-Richtung, Nähe zum eigenen Feld und vollständige Sichtbarkeit ersetzen den zufälligen Abstand von exakt fünf Pixeln. Startsperre bei leerem Deck, gültige Auswahl und unabhängiger Corp-Slot bleiben geprüft. Gegenprobe: drei Pixel mehr Abstand grün; vorzeitige Startfreigabe rot, vollständig zurückgenommen. Code `eebd47fd43`.                                                                                                                                                                                                                                                                                                                                                                                    |
| [TQ-30-F04](https://chatgpt.com/space/page_9628499f089c8191a2f9ba9958de370d) | 8 Firefox-Varianten grün      | Zugesagte Serienwerte werden einzeln statt über eine feste Gesamtzahl geprüft. Nach Wiederöffnen muss die konkrete persönliche Deckoption ausgewählt bleiben. Acht Varianten grün; unveränderte Fälle aus der Basis wiederverwendet. Zusätzliche Serienoption grün, falsche Deckmarkierung rot; alle temporären Änderungen zurückgenommen. Code `eebd47fd43`.                                                                                                                                                                                                                                                                                                                                                                 |
| [TQ-30-F07](https://chatgpt.com/space/page_5253ddb4986c8191b7fef9eedd25138c) | 27 Firefox-Varianten grün     | Quellkarten werden innerhalb ihrer gebundenen Fläche am sichtbaren Titel ausgewählt; ergänzte zugängliche Raritätsangaben dürfen die Bedienprüfung nicht brechen. Karten-ID, Tooltip, Optionen, Auswahlreihenfolge und native/nummerierte Aktionsbindung bleiben erhalten. Sechs unveränderte Basisfälle und 21 weitere Varianten grün. Eine fremde Choice-ID wird rot erkannt; Gegenprobe bytegleich zurückgenommen. Code `fdbe3951b5`.                                                                                                                                                                                                                                                                                      |
| [TQ-30-F08](https://chatgpt.com/space/page_71e2b6f91a088191802f971792d21ebc) | 8 Firefox-Varianten grün      | Die fünf bestehenden Setbeschreibungen werden einzeln statt über eine feste Gesamtzahl geprüft. Acht ursprüngliche Varianten grün; zusätzliche Setbeschreibung bleibt grün. Eine veraltete positive Freigabe nach Platzverlust wird am weiter sichtbaren Spielfeld rot erkannt. Berechtigungen, Polling, Entwurfserhalt und fehlende Beta-Freigabe bleiben geprüft; Gegenproben bytegleich zurückgenommen. Code `5e294ad400`.                                                                                                                                                                                                                                                                                                 |
| [TQ-30-F05](https://chatgpt.com/space/page_8b84acf976d88191827543b42e1b4c7d) | 10 Browser-Varianten grün     | Neun Firefox-Varianten und eine Datenschutzvariante mit dem bestehenden getrennten Chromium-Paar grün. Seed-Ausschluss im tatsächlichen POST, gespeicherte gesperrte KI-Paarung, PIN vor Deckwahl, Reconnect, Listenfilter und DE/EN/FR sind bereits am Verhalten gebunden. Ein absichtlich tatsächlich mitgesendeter Seed bei reiner Menschenpartie wird rot erkannt; Eingriff bytegleich zurückgenommen. Kein Testpatch erforderlich. Code `1d6fa519d6`.                                                                                                                                                                                                                                                                    |
| [TQ-30-F09](https://chatgpt.com/space/page_1546cfb869348191accb5f55597069a6) | 14 Firefox-Varianten grün     | Die aktuellen 14 Varianten prüfen echte synthetische Requestpfade, CSRF-/Tokenbindung, Mailmodi, abgelehnten Versand mit identischem Wiederholungslink und Namenskollisionen. Eine im Browser tatsächlich versandte fremde Bestätigungskennung wird am Requestvergleich rot erkannt; Eingriff bytegleich zurückgenommen. Kein echter Versand und kein Testpatch erforderlich. Code `1d6fa519d6`.                                                                                                                                                                                                                                                                                                                              |
| [TQ-30-F11](https://chatgpt.com/space/page_ab90c086d4d48191b66b66a7c785535f) | 5 Firefox-Varianten grün      | Die Prüfung auf ausbleibendes Polling in einer verlassenen Ansicht verwendet die kontrollierte Browseruhr statt 3,3 Sekunden realer Wartezeit je Sprache. Exakte Paket-/Buildbindung, inkompatible Auswahl, Berechtigungsentzug, Zeitplanung und Layout bleiben erhalten. Drei geänderte Sprachvarianten sowie zwei unveränderte Layoutvarianten grün. Ein tatsächlich versandtes fremdes Paket trotz richtiger Auswahl wird rot erkannt; Gegenprobe bytegleich zurückgenommen. Code `78234019ba`.                                                                                                                                                                                                                            |
| [TQ-30-F06](https://chatgpt.com/space/page_3dc31aaa99988191884323ec215a2af2) | 3 Zwei-Browser-Varianten grün | Creditgewinn und akzeptierte Zurücknahme werden relativ zum synchronen Anfangsbestand geprüft. Chat, getrennte Sichten, Hidden Info, Reconnect, Serienfortsetzung und Deckpool bleiben erhalten. Alle drei Varianten mit dem bestehenden getrennten Chromium-Paar grün; nur die geänderte erste Variante erneut geprüft. Eine zusätzliche zulässige Voraktion bleibt grün, eine doppelte Creditaktion wird rot erkannt. Gegenproben bytegleich zurückgenommen; kein neuer Spieltest. Code `19dd9c9661`.                                                                                                                                                                                                                       |
| [TQ-30-F14](https://chatgpt.com/space/page_d83a5aae16448191af0f8fb933ce7ae2) | 9 Firefox-Varianten grün      | Neun ursprüngliche Varianten prüfen veröffentlichte und verworfene Entwürfe, Rücknahme, Zeitzone, getrennte Serveransichten, verworfene Navigation, bestätigte Einstellungen und schmale Layouts am Verhalten. Eine nach bestätigter Rücknahme stehengebliebene Meldung wird rot erkannt; Gegenprobe bytegleich zurückgenommen. Kontrollierte Listen-/Requestmengen sind echte Fixture-Verträge. Kein Testpatch erforderlich. Code `19dd9c9661`.                                                                                                                                                                                                                                                                              |
| [TQ-30-F12](https://chatgpt.com/space/page_f79598dc46a8819193444217589c1a7d) | 12 Firefox-Varianten grün     | Zehn eigenständige Komponentenvarianten und beide realen Kontorouten grün. Benannte Identitäten, deduplizierte Konten, Reauthentifizierung, tatsächliche Requests, abgelehnte Änderungen, Entwurfserhalt und schmale Tabellen werden bereits fachlich geprüft. Eine fälschlich erfolgreiche Bestätigung des abgelehnten Kontoschreibens wird rot erkannt; Gegenprobe bytegleich zurückgenommen. Kein Testpatch erforderlich. Code `994a13acb3`.                                                                                                                                                                                                                                                                               |
| [TQ-30-F13](https://chatgpt.com/space/page_f779d8b669d0819186d59c861ba81d74) | 5 Firefox-Varianten grün      | Die angebotenen Wartungssprachen DE/EN/FR werden einzeln und eindeutig geprüft; eine weitere Sprache darf hinzukommen. Alle fünf vorhandenen Varianten grün. Verzögerter Status, fehlende Berechtigung, Navigation, lokale Filter und nutzbare Teilbereiche bleiben geprüft. Zusätzlicher Menüeintrag grün; eine fälschliche Fertigmeldung bei unvollständigem Status rot. Temporäre Eingriffe bytegleich zurückgenommen. Code `59271c3a9b`.                                                                                                                                                                                                                                                                                  |
| [TQ-30-F15](https://chatgpt.com/space/page_d9b8882a3c6c8191b888b90cad03d477) | 3 Firefox-Varianten grün      | Profil, Quellmodus, Bildpaket und Ausgabeformat werden über ihre zugängliche Bedeutung statt über erste/zweite/dritte Kombobox gebunden. Beide Layoutvarianten und der reale Reiterwechsel grün. Zusätzliche Formularfelder bleiben grün; ein tatsächlich zweiter Job-POST wird an der Doppelstartprüfung rot erkannt. Eingabeerhalt, Upload, laufender Job, Ergebnis und Fehlerzustände bleiben geprüft; Gegenproben bytegleich zurückgenommen. Code `118db091c4`.                                                                                                                                                                                                                                                           |
| [TQ-30-F16](https://chatgpt.com/space/page_207d9d10899081918cb9cc936997b7e3) | 21 Firefox-Varianten grün     | Sprach- und Bildquellenoptionen werden einzeln statt über feste Gesamtzahlen geprüft. Die überlappungsfreie Kartensteuerung erlaubt die aktuelle gestapelte Anordnung; die alte erzwungene Links-rechts-Position war überholt. 17 App-Varianten und vier eigenständige Symbol-/Set-Hüllenvarianten grün. Zusätzliche Optionen bleiben grün; gekoppelte gespeicherte Tooltip-/Kartensprache wird rot erkannt. Aktuelle Originalbilder aus assets-game-v10 gebunden; Gegenproben bytegleich zurückgenommen. Code `507dbc2993`.                                                                                                                                                                                                  |
| [TQ-30-F17](https://chatgpt.com/space/page_c28e431bd08481918dba231033204399) | 12 Firefox-Varianten grün     | Neun eigenständige Katalog-/Motivvarianten und drei echte Deckeditor-Tooltipfälle grün. Dokumentierte Katalogbreiten, unabhängiges Scrollen, Bildbindung, genau eine angeheftete Vorschau sowie Maus, Tastatur und Touch bleiben erhalten. Ein falsches Motiv bei gleicher Boxgröße wird rot erkannt; Gegenprobe bytegleich zurückgenommen. Kein Testpatch erforderlich. Code `507dbc2993`.                                                                                                                                                                                                                                                                                                                                   |
| [TQ-30-F21](https://chatgpt.com/space/page_19437323f1488191ae351459279e6856) | 13 Firefox-Varianten grün     | 13 Varianten prüfen öffentliche Meldung und private Diagnose getrennt, Metadatenbindung, Fehler-/Duplikatrückgabe, Sitzungsheader, erneute eigene Einwilligung, technischen Ersatz und späten Widerruf. Ein tatsächlich ohne Zustimmung angehängter Diagnoseverweis wird am versandten Inhalt rot erkannt; Gegenprobe bytegleich zurückgenommen. Alle Anfragen synthetisch abgefangen, kein externer Versand. Kein Testpatch erforderlich. Code `507dbc2993`.                                                                                                                                                                                                                                                                 |
| [TQ-30-F20](https://chatgpt.com/space/page_a88291802fcc8191aef5718411da5c06) | 31 Browser-Varianten grün     | 27 eigenständige Geometrievarianten und vier echte Fenster-/Ressourcenstreifenfälle grün. Fortspalten, Rig-Zeilen, Auswahl, Klickdurchleitung, Viewport-Bindung, zwei Spielersichten, Fensterablösung und Wiederherstellung sichern echte Verträge. Ein bei gleichem Motiv blockiertes Klickziel wird rot erkannt; Gegenprobe bytegleich zurückgenommen. Kein Testpatch erforderlich. Code `cb5bde0028`.                                                                                                                                                                                                                                                                                                                      |
| [TQ-30-F18](https://chatgpt.com/space/page_afa767de09808191bb38c6bd6be548a2) | 12 Browser-Varianten grün     | Neun App-Varianten und drei Porträtvarianten grün. Benötigte Optionsreiter und Spielbereiche werden einzeln statt über Gesamtzahlen oder Inhaltspositionen geprüft. Tastaturwechsel, gespeicherte Einstellungen, stumme Audioautomation, Originalbilder, lokaler Import, Offline-Wiederherstellung und Kontoisolation bleiben erhalten. Zusätzliche Bedienelemente bestehen; fehlende Pflichtbereiche scheitern in beiden geänderten Fällen. Gegenproben bytegleich zurückgenommen; beide unverfälschten Fälle danach grün. Code `86ae74f88a`.                                                                                                                                                                                |
| [TQ-30-F19](https://chatgpt.com/space/page_95893523d6d08191991b7c89fd912c80) | 13 Browser-Varianten grün     | Zehn App-/Touchvarianten und drei eigenständige Hand-/Aktionsvarianten grün. Menü und Aktionsmarker prüfen Nähe, Zentrierung und Überlappungsfreiheit statt zufälliger Vier-/Sechs-Pixel-Abstände; die Handkartenzahl muss unter dem Kartenbereich und innerhalb der eigenen Hand stehen. Dokumentierte Sechs-Grad-Fächer, Zehn-Pixel-Dockbindung und kontrollierte Kartenmengen bleiben streng. Größere harmlose Abstände bestehen; eine falsche Kartenaktion und ein überlappendes Menü scheitern. Gegenproben bytegleich zurückgenommen, beide geänderten Fälle anschließend grün. Code `36ee837bea`.                                                                                                                      |
| [TQ-30-F22](https://chatgpt.com/space/page_dc16f88be9488191aeee789dc22c9839) | 23 Browser-Varianten grün     | Alle 23 ursprünglichen Varianten sind abgedeckt: elf aktuelle Fälle grün (zehn im Browserlauf, Deckvalidierung gezielt separat), zwölf unveränderte Fälle aus BT-167 bis BT-170 mit einzelnen nativen Ergebnissen wiederverwendet. Profilbereiche werden einzeln gebunden; Kontostatistik prüft exakte Einzelwerte und verwendet aktuelle Sprachschlüssel. Der Test öffnet die Aufgabe bei Kontospielenden im aktuellen Partie-Menü. Zusätzliche Profilbereiche bestehen; falsche 11 statt 1 und eine gesperrte Aufgabe scheitern. Gegenproben bytegleich zurückgenommen, alle unverfälschten Fälle danach grün. Der parallele main-Stand ist abgeglichen; neue Testdeklarationen wurden nicht eingeführt. Code `ad63746300`. |

Die Detailbelege liegen unter `docs/Berichte/Better-Tests-Abgleich311/Lokal-29/`.
Auftragsseite und bestehendes Dot-Archiv führen die gebundenen Einzelabnahmen.

### Lokale Restarbeiten F44/F45 und F42 · 30.12.2026

F45 ist mit vier grünen Originalsmokes in `38d7c65c5a` übernommen. Releaseoutput und native Komponenten stammen aus dem sauberen Stand `d11a53be2e` (1.0.14100). First-Run erhält bestehende synthetische Credentials, der Launcher prüft Recovery und freien Stopp; der Produktsmoke bestätigt 2.930 Bildantworten und 66 Vorschauen. Der Update-Smoke weist falsche Integritätsangaben ab und verlangt den gebundenen Parent-/Proceed-Vertrag. Seine Ausgabe `rollback=contract-only` verhindert eine Verwechslung mit einem ausgeführten Rollback. Nachweise: `docs/Berichte/Better-Tests-Abgleich311/Restarbeiten-3012/F45-Abnahme.json`. Gesamtstand nach F45 und anschließend F42: **485 abgenommen, 15 offen**.

Die frühere FR-Layoutdiagnose von F42 betraf einen zusätzlich aufgerufenen Renderpfad mit anderer Typografie. Die unveränderten Originaltexte von MW-C29/C32 bestehen im zuständigen FR-Rohlingpfad mit Barlow Condensed bei 32/32,5 Pixeln (Minimum 28). Die Textentwürfe und ihre inzwischen gelieferte Dot-Nacharbeit werden deshalb nicht benötigt; Originaltexte und veröffentlichte FR-Bilder bleiben erhalten. Die verbleibende Operationsregression verwendet den unveränderten nativen Produktions-CLI gezielt für ihre zugesagten DE/EN-Fassungen und prüft gebundene Originalbytes. Eine echte Regeltextabweichung wird rot; nach bytegleichem Rückbau ist derselbe Fall grün. Der deutsche MW-R22-Kostenfix erzeugt weiterhin exakt das bereits geprüfte Bild. Sein v11-basierter Release wurde nach konkreter Freigabe gesichert, veröffentlicht, attestiert und nach main übernommen.

F44 deckte einen echten Buildfehler auf: `storage-admin.mjs` fehlte die im
Server bereits vorhandene Bindung von `__NETGRID_DECK_RELEASE__`. Die echte
Sicherung scheiterte deshalb mit `performance_build_missing`. Die Bindung am
CLI-Baueinstieg ist korrigiert, der Sicherungstest bleibt erhalten. Der alte
Release-CLI scheitert in der gezielten Gegenprobe, die korrigierten tatsächlichen
Release-CLIs sichern erfolgreich. Beide neuen Artefaktsätze sind mit dem
unveränderten Builder einschließlich freigegebener, serialisierter Typprüfung
gebaut; der zweite echte Quellstand ergänzt den dauerhaften Runbook-Vertrag.
Die Gastmatrix unter `output/windows-sandbox-e2e/f74d65b5cef24667b7d4a5bc0c1a70b0`
bestätigt alle 16 vorhandenen Prüfbereiche und den Rückbau auf sauberem Windows
11 ohne Entwicklungswerkzeuge. 13 in den gemeinsamen Ergebnisordner gesicherte
MSI-Logs sind anhand ihrer Bytezahlen und SHA-256 nachgeprüft. Die unveränderten
grünen Teilbereiche werden nicht für die noch fehlenden Updater-Rollbacks
umgedeutet. Integration des Ursachenfixes und der Nachweissicherung:
`00f9d9c3f8ab44909eeea9dec4144980573cf147`.

Auch die weiteren lokal ausführbaren Originalprüfungen sind abgeschlossen:
sieben Sprachprüfungen einschließlich Reparatur und DE/EN/FR-Verknüpfungen,
fünf Standardbenutzerprüfungen mit erstmals erzeugter SQLite-Datei ohne
Administratorrechte sowie Private-/Public-LAN mit Loopback 200/200/503 und
Maintenance-Abweisung 403 vom Host. Eine temporär falsch als Public deklarierte
erreichbare Instanz wird rot erkannt; der eigene Eingabebeleg wurde bytegenau
zurückgesetzt. Installationen, Testkonto, Prozesse, Ports und Gast-Firewall sind
zurückgebaut; der eigene Gast ist geschlossen. Gebundener Beleg:
`docs/Berichte/Better-Tests-Abgleich311/Restarbeiten-3012/F44-Teilabnahme.json`,
SHA-256 `8cdbcc4be251b4e21428785a7ae17797db835fe13e945b8878b6850e791e79b3`.
Der ursprüngliche Gesamtauftrag ist damit zu sechs von acht Etappen abgenommen.
Der lesende GitHub-Abgleich vom 30.12.2026 zeigte nur 1.0.13079 und 1.0.12913;
der Bildrelease erteilt keine Freigabe zur Programmveröffentlichung.

Am 01.01.2027 ist der Ersatz für den alten Rollback-Helfer aus
`codex/better-tests-f44-handoff-0101` nach ausdrücklichem Übernahmeauftrag
lokal nach `main` übernommen. Der geprüfte Code liegt in `ed905ec20c`.
Die [operative F44-Anleitung](../../runbooks/windows-release-output.md#f44-marker-und-automatischer-rollback-über-den-echten-launcher)
führt die drei Gastphasen `Prepare`, `Observe`, `Finalize`. Der Helfer bindet
den regulären Launcher und den echten GitHub-Kandidaten, verändert erst nach
verifiziertem Snapshot seinen eigenen Marker und blockiert vorübergehend nur
den isolierten Webport. Der unveränderte Updater muss Programm und Daten
selbst zurückholen. Gesamt-Erfolg setzt zusätzlich nachgewiesenen Rückbau
voraus. Der Hoststarter erzeugt nur Eingaben und eine `.wsb`, startet jedoch
keinen Gast. Ein zusätzlicher Build oder Release ist dafür nicht beauftragt.

Die gezielte Prüfung umfasst zwölf grüne Helferfälle: sieben bestehende
MSI-Helferfälle und fünf Regressionen für Marker, Kandidaten-/Prozessbindung,
Hostabweisung und PowerShell-Syntax. Die SQL-Gegenprobe erkennt den veränderten
Marker und akzeptiert erst wieder den Originalwert; sie ist ausdrücklich kein
ausgeführter Updater-Restore. Die vorhandenen echten Metadaten 1.0.14117 und
1.0.14118 erfüllen die Eingabebindung. Es wurde weder ein Windows-Gast noch ein
Build oder vollständiger Typecheck gestartet. F44 07/08 bleiben bis zum
passenden regulären Release und dem echten gebundenen Lauf offen; 01–06 bleiben
gültig. Keine Archivierung und keine Veröffentlichung.

Die vollständige native Matrix benötigte 3.703 Sekunden, der Sprachtest rund
21 Minuten. Hauptaufwand sind wiederholte echte Installationen und Reparaturen
der etwa 2 GB großen Pakete. Diese Messungen gelten für das benannte Paar und
diese Umgebung. Native Gesamtläufe künftig vorab mit diesem Aufwand einplanen;
sie bleiben ausdrücklich beauftragte Abnahmen und keine Routine nach jeder
Testtextänderung. Es wurden keine neuen Testdeklarationen oder Spiele erzeugt.

### Seit dem Ausgangsstand hinzugekommene Tests

Eine statische Git-Bauminventur vergleicht den ursprünglichen Commit
`3301605ede1b59c2661b6a1f73c986fa0032fb61` mit lokalem `main` bei
`d6fe31263ceeff9c05c0c5bd736c6093b366aee7`. Gezählt werden versionierte Pfade
nach `\.(test|spec)\.([cm]?[jt]sx?)$`, ohne Ausführung oder Vitest-Discovery.

| Bereich                     |    Damals | Vergleichsstand | Neue Pfade | Entfallene Pfade |
| --------------------------- | --------: | --------------: | ---------: | ---------------: |
| Web                         |       585 |             678 |         93 |                0 |
| Server                      |        88 |             117 |         30 |                1 |
| KI                          |     1.753 |           1.832 |         79 |                0 |
| Engine                      |       565 |             594 |         29 |                0 |
| Browser                     |        41 |              60 |         19 |                0 |
| Root/Werkzeuge ohne Browser |       375 |             426 |         51 |                0 |
| Studio                      |        47 |              48 |          1 |                0 |
| Weitere Pakete              |        58 |              67 |          9 |                0 |
| **Summe**                   | **3.512** |       **3.822** |    **311** |            **1** |

Dateiteilungen und Umbenennungen können neue Pfade erzeugen. Zusätzlich haben
2.306 der weiterhin vorhandenen Pfade andere Git-Blobs als damals; darunter
sind bereits überarbeitete Tests und spätere Produktanpassungen. Keine dieser
Zahlen ist eine Zahl ungeprüfter Fälle oder ein Qualitätsurteil. Python,
PowerShell und C# sowie anders benannte Prüfeinstiege fehlen in diesem Filter
und müssen über ihre eigenen Inventare und Discovery-Verträge erfasst werden.

Die ursprüngliche Auftragsübersicht nennt 3.514 Dateien, ihre lokale datierte
Dateiliste enthält 3.422 Zeilen und entspricht nicht demselben Git-Baum.
Diese historischen Angaben werden deshalb nicht als aktuelle Vollständigkeits-
oder Abnahmezahl fortgeschrieben. Die obige Vergleichszahl hat einen expliziten,
wiederholbaren Filter. Die ursprünglichen Bereichsinventare im Space behalten
ihren Wert für die Zuordnung konkreter Aufträge.

### Abgeschlossener Abgleich und neue P3-Pakete

Die 311 Pfade sind vollständig mit 332 bestehenden Auftrags-/Bestandsseiten,
der ursprünglichen Dateizuordnung und den jeweils gebundenen Git-Inhalten
abgeglichen. Maßgeblicher Prüfquellstand ist
`472c7e8980d73f62b8db779d49a838279437bba1`; alle 311 Dateien waren gegenüber dem
obigen Vergleichsstand unverändert. Die maschinenlesbare
[Datei- und Auftragszuordnung](test-assignments.json) hält jeden Pfad, Blob,
SHA-256, Abnahmebezug und genau abgegrenzten neuen Schreibbereich fest.

| Einordnung am gebundenen Quellstand | Dateien | Behandlung                                                                                                                                     |
| ----------------------------------- | ------: | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Bereits abgenommen                  |      24 | 16 exakte Blob-Bindungen, zwei rein technische Folgedifferenzen und sechs unverändert ausgegliederte Dateien. Keine neuen Aufträge.            |
| Bereits offen beauftragt            |      10 | Bestehende TQ-27-/TQ-30-Aufträge bleiben zuständig. Keine Doppelvergabe.                                                                       |
| Neuer Prüfumfang                    |     277 | BT-001 bis BT-170. Bei sieben Dateien ausschließlich neue oder später veränderte Teilbereiche; abgenommene Altbereiche bleiben ausgeschlossen. |

Die 170 neuen Seiten sind gespeichert, sämtliche Pfade, Prüfsummen,
Teilbereichszeilen und Status wurden rückgelesen. Bei der Ersteinreihung stand jeder Link genau
einmal in der Warteschlange. Die bisherigen Blöcke und ihre Reihenfolge
blieben erhalten. Die vollständige
[Zuordnung und Quellbereitstellung im Space](https://chatgpt.com/space/page_f48d1f249dbc819190a0cac68cc10096)
verknüpft bestehende Abnahmen, laufende Aufträge und neue Pakete.

Beim abschließenden Abgleich mit `main` auf
`6e8015dfd5aeafaf1dfc4fe326d5b8b5cd8297eb` waren zwei dieser Dateien entfernt:
`scripts/meister-prognose/capture.test.mts` und
`scripts/meister-prognose/first-blood.test.mts`. Commit
`e7ccf17ab01d5b92e4b6cfde3a8163e2686b3af2` entfernt die abgeschlossenen
Meister-Versuchswerkzeuge. Deshalb ist
[BT-141](https://chatgpt.com/space/page_01bd5aac2218819190cbea5de2d88232)
auf Auftragsseite und Liste **ENTFALLEN · P3 · nicht ausführen** gesetzt.
Die alten Dateien werden für Better Tests nicht wiederhergestellt.
Auf diesem Stand waren die anderen 309 der 311 Pfade gegenüber dem gebundenen Quellstand gleich.
Sieben später hinzugekommene Testpfade stehen außerhalb dieses festen Umfangs
und sind im Register als nächste Nachpflegegrenze benannt.

Eine weitere Paralleländerung bis zum Abschlussstand
`1de074ee2b` betrifft `packages/shared/src/chronicle-sequence.test.ts`:
`cb14b6ba60741acf072e8ee639668344eccb9e5e` ergänzt dort CHR-11c.2-Nachweise.
Die vollständige lokale Fassung von
[BT-122](https://chatgpt.com/space/page_8d4375309cfc8191909ad54ba3c1c807)
wurde einschließlich CHR-11c.2 abgeglichen. Die 46 Varianten bestanden
unverändert. Der ursprüngliche Quellbeleg bleibt im Register erhalten.

Von den 169 nach BT-141 verbliebenen Paketen für 275 vorhandene Dateien sind
inzwischen alle abgenommen. Die fünf zuletzt offenen Pakete BT-003, BT-093,
BT-097, BT-096 und BT-095 sind auf aktuellem Stand lokal geprüft, in `main`
und jeweils genau einmal im bestehenden Dot-Archiv. Das Register bindet
ihre heutigen Dateien und Einzelbelege an die tatsächlichen Git-Blobs.

| Auftrag | Deklarationen | Unterschiedliche lokale Varianten | Ergebnis                                                                                              |
| ------- | ------------: | --------------------------------: | ----------------------------------------------------------------------------------------------------- |
| BT-003  |             1 |                                 1 | Private Maestro-/SQLite-Belege unverändert bestätigt.                                                 |
| BT-093  |             2 |                                 2 | Gebundene native Protokoll-, Fort- und Parent-Prüfungen unverändert bestätigt.                        |
| BT-097  |             6 |                                10 | Heutige Datei `meister-campaign.native.test.ts` einschließlich jüngerer Vergleichskorrektur erhalten. |
| BT-096  |            11 |                                15 | Konsolidierter Restpatch übernommen; Choice-ID-Felder im Test vor Auswertung typgeprüft.              |
| BT-095  |             8 |                                22 | Dots Teilpatch ergänzt und alle sieben Restdeklarationen geschlossen.                                 |

Die **28 bestehenden Deklarationen mit 50 unterschiedlichen Varianten** sind
grün. Die Änderungen betreffen ausschließlich zwei Testdateien. Feste Credit-,
Draw- und Umleitungskennungen werden durch die tatsächlich gewählte Option mit
Typ, Quelle und Menge gebunden; Bestände hängen nicht mehr von der Map-Reihenfolge
ab. Die heutige 6/12-Credit-Abgrenzung, verdeckter Einbau, Planbindung, reale
Kosten und Replays bleiben erhalten. Drei weitere Credit-Kennungen im
BT-095-Rest wurden lokal korrigiert.

Temporäre Gegenproben in drei vorhandenen Fällen bestätigen Umbenennung und
Umordnung als zulässige Variation; andere reale oder fehlende Angebote lassen
die ursprünglichen Assertions scheitern. Die Quelldateien wurden bytegenau
zurückgesetzt. Die gezielte strikte Typprüfung mit den zwei geänderten Dateien
als Einstiegspunkten fand vier neue Diagnosen im gelieferten Choice-Patch.
Explizite Array-Prüfungen an den unbekannten ID-Feldern beheben sie; die letzte
Typprüfung blieb ohne Diagnose. Vier betroffene Fälle wurden anschließend
erneut grün bestätigt. Diese Wiederholungen sind keine zusätzlichen Varianten.
Keine neuen dauerhaften Testdeklarationen, Produktänderungen oder Originalpartien.

Die Codeänderungen aus `c747d2ac0e`, `4b88dab8f3` und `18201a1aed` sind über
`1238fbacbed902228c22791a5ba27771f2bac2ff` in `main`. Die gebundenen Einzelbelege
liegen lokal unter `docs/Berichte/Better-Tests-Abgleich311/Fuenf-0101/` und sind
auf jeder Auftragsseite vollständig privat zurückgelesen. Archiv und offene
Liste sind abgeglichen; eine weitere lokale Gesamtabnahme ist dadurch nicht
angeordnet.

### BT-171: kontrollierte native ICE-Stellungen

[BT-171](https://chatgpt.com/space/page_e5bc7601565c8191820569ce15cd9d9e) ist
vollständig lokal abgenommen. Nur die vorhandene Testdatei
`packages/ai/src/simulation/corp-ice-installation.native.test.ts` wurde geändert;
eine Deklaration mit beiden Maestro-Varianten bleibt erhalten. Benannte
Anfangsstellungen ersetzen lange freie Verläufe und feste Aktionsnummern.
Nur der ausdrücklich synthetische Anfang wird als Fixture eingesetzt.
Planung, legale Befehle, Kosten, tatsächlicher Einbau, Zufallsbeleg, Mitschnitt
und Replay laufen nativ. Die kurze HQ-Vorgeschichte wird tatsächlich ausgeführt
und mit wiedergegeben.

Rock Is Strong wird nach F&E eingebaut; die HQ-Vorbereitung wird angeboten und
danach ausgeschlossen. Zwei sichtbare F&E-Interfaces begründen die Auswahl.
Ein echter HQ-Zugriff und ein besetztes geschütztes Fort erzeugen den Fall
P3/hq_exposure/r1 mit ausgeführtem Geldgewinn für den Wertungsauftrag.
Die reine F&E-Finanzierung mit Aktivierungslücke 3 bleibt ohne ICE-Einbau.
Auch die bisherigen Prüfungen von Auslosung, Empfehlung, Rangfolge, neuem
Fort, Kampagne, Einnahmen und veränderten Belegen bleiben erhalten.

Beide Originalvarianten bestehen nach den parallelen main-Änderungen.
Zuletzt 995/1.105 ms Testkörper, zusammen 2,10 s; Gesamtstart einschließlich
Importen 29,63 s. Die gezielte strikte Typprüfung meldet keine Diagnose.
Eine umgeordnete Hand bleibt 2/2 grün. Falscher Fort- und Finanzierungsbezug
scheitern jeweils in beiden Varianten an `ice_remote_need` beziehungsweise
`economy_receipt`. Temporäre Gegenproben sind vollständig zurückgebaut.
Codecommits `ea8a6fa87d` und `3b94fd5d17`, endgültiger Test-Blob
`fbf6809c31cb3bc928d13469e8ede71691c0de5f`, SHA-256
`1d61d170d20cc8e31ab9dc34cd19f05b9c4736ff70612427f03308900784b5c8`.
Eine projektweite CI-Beschleunigung ist daraus nicht abgeleitet.

### F07: vorbereiteter Linux-Nachweis R4

[TQ-24-F07](https://chatgpt.com/space/page_0d64648ad8e88191bceaadcb705d6fe8)
bleibt insgesamt offen. R3 belegt bereits Linux/Node/OpenSSL, einen lokalen
Listener, 12.285 Originalpfade und 20.439 aufgelöste Importkanten. Die Ursache
des blockierten GitHub-Zugriffs beim letzten Start ist nicht prozessbezogen
bewiesen.

R4 liefert die vorhandene Produktionskonfiguration `NETGRID_SERVER_BUILD_INFO`.
Damit wird im unveränderten Buildmodul der Git-Lesepfad nicht gewählt.
Die Eingabe beschreibt R3: Basis `e0a91791bb0d75aa811fe02d6277f92474810523`,
Buildnummer 13949, Commitdatum `2026-12-30T06:46:12+01:00`, `dirty:true` wegen
des bereits bereitgestellten Patches. Der Originalbaum bleibt
`f023efedae6b0847a8335ee13b67276116a245bc`. Das tatsächlich geladene Originalmodul
mit eingebetteten Metadaten und die bestehende gezielte Metadaten-Unit sind
lokal geprüft; dies sind keine Linux-HTTP-Abschlüsse.

Die vollständige private Auftragsseite enthält die ausführbare Vorprüfung
(3.814 Byte, SHA-256 `0796d137894022eb395b111dc43d6c15fe7b2986951fa476b3461804699786f5`)
und den Shellablauf mit Abbruch bei jedem Fehler. Vor dem einen nativen
Zweierfilter sind vollständige Originalquellen sowie Linux-/Node-/OpenSSL-/
POSIX-/Listenerbedingungen nachzuweisen. Beide Originaldateihashes und der
geladene Metadatenwert werden kontrolliert. Der lokale Modus
`--metadata-only` meldet ausdrücklich ungeprüfte Linux-Bedingungen und null
ausgeführte HTTP-Fälle. Originaltest und Plattformguard bleiben unverändert.
Eine neue Plattformblockade beendet den Versuch. Erst zwei tatsächlich
bestandene native Varianten erlauben die Gesamt-Abnahme und Archivierung.
F44 und die dafür bewahrten Windows-Releaseartefakte bleiben erhalten.

**BT-098 bis BT-105.** Die acht Aufträge decken 124 Varianten ab. Für 102
lagen erfolgreiche Dot-Nachweise vor. Alle 22 verbliebenen Zeitüberschreitungen
bestanden mit dem bestehenden Paketbefehl und 30 Sekunden je Fall. Die lokale
Prüfung der geänderten Deklarationen umfasst 37 Varianten, eine davon auch in
den 22. Insgesamt bestanden 58 verschiedene lokale Varianten. Die strikte
Typprüfung der acht geänderten Testdateien mit ihren Importen blieb fehlerfrei.
Die Zuordnung steht im [Register](test-assignments.json) unter `localAcceptance`.

Die Prüfungen unterscheiden insbesondere die tatsächlich gewählte Wertung
von einem zweiten, bereits ausgeschlossenen Projekt (M), den besten freien
Projektpfad von einer Wahl nach festgelegtem Einkommen (N) und das konkret
verglichene Fort vom zuvor ausgewählten Fort (T). Der Paketaufruf behält
seine Zeitgrenze. Aus einer Überschreitung der fünf Sekunden im direkten
Vitest-Aufruf allein folgt kein fachlicher Fehler.

Die Dateipfade der Meister-Aufträge beziehen sich auf den gebundenen
Ausgangsstand. Bei der lokalen Abnahme die Testnamen in den
[aufgeteilten Stellungsprüfungen](../ai/projekt-meister.md#aktuelle-stellungsprüfungen)
zuordnen. Das Register behält die ursprünglichen Pfade und Prüfsummen.

Für die **13 freigegebenen Pakete** führen im [Register](test-assignments.json)
`meisterDRelease` und je Auftrag `currentScopes`. Der private Patch
`BT-Meister-b880cb4b59.patch.txt` rekonstruiert aus `e0a91791bb` den Stand
`b880cb4b59`. Git-Tree, Dateiprüfsummen und 78 eindeutige Deklarationen
in vier Dateien sind abgeglichen. In BT-097 wurde der Vergleich der
Kampagnenfortsetzung umbenannt und fachlich geändert. Die sechs zusätzlich
angelegten Tests in der Meister-Datei und die früheren Abnahmen F06 und F73
bleiben ausgeschlossen. Die [Abnahme von D](../ai/projekt-meister.md#was-sich-seit-der-modulprüfung-geändert-hat)
gab die Testpflege frei. Die lokale Abnahme dieser 13 Testaufträge ist
inzwischen vollständig abgeschlossen; die ursprüngliche Quellenbindung bleibt
für die Zuordnung erhalten.

Der ursprüngliche private Quellpatch rekonstruiert den festen Prüfstand aus dem
für Dot erreichbaren GitHub-Commit
`c29236255e0507285a6b1f549ab1c8de5afab0f1`. Seine 1.192.682 Byte und SHA-256
`c0abbb5f3e2ac208dfdedd7bf98a8ab2331271e5dd80b90b712b88e6224b10f0` sowie der
erwartete Git-Tree `1288769dd60da2c4755838e5de6712d27aa3db48` sind im Register
und auf den übrigen Auftragsseiten gebunden. Der Patch wurde mit einem separaten
Git-Index rekonstruiert und vollständig aus dem Space zurückgelesen. Das ist
keine Freigabe, alte Quellen über neuere Änderungen zu spielen. Vor der
Bearbeitung und lokalen Übernahme Quellstand und Status erneut abgleichen.

Die ursprüngliche Übergabe belegt die Zuordnung, keine fachliche Abnahme.
Für diese Übergabe wurden keine Tests, Typechecks, Partien oder Trainingsserien
ausgeführt. Die späteren lokalen Abnahmen sind oben getrennt ausgewiesen.
Neue Fälle in älteren Dateien und weitere nach
dem festen Vergleich hinzugekommene Tests bleiben Aufgabe der laufenden Pflege.

### Für Dot bereitgestellte Voraussetzungen

Für BT-003, BT-093 und BT-095 bis BT-105 sind 20 originale JSON-Importdateien
aus dem bereits gebundenen Tree bereitgestellt. Die komprimierte Anlage hat
511.964 Byte. Manifest, sicheres Materialisierungsskript und die eindeutige
Zuordnung aller 78 Deklarationen in vier Dateien sind auf der bestehenden
[Quellseite](https://chatgpt.com/space/page_f48d1f249dbc819190a0cac68cc10096) verlinkt.
Alle fünf Anlagen einschließlich des gesonderten FR-Pakets wurden vollständig
privat zurückgelesen; Dateigrößen und SHA-256 stimmen. Der Code-Ausgangsstand
bleibt unverändert. Spätere Änderungen auf main werden bei der lokalen
Abnahme abgeglichen. Die Lieferung belegt Quellenverfügbarkeit, keine neue
Testausführung oder Abnahme.

TQ-24-F07 verwendet für seine beiden offenen nativen Linux-HTTP-Varianten den
oben beschriebenen R4-Auftrag. Windows-Metadatenprüfungen ersetzen die
tatsächliche Linux-Ausführung nicht. Frühere Quellen- und Umgebungsnachweise
gelten jeweils nur für ihren gebundenen Stand.

Für F42 erhält Dot nur den unabhängigen Text-/Regelgleichheitsreview der
vorhandenen französischen Entwürfe MW-C29/C32. Die neun gebundenen Quellen
enthalten aktuelle CardSpecs, Entwürfe und die maßgeblichen Sprachverträge.
Nativer Satz, Originalschriften, aktuelle Bildbindung und konkrete Sicherungs-/
Veröffentlichungsschritte bleiben lokal. F44/F45 benötigen weiterhin ihre
zusammengehörigen Windows-Release-/Gastartefakte. Die lokale Codex-Abnahme und
gezielte Integration aller späteren Dot-Rückgaben bleiben getrennte Schritte.

## Fortsetzung und Abnahme

1. Vor dem nächsten Paket diese Seite, die aktuelle Dot-Liste und die betroffene
   Auftragsseite prüfen. Ausführbare P1/P2-Arbeit hat Vorrang vor dieser P3-Pflege.
2. Für den gewählten Bereich aktuelle Testpfade und benannte Teilbereiche mit
   dem [Zuordnungsregister](test-assignments.json), bisherigen Schreibgrenzen
   und Abnahmen abgleichen. Neue, geänderte,
   verschobene und bereits abgenommene Fälle unterscheiden. Doppelte Vergabe
   vermeiden; weder Dateialter noch ein grüner Lauf ersetzt diese Zuordnung.
3. Ein kleines Fachpaket mit fester Basis, Prüfgegenstand, Quellen, Schreibgrenze,
   benötigter Umgebung und passender Prüfung verwenden. Bestehende Aufträge
   fortführen. Die bloße Größe eines Rückstands löst keine neue Auftragsserie aus.
4. Rückgaben gegen den heutigen Vertrag prüfen: gültiges Verhalten erhalten,
   harmlose Kopplung entfernen, reale Produktfehler und fehlende Voraussetzungen
   getrennt ausweisen. Gezielte Positiv-/Negativnachweise und bei Änderungen
   geeignete Gegenproben bewerten; gültige unveränderte Ergebnisse wiederverwenden.
5. Bei Laufzeitauffälligkeiten vorhandene Messdaten auf vergleichbaren Ständen
   prüfen. Setup/Import, Testkörper, I/O, Prozessstart, Isolation und Shard-Wartezeit
   auseinanderhalten. Eine Beschleunigung mit unveränderter Fehlererkennung
   belegen; vollständige lokale Läufe bleiben ausdrücklich freigabepflichtig.
6. Nur den geprüften, freigegebenen Stand integrieren. Quellstand, Prüfumfang,
   Ergebnis und offene Grenzen in die zuständige Dokumentation übernehmen.
   Dot-Status und lokale Abnahme getrennt halten; erst vollständig abgenommene
   Aufträge abhaken und ins bestehende Archiv übernehmen.

Eine Bestandsrunde ist abgeschlossen, wenn ihr genauer Umfang zugeordnet,
fachlich geprüft und lokal abgenommen ist oder konkrete offene Bedingungen
ausgewiesen sind. Better Tests bleibt danach als laufende Pflege bestehen:
Neue Tests werden bei ihrer Erstellung und betroffene bestehende Tests bei
Änderungen an diesem Maßstab gemessen. Regelmäßige automatische Vollprüfungen,
neue Zeitpläne oder neue Tests sind dadurch nicht angeordnet.

## Dokumentation und benötigte Nachweise

Diese Seite ersetzt eigenständige Projekt-, Fortschritts- und Abschlussfassungen.
Nach jeder Etappe die gültigen Aussagen aktualisieren; die Chronologie bleibt
in Git. Wiederverwendbare Regeln gehören in den Testvertrag, Ausführungsabläufe
ins Test-Runbook. Auftragsseiten dienen laufender Bearbeitung und Abnahme.
Das [bestehende Dot-Archiv](https://chatgpt.com/space/page_6b28008d67c48191b58190902db1f19e)
ist keine zweite führende Projektbeschreibung.

`test-assignments.json` ist die ergänzende aktuelle Arbeitsgrundlage für
Deduplizierung und Abnahme der 311 Pfade. `status` und `statusAtHandoff`
bewahren die gebundene Erstzuordnung; `currentState` und gegebenenfalls
`currentStatus` führen nachträgliche Änderungen. Bei Rückgaben den betroffenen
Eintrag mit Quellbindung, Abnahme und verbleibendem Teilbereich fortschreiben.
Ein grüner Funktionstest allein ist keine Testqualitätsabnahme. Nach Änderungen
der Zuordnung die weiterhin benötigte Space-Fassung und ihre Prüfsumme ebenfalls
aktualisieren; keine separate fortlaufende Protokollsammlung anlegen.

Vor der Bestätigung einer Abnahme die tatsächlichen Dateiinhalte über Git-Blob
und SHA-256 an den benannten Commit binden und dessen Übernahme nach `main`
prüfen. Die 29 lokalen Abnahmen enthalten 100 solche Dateibindungen;
der vollständige Abschlussabgleich bestätigt alle Bindungen.

Für offene Abnahmen bleiben derzeit insbesondere folgende lokale Quellen nötig:
Die aktuelle Materialübergabe liegt unter `Better-Tests-Abgleich311/Dot-Voraussetzungen-3012/`.
Sie enthält gebundene Eingabedateien, keine zusätzliche fortlaufende Berichtsfassung.
Nach Abschluss der betroffenen Aufträge ihre weitere Referenznutzung prüfen.

| Quelle unter `docs/Berichte/`                    | Fortbestehender Zweck und Ende des Bedarfs                                                                                                                                                                                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Better-Tests-Abgleich311/Lokal-121/`            | Einzelbericht, Zuordnung, Gegenproben und Integrationsnachweise für 122 Abnahmen. Hilfsskripte und doppelte Diagnoseausgaben sind nach der Integration entbehrlich.                                                                                                  |
| `Better-Tests-Abgleich311/Lokal-29/`             | Gebundene native Ergebnisse, Gegenproben, Wiederverwendungs- und Rückbaunachweise für die 29 Archivabnahmen. Hilfsskripte, wiederholte Konfigurationen und redundante Textlogs sind nach Prüfung der JSON-Belege entbehrlich; Löschung erst nach konkreter Freigabe. |
| `Better-Tests-Abgleich311/`                      | Originalinventar, Quellenpatch und Rücklesebelege für die aktiven BT-Aufträge. Bis zur passenden lokalen Abnahme beziehungsweise bestätigten Ablösung ihrer Quellbindung erhalten; Register und führende Seite ersetzen dauerhaft die Zwischenstände.                |
| `Dot-Blockaden-2026-12-29/MW-R22/` und `Rahmen/` | Bildfreigabe, Rücksicherung, native Layoutfehler und unübernommener Testentwurf. Bis Veröffentlichung/Integration und Klärung der F42-Restpunkte erhalten; notwendige Wiederherstellungsnachweise danach nach dem Bildvertrag sichern.                               |
| `Dot-Testreview-2026-12-27-F34-F43/`             | Originalquellen und Diagnosen für die noch offenen Plattform-/Datenpakete. Je abgeschlossener Abnahme prüfen, welche Einzeldatei weiter gebraucht wird.                                                                                                              |
| `Dot-Testreview-2026-12-24/`                     | Teilweise noch Quelle für offene Linux-HTTP-Abnahme. Abgeschlossene Web-/Browserprotokolle darin begründen keine Aufbewahrung des gesamten Ordners auf Dauer.                                                                                                        |

Ältere Abnahmeberichte, Patchkopien, Zwischenausgaben und Übernahmeprotokolle
haben nach Sicherung ihrer weiter gültigen Erkenntnisse keine pauschale
Aufbewahrungspflicht. Vor einer Bereinigung ihre konkreten Inhalte, eingehende
Verweise und maschinelle Nutzung prüfen. Einzige Nachweise offener Fragen,
Freigaben, Originalfälle, private Daten und Backups bleiben geschützt.
Entbehrliche Dateien dem Nutzer mit Pfad und Grund zur Entfernung vorschlagen;
erst nach ausdrücklicher Freigabe des konkreten Umfangs löschen. Dafür gelten
die [Aufbewahrungsrichtlinie](../../decisions/documentation-retention.md) und das
[Cleanup-Runbook](../../runbooks/netgrid-cleanup.md). Eine zusätzliche dauerhafte
Sammlung alter Projektberichte wird nicht angelegt.
