# NETGRID-Designstudio

Das lokale Studio verbindet getrennte Codex-Sitzungen mit einem persistenten
Auftragsstand und einem Leitstand in Firefox. Dauerhafte Setaufträge verbinden
Setgerüst, zweisprachige Kartenfassungen, unabhängige Prüfungen und konkrete
Überarbeitungen über mehrere selbstständig geplante Runden. Der gemeinsame
Entwurfsbestand und offene Befunde bleiben nachvollziehbar. Die normale
NETGRID-Engine und ihr Kartenpool werden durch lesende Studioworker nicht
verändert; ausführende Adapter sind eigene Ausbaustufen.

- [Betrieb und Bedienung](../runbooks/set-design-studio.md)
- [Arbeitsplan bis zum getesteten Set](../runbooks/set-design-studio.md#arbeitsplan-bis-zum-getesteten-set)
- [Gemeinsamer Studiovertrag](studio-contract.md)
- [Globale Designvorgaben](knowledge/set-design-defaults.md)
- [Setbrief für Maintenance Window](sets/maintenance-window/brief.md)
- [Namens- und Evidenzwissen](knowledge/naming-and-evidence.md)
- [Architektur und Ausbaustufen](../architecture/card-rules/set-design-agent-studio.md)

Ein erkennbares Setmotiv wird zusammen mit ergänzenden und thematisch
neutralen Funktionskarten betrachtet. Einzelkarten brauchen weder einen
erzwungenen Motivbezug noch eine feste Themenquote. Der gemeinsame Setbrief
und der aktuelle Kandidatenpool gehören zu jedem Agentenauftrag; die globale
Setprüfung ist ein eigener Arbeitsschritt.

Rollenprofile liegen unter `.codex/agents/netgrid-set-*.toml`, wiederverwendbare
Abläufe unter `.agents/skills/netgrid-set-*/SKILL.md`. Der Controller lädt
beides ausdrücklich; ein Rollenname behauptet keine nicht verfügbare
Werkzeugfähigkeit. Laufzeitdaten liegen ausschließlich lokal unter `data/local/`.
