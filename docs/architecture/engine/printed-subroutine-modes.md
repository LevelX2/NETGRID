# Exklusive Modi gedruckter Subroutinen

Eine `choose_mode`-Subroutine ist eine einzige gedruckte, normal brechbare
Subroutine. `modes` enthält zwei bis vier eindeutig benannte Alternativen;
keine Alternative wird zusätzlich zum Grundmodus ausgeführt. Unterstützt sind
Credit-Verlust, Trace und Runende mit optionaler Runner-Zahlung. Ein Modus kann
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
Subroutinenindex. Die normale Zahlung und Ablehnung sind einschließlich
Replay sowie sichtbarer Chronik in DE/EN/FR aus beiden Spielersichten geprüft.

Der Trace-Erfolg `add_tags_and_lose_credits` führt normale Tagvermeidung und
anschließend den verpflichtenden, auf das aktuelle Bargeld begrenzten Verlust
aus. Tagvermeidung beendet den Verlust nicht. Der Trace-Start-Owner erlaubt die
bestehende endgültige Trace-Verhinderung vor beiden Geboten. Der zusätzliche
Bid-Fakt `automatic_success_bounded_credit_loss` garantiert nur den Erfolg;
er bezeichnet den nach Zahlungen begrenzten Verlust ausdrücklich nicht als
festen Effektbetrag. Größere Gebote verbessern diesen automatischen Effekt
nicht: `bid + min(cash - bid, loss)` ist monoton.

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
Normale numerische Spielangebote entfernen diese internen Bindungsdaten und
zeigen lokalisierte Modus- und Zahlungsbeschriftungen. Der serverseitige
Fortsetzungsbeleg erscheint nicht in Views. Replay verwendet die normalen
ausgeführten Aktionen.

`corp.defend_servers` wählt den Modus: Eine stärkere Gebühr verbraucht die
Quelle, wenn sie einen sonst bezahlbaren Durchgang unmittelbar verhindert.
Beim Trace verwendet Defense nur einen öffentlich belegten Erfolgsbetrag
ohne installierte endgültige Trace-Verhinderung und erhält konkurrierende
Reserven aus dem projizierten Bestand. Unbekannter Erfolg oder unbekannte
Finanzierung erhält die betriebsfähige Quelle; das ist
kein Optimalitätsnachweis für unsichere Gebote oder spätere Tagverwertung.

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
