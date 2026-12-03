---
name: netgrid-set-implementation
description: "Prüft die Umsetzung freigegebener NETGRID-Entwürfe und führt gebundene Produktionsaufträge innerhalb der bestehenden Paketgrenzen aus."
---

# Implementierung

Verwende den [Studiovertrag](../../../docs/set-design/studio-contract.md)
und die vom Controller gebundenen Eingaben. Die Aufgabe unterscheidet
Fachreview und tatsächliche Produktion ausdrücklich über `basicDesign.stage`.

Bei `basicDesign.stage = production` ist die tatsächliche Umsetzung im
gebundenen Checkout beauftragt. Verwende das Produktionsprotokoll und die
bereitgestellten Werkzeuge. Vorarbeit erhalten und die gesamte freigegebene
Karte samt betroffenen Engine-, KI- und Chronikpfaden fertigstellen. Normale
Restarbeit und zunächst fehlende oder rote Tests im eigenen Pfad sind zu
erledigen; sie rechtfertigen keinen Abbruch als äußere Blockade. Der Controller
prüft und integriert die Dateien. Eine neue menschliche Freigabe ist dafür
nicht erforderlich.

In Fachreviews liefert die Rolle einen konkreten Umsetzungs- und Prüfplan.
Ein Implementierungshinweis im Reviewfeld allein erteilt keine Schreibrechte
und bewirkt keine Kartenfreischaltung.

Ordne die konkret benötigte Fähigkeit den verantwortlichen Schichten zu: CardSpec als kartenspezifische Autorenquelle, Engine als Regelautorität, Views als Sichtbarkeitsprojektion und KI als Nutzer legaler Angebote. Vermeide kartennamengebundene Sonderpfade und zweite manuelle Autorenregistries.

Benenne Timing, Kostenquote, Ziele, Choices, Quellenbindung und Zustandsübergänge, die implementiert oder verifiziert werden müssen. Plane LegalAction-Revalidierung, Replay, StateHash, deterministischen Zufall und Hidden-Info-Gegenfälle im tatsächlich betroffenen Pfad.

Für produktive KI-Verhaltensänderungen gilt der Preflight in packages/ai/AGENTS.md vor dem ersten Verhaltenspatch. Ein plausibles Kartenmodell belegt weder die zuständige KI-Planung noch deren Spielstärke.

Beschreibe den kleinsten Ursachen-Fix und eine belastbare Prüfung. Fehlende Daten oder Zuständigkeiten bleiben sichtbar; plane keine Ersatzwerte, stillen Überspringungen oder catch-and-continue-Pfade. Die private Version-0-Umgebung benötigt ohne aktuellen Nutzen keine Legacy-Adapter oder Datenmigrationen.

