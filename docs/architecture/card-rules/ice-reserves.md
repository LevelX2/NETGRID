# Offene ICE-Ersatzteile

Die CardSpec-Familie `corpIceReserve` bindet ein öffentliches, nicht installiertes und inaktives ICE aus Archives an eine installierte Quelle. Bereitstellung kostet die deklarierte Hauptaktion; eine Quelle hält höchstens ein Teil. Derezzieren belässt es. Beim Verlassen der Installation kehrt nur das noch gebundene Teil offen nach Archives zurück.

Der Einbau verwendet das bestehende Fenster vor Runerfolg nach dem letzten ICE oder bei Runbeginn ohne ICE. Er erfolgt dauerhaft ganz innen, ungerezzt, ohne zusätzliche Aktion, mit normaler Installationskostenableitung und parametrischem Rabatt (Minimum null). Rez bleibt getrennt. Bekannte Identität bleibt erhalten. Jede Quelle erhält eine eigene Entscheidung; nach Passieren einer neu eingefügten Schicht können weitere Quellen reagieren. Die Einmal-pro-Run-Grenze anderer Interventionskarten bleibt auf diese Karten beschränkt.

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
Im aktuellen Fenster sind die bisherigen ICE bereits passiert; nur die neue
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

## Ausführbare Nachweise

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
