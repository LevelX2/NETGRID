# Offene ICE-Ersatzteile

Die CardSpec-Familie `corpIceReserve` bindet öffentliche, nicht installierte und inaktive ICE aus den deklarierten Quellenzonen an eine Reservequelle. `availability` führt ihren gültigen Quellenort, `capacity` die endliche Kapazität und `preparation` die Bereitstellung als Hauptaktion oder bei Wertung. Derezzieren einer installierten Quelle belässt den Vorrat, deaktiviert aber ihre Fähigkeiten. Beim Verlassen des gebundenen Quellenorts kehren nur die noch gebundenen Teile offen nach Archives zurück; dies ist kein Trash.

Das Einbaufenster `before_successful_run_finalizes_on_this_fort` verwendet das bestehende Fenster vor Runerfolg nach dem letzten ICE oder bei Runbeginn ohne ICE. Er erfolgt dauerhaft ganz innen, ungerezzt, ohne zusätzliche Aktion, mit normaler Installationskostenableitung und parametrischem Rabatt (Minimum null). Rez bleibt getrennt. Bekannte Identität bleibt erhalten. Jede Quelle erhält eine eigene Entscheidung; nach Passieren einer neu eingefügten Schicht können weitere Quellen reagieren. Die Einmal-pro-Run-Grenze anderer Interventionskarten bleibt auf diese Karten beschränkt.

## Wertung und Zugbeginn

`availability` bindet unabhängig vom Einbaufenster die installierte Quelle
oder den Korp-Punktebereich. `preparation: on_score` eröffnet nur bei
tatsächlicher Korp-Wertung eine optionale Auswahl von null bis `capacity`
verschiedenen ICE. `fromZone: "archives"` bleibt eine reine Archivauswahl.
`fromZone: "hq_or_archives"` bindet eine gemeinsame Auswahl aus HQ und Archiv
mit **einer** Obergrenze für beide Zonen. Die Korp sieht an jedem Angebot die
Herkunft. Sie ist an dieselbe Instanz gebunden und wird bei der Ausführung
erneut geprüft. Doppelte Instanzen, ICE aus einer nicht erlaubten Quelle und
nicht mehr angebotene Instanzen sind ungültig. Erst eingelagerte ICE werden
öffentlich. Die Auswahl gibt keine bisher verdeckten, ungewählten Karten
in der Gegneransicht, in Ereignissen oder in öffentlichen Replays preis.
Bei der gemischten Auswahl bestätigt die Korp auch eine leere Auswahl,
wenn kein ICE verfügbar ist. Beim Öffnen
veröffentlicht die Engine die erlaubten Zonen und die gedruckte Kapazität.
So kann die Gegenseite aus der Chronik keine Rückschlüsse auf ICE in HQ
ziehen. Die private Quote bindet die Herkunft je Option. Die KI berücksichtigt,
dass ein ICE aus HQ seine Geheimhaltung verliert und für den laufenden Zug
fehlt. Sie kann deshalb auch bei zwei Angeboten nur ein ICE wählen.
`preparation: action` verwendet die deklarierten Einzelzonen, Hauptaktionen
und den freien Platz der Quelle. Es gibt keine automatische Wiederauffüllung.

`installWindow: start_of_owner_turn` bindet je Quelle genau eine optionale
Installation an die bestehende Zugbeginnreihenfolge. Alle normalen Fortziele
einschließlich neuer Forts bleiben möglich. Der gemeinsame Installationsowner
setzt das ICE ganz außen, ohne zusätzliche Aktion und mit parametrischem
Rabatt bis null ein. HQ-spezifische Positionsrechte gelten dabei nicht.
Das endgültige Angebot und seine Ausführung teilen Preis- und Zielprüfung;
ein späterer Rez bleibt unabhängig. Installierte Quellen können dieses
Fenster ebenfalls verwenden; das örtliche Runfenster verlangt dagegen
ausdrücklich eine installierte Quelle.

Der bestehende Umsetzungs-/Prüfplan wird wie folgt erweitert:

| Pfad                  | Vertrag, Owner und betroffene Aufrufe                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quellenbindung        | `corp-ice-reserve.ts`, Kapazität und explizite Verfügbarkeit; Hauptaktion, Wertung, Zugbeginn und bisheriges Runfenster                                                       |
| Auslösung/Fortsetzung | `scored-economy-runtime-hosts.ts`, `turn-corp-start-ordering.ts` und `corp-ice-reserve-lifecycle.ts`; native Wertung, Auswahl und Wiederaufnahme der Zugbeginnreihenfolge     |
| Kosten/Einbau         | normale ICE-Installationskosten, `spendCorpInstallRezCredits`, `finalizeCorpIceInstallAfterExternalPayment`; aktuelles Angebot, erneute Prüfung und bedingte Einbauprojektion |
| KI                    | `corp.defend_servers` über `ice-reserve.ts`; reservierte Auswahl, späterer bezahlter Einbau und begründeter Verzicht anhand neu abgeleiteter Ganzbrettfakten                  |
| Nachweise             | native Kapazitäts-/Rabattvarianten, Quellenverlust, getrennte Kopien, beide Eintrittsarten, tatsächliche KI-Choices, Replay und DE/EN/FR-Chronik                              |

Der gemeinsame Choice-Host `pending-choice-runtime-hosts.ts` bindet
`resolveIceReserveLifecycle` für Wertung und Zugbeginn sowie unabhängig davon
`discardHandCard` für den regulären Handkartenabwurf. Beide Pfade verwenden
weiter ihre eigenen Mutationsowner; Reservefortsetzungen ersetzen keine
Abwurf- oder Zonenwechselwirkungen. Die Prüfung umfasst deshalb auch den
nativen Abwurf am Zugende.

## Umsetzungs- und Prüfvertrag

| Pfad                           | Gemeinsamer Owner und Nachweis                                                                                                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CardSpec, Register, Semantik   | `packages/cards`, bestehende Generatoren und Hintcompiler; gebundene Werte, Texte und Studiofreigabe.                                                                                                                          |
| Bereitstellung und Lebensdauer | `game/install/corp-ice-reserve.ts`, normale Hauptaktionskosten und `state/zone-mutation.ts`; leere/belegte Quelle, verdeckte Archives und Quellenverlust.                                                                      |
| Runfenster und Zahlung         | `run-access-transition.ts` und `successful-run-interventions.ts`; beide Eintrittspfade, Rabattvarianten, Zahlungsgrenzen, Verzicht und mehrere Quellen.                                                                        |
| Platzierung und Folgefakten    | gemeinsamer Installationsowner und Ganzfort-/Rezprojektion; innere Position, Minotaur, normale HQ-Positionsrechte, tatsächliche Annäherung.                                                                                    |
| KI                             | `corp.defend_servers`; Vorbereitung vor Installation, Rez und Bereitstellung sowie tatsächliche Einbauentscheidung, Preisbindung und bezahlbarer Verzicht. Quotes verwenden dieselben Mutationen und deklarieren ihre Annahme. |
| Darstellung                    | gemeinsame Aktions-/Choicepräsentation und öffentliche Ergebnisprojektion; DE/EN/FR aus beiden Sichten, ohne Offenlegung anderer Archiveskarten.                                                                               |
| Integrität                     | native Szenarien, Revalidierung, StateHash und Replay; fokussierte Paketprüfungen und betroffene Typprüfungen.                                                                                                                 |

Minotaur erhält je äußerem gerezztem Wall oder Code Gate eine eigene Run-Ende-Subroutine; es kopiert keine fremden Subroutinen.

## Projektion und Wissensgrenzen

`view/corp-ice-reserve-quote.ts` bindet Aktion, Version, Quelle, Capability,
Fort, gegebenenfalls Run und Option. Der aktuelle Kopf läuft durch die native
Aktionsprojektion. Bedingte Bereitstellung, Installation und Rez verwenden
die normalen Mutations- und Zahlungsowner; danach entstehen sämtliche
Fort- und Rig-Fakten erneut über `corpBoardRunProjection`. Der Ausgangszustand
ist kein Nachherbeweis. Die Annahme ist das gleiche Brett nach Einbau und
separatem Rez, keine Zusicherung eines späteren Runs. Verdecktes Rig,
unaufgelöste Folgeauswahlen, variable Rezkosten und nicht vollständig
bewertbare Zusatzkosten bleiben ausdrücklich unbekannt, ohne Schutzwerte.

Die Defense-Bewertung vergleicht Vorbereitung und aktuelle Reaktion getrennt.
Bei Zugbeginn wird der vollständige künftige Pfad betrachtet. Die bestehende
Quellenreihenfolge bindet die aktuellen Optionen; Defense öffnet angebotene
Einnahmen und Kartenziehen vor optionalen Einbauten und danach die Reserven
in stabiler Quellenreihenfolge. Dies behauptet keine Austauschbarkeit
unterschiedlicher Vorräte. Jede spätere Einbauauswahl bewertet Preis und
Brett erneut, einschließlich eines begründeten Verzichts trotz Guthabens.

Ein gültiges leeres Engine-Paket einer ausschließlich dynamisch wiederholten
Run-Ende-Fähigkeit bedeutet null aktuelle Subroutinen. Der gemeinsame
`corp-score-protection-assessment.ts`-Owner ersetzt es nicht durch die
statische Katalogkennzeichnung. Ohne diese Engine-Bindung und bei anderen
Widersprüchen bleibt die Bewertung unbekannt; es entsteht keine eigene
Nachzählung äußerer ICE in der KI.

Im bisherigen Runfenster sind die bisherigen ICE bereits passiert; nur die neue
innere Schicht liegt noch vor dem Runner. Andere veränderte Empfänger bleiben
Teil der Ganzbrettprüfung. `turn-projection.ts` bindet ausschließlich den
gewählten aktuellen Einbaupreis; ein späterer Rez wird separat neu entschieden.
Typisierte Rabatt-, Aktions- und Capabilityparameter gelangen durch das
Hintgenerat und das gemeinsame Semantikprofil zum bestehenden Defense-Owner.

Die bekannte Identität eines offen installierten Ersatzteils bleibt während
seiner Installation erhalten. Der Zonenowner und die bestehenden direkten
ICE-Rückgabe-/Swap-/Trashpfade löschen diese Bindung beim Verlassen.
Bereitstellung und Einbau zeigen nur das gewählte öffentliche Teil;
die private Quote erscheint nicht in nummerierten Spielerangeboten.

## Erfolgreicher Run: Prämie und optionale Entnahme

Der gemeinsame `make_run`-Vertrag hält
`successfulRunBeforeAccessCreditGain` (nichtnegative ganze Credits) und
`successfulRunReturnSparePart` (optional genau ein offenes Korp-Ersatzteil)
unabhängig. Beide gehören zum erzeugten Run. Die vorhandene ursprüngliche
Fortbindung gilt auch für diese Wirkungen; nach Umleitung, Misserfolg oder
Abbruch entstehen keine Vorteile am falschen Fort oder in einem späteren Run.
Der gewöhnliche `successfulRunRunnerCreditGain` ohne Zugriffsersatz bleibt
eine Runende-Prämie mit eigenem Zeitpunkt.

Vor dem Aufbau der Breach-Queue wird die Vorzugriffsprämie genau einmal durch
`applyCreditGain` ausgeführt. Danach entsteht, falls zulässige Ziele bestehen,
eine öffentliche Runner-Choice einschließlich ausdrücklichem Verzicht.
Ohne Ziel und bei Verzicht bleibt die Prämie bestehen. Zulässige Teile besitzen
eine offene Reservebindung auf einer aktuell am angegriffenen Fort
installierten Korp-Karte. Gerezzter oder aktiver Host ist keine Voraussetzung.
Andere Forts, gewöhnliches installiertes ICE und Hosts im Punktebereich sind
ausgeschlossen. Der gemeinsame Zonenowner bewegt das Teil offen nach Archives
und entfernt seine Reservebindung ohne Trashwirkung. Host und normale Zugriffe
bleiben bestehen; ein Archives-Breach wird erst nach dieser Bewegung aufgebaut.

Ergänzung des vorhandenen Umsetzungs-/Prüfplans:

| Pfad                      | Vertrag und Owner                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parameter                 | `MakeRunEffectImplementation`, Effektinterpreter, Runtime-Adapter und `StartRunOptions`; Ausspielen einschließlich suspendierter Bank-Zahlung und normale aktivierte Fähigkeiten erhalten beide unabhängigen Felder. Der separat geschlossene Wartungs-Vorauszahlungspfad weist zusätzliche Runparameter weiterhin ausdrücklich zurück.      |
| Erfolg und Choice         | `run-access-transition.ts` und `successful-run-spare-part.ts`; erst erfolgreiche Fortbindung, dann einmalige Zahlung, aktuelle Zielmenge und genau eine Auswahl, anschließend normale Zugriffserzeugung.                                                                                                                                     |
| Zonenwechsel und Ergebnis | `moveCorpCardToArchivesFaceup` in `zone-mutation.ts` dient auch der bisherigen Rückgabe beim Hostverlust; `public-ice-reserve-context.ts` veröffentlicht tatsächliche Prämie, Auswahlbeginn, Verzicht und Entnahme ohne doppelte Rückgabemeldung.                                                                                            |
| KI                        | Central-/Remote-Owner wählen den normalen Runkopf. `run-window-optional-choices.ts` erhält Root und Executor; `run-window-spare-part-return.ts` bewertet die angebotene öffentliche Reserve beim bestehenden Run-Owner. Der Druckpreis dient nur der begrenzten Materialbewertung, nicht als behauptete künftige Brech- oder Rezkostenquote. |
| Darstellung               | Bestehende Choicepräsentation und `chronicle-ice-reserve.ts`; native und nummerierte Angebote sowie sichtbare Ergebnisse in DE/EN/FR aus beiden Sichten.                                                                                                                                                                                     |
| Nachweise                 | `spare-part-return*.test.ts`, native KI-Fortsetzung und `spare-part-return-presentation.test.tsx`: Timing, fehlende/0/5 Credits unabhängig von Entnahme, suspendierte Zahlung, Quellen-/Ziel-/Versionsbindung, örtliche/fortfremde/gewertete/vor Erfolg eingebaute Teile, normale Zugriffe, Gegenbedingungen und Replay.                     |

Die gemeinsame Run-Choice-Verzweigung erhält unabhängig davon den vorhandenen
Pfad für `card_implementation.runner_installed_multi_trash`. Beide Familien
binden ihre Auswahl an denselben bestehenden Run-Root und Executor und
verwenden jeweils ihre fachliche Materialbewertung. Die kombinierte Prüfung
umfasst `recall-container.native.test.ts`, `program-reserve.native.test.ts`
und `spare-part-return.native.test.ts` sowie die Engine- und
DE-/EN-/FR-Darstellungsregressionen der Ersatzteilentnahme und des
Rückrufcontainers.

## Ausführbare Nachweise

- `scored-ice-reserve.test.ts` und `scored-ice-reserve-boundaries.test.ts`
  unter den Engine-Mechanikszenarien prüfen native Wertung mit 0/1/2 Teilen,
  Diebstahl, getrennte Kopien und Zugbeginnreihenfolge, Kosten 0/0/0/1 bei
  0/1/2/3 vorhandenen ICE, neue Forts, normale Schwierigkeitsmodifikatoren,
  HQ-Positionsrechte, dynamische Empfänger, Sichtbarkeit und Replay.
  Quellenverlust wird am gemeinsamen Zonen- und öffentlichen Ergebnisowner
  geprüft. Kombinationsfälle verwenden Aktionseinlagerung an installierten
  und gewerteten Quellen, Kapazität 2 in beiden Einbaufenstern und Rabatte
  0/2/5; die produktiven Kartenparameter bleiben unverändert.
- `packages/ai/src/corp/defense/scored-ice-reserve.native.test.ts` prüft
  `chooseAiAction` bis zur angewendeten Engineaktion: Einlagern, kostenloser
  und bezahlter Einbau mit aktuellem Zugpreis, mehrere Quellen und Verzicht.
  Die gemeinsame Schutzbewertung verarbeitet auch dynamisch leere ICE-Pakete.
- `apps/web/app/scored-ice-reserve-presentation.test.tsx` prüft native und
  nummerierte Optionen sowie die tatsächlich gerenderte Chronik für Wertung,
  Einlagern, Zugbeginn, Einbau und Verzicht aus beiden Sichten in DE/EN/FR.
  Die Rückgabedarstellung verwendet den gemeinsamen Ergebnisowner.

- `packages/engine/src/index-tests/mechanics/ice-reserve.test.ts`:
  beide Fenstereintritte, Kapazität, getrennte Rezkosten, Verzicht,
  Lebensdauer, Revalidierung und deterministisches Replay.
- `packages/engine/src/index-tests/mechanics/ice-reserve-boundaries.test.ts`:
  Rabatte 0/2/5, Chester Mix, zweckgebundene Zahlung, native Minotaur-
  Nachherfakten, mehrere unabhängige Quellen und Sichtbarkeitsgrenzen.
  Auch ungerezzt passiertes ICE schließt über den gemeinsamen Passage-Owner
  die laufende Intervention ab und öffnet die nächste Quelle. Der native
  Upgrade-Tausch einer beladenen Quelle erhält das Fort und gibt das Ersatzteil
  genau einmal offen zurück, einschließlich öffentlichem Ergebnis und Replay.
- Gemeinsamer Stand mit Runner-Ersatzteilreserve und Upgrade-Tausch:
  Die CardSpec-Validierung und Hintprojektion erhalten die eigenständigen
  Familien `corpIceReserve` und `runnerSparePartMemory`. Der gemeinsame
  Zonenowner und die Brettinvarianten prüfen beide Bindungen; Runnerreserven
  verwenden weiter `cardReserveBinding`. Die vorhandenen Defense-, Coverage-
  und Handmanagement-Owner bleiben für ihre jeweiligen Plan- und Choicepfade
  zuständig. `spare-part-memory`-, `program-reserve`- und
  `upgrade-exchange`-Regressionen prüfen die erhaltenen Anschlüsse in Engine,
  nativen KI-Entscheidungen und DE-/EN-/FR-Darstellung.
- Gemeinsamer Stand mit vorbereiteten ICE-Begegnungen:
  `events/build-event.ts` übernimmt Messungs- und Reserveänderungen jeweils
  über ihren bestehenden öffentlichen Ergebnisowner. `state/zone-mutation.ts`
  beendet Messungen beim Verlust ihrer Quelle oder Zielinstallation und löst
  unabhängig davon ICE- und Programmreserven auf. Der native Kombinationsfall
  `packages/engine/src/index-tests/mechanics/ice-reserve-measurement.test.ts`
  erhält die Messung beim Upgrade-Tausch einer beladenen Bucht und beendet sie
  erst beim anschließenden Trash ihres Ziel-ICE. Beide Spieleransichten,
  verdeckte Archiveskarten und Replay werden dabei gemeinsam geprüft.
  Die `prepared-ice-encounters`-, `prepared-ice.native`- und
  `prepared-ice-presentation`-Regressionen sichern den übrigen Messungspfad.
- `packages/ai/src/corp/defense/ice-reserve.native.test.ts`:
  echte Installation, Rez, Bereitstellung, Einbau und Rez des Ersatzteils
  über `chooseAiAction`; bezahlbarer Verzicht und aktuelle Preisprojektion.
- `apps/web/app/ice-reserve-presentation.test.tsx`:
  gemeinsame Aktionslabels, native und nummerierte Optionen sowie tatsächlich
  gerenderte Chronik für Bereitstellung, Auswahl, Einbau, Verzicht und
  Rückgabe in DE/EN/FR aus beiden Sichten.
