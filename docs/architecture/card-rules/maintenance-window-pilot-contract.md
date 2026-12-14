# Wartungsfenster: normale Setintegration

Stand: 13.12.2026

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
Reservestation 657. Lattice 629 und
Wir nennen das Effizienz 638 ersetzen die früheren doppelten Definitionen 621 und 623.
Alle implementierten Karten verwenden dieselbe normale Discovery.
Der nächste Großauftrag 688 und Briefkasten Null 689 ergänzen den ursprünglichen
65-Karten-Bestand mit regulären CardSpecs und eigenen DE-/EN-Kartenbildern.

### Karten 75 bis 77 und Wartungsaktionen

Die aktiven Drucke reichen auf beiden Seiten von 01 bis 77. Der Kartenkatalog
führt die sechs neuen Motive über die Druckkennung und die Prüfsumme der
Originalillustration. Die deutschen und englischen Drucke sowie die französische
Argus-Fassung ergeben 309 Kartenbilder.

| Druck | Definition | Regel und Zeitpunkt |
| --- | ---: | --- |
| MW-C75 Wartungsrücklage | 1252 | Ein Entwicklungsmarker einer gerezzten Rücklage reduziert die normale Wartung um bis zu 2 Credits. Anschließend darf die Korp 1 Karte ziehen. |
| MW-C76 Austauschlager | 1253 | Ein offenes ICE aus HQ wartet mindestens bis zum nächsten eigenen Zugbeginn. Der optionale Einbau erfolgt außen an einem bestehenden Fort für 2 Credits weniger. |
| MW-C77 Notbetrieb | 1254 | Beim ersten normalen Wartungsabschluss im eigenen Zug darf jede aktive Kopie 1 Verschleißmarker an ihrem Fort entfernen. |
| MW-R75 Diagnosechip | 1255 | Der Chip nutzt das reguläre Basislinkfenster mit Link 2 und die Erhöhung um 1 für 2 Credits. |
| MW-R76 Materialprobe | 1256 | Bei Erfolg am gewählten Fort darf der Runner vor dem Zugriff den Stack nach Hardware mit gedruckten Installationskosten bis 2 durchsuchen und eine davon kostenlos installieren. Die Suche ist optional. Die Engine mischt nach jeder Suche, auch ohne Einbau. |
| MW-R77 Fremdwartung | 1257 | Nach eigener normaler Wartung und tatsächlichem Vollbruch eines gerezzten ICE darf der Runner beim Passieren 1 Verschleißmarker legen. Die Nutzung gilt über alle Exemplare und Runs desselben Zuges. |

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

Die 154 aktiven CardSpecs verteilen sich gleichmäßig auf Korp und Runner.
Die Zählung bezieht sich auf Karten. Eine Karte kann mehrere Subtypen tragen.

| Typ | Mit Subtyp | Verteilung |
| --- | ---: | --- |
| Agenden | 11 von 12 | 3 Anlagen, 4 Graue Operationen, 3 Forschung, 1 Schwarze Operation |
| ICE | 22 von 22 | 7 Walls, 8 Code Gates und 7 Sentrys |
| Programme | 14 von 22 | 12 ICE-Brecher sowie Detection und Virus |
| Datenknoten | 16 von 17 | 8 Nodes, 3 Transaktionen, 4 Anlagen und 2 Hinterhalte |
| Upgrades | 12 von 12 | 5 Leittechnik, 4 Zugriffsschutz, 1 Region, 1 Anlage und 1 Sysop |
| Ressourcen | 7 von 18 | 6 Connections und 1 verdeckte Ressource |
| Hardware | 4 von 16 | 3 Chips, davon einer mit Basislink, und 1 Random |
| Operationen | 7 von 14 | 3 Transaktionen, 3 Graue Operationen und 1 Schwarze Operation |
| Vorbereitungen | 3 von 21 | 3 Sabotage |

Ressourcen mit dem Subtyp Connection sind als Kosten für
_Poisoned Water Supply_ wählbar. _On the Fast Track_ gewährt nach dem regulären
Zugriffstrash eines Transaktions-Datenknotens 6 Credits. _Frame-Up_
berücksichtigt Außendienstbudget, wenn der Runner die Operation in einem
qualifizierenden Run trasht. Die bestehenden Regeln der drei Runnerkarten
führen Auslösung und Grenzen.

### Rechenzeit zu vermieten / Cycles for Lease (706)

Die Common-Node mit Printing `maintenance_window_mw-c45` (MW-C45), Rez 2 und
Trash 3 bindet die freigegebene Studiofassung. Jede aktive Kopie erhält zu
Beginn des Korpzugs 2 Credits, wenn im letzten abgeschlossenen Runnerzug kein
Run auf ihr aktuelles Fort erfolgreich war. Vor dem ersten Runnerzug gibt
es keine Zahlung. Kein Run, abgebrochene Runs und Erfolge auf anderen Forts
sperren die Zahlung nicht. Ein örtlicher Erfolg zählt auch vor dem Rez und
ohne Zugriff; ein späterer Rez holt keine verpasste Zahlung nach.

Die generische Bedingung `source_fort_no_successful_run_last_runner_turn`
liest die deterministische Engine-Historie gemäß
[Zuglaufzeitvertrag](../engine/turn-runtime-architecture.md#örtliche-runerfolge-des-letzten-runnerzugs).
Bestehende Lifecycle- und Creditowner zahlen einmal pro fälliger Quelle;
Investment Firm ersetzt Zugbeginn-Einkommen weiterhin nicht. Die öffentliche
Folge nennt Quelle, Fort und tatsächlichen Betrag, ohne verdeckte Quellen
oder eine ausgefallene Zahlung zu behaupten. Der Beginn einer Reihenfolgewahl
nennt alle bereits öffentlichen fälligen Quellen samt Fort; die Wahl selbst
behält ihre bestehende private Bindung.

`tests/maintenance-window/cycles-for-lease/` prüft Auszahlung und Grenzen,
Fortwechsel und Wiederverwendung einer entfernten Remote-ID, Snapshot/Hash,
Replay sowie native KI-Ausführung einer aktuellen Zugbeginn-Reihenfolge.
Die bestehende Regelfensterauflösung darf vollständig angebotene reine
Gutschriften als vertauschbar behandeln; daraus folgt keine Zusage künftiger
Erträge. `cycles-for-lease-chronicle.test.tsx` prüft die gerenderte Chronik in
DE/EN/FR aus beiden Sichten. Illustration und Kartensatz folgen separat.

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
verdeckter Installation. Illustration und Kartensatz folgen separat.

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
Illustration und Kartensatz folgen separat.

### Falsch zugestellt / Wrong Address (693)

Das Common-Prep mit Printing `maintenance_window_mw-r36` (MW-R36) kostet
0 Credits und eine normale Spielaktion. Es verlangt eine tatsächliche
ICE-Installation im letzten abgeschlossenen Korpzug sowie aktuell mindestens
2 Korpcredits; dann verliert die Korp 2 und der Runner erhält 2.

Der gemeinsame ICE-Installationsabschluss
`finalizeCorpIceInstallAfterExternalPayment` erfasst im Korpzug
`corpTurnFlags.installedIceThisTurn`, auch nach effektbedingter Installation.
Beim Wechsel zum Runnerzug wird daraus `installedIceLastTurn`; jeder neue
abgeschlossene Korpzug ersetzt diesen Wert, auch ohne Installation.
Rez, Bewegung und spätere Entfernung verändern die historische Tatsache
nicht. Installationen im Runnerzug erfüllen sie nicht. Die Historie enthält
keine Kartenidentitäten und gehört zum deterministischen Zustand. Beide
Historienfelder sind verpflichtend; fehlende Werte führen bei Spielprüfung
oder Zugabschluss zur strukturierten Diagnose `corp_install_history_missing`.

Die generische `all_of`-Bedingung verbindet `corp_installed_ice_last_turn`
mit `credit_pool_at_least`. Die CardSpec-Validierung weist leere Verknüpfungen,
Unterbedingungen ohne Bedingungsobjekt oder `kind` und zusätzliche
Identitätsfelder der Installationsbedingung zurück. Angebot und Ausführung
verwenden denselben Bedingungsowner. Unter dieser vollständigen Prüfung bilden die vorhandenen
`lose_credits`- und `gain_credits`-Effekte eine ununterbrochene Auflösung
der Spielaktion mit null Spielcredits. Es entsteht kein Teiltransfer, keine weitere
Auswahl und keine zusätzliche Kopien- oder Zuggrenze. Beide tatsächlichen
Creditänderungen veröffentlichen die Quelle für die gemeinsame Chronik.

Die fokussierten Tests heißen `maintenance-window-wrong-address.test.ts`
(Engine, Historie, Grenzen und Replay), `wrong-address-native.test.ts`
(native KI-Auswahl mit anschließender Engine-Ausführung) und
`chronicle-wrong-address.test.ts` (DE/EN/FR aus beiden Sichten).
Illustration und Kartensatz gehören zum nachfolgenden Produktionsschritt.

### Sicherheit zahlt sich aus / Security Pays (690)

Die reguläre Common-Operation kostet eine Aktion und einen Credit. Ihre
CardSpec bindet die freigegebene Studiofassung; die Definition-ID ist 690,
das Printing `maintenance_window_mw-c34`, die Sammlernummer `MW-C34`.
Der normale On-Play-Pfad
führt zuerst vier Credits und danach einen weiteren Credit bei mindestens
einem eigenen installierten ungerezzten ICE aus. Bereits enthülltes ICE
zählt, HQ und Archives nicht. Mehrere ICE vervielfachen den Bonus nicht.
Es entsteht weder ein Ziel noch eine Rezpflicht.

Die generische Creditbedingung
`controller_has_installed_unrezzed_ice` prüft den aktuellen Zustand beim
jeweiligen Effekt. Die Engine liefert außerdem die aktuelle Einnahmenquote
an die LegalAction. Investment Firm kann beide Gewinne getrennt unterbrechen;
die vorhandene Effektfortsetzung prüft den Bonus erst nach dem ersten Gewinn.
Öffentliche Ereignisse unterscheiden offene und abgeschlossene Gutschriften
ohne ICE-Identität oder -Position. Die normalen Regeln für Kosten,
Credit-Ersetzungen und Replay bleiben maßgeblich.

Die fokussierten `maintenance-window-security-pays`-Tests in Engine, KI
und Web prüfen Zonen, Rezzustand, mehrere Kopien, Kosten-Revalidierung,
native Economy-Auswahl, beide Einnahmenfenster, Umleitung, DE/EN/FR-Chronik
aus beiden Sichten und Replay. Illustration und Layout sind gesonderte
Produktionsstufen.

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
Der Nutzerauftrag vom 01.12.2026 ersetzt die frühere Installationswahl durch eine
neue Wahl bei jedem tatsächlichen Rez. Führend sind der aktuelle CardSpec und
dieser Vertrag. Das nicht einzigartige Rare-Upgrade hat Rez 2 und Trash 3.

`rezTargetBinding` mit `choose_ice_subtype_on_rez` öffnet nach dem bezahlten Rez
zwingend die öffentliche Korp-Wahl Wall, Sentry oder Code Gate. Die Station ist
bereits aufgedeckt; ihr sortengebundener Modifikator beginnt nach der Auswahl.
Der erneute Rez ersetzt die bisherige Einstellung. Installation allein öffnet
keine Wahl; Bewegung und Wartung ohne Rez behalten die Einstellung.
Die frühere private Installationswahl und ihr gesonderter Offenlegungszustand
sind entfernt. Auf der Karte genügt: „Beim Rezzen wähle Wall, Sentry oder Code
Gate. ICE dieser Sorte auf diesem Fort kostet dich beim Rezzen 2 Credits weniger.“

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
Lastregler, Kalibrierstation und Kreuzkupplung. Sie regeln ICE-Leistung,
Rezzen oder Position auf einem Fort. **Zugriffsschutz / Access Control**
(`access_control`) kennzeichnet Sicherheitszone, Hinterausgang und Bitte
ausweisen. Ihre Wirkungen greifen unmittelbar vor oder beim Zugriff.
Beide neuen Subtypen werden als Kartenmerkmale aus der CardSpec in die
DE- und EN-Typzeilen übernommen. Timing, Ziele und Kosten ergeben sich aus
den einzelnen Kartenfähigkeiten.

**Linie Neun** ist eine **Anlage / Asset**. **Stellwerk** ist eine
**Region** mit sofortigem Pflicht-Rez bei der Installation und Ersetzen
einer älteren Region desselben Forts. Die sieben weiteren Upgrades
verwenden ihre regulären Installations- und Rezabläufe.

### Untertypen des ICE

Der Abgleich vom 01.12.2026 umfasst die zehn Wartungsfenster-ICE und die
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
ist eine Common-Operation für einen Credit und eine normale Spielaktion.
Die LegalAction bindet exklusiv entweder lokale Virusentfernung mit einem
anschließenden Draw oder drei Draws mit verpflichtendem verdecktem Unterlegen
genau einer Karte aus dem gesamten danach vorhandenen HQ. Die örtliche
Entfernung betrifft die Korp, genau ein eigenes installiertes ICE oder einen
eigenen Fort; auch leere Orte sind zulässig. ICE und Fort sind getrennte Orte.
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
ist ein nicht einzigartiger Node mit Rez 1 und Trash 3. Seine wiederholbare
Hauptzugfähigkeit kostet eine Aktion außerhalb eines Runs. Die Korp sieht
automatisch die obersten vier F&E-Karten an, bei kleinerem Deck alle noch
vorhandenen Karten. Sie ordnet diesen gesamten privaten Deckpräfix und zieht
danach regulär eine Karte; eine Mengenauswahl entfällt. Bei null oder einer
vorhandenen Karte entfällt auch die bedeutungslose Reihenfolgewahl. Der generische
Effekt `corp_rd_top_reorder_then_draw` verwendet den bestehenden privaten
Hand-/Archiv- und Ziehfortsetzungspfad; Strategic Planning Group und der
normale Verlust beim Ziehen aus leerer F&E bleiben wirksam. Die Engine bindet
die vollständige Permutation an Quelle, Choice und aktuellen Präfix.
Die Einsicht endet mit der Choice und erzeugt keine dauerhafte Deckansicht.
Nach einem vollen Viererfenster bringt der unmittelbar folgende Einsatz ohne
weitere Deckänderung höchstens eine neue Karte in diesen Präfix. Wiederholungen sehen
also nicht jeweils vier zusätzliche Karten. Die Fähigkeit erhöht die normale
Ziehmenge pro Aktion nicht; sie verbessert die Auswahl und die verbleibende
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
Einreichungen. Generalüberholung nutzt den
gemeinsamen Wartungskern mit gedruckten Wartungscredits minus zwei,
mindestens null Credits. Bei bis zu zwei gedruckten Wartungscredits kostet
die Zielzahlung nichts; ein überschießender Rabatt zahlt keine Credits aus.
Diese Zielzahlung verwendet keine Kostenmodifikatoren
und keinen Installations-/Rezvorrat. Operation und gewartete Karte behalten
getrennte Quellen- und Zielbindungen.

Wartungsfenster besitzt in Katalog, Deckbau und Spielstart einen eigenen
Setschalter neben Classic und Proteus. Im Katalog und Deckbau sind alle vier
Sets zunächst sichtbar; beim Spielstart werden die zugelassenen Zusatzsets
ausdrücklich gewählt. Der gemeinsame Kartenpoolvertrag in
`packages/shared/src/match-card-pool.ts` führt die acht Kombinationen.
Deckvalidierung, Matchstart, Präferenzen und Einladungen verwenden denselben
Pool. Ein abgewähltes Set wird auch beim tatsächlichen Deckstart ausgeschlossen.
Die bisherigen Deckregeln bleiben bestehen; Wartungsfenster benötigt kein
zusätzliches Deckformat oder Freigabeflag.

## Vorhandene Playtestdecks

Zwei normale Standarddecks in Version 0.2.0 verwenden den aktuellen Pool mit
49 Runner- und 48 Corpkarten. Jede Liste hat 45 Karten und einen konzentrierten
Spielplan:

| Deck                 | Seite  | Karten aus Wartungsfenster | Unterschiedliche Setkarten | Schwerpunkt                                                                                         |
| -------------------- | ------ | -------------------------: | -------------------------: | --------------------------------------------------------------------------------------------------- |
| Mobile Werkstatt     | Runner |                  43 von 45 |                         22 | Kavitation und Diagnose, vollständige Breaker-Ausstattung, Wartung und zentrale Mehrfachzugriffe    |
| Geplanter Verschleiß | Corp   |                  45 von 45 |                         25 | Verschleißagenda mit Maultier und Spundwand, gezielte Reparatur, Überlastung und geschützte Wertung |

„Mobile Werkstatt“ enthält Brechstange, Stimmgabel und Leibwächter je zweimal.
Zwei Temple Microcode Outlet aus dem Originalset finden fehlende Programme;
Ariadnes Faden ergänzt die Suche nach Hilfsprogrammen. Kavitation erzeugt
Verschleiß nach vollständigem Brechen, Dr. Keens Diagnose verstärkt Breaker
gegen verschlissenes ICE. Zwei Kestrel M-2 und zwei Pufferkerne tragen den Speicher.
Panorama 2.0 liefert zentrale Mehrfachzugriffe; normale Wartung mit
Boxenteam und Koffer für alle Fälle löst Wieder am Netz aus. Bis es raucht
nutzt Überlastung während seines Runs, etwa durch Brechstange. Die vor dem
Run bezahlte Überlastung von Panorama 2.0 erfüllt diese Bedingung nicht.
Das lag hier noch (719, MW-R49) ist dreimal enthalten.

„Geplanter Verschleiß“ hat 15 ICE und 20 Agendapunkte auf neun Agenden.
Betrieb auf Verschleiß ergänzt verschlissenes ICE um Runende-Subroutinen;
Maultiers sofortiger Verschleiß zählt schon in derselben Begegnung,
Spundwands verzögerter Verschleiß erst danach. Lastregler und Mara Voss
ermöglichen gezielte Reparaturen. Beim Entfernen des letzten Markers entfällt
der bedingte Agenda-Beitrag. Sanduhr, Atlas, Hinterausgang und Helix R-4
verbinden Überlastung mit Wir nennen das Effizienz und Generalüberholung.
Sicherheit zahlt sich aus, Rechenzeit zu vermieten und Helix R-4 tragen
die Wirtschaft schon vor der ersten Agenda. Unabhängige Runstopper erhalten
die Abwehr während einer Überlastung.

Beide Decks besitzen deutsche und englische Anleitungen. Für ihren Spielstart
genügen Originalset und aktiviertes Wartungsfenster; Classic und Proteus sind
nicht erforderlich. Führende Produktquellen sind
`data/decks/standard-deck-catalog-1.0.0.json`, die zugehörige Kuration und
`data/decks/standard-deck-guides-2.0.0.json` mit deutschen und englischen
Anleitungen. Die Spielauswahl lädt sie über `GET /api/decks/standards`.

Die fokussierten Verträge liegen in
`apps/server/src/maintenance-window-standard-decks.test.ts` und
`apps/web/features/decks/maintenance-window-standard-decks.test.ts`:
genau ein Standarddeck pro Seite, Setanteil, tragende Karten und vollständige
Breaker-Ausstattung, reguläre Snapshots, aktuelle DE-/EN-Guides, KI-fähiger
Matchstart sowie Ein- und Ausschluss über den gewählten Kartenpool.
Die Guide-Analysen sind an die neuen Listen gebunden und bleiben auf
`observe`; eine gespielte Balancebewertung der Deckfassungen steht noch aus.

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
nicht einzigartiges Upgrade – Region mit 2 Rezkosten und 3 Trashkosten.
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
Das nicht einzigartige Upgrade ohne Region-Untertyp kostet 3 Credits zum Rezzen
und 3 beim Zugriffstrashing. Es nutzt die vorhandenen örtlichen
Trashkostenmodifikatoren von New Galveston City Grid mit +3 für andere
installierte Nodes und Upgrades. Aktive Exemplare schützen einander und
addieren sich mit weiteren Quellen; Selbstschutz ist ausgeschlossen.
Abschaltung, Derezzen oder Entfernung beendet den jeweiligen Beitrag sofort.
Es gibt keine Zugriffsspitze, Wartungszahlung, Reparatur oder Nachwirkung.
Die direkten CardSpec-, Engine- und nativen KI-Katalogtests prüfen die aktuelle
Fassung einschließlich 8/8/10-Trashkosten bei zwei Quellen plus New Galveston,
Neuberechnung, Zahlungsrevalidierung, Hidden Information und Replay. Die KI
verwendet die vorhandenen Schutzrollen und die aktuellen Engine-LegalActions.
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
Pflichtquellen sind keine Optionen. Reservestation / Reserve Substation (657)
bleibt freiwillig, lädt bei jedem regulären Rez fünf Credits und wird bei
Leerstand normal getrasht. Die bestehende UI verwendet denselben Zahlungsplan.
Defense allokiert ausschließlich den optionalen Rest und bindet ihn an den
aktuellen Plan, Step, Executor, die Choice und StateVersion. Neue strategische
Bewertung und spätere Runerfolge sind damit nicht belegt.

Die vorhandenen `maintenance-window-rez-reserves.test.ts`- und
`ice-rez-payment.native.test.ts`-Szenarien prüfen echte Kosten, Wertung und
Stehlen, Rabatte, Operationen, freiwillige Restzahlung, native KI und Replay.
`tests/maintenance-window/startup-reserve/engine.test.ts` ergänzt verpflichtende
Reihenfolge, Gleichstände, Zahlungsgrenzen und fehlende Quellenbindung.
Bilder und Studioartefakte bleiben dem getrennten Produktionsschritt vorbehalten.

### Wir kennen deine Freunde / We Know Your Friends (663)

Die Operation kostet 2 Credits und eine normale Spielaktion. Sie ist nur
spielbar, wenn der Runner während seines letzten Zugs mindestens 3 Runs
begonnen hat und mindestens eine installierte Ressource kontrolliert.
Erfolgreiche, erfolglose und abgebrochene Runs zählen gleichermaßen;
die Zählung des gerade laufenden Zugs ersetzt die vorherige Zugzählung nicht.
Die Korp wählt genau eine installierte Runner-Ressource zum Trash, auch eine
verdeckte. Die verdeckte Ressource wird ausschließlich über ihren öffentlichen
Slot angeboten und erst beim tatsächlichen Trash offen in den Heap gelegt.
Die regulären Trash-Präventionsfenster bleiben erhalten. Weitere Exemplare
dürfen bei weiterhin erfüllter Run-Bedingung und vorhandenem Ziel ebenfalls
gespielt werden. Der vorhandene Punish-Owner bindet die native KI-Ausführung
einschließlich der exakten Ziel-Choice; eine neue Entscheidungsautorität
entsteht nicht.

Die direkten Integrationstests unter `tests/maintenance-window/` benutzen
reguläre Discovery ohne Registry-, Capability-, Support- oder Hint-Mocks. Sie
prüfen Mechaniken und Kosten, DE/EN, Choices, Hidden Information, Replay sowie
die jeweils belegten KI-Owner. Der gemeinsame strikte Testgraph ist
`corepack pnpm exec tsc -p tests/maintenance-window/tsconfig.json --noEmit`.
Der fokussierte Lauf ist
`corepack pnpm exec vitest run tests/maintenance-window --maxWorkers=1`.

Normale Verfügbarkeit und technische Grünstände sind keine Behauptung über
allgemeine Kartenstärke, Deckbalance oder bereits gespielte Partien. Die
entsprechenden Spielversuche verwenden weiterhin die bestehende
Selbstspiel-Evidence-Registry.
