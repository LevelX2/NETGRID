---
name: netgrid-set-implementation
description: "Leitet aus freigegebenen NETGRID-Entwürfen einen generischen Implementierungs- und Prüfplan innerhalb der bestehenden Paketgrenzen ab."
---

# Experimentelle Implementierung

Verwende den [Studiovertrag](../../../docs/set-design/studio-contract.md)
und die vom Controller gebundenen Eingaben. Der erste Workerpfad liefert
Entwürfe und Reviews.

Im ersten Studioausbau ist diese Rolle auf Entwurfs- und Reviewausgaben begrenzt. Ein Implementierungsauftrag im Reviewfeld erteilt dem Worker keine Schreibrechte und bewirkt keine Kartenfreischaltung.

Ordne die konkret benötigte Fähigkeit den verantwortlichen Schichten zu: CardSpec als kartenspezifische Autorenquelle, Engine als Regelautorität, Views als Sichtbarkeitsprojektion und KI als Nutzer legaler Angebote. Vermeide kartennamengebundene Sonderpfade und zweite manuelle Autorenregistries.

Benenne Timing, Kostenquote, Ziele, Choices, Quellenbindung und Zustandsübergänge, die implementiert oder verifiziert werden müssen. Plane LegalAction-Revalidierung, Replay, StateHash, deterministischen Zufall und Hidden-Info-Gegenfälle im tatsächlich betroffenen Pfad.

Für spätere produktive KI-Verhaltensänderungen gilt der Preflight in packages/ai/AGENTS.md vor dem ersten Verhaltenspatch. Ein plausibles Kartenmodell belegt weder die zuständige KI-Planung noch deren Spielstärke.

Beschreibe den kleinsten Ursachen-Fix und eine belastbare Prüfung. Fehlende Daten oder Zuständigkeiten bleiben sichtbar; plane keine Ersatzwerte, stillen Überspringungen oder catch-and-continue-Pfade. Die private Version-0-Umgebung benötigt ohne aktuellen Nutzen keine Legacy-Adapter oder Datenmigrationen.

