# Offene Programmreserven

Offene Ersatzteile sind konkrete Runnerprogramme in `special.setAside`, keine
installierten Programme und keine Marker. Sie belegen keine MU und haben keine
aktiven Fähigkeiten. `CardInstance.programReserve` bindet die Quellinstanz und
den Bereitstellungszug. Jede Quelle besitzt einen Platz; ein belegter Platz
kann nicht ausgetauscht werden. Erfolgreiche Runs auf das deklarierte zentrale
Fort eröffnen je aktiver Quelle eine optionale Bergung aus dem eigenen Heap.
Andere Forts und erfolglose Runs lösen sie nicht aus.

Die Installation erfolgt im eigenen Hauptaktionsfenster außerhalb eines Runs,
wenn der Bereitstellungszug vor dem aktuellen Zug liegt. Sie kostet insgesamt
eine Aktion und den normalen Installationspreis abzüglich des deklarierten
Rabattes, mindestens null. Herkunft bleibt die offene Reserve: reine
Griprabatte gelten nicht. Zusatzkosten, Host-, Ziel-, MU- und Unique-Regeln
bleiben beim normalen Installationsowner. Das Verlassen der Quellinstallation
gibt das verbliebene Ersatzteil ohne Trashwirkung in den Heap zurück; bloße
Wartung tut das nicht. Eine neue Installation der Quelle erbt keine Reserve.

## Umsetzungs- und Prüfvertrag

| Pfad                             | Gemeinsamer Owner und Nachweis                                                                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CardSpec und Register            | `runnerProgramReserve` in Cards; validierter unabhängiger Server und Rabatt, Capability- und Hintgenerierung.                                                                                                        |
| Erfolgsfenster                   | `run/open-program-reserve.ts`; Quellen-/Run-/Options-/Versionsbindung, freie Plätze, Wahl und Verzicht, mehrere Kopien. Bestehende Zugriffskette setzt fort.                                                         |
| Zonen und Lebensdauer            | `state/zone-mutation.ts`; genau eine Zonenplatzierung, offene inaktive Reserve, Rückgabe bei jedem Quellenverlust und Bindungsabbau bei Installation.                                                                |
| Angebot, Zahlung, MU-Fortsetzung | `runner-program-install-offers.ts`, `runner-install-cost.ts`, `install-card.ts` und vorhandene MU-/Zahlungsowner; Herkunft und Rabatt bleiben bis zur tatsächlichen Installation gebunden.                           |
| KI                               | `runner.convert_run_window` bewertet die Bergung; `runner.rig_and_coverage` und der bestehende Entwicklungsowner bewerten den normalen Installationskopf. Resolver kopieren die gebundene Option.                    |
| Darstellung                      | Offene PlayerViews, gemeinsame Choice-/Aktionsdarstellung und tatsächlich gerenderte Chronik DE/EN/FR aus beiden Sichten.                                                                                            |
| Regression                       | Erfolgsgrenzen, freie/belegte Plätze, getrennte Kopien, Wartezeit, Preise unter/über Rabatt, anderer Rabatt und anderer zentraler Server, MU/Host/Zusatzkosten, Quellenverlust, native KI, Revalidierung und Replay. |

Die fachlichen Szenarien liegen in
`packages/engine/src/index-tests/mechanics/open-program-reserve.test.ts`,
`packages/ai/src/runtime/program-reserve.native.test.ts` und
`apps/web/app/program-reserve-presentation.test.tsx`. Schema- und
Hinttranslatorprüfungen variieren Server und Rabatt unabhängig.

Die bezahlte MU-Fortsetzung hält Quellinstanz, Quellendefinition,
Bereitstellungszug und Rabatt fest. Nach erneuter Prüfung und vollständiger
Zahlung löst sie die Reservebindung vor dem Trashen der Speicherquellen.
Deshalb kann die eigene Reservequelle Speicher freigeben, ohne die bereits
bezahlte Zielinstallation in den Heap umzuleiten. Rückgabe ist kein Trashen
des Ersatzteils.

Der Entwicklungsowner bewertet eine Quellinstallation als bedingte spätere
Bergung anhand konkreter Heap-Programme und aktueller LegalActions.
Er behauptet weder zukünftige Installationskosten noch einen zertifizierten
Nachher-Run. Der bestehende Zentral- und Runowner bewertet den gegenwärtigen
Bergungsnutzen getrennt vom Archives-Zugriff. Das Engine-Faktum
`successfulServerId` führt das tatsächliche Erfolgsfort; das Zugriffsfort
kann davon abweichen. Rig/Coverage bewertet Zielprogramme und vorhandene
Dubletten; gemeinsame Choice-Helfer binden nur die Entscheidung.
Bereitgelegte Programme werden erst bei einem aktuellen Installationsangebot
zu ausführbaren Entwicklungszielen. Ihre Installation konsumiert keine
Handkarte. Die normale MU-Auswahl und ihre Ressourcenbewertung bleiben beim
vorhandenen Installationsowner.

Der native KI-Nachweis beginnt mit der Quellkarte in der Hand und durchläuft
Entwicklungsplan, Archives-Run, optionale Bergung und spätere Installation,
einschließlich Speicherfreigabe. Gegenfälle prüfen fehlenden aktuellen
Finanzspielraum, fehlende Restaktionen und den Verzicht auf eine funktional
bereits verfügbare Programmkopie trotz ausreichender Credits. Die
Darstellungsprüfung verwendet native und nummerierte Aktionen, beide
Brettansichten sowie die tatsächliche Chronik in DE/EN/FR.

Die Engine ist die einzige Regelautorität. Die Reserve ist keine vorzeitig
installierte Karte und keine Zusage künftiger Run- oder Ressourcenergebnisse.
