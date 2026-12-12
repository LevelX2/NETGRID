# ICE-Passagen und bedingtes Runende

Die aktuelle CardSpec bestimmt Werte und Texte. Die generischen Subroutinen
`corp_optional_draw` und `end_the_run_if_last_passage_resolved` verwenden die
normalen Zieh-, Choice-, Ergebnis- und Runende-Owner. Die erste Anwendung ist
Revisor / Auditor; ihre freie normale HQ-Einbauposition verwendet den bestehenden
[Positionsvertrag](printed-die-rewards-and-ice-placement.md).

## Gemeinsamer Regelvertrag

Eine Passage ist das tatsächliche Passieren eines ICE im laufenden Run.
Begegnungsende und Umlenkung allein erzeugen keine Passage. Am Beginn jeder
Begegnung wird die jüngste abgeschlossene Passage dieses Runs gebunden.
Dieser Bezug bleibt während der Begegnung unverändert. Ohne frühere Passage
ist die Bedingung falsch. Wiederbegegnung derselben Instanz verwendet den
jüngsten Passagebeleg, keine angesammelte Eigenschaft dieser Karte.

Ausgeführte optionale Subroutinen zählen auch bei Verzicht. Vollständig
gebrochene und subroutinenlose Begegnungen haben null Ausführungen. Ungerezztes
und umgangenes ICE ersetzen die letzte Passage ebenfalls mit null Ausführungen.
Ein neuer Run übernimmt keine alte Passage. Fortwechsel im selben Run erhalten
sie. Temporäres öffentliches HQ-ICE verwendet denselben Eintritt und dieselbe
Ziehfortsetzung ohne erfundene Installation oder Rez.

Ein gebundener Bypass bei der nächsten Annäherung wird vor Begegnungsbeginn
verbraucht. `next-approach-bypass.ts` kennzeichnet die umgangene Passage;
`run-movement.ts` schreibt sie über `recordCompletedIcePassage` mit null
Ausführungen. Der zuvor ausgeführte Creditgewinn der Quelle bleibt erhalten,
qualifiziert aber keine spätere Begegnung hinter dem umgangenen ICE. Dessen
Rezstatus ändert weder die Passagenart noch die Nullwertung. Die folgende
reguläre Begegnung erzeugt wieder einen eigenen Ausführungsbeleg.

`corp_optional_draw.amount` ist eine positive ganze Zahl, unabhängig von
Positionsrecht und Passagebedingung. Die Korp wählt null oder die volle Menge.
Ziehersatz, fehlende Karten und Rückführung verwenden die gewöhnlichen
Ziehregeln. Das aktuelle Ziehen aktiviert nicht die eigene bedingte Sperre.
Die Subroutinen bleiben getrennt brechbar.

## Umsetzungs- und Prüfvertrag

| Pfad                        | Gemeinsamer Owner und Nachweis                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eintritt und Passage        | `game/run/ice-passage-history.ts` bindet den vorherigen Beleg in `beginEncounter`; `run-movement.ts` erfasst nur abgeschlossene Passagen. `run-continuation-execution.ts` zählt tatsächlich ausgeführte Subroutinen einschließlich unterbrechender Choices.                                                                                                                                                                 |
| Wirkung und Fortsetzung     | `printed-die-reward.ts` teilt optionale Ziehwahl, Ersatz, Ergebnis und Wiederaufnahme mit dem W6-Aufrufer. `encounter-printed-nontrace-effects.ts` führt das normale Runende mit dem eingefrorenen Prädikat aus. Angebots- und Ausführungsgruppen teilen `encounter-resolution.ts`.                                                                                                                                         |
| Installation und Projektion | `corp-ice-placement.ts` bindet normale HQ-Position und Kosten. Alle Nachherquotes verwenden den normalen Installations-/Rez-Übergang und leiten sämtliche ICE neu ab. Der positive KI-DTO erhält `iceInstallIndex` auch auf normalen LegalActions. Andere Installationswirkungen behalten ihre eigenen Positionsrechte.                                                                                                     |
| Sichtbare Fakten            | `visible-run-quote.ts` publiziert Quelle, Version, Run und Annahme der Bedingung. Aktuelle Begegnung und nächste Annäherung verwenden echte Belege. Erstes ICE außerhalb eines Runs hat keinen Vorgänger. Ungeklärte innere Passagen bleiben `unknown` ohne behauptete Ausführungszahl oder garantierten Stopp.                                                                                                             |
| KI                          | `corp.defend_servers` besitzt Installation und Rez; bedingte Vorbereitung und aktuelle Sperre behalten getrennte Horizonte. `corp.hand_and_agenda_management` bewertet die offene Ziehwahl anhand gemeinsamer Engine-Ziehquotes einschließlich Pflichtreserve und Handkapazität. `runner.convert_run_window` verwendet aktuelle Engine-Sperren für native Brüche. Resolver übertragen ausschließlich die gebundene Auswahl. |
| Darstellung                 | Gemeinsame Installationsmenüs zeigen die gebundene Fortposition. Die Chronik zeigt Auswahlbeginn, tatsächliches Ziehen oder Verzicht sowie bedingtes Runende oder wirkungslose Auflösung in DE/EN/FR aus beiden Sichten. Verdeckte Quellen und gezogene Identitäten bleiben verborgen.                                                                                                                                      |
| Regression                  | `tests/maintenance-window/auditor/` prüft Position, Zahlungen, Passagegrenzen, Wiederbegegnung, temporäres ICE und Replay. `packages/ai/src/runtime/auditor.native.test.ts` prüft native Installation, Rez, Ziehen/Verzicht mit Pflichtreserve sowie Runner-Brüche über den DTO. Die Webregression prüft tatsächliche Menüs, nummerierte Angebote und gerenderte Chronik.                                                   |

Die Prüfung unterscheidet den bekannten aktuellen Stopp von bloß bedingtem
späterem Schutz. Ein Installationskopf allein belegt weder bezahlten Rez noch
ein tatsächliches Runende. Die native Fortsetzung muss beides erreichen; der
Gegenfall erhält grundsätzlich legale Alternativen und prüft fehlende
Finanzierung beziehungsweise eine nicht erfüllte Passagebedingung.
