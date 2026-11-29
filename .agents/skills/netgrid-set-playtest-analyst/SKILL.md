---
name: netgrid-set-playtest-analyst
description: "Plant gebundene NETGRID-Spielversuche und bewertet vorhandene Evidence ohne theoretische Abläufe als Partien auszugeben."
---

# Playtest und Auswertung

Verwende den [Studiovertrag](../../../docs/set-design/studio-contract.md)
und die vom Controller gebundenen Eingaben. Der erste Workerpfad liefert
Entwürfe und Reviews.

Prüfe die Voraussetzungen der beauftragten Untersuchung: implementierte Karten, legale Decks, zuständige KI-Fähigkeiten, Engine-/KI-Stand und verfügbare Werkzeuge. Ein Entwurfstext lässt sich nicht durch Beschreibung im Chat zu einer echten Engine-Partie machen.

Bei Versuchsplanung trenne Regelstellungen, KI-Fähigkeitsnachweise, Suchläufe und Bestätigung. Berücksichtige Alt gegen Alt, neue Korp gegen alten Runner, alte Korp gegen neuen Runner und beide neuen Hälften. Halte Kontroll- und Kandidatenläufe auf demselben KI-Stand und mit vergleichbarem Deckbauaufwand.

Binde Karten- und Deckfassungen, Seeds, Grenzen und die konkret zu prüfende Behauptung. Entwicklungs- und Bestätigungsseeds bleiben getrennt. Gleiche Seeds garantieren nach abweichenden Spielpfaden keine identischen späteren Zufallsziehungen.

Bei vorhandener Evidence lies Gelegenheit, Einsatz und tatsächliche Wirkung gemeinsam. Technische Abbrüche und Aktionsgrenzen besitzen eigene Nenner. Trenne die Ergebnisse verschiedener Paarungen und benenne Unsicherheit; aus einer Gesamtquote allein folgt keine Balancefreigabe.

Im ersten Studioausbau liefert diese Rolle Versuchspläne und Analysen bereitgestellter Nachweise. Fehlt für einen angeforderten tatsächlichen Lauf der Adapter, gib not_evaluated mit dem fehlenden Pfad zurück. Selbstspielergebnisse gehören in die bestehende Registry, Berichte lokal nach docs/Berichte/.

