# NETGRID-Designstudio

Neue Sets und der Ausbau bestehender Sets folgen dem
[praktischen Leitfaden](../runbooks/set-introduction-and-expansion.md):
stimmiger Entwurf, kurzer Mechanikcheck, normale Implementierung, echte
Testdecks und Partien, danach anpassen oder verwerfen. Die
[globalen Designvorgaben](knowledge/set-design-defaults.md) führen diese
Priorität. Eine Wiederholungsprüfung braucht einen konkreten Anlass.

Das lokale Studio verbindet getrennte Codex-Sitzungen mit persistenten
Entwurfsständen, Aufgaben und Befunden. Daneben arbeiten Kartenautoren und
Tester mit den normalen Entwicklungswerkzeugen. Implementierte Karten gehen
über reguläre CardSpecs und Generatoren in Katalog, Deckbau und Spiel;
Studioreviews und der theoretische Status `design_ready` sind eigene
Sachstände. Laufende SDK-Jobs zeigen nicht automatisch sämtliche außerhalb
des Controllers tätigen Agenten.

Im Grunddesign hat jede Karte genau einen aktuellen Eintrag. Die Freigabe am
Eintrag startet ihre weitere Ausarbeitung und verschiebt sie nach **Umsetzung**.
Regelcode mit Tests, passende eigene Illustration und vollständige DE/EN-
Kartenbilder folgen dort automatisch. Die Karte behält ihren Verlauf; eine
neue Designrunde führt sie zurück ins Grunddesign. Werte stehen tabellarisch,
der Runner-Kartentyp `event` heißt in der Oberfläche **Prep**.

- [Betrieb und Bedienung](../runbooks/set-design-studio.md)
- [Neue Sets einführen und bestehende Sets ausbauen](../runbooks/set-introduction-and-expansion.md)
- [Gemeinsamer Studiovertrag](studio-contract.md)
- [Gemeinsame Quellen für normale Kartenarbeit und Studio](../architecture/card-rules/card-authoring-context.md)
- [Globale Designvorgaben](knowledge/set-design-defaults.md)
- [Setbrief für Maintenance Window](sets/maintenance-window/brief.md)
- [Illustrationen und Vollkarten beider importierten Sets](expansion-gallery.md)
- [Namens- und Evidenzwissen](knowledge/naming-and-evidence.md)
- [Architektur und Ausbaustufen](../architecture/card-rules/set-design-agent-studio.md)

Ein erkennbares Setmotiv wird zusammen mit ergänzenden und thematisch
neutralen Funktionskarten betrachtet. Einzelkarten brauchen weder einen
erzwungenen Motivbezug noch eine feste Themenquote. Der gemeinsame Setbrief
und der aktuelle Kandidatenpool bilden den gemeinsamen Zusammenhang.
Gezielte Gesamtbetrachtungen beziehen die vorhandenen Spielbeobachtungen ein;
ein zusätzlicher kompletter Theoriepass entsteht nicht durch jeden neuen
Arbeitsblock oder jede kleine Textänderung.

Rollenprofile liegen unter `.codex/agents/netgrid-set-*.toml`, wiederverwendbare
Abläufe unter `.agents/skills/netgrid-set-*/SKILL.md`. Der Controller lädt
beides ausdrücklich; ein Rollenname behauptet keine nicht verfügbare
Werkzeugfähigkeit. Laufzeitdaten liegen ausschließlich lokal unter `data/local/`.
