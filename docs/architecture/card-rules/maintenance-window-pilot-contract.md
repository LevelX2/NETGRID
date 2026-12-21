# Wartungsfenster: normale Setintegration

Stand: 19.12.2026

`maintenance-window` ist ein aktives zusätzliches Set mit dem Anzeigenamen
**Wartungsfenster / Maintenance Window**. Seine Karten stehen im normalen
Katalog, Deckbau und Engine-Spiel zur Verfügung. Der Nutzer hat diese normale
Integration ausdrücklich beauftragt; Testset-Flags, Prototypquarantäne und
zusätzliche Veröffentlichungsabnahmen gehören nicht zum Laufzeitverhalten.

Die einmaligen Autorenquellen liegen unter
`packages/cards/src/specs/maintenance-window/`, der Setvertrag unter
`packages/cards/src/sets/maintenance-window.set-spec.ts`. Der gemeinsame
Integrationsstand wird im generierten
[CardSpec-Importindex](../../../packages/cards/src/generated/card-spec-import-index.ts)
geführt. Dazu gehören
Modulwechsel 653, Waran 654, Schichtwall 655, Auf Abruf 656 und
Altes Serverrack 657. Lattice 629 und
Wir nennen das Effizienz 638 ersetzen die früheren doppelten Definitionen 621 und 623.
Alle implementierten Karten verwenden dieselbe normale Discovery.
Der nächste Großauftrag 688 und Briefkasten Null 689 ergänzen den ursprünglichen
65-Karten-Bestand mit regulären CardSpecs und eigenen DE-/EN-Kartenbildern.

### Kartenbestand und Wartungsaktionen

Die aktiven Drucke reichen auf beiden Seiten von 01 bis 83. Das aktuelle
Bildmanifest führt die vorhandenen Sprachfassungen und deren Prüfsummen.
Die Karten 75 bis 77 beider Seiten ergänzen die Wartungsaktionen.

| Druck | Definition | Regel und Zeitpunkt |
| --- | ---: | --- |
| MW-C75 Wartungsrücklage | 1252 | Ein Entwicklungsmarker einer gerezzten Rücklage reduziert die normale Wartung um bis zu 2 Credits. Anschließend darf die Korp 1 Karte ziehen. |
| MW-C76 Austauschlager | 1253 | Ein offenes ICE aus HQ wartet mindestens bis zum nächsten eigenen Zugbeginn. Der optionale Einbau erfolgt außen an einem bestehenden Fort für 2 Credits weniger. |
| MW-C77 Notbetrieb | 1254 | Beim ersten normalen Wartungsabschluss im eigenen Zug darf jede aktive Kopie 1 Verschleißmarker an ihrem Fort entfernen. |
| MW-R75 Sita Linkchip | 1255 | Basislink 1 für 0 Credits oder +1 Link für 2 Credits. Pro Aufspürversuch ist nur eine Basislinkkarte erlaubt. |
| MW-R76 Materialprobe | 1256 | Bei Erfolg am gewählten Fort darf der Runner vor dem Zugriff den Stack nach Hardware mit gedruckten Installationskosten bis 2 durchsuchen und eine davon kostenlos installieren. Die Suche ist optional. Die Engine mischt nach jeder Suche, auch ohne Einbau. |
| MW-R77 Fremdwartung | 1257 | Unmittelbar nach einer normalen Wartung darf der Runner diese Ressource trashen und 2 Verschleißmarker auf ein gerezztes ICE seiner Wahl legen. |

Atlas hat Stärke 3, Spundwand kostet 4 Credits zum Rezzen. Ariadnes Faden
bezahlt seine Suche allein mit dem Trash der Quelle. Nachbild gibt beim
Entfernen seine MU frei und installiert ein offenes Programm aus der Ablage
mit 2 Credits Rabatt. Die [Wartungsregeln](maintenance-state.md) beschreiben
die Zahlungen und Folgeentscheidungen einschließlich Koffer für alle Fälle.

### Agenda-Subtypen

Auf Abruf und Aus den Resten sind **Anlagen**. Wir nennen das Effizienz,
An allen Fronten und Für eine bessere Zukunft sind **Graue Operationen**.
Bauplan nach Maß und Betrieb auf Verschleiß tragen **Forschung**,
Notfallvollmacht ist eine **Schwarze Operation**. Die CardSpecs führen diese
Untertypen für den Kartenpool und für die deutschen und englischen Drucke.
Die passenden bestehenden Kartenmodifikatoren und Runner-Effekte greifen
über dieselben Subtypregeln wie bei Originalset, Proteus und Classic.

Der nächste Großauftrag bleibt ohne Subtyp. Bei dieser Agenda mit
3 Entwicklung und 1 Punkt würde ein einzelner Rabatt für Graue Operationen
Installation und Wertung im selben regulären Korpzug ermöglichen.

### Subtypen im übrigen Wartungsfenster-Bestand

Die 166 aktiven CardSpecs verteilen sich gleichmäßig auf Korp und Runner.
Die mittlere Spalte zählt Karten mit mindestens einem Subtyp. Die rechte
Spalte zählt Zuordnungen, bei ICE nur die drei Grundsorten.

| Typ | Mit Subtyp | Verteilung |
| --- | ---: | --- |
| Agenden | 11 von 12 | 3 Anlagen, 4 Graue Operationen, 3 Forschung, 1 Schwarze Operation |
| ICE | 26 von 26 | 8 Walls, 9 Code Gates und 9 Sentrys |
| Programme | 16 von 25 | 13 ICE-Brecher, 3 Worm, 3 Killer, 1 Detection und 2 Virus |
| Datenknoten | 19 von 19 | 7 Nodes, 4 Transaktionen, 6 Anlagen und 4 Hinterhalte |
| Upgrades | 12 von 12 | 5 Leittechnik, 4 Zugriffsschutz, 1 Region, 1 Anlage und 1 Sysop |
| Ressourcen | 8 von 19 | 7 Connections und 1 verdeckte Ressource |
| Hardware | 6 von 18 | 3 Chips, 1 Basislink, 1 Random, 1 Deck und 1 Cybernetics |
| Operationen | 7 von 14 | 3 Transaktionen, 3 Graue Operationen und 1 Schwarze Operation |
| Vorbereitungen | 5 von 21 | 4 Sabotage und 1 Double |

Ressourcen mit dem Subtyp Connection sind als Kosten für
_Poisoned Water Supply_ wählbar. _On the Fast Track_ gewährt nach dem regulären
Zugriffstrash eines Transaktions-Datenknotens 6 Credits. _Frame-Up_
berücksichtigt Außendienstbudget, wenn der Runner die Operation in einem
qualifizierenden Run trasht. Die bestehenden Regeln der drei Runnerkarten
führen Auslösung und Grenzen.

### Rechenzeit zu vermieten / Cycles for Lease (706)

Der Datenknoten MW-C45 kostet 2 Credits zum Rezzen und 3 zum Trashen.
Zu Beginn des Runnerzugs erhält jede aktive Kopie 2 Credits aus der Bank.
Nach jedem erfolgreichen Run auf ihr Fort verliert sie alle auf ihr
liegenden Credits. Zu Beginn des Korpzugs übernimmt die Korp alle
verbliebenen Credits in ihren Vorrat. Maßgeblich ist der tatsächliche
Bestand auf der Karte. Ein späterer Rez holt keine Einzahlung nach.

`tests/maintenance-window/cycles-for-lease/` prüft die Einzahlungen,
örtliche Runerfolge und Auszahlungen. Die Chronik muss Quelle und
tatsächliche Beträge aus beiden Sichten unterscheiden.

### Der Zöllner / The Tollkeeper (704)

Das Common-Code-Gate mit Printing `maintenance_window_mw-c43` (MW-C43)
hat Rez 2 und Stärke 1. Seine CardSpec bindet die freigegebene Studiofassung.
Zwei unabhängige gedruckte Subroutinen verwenden die bestehenden generischen
Effekte: zuerst Verlust eines vorhandenen Runnercredits, danach Run-Ende.
Der Verlust gibt der Korp keine Credits und verbraucht keine zweckgebundenen
Runcredits. Bei null Credits bleibt er null; die Sperre gilt weiterhin.
Jede gebrochene Subroutine entfällt einzeln. Es entsteht keine Zahlungswahl
und kein zusätzlicher Zustand.

Die Szenarien unter `tests/maintenance-window/tollkeeper/` prüfen native
Installation, Rez, Brechen, Creditgrenzen, ungültige Aktionen, Sichtbarkeit,
Replay und eine ausgeführte `chooseAiAction`-Entscheidung des bestehenden
Runner-Runwindow-Plans. `tollkeeper-chronicle.test.tsx` prüft die gerenderte
DE-/EN-/FR-Chronik aus beiden Sichten einschließlich Nullcreditfolge und
verdeckter Installation.

### Bauplan nach Maß / Made-to-Measure Blueprint (697)

Die reguläre Uncommon-Agenda verwendet Printing `maintenance_window_mw-c38`
(MW-C38), Entwicklung 4 und 2 Punkte. Ihre CardSpec bindet die freigegebene
Studiofassung. Bei eigener Wertung folgt genau eine verpflichtende Wahl:
2 Karten ziehen oder eine legal installierbare Nicht-Agenda aus HQ
installieren. Diebstahl und spätere Wertungen anderer Agenden lösen sie
nicht aus.

`scored-agenda/score-draw-or-install.ts` verbindet die bestehenden
Zieh- und Installationsowner. Das private Angebot bindet HQ-Karte,
Fort, gegebenenfalls Node-Ersatz und normalen Creditpreis. Es verbraucht
keine weitere Aktion, gewährt keinen Rabatt und fügt keinen Rez hinzu.
Normale Pflicht-Rezzes von Regionen einschließlich ihrer Kosten und
Ersetzung bleiben bestehen. Ohne bezahlbare Installation bleibt der
verpflichtende Ziehzweig; Deckout und Ziehersatz gelten unverändert.
Ausführung revalidiert das vollständige Angebot vor der ersten Änderung.

Die KI löst die aktuelle Pflichtwahl über den vorhandenen Handmanagement-Plan;
ICE-Allokation bleibt beim Defense-Service. Dies ist eine begrenzte
Auswahlauflösung, keine neue Strategie- oder Balancebewertung.
`tests/maintenance-window/made-to-measure-blueprint/` prüft beide Zweige,
native KI-Ausführung, Kosten, Quellen-/Zielgrenzen, Ersatz, Deckout und Replay.
Die Webregression `made-to-measure-blueprint-chronicle.test.tsx` prüft
native und nummerierte Auswahlen sowie tatsächlich gerenderte Chronikeinträge
in DE/EN/FR aus beiden Sichten. Öffentliche Ereignisse nennen die Agenda,
Folge und Fort, ohne verdeckte HQ-Identitäten zu veröffentlichen.

### Falsch zugestellt / Wrong Address (693)

Das Prep MW-R36 kostet 0 Credits und eine normale Spielaktion. Beim
Angebot und bei der Ausführung muss die Korp mindestens 2 Credits und
mindestens ein installiertes ungerezztes ICE haben. Wann sie das ICE
installiert hat, spielt keine Rolle. Die Korp verliert 2 Credits und der
Runner erhält 2. Die Spielaktion erlaubt weder Teiltransfer noch Zielwahl.
Die Chronik ordnet beide Creditänderungen dem Prep zu.

`maintenance-window-wrong-address.test.ts` prüft die Engine,
`wrong-address-native.test.ts` die native KI-Auswahl mit Ausführung und
`chronicle-wrong-address.test.ts` die Darstellung in DE/EN/FR.

### Sicherheit zahlt sich aus / Security Pays (690)

Die Operation MW-C34 kostet eine Aktion und 0 Credits. Die Korp erhält
einmal 2 Credits oder stattdessen 4 Credits, falls sie mindestens ein
installiertes ungerezztes ICE hat. Weitere passende ICE erhöhen den Betrag
nicht. Bereits enthülltes ungerezztes ICE zählt weiterhin. Es entsteht
weder eine Zielwahl noch eine Rezpflicht.

Angebot und Ausführung verwenden den aktuellen Zustand. Investment Firm
kann die eine Gutschrift ersetzen. Die öffentlichen Ereignisse zeigen
Quelle und Betrag ohne ICE-Identität oder -Position.

Die `maintenance-window-security-pays`-Tests in Engine, KI und Web
prüfen die beiden Beträge, Mehrfachkopien, native Auswahl, Umleitung
und die Chronik in DE/EN/FR aus beiden Sichten.

### Aktionsgebundenes Ziehen und Abwerfen aus HQ

Der gemeinsame Effekt `corp_draw_then_discard` bindet positive Zieh- und
Abwurfzahlen sowie optional `iceDiscardCreditBonus` (ganze Zahl ab null).
Nach dem normalen Ziehen samt Ersetzungen wählt die Korp aus ganz HQ
genau die vorhandene Zahl bis zur Abwurfmenge. Abwerfen ist Wirkung, keine
Aktivierungsvoraussetzung. Der Bonus gilt genau einmal, wenn dieser tatsächliche
Abwurfsatz mindestens ein ICE enthält; andere Ablagen und Rücklagen zählen nicht.
Die Karten bleiben nach dem normalen HQ-Abwurf verdeckt. Spielende beendet
die Folge. Die Familie unterstützt die bestehende einzelne aktivierte
`corp_main`-Fähigkeit; neue Trigger benötigen einen expliziten Anschluss.

Umsetzungs- und Prüfvertrag:

| Pfad                                             | Gemeinsamer Owner und Nachweis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Angebot, Kosten, Ziehen und bezahlte Fortsetzung | `canStartCorpHandArchiveAbility`, aktivierter Runtime-Resolver und `finishCorpHandArchiveDraw`; unabhängige Mengen und Bonus bleiben über Strategic Planning Group erhalten, ohne erneute Kosten.                                                                                                                                                                                                                                                                                                                                                        |
| Abwurf und Bonus                                 | `discardCorpHandBatch` verwendet `discardHandCard` und `gainCreditsForCardImplementation`; dieselben Mutationen quotieren den einmaligen aktuellen Auswahlbonus. Credit-Ersetzung bleibt ausdrücklich unbekannt, bis sie aufgelöst ist.                                                                                                                                                                                                                                                                                                                  |
| Auswahl und KI                                   | `corp.hand_and_agenda_management` bewertet den quotierten, nicht additiven Bonus auf der vorhandenen Handwertskala. Terminale Archive-Gefahr und gebundene Karten bleiben vorrangig; der Resolver übernimmt nur die gebundenen Options-IDs. Vorbereitung und Draw verwenden weiterhin den gemeinsamen Pflichtziehhorizont. Der generierte Capability-Hint bindet den Aktionspreis; das vorhandene Funktionsprofil liest die vollständigen typisierten Parameter aus der kanonischen Planning-Projektion, die aktuelle Auswahl ihre Engine-Optionsfakten. |
| Präsentation                                     | `appendCorpDrawResult` verwendet den gemeinsamen `resolvedDrawCardsEffect`; die Fortsetzung prüft Transaktion und tatsächliche Ziehzahl. Strukturierte Angebotsmengen, Auswahlbeginn mit tatsächlichem HQ-Zuwachs und öffentliches Ergebnis mit Quelle, verdeckter Abwurfzahl und tatsächlichem Creditgewinn; DE/EN/FR und beide Sichten, einschließlich verzögerter Creditverteilung.                                                                                                                                                                   |
| Regression                                       | `corp-hand-discard.native.test.ts`, `mika-noll.native.test.ts` und `corp-hand-discard-presentation.test.tsx`: 0/1/2 ICE, Mengen-/Bonusvarianten einschließlich null, Ziehersatz, fehlende Karten, ungültige Choices, Replay, native KI-Köpfe und Bonus-Gegenfälle.                                                                                                                                                                                                                                                                                       |

### Aktentresor: bis zu zwei HQ-Karten

Aktentresor / Records Vault (674) erlaubt nach einem erfolgreichen HQ-Run
vor dessen erstem Zugriff 0, 1 oder 2 HQ-Karten. Auch eine tatsächliche
Nullnutzung bezahlt die eigene Überlastung und kann deren gewöhnliche
Belohnungen auslösen. Sie bewegt und zieht keine Karten, auch bei leerem HQ
und leerem R&D. Passen ist davon getrennt und bezahlt keine Kosten.

Die Engine bietet die Nullnutzung als eigene quellgebundene Choice-Option an;
eine leere Auswahl bleibt Passen. Karten und Nulloption dürfen nicht gemeinsam
gewählt werden. Die geordnete Auswahl von einer oder zwei Karten legt diese
verdeckt unter R&D und zieht anschließend die gleiche Anzahl. Replay,
Seitenfilterung, echte Nullkostenbezahlung und Fortsetzung zum ersten Zugriff
werden in `records-vault-zero.test.ts` geprüft.

### Dr. Imanis Hinterhofwerkstatt: Installationskosten

Der DE-/EN-Kartentext von Dr. Imanis Hinterhofwerkstatt (647) bezeichnet den
Rabatt als um 1 Credit reduzierte Installationskosten für Programme aus der
Hand. Der allgemeine Preisboden bei null gilt weiterhin durch
`runnerInstallCreditCost`; ein zusätzlicher Hinweis auf der Karte entfällt.
Aktions- und Speicherkosten sowie Installationen aus anderen Zonen bleiben
unverändert. Die vorhandenen nativen Tests unter `basic-native-batch` prüfen
bezahlte und kostenlose Programme sowie die Zonenbegrenzung.

### Bestätigte Kartennamen

| Definition | Deutsch                       | Englisch                        |
| ---------- | ----------------------------- | ------------------------------- |
| 638        | Wir nennen das Effizienz      | We Call It Efficiency           |
| 627        | Die Zentrale springt ein      | Head Office Steps In            |
| 647        | Dr. Imanis Hinterhofwerkstatt | Dr. Imani’s Backstreet Workshop |
| 641        | Vesper H-4                    | Vesper H-4                      |
| 634        | Die Stadt schläft nie         | The City Never Sleeps           |
| 682        | Nur noch eine Datei           | Just One More File              |
| 663        | Wir kennen deine Freunde      | We Know Your Friends            |
| 678        | Du warst nie hier             | You Were Never Here             |
| 661        | Ariadnes Faden                | Ariadne’s Thread                |
| 632        | Für geleistete Dienste        | For Services Rendered           |
| 648        | Für eine bessere Zukunft      | For a Brighter Future           |
| 625        | Ein paar gute Kunden          | A Few Good Clients              |
| 639        | Der Vorstand sagt Ja          | The Board Says Yes              |

Die aktuellen CardSpecs und die normalen deutschen und englischen Kartenbilder
führen diese Titel. Agenda und Operation verwenden die allgemeinen Selbstbezüge
„diese Agenda“ / „this agenda“ und „diese Operation“ / „this operation“.
Definitionen, Printings, Werte und Fähigkeiten bleiben unverändert.

Nur noch eine Datei (682), Für geleistete Dienste (632), Für eine bessere
Zukunft (648), Ein paar gute Kunden (625) und Der Vorstand sagt Ja (639)
führen eigene deutsche und englische Stimmungstexte in `CardSpec.text.flavorText`.
Sie ergänzen die Bildmotive und stehen getrennt von den Regeln in kursiver
Serifenschrift. Die Regelschrift und das normale Bildfenster bleiben erhalten.
Bei Wir kennen deine Freunde (663) und Du warst nie hier (678) ist der Regelraum in mindestens einer Sprache bereits belegt. Beide Sprachfassungen bleiben dort ohne zusätzlichen Stimmungstext.

### Argus: Überlastung und Wartung

Die gemeinsame Regel und Keywordschreibweise für beide Seiten führt
[Überlastung und Wartung](maintenance-state.md).

Argus 658 verwendet die freigegebene kurze Fassung in Deutsch, Englisch und
Französisch. Die Korp wählt genau eine Alternative seiner einzigen
ungebrochenen Subroutine. „Überlastung / Overload / Surcharge“ bezeichnet die
Abschaltung als Preis des stärkeren Trace-Modus; „Wartung / Maintenance“
bezeichnet die spätere Wiederherstellung. Der Überlastungsmarker kennzeichnet
denselben vorhandenen Zustand `CardInstance.maintenance`, keinen neuen
zählbaren Vorrat und keinen Verschleiß des Lastreglers.

Mit Marker hat Argus keine aktiven Subroutinen. Der bereits bezahlte Trace
wird dennoch abgewickelt; Wartung entfernt den Marker nur im eigenen
Hauptzug außerhalb eines Runs und installiert oder rezzt die Karte nicht.
Wartungskosten, Timing und Regelausführung bleiben beim gemeinsamen
Wartungsowner. Der Kartentext wird einschließlich des kleinen kursiven
Klammerhinweises aus der aktuellen CardSpec gedruckt.

Renderer und Publisher unterstützen `--card-id` für die gezielte Aktualisierung
einzelner Karten, etwa `card:mw-c11` für alle drei Argus-Fassungen oder
`card:mw-r08` für Lichtbogenlampe. Die Veröffentlichung erhält die
übrigen Bildbindungen und weist zwischenzeitliche Manifeständerungen sichtbar ab.

### Lichtbogenlampe: derselbe kurze Aufbau

Lichtbogenlampe / Arc Lamp 679 verwendet in Deutsch und Englisch den
Argus-Aufbau `Überlastung:` / `Overload:`, `Wartung:` / `Maintenance:` mit
ausdrücklicher Markerentfernung und kleinem kursivem Abschaltungshinweis.
Die Kosten und Wirkung bleiben unverändert: normal eine Aktion und ein Credit
für ein ungerezztes ICE; bei Runbeginn vor der ersten ICE-Annäherung ein Credit
und eigene Überlastung für ein oder zwei ungerezzte ICE des angegriffenen Forts.
Normale Wartung kostet eine Aktion und einen Credit. Die gemeinsamen
Timing- und Zustandsregeln müssen nicht vollständig auf die Karte.

Programme verwenden wie Upgrades zunächst das normale Bild- und Textfenster.
Nur bei gemessenem Platzbedarf vergrößert der Renderer das Regelfeld.
Lichtbogenlampes Kurztext passt einschließlich Hinweis mit 29,5 Pixeln (DE)
beziehungsweise 32,5 Pixeln (EN) in das Standardprofil; der pauschale zusätzliche
Textplatz aller Programme entfällt.

### Wir nennen das Effizienz

Wir nennen das Effizienz / We Call It Efficiency (638, Printing
`maintenance_window_mw-c02`) behält vier Entwicklungsmarker, zwei Agendapunkte
und drei sofortige Credits beim Werten. Der Nutzerauftrag vom 01.12.2026 ergänzt:
Das erste Mal in jedem Zug, wenn eine eigene Karte überlastet wird,
erhält die Korp zwei Credits je bereits gewerteter Kopie von „Wir nennen das Effizienz“.
Die bisherige Studio-Bindung bleibt Illustrationsherkunft; die aktuelle CardSpec
führt die erweiterte Mechanik und den deutschen/englischen Drucktext.

`maintenanceEntryCreditReward` deklariert die automatische Wirkung getrennt
vom Wertungsertrag. Der gemeinsame `payMaintenanceEntryCost`-Owner registriert
die erste tatsächliche Abschaltung je Controller und `turnSerial`, auch ohne
bereits gewertete Quelle. Korp- und Runnerzüge zählen getrennt. Mehrere Kopien
zahlen jeweils; spätere Abschaltungen und Wartung mit erneuter Abschaltung
im selben Zug zahlen nicht erneut. Runnerkarten, gestohlene Agenden, Derez und
Verschleißmarker ohne Wartung erzeugen keinen Korpbonus.

Vor der nächsten angebotenen Aktion zahlt der normale Credit-Gain-Owner den
gebundenen Gewinn. Creditverzichtsschulden und Investment Firm bleiben wirksam.
Eine solche Umleitung hält die genaue laufende Choice und aktive Seite fest;
danach quotiert deren Owner die Fortsetzung neu. So sind die Credits auch im
anschließenden Argus-Trace verfügbar, ohne die gedruckte Trace-Grenze zu ändern.
Replay und StateHash erfassen sowohl erste Abschaltung als auch offene Gewinne.

Die KI erhält den Bonus über die normale Engineausführung. Defense besitzt
weiterhin die Überlastungs-/Moduswahl; der Hintcompiler behandelt den bedingten
Bonus nicht als garantierte Wertungs- oder Zugbeginnliquidität. Fokussierte
Karten-, Engine- und native KI-Nachweise liegen unter
`tests/maintenance-window/liquidity-release/`. Beide normalen Kartenbilder
verwenden den aktuellen Drucktext und die vorhandene eigene Illustration.

### Kalibrierstation

Kalibrierstation / Calibration Station verwendet Definition 672 und das Printing
`maintenance_window_mw-c24`. Ihre ursprüngliche Studio-/Illustrationsbindung ist
`studio:card:mw-c24:d40ea8c71f975928cfd0892db5c18071eedce1eb7a1c3fcf1858b19ab5f61757`.
Die Kalibrierstation (MW-C24) ist ein Rare-Upgrade mit Rez 4 und Trash 3.
Pro Fort ist höchstens ein Exemplar zulässig.

`rezTargetBinding` mit `choose_ice_subtype_on_rez` öffnet nach dem bezahlten Rez
zwingend die öffentliche Korp-Wahl Wall, Sentry oder Code Gate. Die Station ist
bereits aufgedeckt; ihr sortengebundener Modifikator beginnt nach der Auswahl.
Der erneute Rez ersetzt die bisherige Einstellung. Installation allein öffnet
keine Wahl; Bewegung und Wartung ohne Rez behalten die Einstellung.
ICE der gewählten Sorte kostet auf diesem Fort 2 Credits weniger zum
Rezzen, mindestens 0. Zu Beginn ihres Zuges darf die Korp 1 Verschleißmarker
von einem ICE dieser Sorte auf diesem Fort entfernen.

Die aktuelle Einstellung erscheint aus `VisibleCard.selectedSubtypeLabel`
als Badge auf jeder bekannten Kartenansicht, einschließlich Replay und
Kartenbild. Wahlbeginn und Ergebnis tragen getrennte öffentliche
Kartenbindungen; eine Folgeauswahl überschreibt dadurch nicht die vorherige
Einstellung im Ereignis. Die Chronik nennt Quelle und Auswahl in DE/EN/FR.
Vor der Wahl sowie auf verdeckten Karten und Vorschauen erscheint kein
Einstellungsbadge.

Der gemeinsame Rezmodifikator liest `selectedSubtypeAsSource` und summiert
je aktive örtliche Quelle genau einen passenden Beitrag. Kosten bleiben
mindestens null. Normale und effektveranlasste Rezzes verwenden denselben
Kosten- und Zahlungsowner. Alternative ICE-Rezsorten werden anhand der
angebotenen Variante gequotet und revalidiert. Olivia halbiert den bereits
um feste Rabatte gesenkten Basispreis. Die ältere gemeinsame
Vorausberechnung variabler ICE besitzt nur einen Basispreis; bei
sortenabhängig unterschiedlichen Preisen bleibt sie ausdrücklich unvollständig.
Die einzelnen Rezangebote besitzen trotzdem vollständige Kosten.

HQ-/Archivinstallationen bieten zunächst ihren regulären optionalen Rez an.
Erst dessen Ausführung öffnet die Sortenwahl. Geordnete HQ-Rezsequenzen und
Run-Rezfenster setzen nach dieser Pflichtwahl mit der gebundenen Quellinstanz
fort. Die KI-Auswahl liegt beim vorhandenen `corp.defend_servers`-Owner
(`rez-subtype.ts`): aktuelle örtliche ICE-Sorten, danach bekannte eigene HQ-ICE
und ein stabiler Gleichstand entscheiden die Wahl. Plan, Step, Route, Executor,
aktuelle Action, Quellinstanz, StateVersion und Option bleiben gebunden.
Der Payloadresolver bewertet nicht erneut.

`tests/maintenance-window/calibration-station/` prüft Werte, Rez-Auswahl,
öffentliche Einstellung, erneuten Rez, Bewegung, Wartung, Neuinstallation,
Kopien, Sorten-/Fort-/Aktivitätsgrenzen, Nullkosten, Einmal einschalten, bitte, Olivia,
alternative ICE-Rezsorten, HQ-/Archiv- und Runfortsetzungen, native KI und Replay.
Die alte Schutzwirkung ist keine Produktdefinition mehr; allgemeine
Encounter-Regressionen verwenden eine testlokale deklarative Fixture.

### Untertypen der Upgrades

**Leittechnik / Control System** (`control_system`) kennzeichnet
Lastregler, Kalibrierstation, Kreuzkupplung, Servicebucht und Gegenlager.
Kreuzkupplung kostet 4 Credits zum Rezzen. Der dauerhafte Tausch zweier
gerezzter ICE zwischen Forts bei Runbeginn kostet 1 Credit.
**Zugriffsschutz / Access Control** (`access_control`) kennzeichnet
Sicherheitszone, Hinterausgang, Bitte ausweisen und Einzelabfertigung.
Beide neuen Subtypen werden als Kartenmerkmale aus der CardSpec in die
DE- und EN-Typzeilen übernommen. Timing, Ziele und Kosten ergeben sich aus
den einzelnen Kartenfähigkeiten.

**Linie Neun** ist eine **Anlage / Asset**. **Stellwerk** ist eine
**Region** mit sofortigem Pflicht-Rez bei der Installation und Ersetzen
einer älteren Region desselben Forts. **Anika Pell, Sicherheitsdienst**
trägt den Subtyp Sysop.

### Untertypen des ICE

Der Abgleich vom 01.12.2026 umfasste die damaligen zehn Wartungsfenster-ICE und die
106 Original-ICE aus Originalset, Proteus und Classic. Die bestehenden
Grundtypen passen: Boreas, Bastion und Schichtwall sind Walls; Sibyl,
Charon und Iris sind Code Gates; Mungo, Waran, Argus und Tausendfüßler sind
Sentries. Tausendfüßler trägt mit seiner unmittelbaren Programmzerstörung
bereits passend den Zusatz Killer. Selbstverstärkung bei Boreas, Schichtwall
und Waran verlangt keinen Watchdog-Untertyp: Original-Watchdogs wie Canis
Major verstärken nachfolgendes ICE.

Der Nutzer hat nach diesem Abgleich beide Ergänzungen beauftragt. Die
kanonischen CardSpecs und die normalen DE-/EN-Kartenbilder führen:

- **Mungo: Sentry–Killer.** Washed-Up Solo Construct ist das direkte
  Originalvorbild für „Programm trashen, es sei denn, der Runner zahlt“ und
  trägt Sentry–Killer. Die Zahlungsalternative spricht daher nicht gegen
  diesen Zusatz.
- **Argus: Sentry–Bloodhound.** Sein
  Trace-/Tag-Modus entspricht der Aufgabe von Hunter, Fetch 4.0.1 und Hunting
  Pack. Allerdings tragen Data Raven und Pocket Virtual Reality trotz
  Trace-/Tag-Effekten nur Sentry; Bloodhound folgt nicht automatisch aus der
  Wirkung. Der beauftragte Zusatz lässt Dogcatcher als weiteren passenden
  Icebreaker zu. Ein fokussiertes Engine-Szenario installiert Dogcatcher,
  bricht Argus' modale Subroutine und prüft, dass weder Moduswahl noch Trace
  oder Wartung ausgelöst werden. Der normale Bildrenderer besitzt das
  ausdrückliche Label Bloodhound und liest beide Untertypen aus dem aktuellen
  CardSpec.

Für die übrigen acht ICE ergibt sich kein fehlender Zusatzuntertyp. Wartung,
Creditverlust und eine Zahlung zum Abwenden einer Subroutine begründen für
sich keinen weiteren bestehenden Untertyp.

### Lastregler

Lastregler / Load Regulator (624, unverändertes Printing
`maintenance_window_pilot_004_pressure-valve`) verwendet die freigegebene
Begegnungsend-Verschleiß. Die Studioherkunft von Entwurf und Illustration bleibt
`studio:card:mw-c21:1c68f3daea0564dfcbd4aedd0ec514a694fe1f5008a7277e45a69fd31e8a5796`;
dieser Vertrag führt die aktuelle Timingregel.
Das nicht einzigartige Common-Upgrade hat Rez 2 und Trash 3. Sein kostenloser
örtlicher Begegnungsschub gibt +4, einmal je Exemplar und Run. Die vorhandene
Limitverwaltung überlebt Derez und erneutes Rezzen desselben Exemplars.
Die Wendung „dem der Runner auf diesem Fort gerade begegnet“ bezeichnet die
bereits laufende Begegnung. Im vorherigen Annäherungs-/Rezfenster ist der
Stärkeschub noch nicht aktivierbar.
Der Bonus endet mit genau dieser Begegnung; derselbe gemeinsame Abschluss
vergibt dabei je Nutzung einen Verschleißmarker am tatsächlich verstärkten
ICE, auch bei vorzeitigem Runende und nach Quellenverlust. Die an die aktuelle
Begegnung gebundene `encounterEndIceCounters`-Liste wird dabei genau einmal
verbraucht. Ein erneuter Encounter im selben Run beginnt bereits mit dem
Stärkeabzug; das Nutzungslimit der Lastregler-Kopie bleibt verbraucht. Der gemeinsame
Zonenwechselpfad entfernt ausschließlich Bindungen an ein ausscheidendes
Ziel. Eine Neuinstallation oder ein Ersatz erbt sie nicht.

Die deklarierte Counterwirkung senkt die Stärke installierter ICE um einen
Punkt je Verschleißmarker, unabhängig von vorhandenen Upgradeexemplaren.
Ihre Untergrenze null wird erst nach sämtlichen Beiträgen berechnet; die
Markerzahl bleibt unbeschränkt. [Verschleiß und Reparatur](ice-strain.md) haben
einen eigenen Mechanikvertrag: Verschleiß erzeugt keinen Überlastungszustand.
Die mit „Reparatur:“ / „Repair:“ bezeichnete zweite
Hauptzugfähigkeit entfernt für eine Aktion und einen Credit allen Verschleiß
genau eines eigenen örtlichen installierten ICE, einschließlich ungerezzter
und überlasteter Ziele. Andere Marker und Überlastungszustände bleiben erhalten.
Allgemeine Wartungsquellen erhalten dadurch keine Verschleißreparatur.

Derezzen entfernt keine Verschleißmarker: Das ICE bleibt installiert, und
erneutes Rezzen setzt seinen Verschleiß nicht zurück. Die Originalerrata
bestätigen den Fortbestand externer ICE-Modifikationen unter „Ice &
Icebreakers“ und ausdrücklich den Fortbestand von Kludge-Markern unter
„Emergency Rig“ ([Netrunner Errata 1.70](../../source/Netrunner%20Errata%201.70.md)).
Für Lastreglers Reparatur muss die Upgradequelle aktiv und gerezzt sein;
das örtliche ICE-Ziel darf ungerezzt sein. Der bestehende Engine-Test
`repairs one local unrezzed target, from another copy, preserving other counters and other targets`
prüft diesen Unterschied einschließlich Kosten und Replay.

Der redaktionell gekürzte DE-/EN-Drucktext benennt Schub, Begegnungsend-Marker,
Stärkeabzug mit Untergrenze der Gesamtstärke und örtliche Reparatur weiterhin
vollständig. Allgemeine Aktionsfenster und der Fortbestand erzeugter Effekte
werden auf der Karte nicht erneut erläutert; die obigen Regeln bleiben
unverändert. Beide normalen Kartenbilder passen dadurch wieder in das
Standard-Upgradefenster mit vollständiger Illustration. Die führende
Druckfassung steht in der CardSpec; die Studioquelle bindet weiterhin die
freigegebene Mechanik und die Illustration.

Die fokussierten Szenarien in den bestehenden
`maintenance-window-pressure-valve.test.ts`-Dateien unter Cards und Engine
prüfen Kosten, Wiederholung, Kopien, Quellenverlust, Zielersatz, verschiedene
Runenden, Untergrenze, Reparatur, Sichtbarkeit und Replay. Die bestehenden
Sterdroid-Fenster bleiben erhalten; beide Rechenreihenfolgen und das Ablaufende
sind zusätzlich am tatsächlichen Effektresolver geprüft. Statische Hints
beschreiben Schub, bleibenden dynamischen Nachteil und Reparatur. Die
KI-Vorbereitungs-/Encounterquotes unterstützen den wiederverwendbaren
Stärkeschub mit ausdrücklichem Begegnungsend-Verschleiß und erhaltener Quelle.
`corp.defend_servers` installiert und rezzt diese Unterstützung für einen
belegten bedingten Break-Stopp und aktiviert sie, wenn sie einen aktuell
bezahlbaren sichtbaren Break verhindert. Ohne solchen Gewinn bleibt der
Pass erhalten. Die Reparatur verwendet den echten Effektresolver und eigene
aktuelle Kosten-/Zielquotes. Defense repariert aktives gerezztes ICE auf
einem relevanten Fort für einen bedingten Break-Stopp oder einen den
Aktions-/Creditaufwand deckenden zusätzlichen Breakpreis; Score- und
Zentralreserven bleiben erhalten. Ungerezzte oder überlastete
Ziele bleiben legal reparierbar, werden von der KI bis zu einem bewertbaren
aktiven Ziel aufgeschoben. Native Tests belegen Plan, Step, Route,
Ausführung, Gegenproben, private DTO-Grenzen und Replay. Balancepartien sind
damit nicht nachgewiesen. Die alten generischen
vollständigen Encounterquote-Regressionen verwenden eine ausdrücklich
testlokale Schutzdefinition. Die originale Illustration und beide
vollständigen Kartenbilder sind veröffentlicht.

Störenfried / Troublemaker (687, Printing `maintenance_window_mw-r33`) ist ein
nicht einzigartiges Rare-Virusprogramm für zwei Installationscredits und
einen MU. Der generische Erfolgsauslöser mit `timing: run_success` und
`requiresPassedIce` wertet die beim Erfolg aktiven Kopien aus. Der Run hält
nur den tatsächlichen Passage-Nachweis `hasPassedIce`; gerezzte und ungerezzte
ICE zählen, mehrere Passagen vervielfachen den Ertrag nicht. Jeder Zugang
verwendet einzeln die bestehende Virusverhinderung, gegebenenfalls mit
gebundener Fortsetzung vor dem Breach.

Die CardSpec-Regel `iceRezCost` gehört dem gemeinsamen öffentlichen
Korp-Virusvorrat. Sie gilt unabhängig von Programminstanzen einmal je ICE-Rez:
`floor(M/2)` zusätzliche Credits und danach Verbrauch genau dieser Paare.
Der zentrale Kostenpfad berücksichtigt den Zuschlag vor den vorhandenen
Operation-/Derez-Kostenreduktionen; ein Erlass nur des Basispreises lässt den
Zuschlag bestehen. Reguläre und effektveranlasste Rezzes verbrauchen erst
nach Zahlung und ausgeführtem Rez, vor dessen Lifecycle. Root-Rezzes und
Reparaturen erhalten diesen Zuschlag nicht. Code Viral Cache kann beim
Aktionsverzicht auch gemeinsame Korp-Virusmarker schützen; der spätere
Rez-Paarverbrauch bleibt davon unabhängig. Die gewöhnliche Virusbereinigung
entfernt auch gemeinsame Vorräte. Öffentliche Identitätsanzeigen zeigen den
Vorrat auch nach Verlust der letzten Programmkopie.
`tests/maintenance-window/troublemaker/` prüft Passage, Kopien, Persistenz,
Kosten, Gegenwirkungen, Replay, öffentliche Vorratsanzeige und generierte
Hinweise. Die Hintprojektion beschreibt bedingten dynamischen Rez-Druck;
eine neue strategische KI-Planung oder Balancepartien sind damit nicht belegt.
Die originale Illustration und beide vollständigen Kartenbilder sind veröffentlicht.

Narkose (686, Printing `maintenance_window_mw-r32`) ist ein nicht
einzigartiges Uncommon-Programm für drei Installationscredits und einen MU.
Der bestehende Post-Pass-Derez-Vertrag unterstützt neben Selbsttrash die
Kostenkombination aus Credits und eigener Überlastung. Narkose bezahlt zwei
Credits und eigene Überlastung, derezzt genau das gerade passierte gerezzte ICE
und erhält den Run. Das unmittelbare Fenster benötigt mindestens eine
tatsächlich gebrochene Subroutine und den vollständigen Bruch derselben
Begegnung; mehrere Brechfähigkeiten dürfen beitragen. Die historische
Full-Break-Liste des Runs bleibt für Virusfolgen getrennt und autorisiert
keine spätere Begegnung. Umgehen, Teilbruch und leere Subroutinenlisten
eröffnen das Fenster nicht. Normale Wartung kostet eine Aktion und einen
Credit im eigenen Hauptzug außerhalb eines Runs. Überlastung lässt Installation
und MU erhalten. Die Szenarien unter `tests/maintenance-window/polymorph/`
prüfen Wirkung, Kostenrevalidierung, Fenstergrenzen, Wartung, Replay und
generierte Hintprojektion. Neue strategische KI-Entscheidungen sind damit
nicht belegt. Die originale Illustration und beide vollständigen
Kartenbilder sind veröffentlicht.

In dieser Reihenfolge / In This Order (685, Printing `maintenance_window_mw-r31`)
ist ein Common-Prep (Runner-Aktion) für zwei Credits und eine normale Spielaktion samt
F&E-Run. Der generische Make-Run-Vertrag
`successfulRunRdTopReorderCount` bindet eine einmalige private Neuordnung
an genau diesen auf F&E erfolgreichen Run. Die Engine öffnet die geordnete
Choice vor dem Bau der Breach-Queue: bis zu drei vorhandene oberste Karten
werden vollständig permutiert; der restliche Stapel bleibt unverändert.
Erst danach gelten normale Zusatz- und Root-Zugriffe sowie bestehende
Zugriffsersetzungen. Die Karte gewährt keinen zusätzlichen Zugriff.
Leere F&E überspringen nur die leere Choice; zulässige Root-Zugriffe bleiben.
Die private Einsicht endet mit der Entscheidung, verbraucht keinen Zufall
und veröffentlicht weder Identitäten noch Reihenfolge. Die KI leitet den
Informationsnutzen aus der Mechanik ab. Ihr vorhandener Zentraldruck-/Run-
Owner bindet die aktuelle private Permutation an Quelle, Run, Action,
StateVersion und denselben Executor; der Payloadresolver bewertet nicht neu.
Die Szenarien unter `tests/maintenance-window/index-tampering/` prüfen
Kosten, Wirkung, Grenzen, Informationsschutz, Replay und native KI-Bindung.
Die originale Illustration und beide vollständigen Kartenbilder sind veröffentlicht.

Einmal durchwischen / A Clean Sweep (684, Printing `maintenance_window_mw-c32`)
ist eine Common-Operation für 0 Credits und eine normale Spielaktion.
Die Korp wählt zwischen örtlicher Virusentfernung mit anschließendem
Ziehen einer Karte und dem Ziehen von zwei Karten mit verpflichtendem
verdecktem Unterlegen einer beliebigen HQ-Karte unter F&E. Die örtliche
Entfernung betrifft die Korp, genau ein eigenes installiertes ICE oder ein
eigenes Fort. Auch leere Orte sind zulässig. ICE und Fort sind getrennte Orte.
Andere Marker, Wartung und Virusprogramme bleiben erhalten. Code Viral Cache
greift nur beim Aktionsverzicht. Pattel-Stärke und Pox-Installationskosten
folgen unmittelbar den aktualisierten Markern.

Der generische Utility-Vertrag
`purge_virus_location_or_draw_then_bottom_hq` und die bestehende private
Hand-/Archiv-Fortsetzung verwenden den normalen Ziehpfad einschließlich
Strategic Planning Group und Deckverlust. Die HQ-Auswahl wird erst nach
diesem Pfad geöffnet; ihre Identitäten und Optionen bleiben Korp-privat.
Es gibt keinen Shuffle und keinen neuen Zufall. Engine-Zonenquotes binden
Bruttodraw und Nettoänderungen an den gewählten Modus, Quelle, Action und
StateVersion. Der Virus-Owner bewertet ausschließlich die betroffene Stelle;
der Hand-Owner besitzt den Nachschub und die spätere aktuelle HQ-Auswahl.
Die Szenarien unter `tests/maintenance-window/system-housekeeping/` prüfen
Wirkung, Kosten, Grenzen, Sichtbarkeit, Replay und native Planbindungen.
Die originale Illustration und beide vollständigen Kartenbilder sind veröffentlicht.

Tessa Ried, Disposition / Tessa Ried, Dispatch (683, Printing `maintenance_window_mw-c31`)
ist ein nicht einzigartiger Datenknoten mit Rez 0 und Trash 3. Seine
wiederholbare Hauptzugfähigkeit kostet eine Aktion außerhalb eines Runs.
Die Korp sieht die obersten drei F&E-Karten an, bei kleinerem Deck alle noch
vorhandenen Karten. Sie ordnet diesen gesamten privaten Deckpräfix und zieht
danach regulär eine Karte; eine Mengenauswahl entfällt. Bei null oder einer
vorhandenen Karte entfällt auch die bedeutungslose Reihenfolgewahl. Der generische
Effekt `corp_rd_top_reorder_then_draw` verwendet den bestehenden privaten
Hand-/Archiv- und Ziehfortsetzungspfad; Strategic Planning Group und der
normale Verlust beim Ziehen aus leerer F&E bleiben wirksam. Die Engine bindet
die vollständige Permutation an Quelle, Choice und aktuellen Präfix.
Die Einsicht endet mit der Choice und erzeugt keine dauerhafte Deckansicht.
Nach einem vollen Dreierfenster bringt der unmittelbar folgende Einsatz ohne
weitere Deckänderung höchstens eine neue Karte in diesen Präfix.
Die Fähigkeit erhöht die normale Ziehmenge pro Aktion nicht.
Sie verbessert die Auswahl und die verbleibende
F&E-Reihenfolge. Ziehersetzungen wie Strategic Planning Group bleiben davon
getrennte zusätzliche Wirkungen.
`tests/maintenance-window/shift-planner/` enthält die fokussierten
Engine-, CardSpec- und nativen KI-Szenarien. Die originale Illustration und
beide vollständigen Kartenbilder sind veröffentlicht.

An allen Fronten installiert nach der Wertung optional höchstens zwei HQ-ICE auf
verschiedenen Forts. Jede Installation zahlt den normalen aktuellen Preis
ohne zusätzliche Aktion. Ein nach der Wertung leeres Fort wird nicht mehr
angeboten. Der Defense-Owner verteilt die ICE anhand aktueller eigener
Agendaexposition und bindet die tatsächliche private Option samt Zahlung an
Plan, Step, Route und aktuellen Zustand. Die spätere Rezentscheidung bleibt
eine neue Beobachtungsgrenze.

Aster B-3 kostet zwei Credits und lädt bei der Installation drei endliche
Breakercredits. Sie liefert eine MU. Der Rabatt des Graumarkts oder der
Werkstatt deckt ihren gesamten gedruckten Preis. Der Vorrat füllt sich nicht zu Zugbeginn auf; die
leere Hardware und ihr MU bleiben installiert. Die kostenlose Zahlungsanweisung
„Vorrat aufbewahren“ schließt eine endliche installierte Runner-Breakerquelle
bis zur ausdrücklichen Freigabe aus Zahlungen und verfügbaren Budgets aus.
Der Vorrat bleibt sichtbar; bei fehlendem anderem Geld wird er nicht automatisch
entsperrt. Die Anweisung gilt je Exemplar, überdauert Zugwechsel und Reconnect
und endet beim Verlassen der Installation. Die Engine bietet und revalidiert
`set_hosted_credit_reservation` in normalen eigenen Aktionsfenstern, auch
während einer Begegnung. Offene Pflichtauswahlen und Korp-Reaktionsfenster
bleiben gebunden. Umschalten verändert weder Klicks, Credits, RNG noch das
Begegnungsfenster; es wird mit StateHash und Replay als eigener Übergang erfasst.
Automatische Runzahlungen verbrauchen zulässige erneuerbare Quellen vor
endlichen freigegebenen Vorräten und normalen Credits; innerhalb derselben
Gruppe bleibt die Instanzreihenfolge deterministisch.
`tests/maintenance-window/final-support/buffer-reservation.engine.test.ts`
prüft tatsächliche Zahlungen, Kopien, Freigabe, Snapshots, Replay und ungültige
Einreichungen.

Generalüberholung (MW-C29) hat zwei getrennte Modi. Die Korp kann eine
eigene installierte überlastete Karte für die gedruckten Wartungscredits
minus zwei, mindestens null, wiederherstellen. Dabei gelten keine weiteren
Kostenänderungen und keine Installations- oder Rezvorräte. Alternativ
entfernt sie einen oder zwei Verschleißmarker von einem eigenen
installierten ICE.

Wartungsfenster hat in Katalog, Deckbau und Spielstart einen eigenen
Setschalter. Der gemeinsame Kartenpoolvertrag in
`packages/shared/src/match-card-pool.ts` erlaubt jede nicht leere Auswahl
der regulär wählbaren Sets und legt ihre Reihenfolge fest.
Deckvalidierung, Matchstart, Präferenzen und Einladungen verwenden denselben
Pool. Ein abgewähltes Set wird auch beim tatsächlichen Deckstart ausgeschlossen.
Die bisherigen Deckregeln bleiben bestehen; Wartungsfenster benötigt kein
zusätzliches Deckformat oder Freigabeflag.

## Standarddecks und frühere Playtestdecks

Die [sechs aktuellen Standarddecks](../deck-library/maintenance-window-standard-decks.md)
umfassen je drei Runner- und Korpdecks mit jeweils 45 Karten aus
Wartungsfenster. Maßgeblich für die Zusammenstellung ist
`data/decks/standard-deck-catalog-1.0.0.json`. Die Spielauswahl lädt
die Listen über `GET /api/decks/standards`.

„Mobile Werkstatt“ und „Geplanter Verschleiß“ in Version 0.2.0 waren
Playtestdecks für einen früheren Ausbau mit 49 Runner- und 48 Korpkarten.
Spielnachweise dieser Listen gelten für die damals geprüften Fassungen.

## Weitere Mechanik- und Integrationsverträge

[Modulwechsel](module-swap.md) bindet vor Kosten ein installiertes Programm
und ein anderes bereits vorhandenes Programm auf der Hand. Die Rücknahme
ist ein zusätzlicher Preis; die anschließende Installation nutzt normale
Installationskosten, Speicher- und Hostregeln ohne zweite Aktion. Die KI
verwendet dafür ihre vorhandenen Coverage- und Development-Owner. Der
gebundene tatsächliche Installationsempfänger bleibt von der Eventquelle
getrennt; andere angebotene Ziele überschreiben diese Bindung nicht.

Waran und Schichtwall verwenden denselben aktuellen ICE-Stärkeowner wie Boreas.
Waran erhält seinen Bonus nur als einziges installiertes ICE seines Forts;
Schichtwall zählt alle außerhalb installierten ICE desselben Forts. Unrezzte,
verdeckte und wartende äußere ICE zählen als Positionen. Installation, Umordnung
und Verschiebung ändern die Quote unmittelbar. Quellenfähigkeiten in Wartung
bleiben deaktiviert. Der Hintcompiler behandelt diese Eigenboni nicht als
Unterstützung für andere ICE. Die nativen Tests belegen die normalen
Defense-Rezentscheidungen samt Plan, Step, Route und Executor sowie echte
Teilbrüche und Stellwerk-Fortsetzungen; sie belegen keine optimale Verteilung
dieser ICE über zukünftige Forts oder Deckbalance.

Positionsgebundene Stärkemodifikatoren verwenden `appliesTo.position` mit
`innermost`, `outermost` oder `only`. Die gemeinsame Ableitung in
`ice-strength-modifiers.ts` bindet die installierte Reihenfolge:
`server.ice[0]` ist das innerste ICE, auch wenn es ungerezzt oder in Wartung
ist. Verdeckte Empfänger werden nicht übersprungen oder offengelegt.
Temporäre HQ-Begegnungen besitzen keine solche installierte Position.
Positions-, Fort-, Subtyp-, Eigenquellen- und Begegnungsbedingungen werden
unabhängig kombiniert; Vorzeichen und Betrag bleiben beim gemeinsamen
Stärkeowner. Alle aktiven Beiträge werden vor der Verschleißuntergrenze
addiert. Quellen in Wartung, derezzte oder entfernte Quellen tragen nichts bei.
Normale Installation, inneres Einfügen, Umordnung, Forttausch und bezahlter
Upgrade-Austausch leiten die Empfänger anschließend neu ab.

Die Vorbereitung passiver Positionsunterstützung quotiert den folgenden
Rezpreis nach der tatsächlichen bezahlten Installation über den bestehenden
Installations- und Zahlungsowner. Die Quote bindet Quelle, Zielfort und
Ausgangsversion; eine offene Choice bleibt unvollständig. Der gemeinsame
Zahlungsowner unterstützt gültig installierte Karten an Zentral- und
Außenforts. Die optionale Wertungssequenz bindet ihren eigenen Außenfort
weiterhin gesondert. Der Hintcompiler trägt die Position als
`installedIcePosition` zusammen mit Fort und Subtyp zum bestehenden
Defense-Owner. Dieser unterscheidet bedingte Installation von aktuellem Rez,
prüft den tatsächlich passenden, nach Quellenkosten noch finanzierten
Empfänger und wahrt bekannte Rez- und Wertungsreserven. Ein finanziertes
äußeres ICE ersetzt keinen unfinanzierten inneren Empfänger.
Die KI berechnet keine eigene Stärkeformel und behauptet aus dieser
Vorbereitung weder eine zertifizierte Mehr-ICE-Folge noch künftige
Runnerantworten.

Die gemeinsame feste Mehr-ICE-Rezprojektion unterstützt Schichtwalls
positionsgebundenen Bonus. Warans Creditverlust liegt außerhalb des bestehenden
geschlossenen Routinenbereichs dieser Mehr-ICE-Zertifizierung; sie bleibt dafür
`not_certified/non_fixed_run_facts`. Die aktuelle Stärkequote, legale Einzelrez-
Entscheidung und tatsächlich ausgeführte Runauflösung bleiben davon getrennt.

Stellwerk / Switchyard (652, Printing `maintenance_window_mw-c23`) ist ein
nicht einzigartiges Upgrade mit dem Subtyp Region, Rez 1 und Trash 3.
Die Installation bezahlt den Pflicht-Rez sofort und ersetzt eine ältere
örtliche Region. Andere gewöhnliche Upgrades bleiben zulässig. Bei Runbeginn
auf seinem Datenfort kann jedes aktive Exemplar vor der ersten ICE-Annäherung
für 2 Credits ein eigenes gerezztes ICE von einem anderen eigenen Fort an
die äußerste Position des angegriffenen Forts verschieben. Die Verschiebung
bleibt nach dem Run bestehen. Stellwerk besitzt keinen Wartungs- oder
Reparaturvertrag. Die aktuellen Regel-, KI-Zielwahl- und Replaynachweise
liegen unter `tests/maintenance-window/switchyard/`; die Familienabgrenzung
bei Installation und Rez verwendet frisch erzeugte Engine-Angebote.

Sicherheitszone / Security Zone (626, Printing
`maintenance_window_pilot_006_floodgate`) ersetzt die frühere Flutschott-Fassung.
Das Upgrade MW-C22 hat Rez 5 und Trash 3. Beim Zugriff kostet das
Trashen anderer installierter Datenknoten und Upgrades auf demselben
Fort 3 Credits mehr. Aktive Exemplare schützen einander, ihre Beiträge
addieren sich. Abschaltung, Derezzen oder Entfernung beendet den
jeweiligen Beitrag sofort.

Wenn der Runner in einem Run erstmals eine andere installierte Karte auf
diesem Fort trasht, darf die Korp 1 Credit zahlen, um 1 Netzwerkschaden
zu verursachen. Die Verwendung ist über alle Exemplare zusammen auf
einmal pro Run begrenzt.

Die generischen Wartungs-/Zugriffsschutztests verwenden dafür eine isolierte
Testdefinition; sie setzen keine Wartungsfähigkeit der echten Sicherheitszone
voraus. Die Überholungs-Szenarien verwenden mit Helix R-4 eine reguläre
Karte mit gedruckter Wartung statt der abgelösten Flutschott-Fassung.

Importindex, Capability-Identitäten und KI-Hints entstehen mit den bestehenden
Generatoren. Katalog, Support und Deckbau verwenden diese Projektionen und das
reguläre Supportscenario; es gibt keine zweite manuelle Kartenregistry.

Englisch steht in den primären CardSpec-Textfeldern, Deutsch in
`text.localizations.de`. Die öffentliche vollständige DE/EN-Sicht wird daraus
abgeleitet. Alte Sets werden hier nicht übersetzt. Kartentext bleibt Anzeige
und Herkunft; allein die deklarative Engine-Sektion führt die Mechanik.

Die normalen Kartenbilder sind fertig gerenderte PNG-Dateien pro Sprache:
Illustration, typgerechter Rahmen, Symbole, gedruckte Werte und Regeltext
bilden eine Bilddatei. `data/card-assets/maintenance-window/cards.images.json`
verknüpft die normalen Printing-IDs mit den deutschen und englischen
Bildfassungen. Die Kartensprache `cardLanguage` und die getrennte Tooltip-
Sprache `language` wählen jeweils Deutsch, Englisch oder Französisch;
fehlende Fassungen verwenden Englisch. Die Oberfläche skaliert das fertige Bild. Statische Kartendaten
werden nicht nochmals darübergelegt. Aktuelle Spielzustände wie Überlastung und
Entwicklungszähler bleiben eigene Anzeigen. Änderungen am Satz, Symbol oder
Motivausschnitt erzeugen neue Bilddateien mit neuem Inhalts-Hash.

Die 130 vollständigen DE-/EN-Bilder verwenden die gemeinsame Aktions-, Credit-
und Selbsttrash-Symbolquelle `scripts/lib/card-rule-symbols.mjs`. Operations besitzen
eine breite braun-gold gemusterte Außenplatte mit kleinerem hellem Textfenster,
innerer Doppelkante und erhöhtem Ansatz oben rechts. Das Muster umschließt
den Text; die Lesefläche bleibt ruhig und opak. Text umfließt Punkte-, Stärke-
und Trashanzeigen. Wiederholte gemeinsame Wartungs- und Reparaturregeln sind bei
Helix R-4, Nachtschwalbe und Boxenteam redaktionell gekürzt, ohne ihre
besondere Mechanik zu ändern. Der Renderer erhält den vollständigen
kanonischen Regeltext und setzt daraus die Symbole.

Die gemeinsame Symbolquelle enthält auch die vorhandene Papierkorbgeometrie
für Trashanzeigen und Fließtext. Der Textlexer bindet Selbsttrash ausschließlich
an den ungeschmückten kanonischen Titel der jeweiligen Sprache und eine
ausdrückliche Kostensyntax. Andere Trashziele, unklare Formulierungen und spätere
Pflichttrash-Effekte bleiben Text. Alle Tokens erhalten den Originalwortlaut;
auch Leerraum, Zahlen und Punktuation lassen sich exakt rekonstruieren.

Die Rules Engine bietet LegalActions an und revalidiert vor Ausführung
Seite, Zustand, Version, Timing, Kosten, Ziele und Choices. Generische
Mechanikverträge ersetzen Namens- oder ID-Sonderpfade. Hidden-Information-
Grenzen, deterministisches Replay und StateHash bleiben verbindlich.

Die Wartungsvorbereitung trennt tatsächliche Empfängerfunktionen und Kosten
von konditionalen späteren Zugriffen. Bei einem angebotenen Rez oder einer
Reparatur an einer bereits gerezzten Quelle bleiben diese aktuellen Fakten
auch dann verfügbar, wenn die spätere Hintergrundprojektion unbekannt ist.
Fehlende aktuelle Voraussetzungen können dadurch eine Vorbereitung begründet
zurückstellen; aus der unbekannten Zukunft entsteht kein zusätzlicher Nutzen.
Das gilt auch für eine bekannte, noch deaktivierte Empfängerfunktion ohne
aktuell gebundene Aktivierungsroute. Unbekannte Funktionsfamilien bleiben
inhaltlich unbekannt und werden dadurch nicht als nützlich angenommen.

Auf Abruf / On Standby (656, unverändertes Printing
`maintenance_window_mw-c01`) verwendet die Studioquelle
`studio:card:mw-c01:ea6ea03bb9dcde9fed2088533b30724cdb58979f2b09f8b413760f55bd05878b`.
Die Common-4/2-Agenda lädt ausschließlich bei eigener Wertung fünf endliche
Credits. `spendPolicy: automatic_scoring_order` bezahlt eigene ICE-Rezkosten
nach sämtlichen Preisänderungen automatisch maximal vor anderen Quellen.
Die autoritative `scoredAtStateVersion` bestimmt die Reihenfolge; gleichzeitig
gewertete Quellen folgen der aufsteigenden Instanz-ID. Fehlende Bindungen
scheitern ausdrücklich. Reihenfolge und Restvorräte gehören zum StateHash.
Leerstand entfernt weder Agenda noch Punkte; andere Kosten erhalten keinen
Beitrag. Kostenlose Rezzes verbrauchen nichts. Erlässt ein Effekt nur den
Basispreis, bezahlt die Pflichtreserve auch verbleibende Rez-Zusatzcredits;
die vorhandenen Wahlrechte anderer Quellen werden dadurch nicht erweitert.

Die Enginequote bindet `automaticAmount` je Pflichtquelle. Der gemeinsame
Zahlungsplan revalidiert diese Beiträge und die frei gewählten Restbeträge
vor dem Verbrauch. Ohne vollständige Deckung erfolgt kein Teilverbrauch.
Eine Choice entsteht nur bei verbleibenden Kosten und freiwilligen Quellen;
Pflichtquellen sind keine Optionen. Altes Serverrack / Old Server Rack (657)
bleibt freiwillig, lädt bei jedem regulären Rez drei Credits und wird bei
Leerstand normal getrasht. Die bestehende UI verwendet denselben Zahlungsplan.
Defense allokiert ausschließlich den optionalen Rest und bindet ihn an den
aktuellen Plan, Step, Executor, die Choice und StateVersion. Neue strategische
Bewertung und spätere Runerfolge sind damit nicht belegt.

Die vorhandenen `maintenance-window-rez-reserves.test.ts`- und
`ice-rez-payment.native.test.ts`-Szenarien prüfen echte Kosten, Wertung und
Stehlen, Rabatte, Operationen, freiwillige Restzahlung, native KI und Replay.
`tests/maintenance-window/startup-reserve/engine.test.ts` ergänzt verpflichtende
Reihenfolge, Gleichstände, Zahlungsgrenzen und fehlende Quellenbindung.

### Wir kennen deine Freunde / We Know Your Friends (663)

Die Graue Operation MW-C30 kostet 2 Credits und eine normale Spielaktion.
Die Korp wählt zwischen der Einsicht in die Runnerhand und dem Trashen
einer offen installierten Runner-Ressource mit dem Subtyp Kontakt oder
Cyberpunk. Ohne ein solches Ziel bleibt die Handeinsicht möglich.
Verdeckte Ressourcen kommen als Ziel nicht infrage. Weder frühere Runs
noch Tags sind Voraussetzung. Die private Handeinsicht darf keine
Handkarten in öffentliche Ereignisse übernehmen.

### Nemesis-Abwehrzentrale / Nemesis Defense Center (695)

MW-C36 ist ein Datenknoten mit Rez 2 und Trash 3. Nach einem erfolgreichen
Run darf die Korp vor dem ersten Zugriff einen Verschleißmarker auf ein
gerezztes ICE mit mindestens Stärke 1 am angegriffenen Fort legen.
Dann wählt sie zwischen dem Verlust von 2 Runnercredits und Aufspüren 3
für 1 Tag bei Erfolg. Die Stärke wird je Kopie erneut geprüft.
`wartungsfenster-nemesis.test.ts` prüft beide Folgen und Replay.

Die frühere Operation „Danke für Ihren Besuch“ ist abgelöst. Die
`visitor-transfer`-Tests verwenden eine isolierte Testoperation für
kombinierte Bedingungen, Credittransfer und Gewinnumleitung.

## Testumfang

Die Integrationstests unter `tests/maintenance-window/` verwenden für
die aktiven Karten die reguläre Discovery. Gesonderte Varianten wie die
bepreiste Kavitation prüfen zusätzliche Grenzen generischer Mechaniken.
Der gemeinsame strikte Testgraph ist
`corepack pnpm exec tsc -p tests/maintenance-window/tsconfig.json --noEmit`.
Der fokussierte Lauf ist
`corepack pnpm exec vitest run tests/maintenance-window --maxWorkers=1`.

Normale Verfügbarkeit und technische Grünstände sind keine Behauptung über
allgemeine Kartenstärke, Deckbalance oder bereits gespielte Partien. Die
entsprechenden Spielversuche verwenden weiterhin die bestehende
Selbstspiel-Evidence-Registry.
