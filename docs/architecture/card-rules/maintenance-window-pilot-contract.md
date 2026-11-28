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
| Nightjar                                | Runner-Anwendung der freiwilligen Leistungsspitze und Wartung                   | Atomarer Wartungskostenwechsel, fähigkeitsgebundener Verzicht auf Stärkevergleich, Reparatur und normaler MU-Erhalt. |
| Argus                                   | Eigenständige Korp-Reaktion innerhalb desselben Zyklus                          | Alternative Auflösung einer ungebrochenen Subroutine mit Wartung und exakt gebundener Trace-Fortsetzung.             |

Die Auswahl enthält bewusst Grundfunktionen und Träger der neuen Mechanik.
Ein gemeinsames Motiv verlangt keinen Schlüsselwortzwang für jede Karte.
Zunächst werden Lattice und Boreas regeltechnisch geschlossen; der
Wartungszustand folgt an Nightjar und danach an Argus.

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
