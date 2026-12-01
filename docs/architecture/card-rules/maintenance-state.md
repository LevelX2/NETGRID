# Gemeinsamer Wartungszustand

`CardInstance.maintenance` bezeichnet eine weiterhin installierte, abgeschaltete
Karte. Reguläre Wartungskarten deklarieren `engine.maintenance.repair` mit
`actions`, `credits` und `timing: owner_main_outside_run`. Zugriffsschutz ist ein
optionaler eigener Corp-Root-Vertrag und keine Voraussetzung für Wartung.

Der neutrale Engineowner `mechanics/maintenance-state.ts` führt die gemeinsame
Prüfung; `game/state/maintenance-state.ts` reicht sie an seine Game-Consumer weiter.
Abilityausführung importiert die neutrale Mechanik ohne Rückkante in die Gameschicht.
`payMaintenanceEntryCost` prüft die tatsächliche eigene Corp-Root- oder
Runner-Rig-Installation. Gehostete Programme gehören weiterhin zum Rig.
Der Zustand wird vor der bereits gebundenen Wirkung bezahlt; weitere Kosten
und die Wirkung bleiben Sache ihres ausführenden Owners. Wartung darf nicht
noch einmal bezahlt werden. Bereits bezahlte Fortsetzungen laufen weiter.

Die erste tatsächliche Abschaltung je Controller wird über
`maintenanceEntryThisTurn` an die aktuelle `turnSerial` gebunden. Neue Spiele
initialisieren diese Seriennummer mit null; jeder Seitenzug erhöht sie.
Reparatur oder Zonenwechsel setzen das erste Ereignis eines Zuges nicht zurück.
Eine erst später gewertete Agenda erhält dadurch keinen rückwirkenden Trigger.
`maintenanceEntryCreditReward`-Quellen im Korp-Punktebereich erzeugen beim
ersten eigenen Ereignis je eine gebundene automatische Gutschrift.
`game/economy/maintenance-entry-credit-rewards.ts` löst sie vor der nächsten
Action über den normalen Credit-Gain-Pfad auf. Investment Firm kann dabei
eine bestehende Choice unterbrechen; Quelle, Restgewinne, aktive Seite und
ursprüngliche Choice bleiben im deterministischen Zustand gebunden. Die
Fortsetzung erhält aktuelle Optionsquotes beim zuständigen Choiceowner.

Aktivierte Fähigkeiten verwenden denselben Zustandsowner über den generischen
Preis `{ kind: enter_maintenance, amount: 1 }`. Das aktuelle Angebot bindet
`maintenanceSourceCardId` an genau diese Quelle. Der Kostenowner prüft über
`canPayMaintenanceEntryCost` sowohl die aktive Installation als auch die gesamten
Aktions-/Creditkosten vor der ersten Zahlung. Danach wird der Zustand vor
Einnahmen und weiteren Wirkungen bezahlt. Kein reparierbarer Zustand, fremde
Quelle oder wiederholte Abschaltung erhält einen Ersatzpreis. Timing, konkrete
Ziele und vollständige zusammengesetzte Wirkungen bleiben beim Ability-/Runowner.

Der aktivierbare Verbund aus Abschaltung, festem öffentlichem Creditgewinn und
normalem Run bestätigt seine ganze aktuelle Route vor der ersten Zahlung.
`game/card-implementation/prepaid-run-route.ts` verwendet dazu die tatsächlichen
Kosten-, Gewinn-, Runstart- und Zahlungsowner auf einem privaten Zustandsklon.
Kein legaler/bezahlbarer Zielserver bedeutet kein Angebot und keinen Teilgewinn.
Nach Gewinn und Abschaltung kann das normale Bank-Zahlungsfenster den bereits
bezahlten Rest halten. Dann sind ausschließlich normaler Zahlungs-Support und die
exakt gebundene Runfortsetzung erlaubt. Diese Fortsetzung aktiviert die nun
inaktive Quelle nicht neu und verbraucht weder eine zweite Aktion noch einen
zweiten Gewinn. Quelle, Fähigkeit, Ziel, Gebühren, Phase und aktueller Zustand
werden erneut geprüft. Ein Runstartpreis kann den gerade erhaltenen Gewinn nutzen.

Aktivierte Fähigkeiten, neue Lifecycle-Auslösungen und passive Modifikatoren
in Wartung sind inaktiv. Einzigartigkeit und Installation bleiben Eigenschaften
der Karte. Reparatur ist deshalb eine Zustandsaktion, keine Kartenfähigkeit.
`repair_card` wird im eigenen normalen Hauptaktionsfenster außerhalb eines Runs
angeboten und prüft beide Ressourcen vor ihrer Zahlung. Eine derezzte Quelle
wird durch Reparatur nicht gerezzt.

Installierte Orts-/Hostwechsel erhalten Wartung. Der zentrale
Nach-Aktions-Abschluss entfernt den Zustand beim Verlassen der Installation;
eine spätere Installation trägt keine alte Wartung weiter. PlayerViews zeigen
nur den bereits sichtbaren Zustand, öffentliche und private Ereignisse folgen
den bestehenden Sichtbarkeitsregeln. Replay verwendet dieselben Aktionen.

## Gedruckte Sonderreparatur und normale Ermäßigung

`mechanics/maintenance-repair.ts` quotiert für `repair_maintained_cards` ein
oder zwei unterschiedliche eigene installierte Wartungsziele vollständig vor
der Zahlung. Grundlage ist ihr gedruckter Reparaturpreis; die deklarierte
Reduktion und der Mindestpreis gelten pro Ziel, Modifikatoren bleiben außen
vor. Der vorhandene Aktivierungs- beziehungsweise Operationsowner bezahlt
zusätzlich seine normalen Aktions-, Credit- und Quellwartungskosten. Erst die
gebundene, erneut geprüfte Auswahl beendet die Wartung aller Ziele. Reparatur
installiert und rezzt keine Karte.

Der passive Modifikator `maintenance_repair_cost` verändert ausschließlich
die normale Zustandsaktion für andere eigene installierte Karten. Eine
inaktive Quelle liefert keinen Rabatt; ihre eigene Reparatur und explizit
modifierfreie Sonderreparaturen bleiben unverändert.
