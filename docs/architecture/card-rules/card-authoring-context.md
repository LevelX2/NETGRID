# Gemeinsame Quellen für Kartenarbeit

Stand: 2026-12-02

Normale Kartenaufträge und Studioaufträge verwenden den
[Quellenkatalog](card-authoring-sources.json). Er besitzt keine eigenen
Regeltexte oder Rahmenkopien, sondern benennt die führenden Originaldateien:
Designvorgaben, Lokalisierung, Namens-/Evidenzwissen, Setbrief, gemeinsame
Mechaniken, Textformatierung, Rahmenbeschreibung und Typkartenprofile sowie
Renderer, Rahmenmodule, Symbole und Illustrationsmanifeste. Neue gemeinsame
Mechaniken oder Renderabhängigkeiten werden an dieser Stelle ergänzt.

`loadAuthoringSources` in `tools/set-design-studio/src/authoring-sources.ts`
liest diese Dateien aus dem ausdrücklich gewählten Quellcheckout. Das Studio
übernimmt die vollständigen Dokumente in `sourceContexts`; sein Manifest
bindet Dokumente und ausführbare Renderquellen per SHA-256. Fehlende Quellen
scheitern mit `CARD_AUTHORING_SOURCE_MISSING` und dem konkreten Pfad. Ein Link
oder eine ältere Kopie im Werkzeugcheckout ersetzt keine fehlende Originaldatei.

Auch normale Kartenarbeit kann dieselbe Projektion lesen, ohne Studioauftrag,
Modellaufruf oder laufenden Spielserver:

```powershell
node tools/set-design-studio/src/cli.ts inspect-authoring --source-repository C:/Projekte/NETGRID
```

Die Root-AGENTS.md verpflichtet Kartenaufträge auf diesen Einstieg. Die
eigentlichen Regeln und Werte vorhandener Karten führen weiter die regulären
CardSpecs; der Katalog ist keine zweite Kartenregistry.

## Phasen und Zuständigkeiten

- **Grunddesign:** Designvorgaben, Setbrief und gemeinsame Regeln verwenden.
  Rahmenvorgaben beschreiben Gestaltungsgrenzen; ihre Bereitstellung beauftragt
  weder Bildproduktion noch Ausarbeitung.
- **Regelausarbeitung und Implementierung:** dieselben Regelverträge,
  aktuellen CardSpecs und die betroffenen Engine-/KI-Paketregeln verwenden.
- **Illustration:** aktuelles Setmotiv, Bildvorgaben und bestehende eigene
  Illustrationen aus dem Quellcheckout berücksichtigen. Produktion betrachtet
  vorhandene Bilder und nutzt bei passendem Motiv die bestehende Illustration.
- **Layout:** dieselben zehn Typrahmen, ICE-Untertypenprofile, Symbole,
  Schriftmessung und vollständigen CardSpec-Texte verwenden wie normale
  Kartenbilder. Die Produktion übernimmt das vollständige Renderbündel in
  ihren eigenen Checkout und führt den Renderer dort aus. Haupt- und
  Werkzeugcheckout werden während eines Renderlaufs nicht vermischt.

Setbrief, Studiovertrag und fachliches Rollenwissen stammen aus dem
Quellcheckout. Ausführbare Rollenprofile, SDK und Controller gehören zum
Werkzeugcheckout. Die Bildliste des Studios und die Produktionsvorbereitung
lesen die eigenen Illustrationen aus demselben Quellcheckout.

## Gebundene Arbeit und Änderungen

Ein gestarteter Auftrag behält seine ursprünglichen Eingaben. Neue Dateien
werden laufenden Sitzungen nicht stillschweigend untergeschoben. Nach einer
fachlichen Quellenänderung benötigt die nächste Runde eine aktuelle Bindung.
Abgeschlossene Entwürfe werden dadurch weder automatisch freigegeben noch
pauschal neu entworfen. Nach einem kontrollierten Controllerwechsel wird nur
die tatsächlich offene Arbeit bewusst fortgesetzt.
Eine ausdrücklich neue Grunddesignrunde bindet auch ihren Setbrief erneut
aus derselben aktuellen Quelle. Frühere Inputs bleiben unverändert. Der
Originalclaim hält Rollen- und Quellenrevision zusammen mit seinem Inputhash;
die Einreichung und eine erneute Quellenprüfung validieren diese Bindung,
bevor sie einen neuen Ergebnisinhalt verarbeiten.

Die technische Bereitstellung und die verbindliche Leseanweisung machen
Quellen verfügbar. Ob ein generatives Motiv die Vorgaben tatsächlich erfüllt,
bleibt Gegenstand der konkreten Bildsichtung. Regeltests, visuelle Prüfung
und tatsächliche Partien behalten ihren jeweils eigenen Aussageumfang.
