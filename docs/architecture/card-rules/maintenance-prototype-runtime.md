# Wartung: isolierter C22-Engine-Prototyp

Der aktive [Prototypvertrag v1](maintenance-prototype-contract-v1.json) bindet
die unabhängig geprüfte C22-Fassung `a17be86c-38b8-4b04-84d2-ba6ea5c03082`
mit Hash `e3c7b67f7de4d515f27faff2ee9ca4a3861d0835e87cd6c17bea3403be8933dd`.
Seine Regeln M1–M10 gelten ausschließlich für diesen experimentellen
Testset-Prototyp. Die globale Setbindung und das offene Studio-Vertragsissue
bleiben unverändert. Andere Karten erhalten dadurch keine Wartungsmechanik.

`CardMechanicalDefinition.maintenance` führt den vollständigen mechanischen
Reparatur- und Zugriffsschutzvertrag. CardSpec 626 bewahrt Header und DE/EN
unverändert; `rules.references` führt nur Herkunft. Der geschlossene Parser
verweigert unbekannte verschachtelte Felder, andere Ziele und andere Dauer.

Die Engine bietet `enter_maintenance` und `decline_maintenance` beim aktuellen
installierten Zugriff an. Bereits offene Choices behalten Vorrang. Danach
entscheidet genau eine noch betriebsbereite örtliche Quelle, bevor die Runner-
Trashentscheidung angeboten wird. `applyAction` erzeugt das Angebot erneut;
der Resolver bindet Quelle, Ziel, Fort, Run, Breach, Eintrag, Version und Kosten.
Der öffentliche Zustand `CardInstance.maintenance` ist unabhängig vom Rezstatus.

Die Zahlung schaltet den passiven Beitrag aus. Erst anschließend entsteht ein
aufgelöster `RunState.accessTrashContributions`-Eintrag mit dem vollständigen
Quellbeitrag. `quoteAccessTrashCost` addiert ihn zu anderen Quellen; der Zustand
der inzwischen abgeschalteten, derezzten oder entfernten Quelle ist keine
fortdauernde Wirkungsbedingung. Zentraler Access-Abschluss und Run-Abschluss
löschen Beiträge und Entscheidungen. Invarianten prüfen Dauer und Herkunft.

`repair_card` ist eine Zustandsaktion im normalen eigenen Korp-Hauptzug. Sie
läuft durch den bestehenden Filter für eingeschränkte Zusatzaktionen. Beide
Ressourcen werden vor Zahlung geprüft. Reparatur einer derezzten Quelle rezzet
sie nicht. Neue Kartenaktivierungen, unmittelbare Lifecycle-Effekte und passive
Root-Modifikatoren einer Quelle in Wartung sind abgeschaltet. Bereits bezahlte
Fortsetzungen bleiben gebunden ausführbar.

Der zentrale Nach-Aktions-Abschluss entfernt Wartung von nicht mehr
installierten Karten. Der kanonische HQ-Rückweg entfernt sie sofort; frische
Root-Installationsowner setzen sie vor der Installation zurück, auch im
Fort-Neuaufbau. Reine installierte Ortswechsel erhalten den Zustand.

Die nativen Tests prüfen echte Installation, Rez, Zugriff, Wartung, normale
Trashzahlung und Reparatur samt Replay. Direkte Zustandsvorbereitung für
Derez/Ortswechsel/Quellentfernung ist ausdrücklich eine Owner-Gegenprobe;
dadurch wird keine zusätzliche Spieleraktion für diese Übergänge erfunden.
Zusätzlich bleiben unbekannte Laufzeitbindungen und Hidden-Identitäten gesperrt.

Die unabhängig angenommene Engine-Stufe allein belegt keine KI-Nutzung, keine Vollpartien, keine globale
Wartungsannahme und keine Freischaltung des normalen Kartenpools. Runner-/ICE-
Wartung, Kontrollwechsel und weitere Reparatur-/Wartungskarten brauchen einen
eigenen beauftragten Opt-in samt passenden Nachweisen.

Der getrennte experimentelle KI-Schnitt ergänzt private, geschlossene
`LegalAction.corpMaintenanceAccessQuote`- und
`LegalAction.corpMaintenancePreparationQuote`-Fakten. Der PublicOffer entfernt
sie vollständig. Ambush bewertet den echten aktuellen Zugriff; Defense führt
Installation, Rezzen und Reparatur über sein bestehendes Portfolio. Die
Vorbereitung ist ausschließlich eine Bedingungsquote für dasselbe vorbereitete
Board und dasselbe normale Runner-Creditbudget bei einem passenden Zugriff.
Es werden keine zukünftigen Aktionen oder Zugriffe erzeugt. Die passive und
aufgelöste Preisberechnung verwenden denselben Engine-Owner. Die positive
bedingte Denialbewertung bleibt auf nachgewiesene Einkommensexposition begrenzt.
Der davon unabhängige
bedingte Preis verlangt keine Fort-Erreichbarkeit, aber einen vollständig
geprüften Zahlungsweg und geschlossene Hintergrundformen.

Die unabhängig angenommene P3-Stufe wurde mit ausdrücklich gesperrtem
Testkatalog geprüft. Ihr gesonderter experimenteller Katalogabschluss ergänzt
die tatsächliche Szenarioevidence und einen geschlossenen generischen
Maintenance-Hinttranslator. Der endliche Zugriffszuschlag beschreibt den
ersetzenden Beitrag, erzeugt aber keine Fähigkeit oder Aktion. Regeln,
Zahlungen und Entscheidungen behalten ihre bisherigen Owner.

Die normale Registry-/Katalog-/Hintverdrahtung wird zusätzlich ohne Mocks mit
legalen 45-Karten-Decks geprüft. Der Spieltestadapter fügt ausschließlich die
benannte Testkarte dem unveränderten normalen Format hinzu; der gewöhnliche
Pool ohne Testset bleibt unverändert. Installation, Rez, aktuelle Wartung,
Decline und bezahlte Reparatur erhalten eigene native Nachweise. Der begrenzte
Vorbereitungsschnitt bleibt bei seinen ausdrücklichen unavailable-Grenzen.

Die private Vorbereitungsquote v6 enthält einen getrennten aktuellen
Empfängernachweis samt Kostenbindung. Eine verifizierte leere Empfängerliste
erlaubt dem bestehenden Defense-Owner, Installation, Rez oder Reparatur ohne
aktuellen Schutzempfänger aufzuschieben. Sie behauptet weder einen bekannten
künftigen Fort-Eintritt noch einen zukünftigen Schutzwert. Der Zukunftsteil
kann weiterhin `complete:false` sein. `null` ist kein Leerbeleg: Hidden-Sicht,
unbekannter Quellvertrag, ungültiges Fenster oder unbelegte aktuelle Kosten
verhindern den aktuellen Nachweis. Die eigene PlayerView bindet seine
Vollständigkeit an die tatsächliche Root; Selbstschutz bleibt ausgeschlossen.

Aktuelle Funktionsvoraussetzungen und `currentPreparationExpenses` sind vom
bedingten Zukunftspreis unabhängig. Sie werden erst nach einem geschlossenen
aktuellen Übergangsbeleg samt vollständig bezahlter Quellaktivierung geliefert.
Die begrenzten Funktionswitnesses sind tatsächlich aktive gehostete
Einkommensfunktion und die geschlossene Fort-ICE-Tauschfunktion. Deren eigene
HQ-/Fort-Voraussetzungen verwenden denselben reinen Owner wie echtes Angebot
und Resolver. Eine unbekannte aktuelle Mechanik erhält keinen Ersatzbeleg;
eine unvollständige spätere Runner-Zahlungsquote kann einen bereits belegten
aktuellen Funktionsnachweis hingegen behalten. Alle Fakten bleiben privat.

Der Defenseowner trennt `currentHead` und `futureAssessment`: Ein konkreter
aktiver oder durch exakten nullklickigen, aktuell gebundenen Portfolio-Support
aktivierbarer Empfängerzweck kann mit unbekanntem späterem Denial konkurrieren.
Fehlt bei der geschlossenen einzelnen Tauschfunktion eine nutzbare aktuelle
Voraussetzung und jeder gebundene Setup-Support, darf ausschließlich dieser
aktuelle Kopf zurückgestellt werden. Root-Präsenz, unbekannte Familie oder ein
Fähigkeitsfeld genügen weder als Zweck noch als Irrelevanzbeweis.
`parentPotential` bleibt ausdrücklich `unknown`. Klickende Setup-/Reparaturrouten
ohne Ressourcenbindung bleiben offen; es entstehen weder Gratissupport noch
ein neuer hoher Entwicklungsbonus. Score- und Zentralreserven gelten weiter.

Der vollständige Preisteil ist in
`conditional_access_prices_and_static_entry_facts` ausdrücklich getrennt;
`entryStatus:not_evaluated` auf dem Enginepaket bleibt
auch bei `complete:true` bestehen. Alle aktuellen Empfänger werden aufgenommen.
Die Engine prüft normale Trashzahlung über denselben minimalen Payment-Host wie
der echte Zugriff und bindet die dabei belegten öffentlichen Rig-Identitäten.
Eng geschlossene Breaker-, Breaker-Zweckcredit-, Access-Count-, selbstbezogene
Einkommens- und ausgewählte Fortaktionsformen verändern diese bedingte Zahlung
beim anderen vorbereiteten Quellschritt nicht. Deren spätere Runwirkung wird
nicht ausgeführt oder als bekannt vorausgesetzt; verdeckte künftige Karten
werden nicht gelesen. Weitere Formen und unbekannte verschachtelte Felder
liefern weiterhin eine konkrete unvollständige Quote.

Die Aktivität von `start_of_corp_turn` stammt dabei aus derselben reinen
Quellenzulassung wie die echte Lifecycle-Ausführung. Eine gestohlene Agenda
im Runner-Scorebereich ist keine aktive Korpzugbeginnquelle. Nur dieser
inaktive Lifecycle-Teil wird bei der bedingten Preisprüfung ausgeschlossen;
andere Ereignisse, Modifikatoren und unbekannte Felder derselben Karte
bleiben geprüft. Aktive Korp-Scorequellen und frisch gerezzte
Hintergrundquellen erhalten keine entsprechende Ausnahme und werden mit
aktueller Aktivität erneut klassifiziert.

Zusätzlich entstehen am bezahlten Klon gebundene `entryFacts`. Nur eine
ausdrücklich vollständige statische gerezzte ICE-/Rig-/Zahlungsdomäne wird
vom bestehenden neutralen Run-/Ledger-Owner ausgewertet. Gruppen-/Teilbreaks,
alternative Breaker, feste Begegnungspumps, akzeptierter Net-/Core-Schaden und
alle passenden Poolzahlungen bleiben getrennte Möglichkeiten. Nur allgemeine
Restcredits können die späteren Trashpreise bezahlen. Ein kostengünstiger
Gesamtpfad ersetzt keinen Beweis maximaler allgemeiner Restcredits.
`current` und der vorhandene öffentliche `next_runner_turn`-Refillrahmen werden
ausdrücklich getrennt ausgewiesen; tatsächliche künftige Handkarten, Einnahmen,
Aktionen und Runwahl werden damit nicht behauptet. Eine mögliche verdeckte
Flatline-Reaktion aus nichtleerer Grip wird nicht durch Handeinsicht ausgeschlossen.

Ein fehlender zusätzlicher Ausschluss darf nur im vollständig unterstützten
bedingten Budgetrahmen den aktuellen Kopf aufschieben. Der Anfangscashvergleich
ersetzt bei ICE keinen fehlenden Eintrittsbeleg. Unbekannte Familien,
unvollständige Frontiers, Trace/RNG, Runstart-Sperren/-Counter und unbelegte
Empfängerwerte bleiben konkret offen. Ein positiver bedingter Denial braucht
zusätzlich die schon begrenzte bekannte Einkommensexposition und erhaltene
Reserven. Es entsteht weder eine tatsächliche Runzusage noch eine neue
Planautorität; alle Entscheidungen bleiben bei `corp.defend_servers`. Die
primitive aktuelle Reparatur und ihre Kosten werden unabhängig davon aus dem
aktuellen Receipt gebunden; keine vollständige Preisquote kann andere
Semantiklücken oder blockierte aktuelle Aktionen überschreiben.
Bei einem aktuellen Empfänger bleiben unmodellierte Eintritts-, Zahlungs- und
Hintergrundpfade offen. Es gibt keinen alten Quote-Alias oder Ersatzlesepfad.

Katalog-/Harnessquellen und konkrete Deck-/Quellbindung benötigen vor echten
Pilotpartien eine unabhängige Abnahme. Weder Nativefälle noch vier Pilotspiele
bedeuten eine normale Pool-, Set- oder Balancefreigabe.

Reparatur ist kein Aufdecken und kein Rezzen. Ihr öffentlicher Ereignistext
kommt ausschließlich aus dem PublicLabel-Owner und enthält keinen privaten
Kartentitel. Das gilt auch bei einer weiterhin derezzten, für den Runner
unbekannten Quelle. Native Gegenproben prüfen den rohen öffentlichen Event,
die Runner-Projektion, seine Ereignishistorie und Replay; die normale eigene
Aktionsbeschriftung darf für die Korp ihren bereits bekannten Titel behalten.
