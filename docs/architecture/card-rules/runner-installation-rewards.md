# Belohnung nach Wiederinstallation

Die CardSpec-Familie `runnerInstallationReward` belohnt das erste tatsächlich
abgeschlossene Installieren eines eigenen Programms oder einer eigenen Hardware
aus dem Heap oder einer eigenen offenen Ersatzteilablage im eigenen Zug.
Typen und Herkünfte bilden ein gemeinsames Erstereignis, einschließlich Zugbeginn.
Die positive Ziehmenge ist ein unabhängiger CardSpec-Parameter.

Die Engine erfasst das Ereignis auch ohne aktive Belohnungsquelle. Nur die dabei
aktiven Kopien erhalten jeweils eine eigene freiwillige normale Ziehung.
Ablehnen, spätere Installation oder Reaktivierung eröffnen keine weitere
Gelegenheit. Handinstallation, bloßes Bereitstellen, Handrücknahme, Verkauf,
gewöhnliches Hosting, Wartung, Reparatur und gescheiterte Installation zählen
nicht. Eine offene Sonderzone allein ist keine Ersatzteilablage.

## Installation als Spielbedingung

Für Frisch zusammengesteckt (MW-R70) genügt eine abgeschlossene Installation
eines eigenen Programms oder einer eigenen Hardwarekarte im laufenden Zug.
`runner_installed_program_or_hardware_this_turn` liest die Typen aus
`runnerInstalledCardTypesThisTurn`. Das gilt auch beim Einbau aus der Hand
oder dem Stack und nach der Installation einer mit Ersatzteilkatalog gesuchten
Karte. Eine Ressource, eine bloße Handaufnahme, ein Verkauf oder das
Bereitlegen eines Ersatzteils genügen nicht. Der Eintrag bleibt nach dem
Verlust der installierten Karte für weitere Kopien im selben Zug gültig.
Die `turnSerial`-Bindung begrenzt ihn auf diesen Zug.

Oskars Ziehangebot verwendet weiterhin ausschließlich den engeren Beleg
`firstRunnerReinstallationThisTurn` mit geprüfter Herkunft. Eine vorherige
Handinstallation verbraucht diesen Auslöser nicht.

Umsetzungs- und Prüfplan am gemeinsamen Vertrag:

- Herkunft und Abschluss bleiben bei `captureRunnerInstallationOrigin` und
  `recordRunnerReinstallation`; direkte, Such-/Heap-, bezahlte MU- und
  Zugbeginnpfade schreiben denselben Beleg. Kein zweiter Ereigniszähler.
- `runnerInstalledProgramOrHardwareThisTurn` und `cardImplementationConditionMet`
  verbinden Angebot und Revalidierung für On-Play-, aktivierte und zusammengesetzte
  Bedingungen. Eine fehlende Zugkennung scheitert mit strukturierter Diagnose.
- `make_run` behält Zielbindung, Preisfortsetzung und gespeicherte Zugriffszahl
  beim vorhandenen Run-/Breach-Owner. Erfolg auf einem anderen Fort, Abbruch,
  Root-Upgrades und spätere Runs erhalten keinen fremden Bonus.
- `runner.pressure_central` bewertet die tatsächlich angebotenen Runrouten.
  Die Engine prüft den historischen Beleg; KI und Oberfläche rekonstruieren
  keine Installation aus Kartentext, Chronik oder hypothetischen Aktionen.
- Fokussierte Szenarien prüfen echte Herkunfts- und Zuggrenzen, Wiederverwendung
  nach Quellenverlust, beide Zentralziele, Kosten, kleine Bestände, Modifikatoren,
  Umleitung, Replay, native KI-Köpfe sowie nummerierte Angebote und gerenderte
  Chronik in DE/EN/FR aus beiden Sichten.

## Gemeinsamer Umsetzungs- und Prüfvertrag

| Pfad                   | Owner und Nachweis                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Herkunft und Abschluss | `game/install/runner-installation-origin.ts` bindet die unmittelbare Zone vor ihrem Verbrauch; `mechanics/runner-installation-history.ts` erfasst ausschließlich den bezahlten, platzierten Abschluss. Direkte Installation, Such-/Heapinstallation, bezahlte MU-Fortsetzung und vorbereitete Zugbeginninstallation verwenden dieselbe Bindung. |
| Ersatzteile            | `programReserveBinding` prüft Quelle, Controller, Offenheit und tatsächliche Ersatzteilzuordnung. Zonenwechsel verbraucht diese Zuordnung erst nach der Herkunftserfassung.                                                                                                                                                                     |
| Ziehung und Ergebnis   | `game/turn/normal-maintenance-rewards.ts` führt die gemeinsame optionale Abschlussbelohnung; normale Draw-/Steuer-/Ersatzowner behalten Bewegung und tatsächliche Ziehmenge. Erfasste Kopien werden getrennt fortgesetzt.                                                                                                                       |
| KI                     | `runner.develop_board_and_hand` bewertet die aktuelle Ziehoption aus Enginefakten. Vorbereitung verwendet native Installation und den finanzierten Installationsabschluss; keine vorweggenommenen Kartenidentitäten oder künftigen Action-IDs.                                                                                                  |
| Präsentation           | Auswahlbeginn, Verzicht, offene Ziehfolge und tatsächliches Ergebnis nennen Quelle und installierte Zielkarte in DE/EN/FR. Gezogene Identitäten bleiben privat.                                                                                                                                                                                 |
| Prüfungen              | Herkunfts-/Typmatrix, gemeinsame Erstgelegenheit, mehrere Quellen, verspätete Aktivierung, Zugwechsel, Zahlung/MU, Ziehersatz, Replay, native KI-Köpfe und gerenderte Chronik. Eine andere Ziehmenge prüft den generischen Parameter.                                                                                                           |

Die private `runnerInstallationRewardQuote` verwendet dieselben nativen
Installationsübergänge wie die Ausführung. Quellenkosten, Zahlung, MU, weitere
Installationsfolgen, Handkapazität und verfügbare Ziehmenge stammen aus dem
vollständig veränderten Zustand. Die Annahme `other_optional_rewards_declined`
trennt jede Kopie; nach deren tatsächlicher Entscheidung wird neu quotiert.
Eine offene Installationsreaktion oder erschöpfte Suchgrenze ergibt `complete: false`
ohne behauptete Ergebniswerte. Künftige Action-IDs und private Gegenrechnungen
gelangen nicht in nummerierte öffentliche Matchangebote.

Die begrenzte Vorbereitung betrachtet aktuell legal erreichbare direkte
Wiederinstallationen nach dem Quellenaufbau, einschließlich Ersatzteilangeboten.
Eine mehrstufige zukünftige Heap-Suche wird nicht als bereits gesicherter Anlass
behauptet. Ihr tatsächlich abgeschlossenes Installieren löst denselben Trigger aus.

Die Szenarien `runner-installation-rewards.test.ts` prüfen echte Reserve- und
Heapinstallationen, bezahlte MU-Fortsetzung, Quellenverlust, Stapelbarkeit,
Zugwechsel, Gegenfälle und Replay. Die unabhängige Herkunfts-/Typmatrix am
Abschlussowner deckt auch Hardware und Zugbeginn ab; sie gibt keine neue
Installationsberechtigung. `installation-reward.native.test.ts` beginnt vor
dem Quellenaufbau mit legaler Konkurrenz, prüft den fehlenden finanzierten
Empfänger sowie Ziehen und Verzicht im echten Fenster.
`runner-installation-reward-presentation.test.tsx` prüft nummerierte und native
Choices und die gerenderte Chronik aus beiden Sichten in allen drei UI-Sprachen.
Die Regressionspfade für Wartungsnachzug, bestehende Installationswege und
Chronikfortschritt bleiben Bestandteil der gemeinsamen Prüfung.
