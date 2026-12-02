# Maintenance Window: Vertrag des Spielpiloten

Stand: 2026-11-28

Status: isolierter experimenteller Umsetzungsschnitt. Der Nutzer hat die
eigenständige Weiterarbeit bis zum spielbaren Pilot und die Nutzung des
verfügbaren Codex-Kontingents beauftragt. Daraus folgt keine reguläre
Kartenpool-, Balance- oder Releasefreigabe.

## Repräsentative Auswahl

| Kandidat                                | Rolle im Pilot                                                                  | Mechanischer Bedarf                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Lattice                                 | Gewöhnlicher Decoder mit eigener Kostenkurve, thematisch neutrale Grundfunktion | Vorhandene Break- und Pump-Fähigkeiten mit Kosten 1 beziehungsweise 2, +3 Stärke für die Begegnung.                  |
| Boreas                                  | Einfache Positionskarte und günstige Grundverteidigung                          | Generischer Bonus für das äußerste ICE, einschließlich davor liegender verdeckter ICE.                               |
| Liquiditätsfreigabe / Liquidity Release | Neue neutrale 4/2-Funktionsagenda aus der ersten echten Designrunde             | Vorhandener generischer On-Score-Effekt: genau 3 Credits beim Werten, nicht beim Stehlen.                            |
| Servicepauschale / Service Retainer      | Einfache, einzigartige Runner-Aufbauressource                                  | Vorhandener generischer Start-of-Turn-Lifecycle: Installationspreis 4, zu Beginn jedes eigenen Zuges genau 1 Credit. |
| Überdruckventil / Pressure Valve        | Endliche Korp-Verteidigung und gezielte Leistungsspitze                         | Ein Credit und Selbsttrash: +2 Stärke für das aktuell begegnende ICE desselben physischen Forts bis zum Begegnungsende. |
| Nightjar                                | Runner-Anwendung der freiwilligen Leistungsspitze und Wartung                   | Atomarer Wartungskostenwechsel, fähigkeitsgebundener Verzicht auf Stärkevergleich, Reparatur und normaler MU-Erhalt. |
| Argus                                   | Eigenständige Korp-Reaktion innerhalb desselben Zyklus                          | Alternative Auflösung einer ungebrochenen Subroutine mit Wartung und exakt gebundener Trace-Fortsetzung.             |

Die Auswahl enthält bewusst Grundfunktionen und Träger der neuen Mechanik.
Ein gemeinsames Motiv verlangt keinen Schlüsselwortzwang für jede Karte.
Die vorhandenen Prototypen prüfen unterschiedliche Umsetzungs- und KI-Pfade;
der noch offene Wartungszustand folgt an Nightjar und danach an Argus.

## Experimentgrenze

Die Karten werden ausschließlich im vorhandenen internen `testset`
beschrieben. Ihre aktive Veröffentlichung innerhalb dieses Testsets macht
sie nur bei ausdrücklich aktiviertem `NETGRID_ENABLE_TEST_CARDS=true`
spielbar. Standardbetrieb und Releaseprofil schließen das Testset weiterhin
aus. Es gibt keinen zusätzlichen normalen Erweiterungspool.

Der Pilot erhält eindeutige numerische Karten- und Capability-Identitäten.
Die ersten Reservierungen sind 621 für Lattice und 622 für Boreas.
623 bindet Liquiditätsfreigabe an den Entwurf `card:mw-c02`, Revision
`5af435c4-7f1b-459f-9f6f-703c18b5f6e1`, Hash
`911d8c67369d8565eaf9c1fdb3c1bd7f5589fe5e25f48af5b434975918df268f`.
Die unabhängige Regel-/DEEN-Prüfung und die vorläufige theoretische
Balanceprüfung erlauben für diese Fassung den Spieltest. Das ist weder eine
kanonische Designübernahme im Studio noch ein bestandener Spieltest.
Andere Werte sind erst nach Prüfung des dann aktuellen Bestands zu vergeben.
Index und Capability-IDs werden durch die vorhandenen Generatoren erzeugt.

624 bindet Überdruckventil an `card:mw-c21`, Revision
`ce6034f0-e5fe-457a-9d3d-cda5942c7ea0`, Hash
`870187aabd19bdef1cdec9eb6856fd756c646982622a1e7a6f7d6fbbf541f851`.
Zwölf native Engineprüfungen belegen insbesondere die Zahlung und den
Selbsttrash, das richtige physische Fort und ICE, die vollständige Dauer
trotz entfernter Quelle sowie die Bereinigung bei Begegnungsende und
Runumleitung. Insgesamt 57 native KI-Prüfungen belegen den aktuellen
Aktivierungspfad und die echte Folge aus Installation, bezahltem
Approach-Rez und frisch gebundener bezahlter Aktivierung durch
`corp.defend_servers`, einschließlich marginalem sichtbarem Break-Denial,
Gegenfällen und Replay. Die proaktive Bewertung ist auf das aktuelle
Angebot, unveränderte Board-/Budgetlage und ein gerezztes festes ETR-ICE
begrenzt. Vollständige Partien bleiben eine eigene Nachweisstufe; daraus
folgt keine Balancefreigabe.

625 bindet Servicepauschale an `card:mw-r17`, Revision
`118b1064-9146-4ea5-bcf6-d488e4d1a24b`, Hash
`64b8e884c49b87c497b00c8670fbce0aa047dd3043b4618ada4e249535225bc2`.
Die vorhandenen Unique- und Lifecycle-Verträge führen ihre Mechanik ohne
neue Sonderlogik. Die native KI-Prüfung
`packages/ai/src/evaluation/decision-checkpoints/maintenance-window-service-retainer.native.test.ts`
belegt die Installation durch `runner.develop_board_and_hand` nach realer
Einkommens- und Hardwarevorbereitung, tatsächliche Zahlung, Ertrag erst am
nächsten eigenen Zugbeginn und deterministisches Replay. Offener
Zentraldruck und notwendiger Sicherheitsdraw bleiben eigenständige
vorrangige Gegenfälle. Der Test verwendet die regulären generierten Hints
und Supportmetadaten; zusätzliche KI-Entscheidungslogik ist nicht nötig.
Dies ist ein begrenzter Nutzungsnachweis, keine gespielte Partie oder
Balancefreigabe. Die Karte bleibt ausschließlich im internen Testset.

Der zusätzliche Runner-Adapterversuch ist mit den Paarungen 953 und 954
abgeschlossen. Zwei Kontroll- und zwei Kandidatenpartien verwenden exakt
gebundene Decksnapshots; eine Servicepauschale ersetzt ein Rigged
Investments im sonst gleichen 45-Karten-Runnerdeck. Alle vier Partien enden
regulär und bestehen Captureprüfung sowie deterministisches Replay ohne
Illegalität, Laufzeitfehler, Fallback oder Timeout. In beiden
Kandidatenpartien wurde keine an diese Testkarte gebundene Aktion gewählt.
Diese Spiele belegen den Runner-Deck- und Nachweisweg, ihre Installation und
Auszahlung belegen weiterhin nur die gesonderten nativen Prüfungen.
Der lokale Bericht liegt unter
`docs/Berichte/Setdesign-Service-Retainer-Runner-2026-11-28/`.

## Texte und Regelautorität

Die deklarative CardSpec-Engine-Sektion führt die Mechanik. Englisch liegt
einmalig in `identity.title` und den primären Textfeldern. Die deutsche
Autorenfassung liegt in `text.localizations.de`; die öffentliche vollständige
DE/EN-Sicht wird daraus abgeleitet. Ein zweiter manuell gepflegter englischer
Text entsteht nicht. Bestehende Sets werden nicht übersetzt.

Textänderungen dürfen mechanische Fingerprints, Aktionsidentitäten und
Replay nicht verändern. Kartentexte werden nicht als Mechanik geparst.
Neue Fähigkeiten erhalten generische Verträge; eine Ausnahme anhand der
Karten-ID oder des Namens ist ausgeschlossen.

## Erforderliche Nachweise

- Echte LegalActions mit erneuter `applyAction`-Validierung und passenden Kosten.
- Lattice-Stärkeschwellen, Typgrenzen und Ende des Pump-Effekts am Begegnungsende.
- Boreas allein, mit verdecktem äußeren ICE und nach Positionsänderung;
  Engine-Stärke und zulässige PlayerView stimmen überein.
- Für Wartung ein ausdrücklicher persistenter Zustand, kein Ersatz durch
  `tapped`, Derez oder fachfremde Counter.
- Wartungswechsel als atomare Kosten, Reparatur nur im zulässigen Fenster,
  MU- und Installations-Lifecycle sowie korrekte gebundene Fortsetzungen.
- Deterministischer Replay und StateHash sowie Schutz verdeckter Information.
- Nachgewiesene KI-Nutzung und Gegenreaktion vor Aussagen über Kartenstärke.

Die Partien des späteren Piloten und ihre Auswertung folgen der bestehenden
Selbstspiel-Evidence-Registry. Menschliche Rückmeldung zu Verständlichkeit
und Spielspaß bleibt eine eigene Prüfung. Technische Grünstände sind keine
Balanceabnahme.
