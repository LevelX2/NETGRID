# Exklusive Modi gedruckter Subroutinen

Eine `choose_mode`-Subroutine ist eine einzige gedruckte, normal brechbare
Subroutine. `modes` enthält zwei bis vier eindeutig benannte Alternativen;
keine Alternative wird zusätzlich zum Grundmodus ausgeführt. Unterstützt sind
Credit-Verlust, begrenzter Verlust verbleibender Runneraktionen, Trace und
Runende mit oder ohne Runner-Zahlung. Ein Modus kann
den neutralen Preis `MaintenanceEntryCostDefinition` besitzen. Derselbe Preis
wird auch von aktivierten Fähigkeiten verwendet.

## Engine-Owner

`game/run/printed-subroutine-modes.ts` öffnet die Corp-Choice erst, wenn die
ungebrochene Subroutine tatsächlich auflöst. Die Auswahl bindet Run, Quelle,
Definition, ursprüngliche Subroutine, Index, Seite und Zustand. Die Engine prüft
diese Bindungen sowie Kosten erneut. Wartung deaktiviert die Quelle sofort;
die bereits bezahlte, eigenständige Trace- oder Zahlungsfortsetzung läuft über
ihren bestehenden Owner weiter. Ein späteres Encounter derselben gewarteten
Quelle besitzt keine aktiven Subroutinen. Reparatur verwendet die normale
installierte Quelle, auch bei ICE und auch bei derezzter Quelle; Reparatur
rezzt diese nicht.

`printed_subroutine.mode` und `printed_subroutine.payment` sind normale
`resolve_choice`-Angebote. Nur die ausgewählte Iris-artige Gebühr wird über
`spendRunnerRunCredits` bezahlt. Eingeschränkte Breaker-Pools werden dadurch
nicht zu allgemeinen Credits. Kosten, aktuelle Zahlungsfähigkeit und Auswahl
werden vor der Zustandsänderung erneut geprüft.

Die öffentliche Ereignisprojektion erkennt eine solche Moduszahlung an der
`resolve_choice`-Aktion. Das gemeinsame Zahlenfeld
`payOrEndRunSubroutinePayment` allein genügt nicht: Normale
`continue_run`-Zahlungen, etwa bei Sibyl, besitzen keine Modus-Choice und
benötigen deren Bindungsfelder nicht. Echte Moduswahlen und ihre
Zahlungsentscheidungen behalten die Prüfung von Quellen-ID und
Subroutinenindex. Normale Zahlung und Ablehnung werden über ihre tatsächliche
Run-Fortsetzung projiziert; sie erhalten keine erfundene Modusbindung.
Die normale Zahlung und Ablehnung sind einschließlich
Replay sowie sichtbarer Chronik in DE/EN/FR aus beiden Spielersichten geprüft.

Der Trace-Erfolg `add_tags_and_lose_credits` führt normale Tagvermeidung und
anschließend den verpflichtenden, auf das aktuelle Bargeld begrenzten Verlust
aus. Tagvermeidung beendet den Verlust nicht. Der Trace-Start-Owner erlaubt die
bestehende endgültige Trace-Verhinderung vor beiden Geboten. Der zusätzliche
Bid-Fakt `automatic_success_bounded_credit_loss` garantiert nur den Erfolg;
er bezeichnet den nach Zahlungen begrenzten Verlust ausdrücklich nicht als
festen Effektbetrag. Größere Gebote verbessern diesen automatischen Effekt
nicht: `bid + min(cash - bid, loss)` ist monoton.

## Sofortiger Aktionsverlust und direkter Stopp

Sanduhr / Hourglass (705, MW-C44) hat zwei Subroutinen. Die erste
(`runner_lose_actions`) nimmt dem Runner eine verbleibende Aktion, sofern
vorhanden. Sie erzeugt keine Schuld für den nächsten Zug. Bei der zweiten
entscheidet die Korp zwischen dem Verlust von bis zu 2 Runner-Credits und
Überlastung zum Beenden des Runs.

Öffnet dasselbe Ereignis die Moduswahl und enthält bereits aufgelöste
Subroutinen, zeigt die Chronik die offene Frage und deren vorhergehende
Effekte. Nach der passenden Antwort entfällt nur die Frage. Der tatsächliche
Aktionsverlust einschließlich null bleibt neben der gewählten Folge sichtbar.
Eine reine Modusfrage ohne weitere Folge wird vom Ergebnis ersetzt.

Der Modusowner übergibt ein direktes `runShouldEnd` nach der Kostenbezahlung
an den normalen Runabschluss. Eine danach offene Überlastungseinnahme
wiederholt weder Abschaltung noch Runende. Wartung und erneute Begegnungen
bleiben beim bestehenden Zustandsvertrag. Die native Regression liegt unter
`tests/maintenance-window/hourglass/`; gerenderte Chronik, Moduswahl und
nummerierte Angebote sind in den Webtests für DE/EN/FR und beide Sichten
angebunden.

## Views, KI und Grenzen

Actor-Views und KI-DTO enthalten eine gebundene öffentliche Optionsquote.
Die Kostenprojektion löst automatische Wartungseinnahmen über den normalen
Credit-Gain-Owner auf. Trace-Bestand und Gebotsgrenze gehören zum Zustand nach
dieser Auflösung; dieselbe gewertete Quelle zahlt je Seitenzug nur einmal.
Eine noch offene Credit-Replacement-Choice lässt diese Zahlen unbekannt.
Nach automatischen Einnahmen gibt der Economy-Owner die wiederaufgenommene
Choice zurück; `applyAction` lässt ihre Zahlungsquote beim bestehenden
Subroutinen-Owner erneuern. Die reine Kostenprojektion zieht dadurch keinen
Choice-Owner als Abhängigkeit in den Economy-Owner.
Verdeckte Runner-Unterstützung liefert weder einen numerischen Gebotsrahmen
noch eine abgeleitete Erfolgsgarantie.
Der physische öffentliche Sichtbarkeitszustand wird vor jeder Definition oder
Unterstützungsfunktion geprüft. Der Austausch einer verdeckten Definition darf
deshalb auch die Vollständigkeit der öffentlichen Antwortquote nicht ändern.
Die geschlossene Trace-Antwortquote erhält Annahme, minimale bezahlte Abwehr,
angebotene Zahlungsaufteilungen, endgültige Startverhinderung und unterstützte
Tagprävention getrennt. Nach Zahlungen verbleibende öffentliche Counter werden
einschließlich null ausgewiesen; allgemeine Credits und Run-Zahlungsmittel
werden nicht vermischt. Unmodellierte Reaktionen bleiben ausdrücklich unbekannt.

Nur die Corp-Actor-View ergänzt die aktuelle Modusquote um
`corpFollowupQuote`. Sie bindet Run, Fort, Quelle, Choice und Version sowie
bedingte feste Anschluss-Rezzes und exklusive Folgemodi an einen gemeinsamen
Zahlungsledger. Pflichtvorräte, freiwillige Aufteilungen, Quellverlust,
Wartungseintritt und automatische Einnahmen verwenden dieselben Zustands- und
Zahlungsowner wie die Ausführung. Kumulierte Vorratszahlungen sind separat
gebunden. `regularCreditsAfterRoute` ist der daraus erzeugte Engine-Fakt;
die KI berechnet insbesondere automatische Einnahmeregeln nicht erneut.
Die rohe Choice, öffentliche Ereignisse, normale Spielangebote und die
Runner-View erhalten diese privaten Anschlussinformationen nicht.
Normale numerische Spielangebote entfernen diese internen Bindungsdaten und
zeigen lokalisierte Modus- und Zahlungsbeschriftungen. Der serverseitige
Fortsetzungsbeleg erscheint nicht in Views. Replay verwendet die normalen
ausgeführten Aktionen.

`corp.defend_servers` wählt den Modus: Eine stärkere Gebühr verbraucht die
Quelle, wenn sie einen sonst bezahlbaren Durchgang unmittelbar verhindert.
Beim Trace vergleicht Defense Nullgebot und einen gegebenenfalls quotierten
minimalen Garantiebetrag über die vollständigen öffentlichen Antworten und
ihre finanzierten Anschlussrouten. Zugriffsschutz bleibt vorrangig; Aufwand,
Einnahmen, bedingter Tagzweck und Quellenverlust entscheiden bei gleichem
Schutz. Der gewählte Betrag bleibt an den Defense-Executor und die tatsächlich
entstehende Trace-Choice gebunden. Unbekannte Finanzierung oder unvollständige
Antworten erhalten die operative Quelle. Der genaue Bewertungsvertrag steht
unter [Exklusive Subroutinenmodi](../ai/corp-plan-contracts.md#exklusive-subroutinenmodi).

Der bestehende Runner-Run-Owner bezahlt die gebundene Gebühr nur, wenn sein
aktueller Risiko- und Budgetvertrag die Fortsetzung erhält. Run-Root und
Executor bleiben durch diese Pflichtauswahl erhalten. Die Payload-Erstellung
überträgt die bereits getroffene Auswahl und bewertet sie nicht erneut.

Die Pfadanalyse verwendet einen bedingten Begegnungsrahmen für die
Alternativen und erhält beim Breaken die ursprüngliche gedruckte Identität.
Sie addiert niemals beide Modi. Ein offener Modus bleibt als bedingtes Risiko
markiert; die gemeinsame hypothetische Mehr-ICE-Install-/Rez-Komposition
zertifiziert modale Quellen derzeit nicht. Die fokussierten Native-Tests sind
keine vollständigen Partien und kein Balancebeleg.
