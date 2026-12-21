# Wartungsfenster 166: lokale DE-/EN-Vollkarten

Die Cloud-Übergabe enthielt die Renderquellen für 74 Drucke. Die
[lokale Abnahme](../../set-design/sets/maintenance-window/implementation-report-166.md#lokale-abnahme-am-18122026)
ist abgeschlossen. Alle 148 deutschen und englischen Vollkarten sind im
Bildsatz mit 166 Drucken und im Browser-Bildindex aktiv. Die bestehenden
Rohbilder und historischen Studio-Dateinamen bleiben erhalten.

## Welche Motive werden eingesetzt?

`art/maintenance-window-166-image-choices.json` bestimmt die neuen
Illustrationen ausdrücklich, einschließlich der Ersatzmotive. Die übrigen
betroffenen Drucke übernehmen die Illustration ihres bereits veröffentlichten
Drucks: bekannte Raw-SHA-256 (neuere Manifeste) oder eindeutiger Studio-
Revisionshash und bisheriger DE-/EN-Titel (ältere Manifeste). Auswahlfehler,
falsche Bindungen und nicht versionierte Rohbilder werden nicht still ersetzt.
Die Zuordnung erfasst die aktuelle CardSpec mit ihrer Definition-ID,
Printing-ID, Sammlernummer, lokalisierten Titeln und Quellenprüfsumme.

Auf dem Auftragscommit waren zu acht der 154 bestehenden aktiven Drucke keine
Originale im versionierten Studio-Rohbildmanifest gebunden. C67, C73 und R74
gehören zum Änderungsumfang und benötigen deshalb neue Quellen. Die übrigen
fünf (C69, C71, C72, C74, R73) bleiben mit ihren zuvor aktivierten Vollkarten
unverändert und benötigen für diesen Auftrag keinen Neuimport. Für R75 passt
das vorhandene Linkchip-Motiv weiterhin; der lokale Vorschlag bindet es an
den neuen Titel, ohne das ursprüngliche Bild oder seine historische Bindung
zu überschreiben. Die übrigen unveränderten Drucke werden nicht neu gerendert.

## Reproduzierbarer lokaler Ablauf

Voraussetzung ist der vollständige Git-Checkout mit allen versionierten
Bilddateien, installiertem Node 24, abhängigkeitstreuem pnpm-/Studio-Stand,
Chromium und **lokal installiertem, lizenziertem Impact**. Kein Font-Import,
kein Ersatzfont. Aus dem Projektverzeichnis in PowerShell:

```powershell
$W = Join-Path $env:TEMP ("netgrid-mw166-" + [guid]::NewGuid().ToString("N"))

node --import tsx scripts/prepare-maintenance-window-166-render.mjs prepare "$W"

node --import tsx studio/app/scripts/render-type-card-previews.mjs --set-id maintenance-window --snapshot "$W/snapshot.json" --art-directory "$W/art" --output "$W/faces" --normal-card-images --require-impact-title

node --import tsx studio/app/scripts/publish-normal-card-images.mjs --set-id maintenance-window --repository . --snapshot "$W/snapshot.json" --input "$W/faces" --asset-root "$W/webp" --output-manifest "$W/published-74.json"

node --import tsx scripts/prepare-maintenance-window-166-render.mjs merge "$W"
```

Der erste Aufruf erstellt einen neuen Arbeitsordner außerhalb des Repositorys.
Er prüft die Rohbild- und Druckbindungen und schreibt das isolierte Manifest
sowie den Renderer-Snapshot. Der zweite Aufruf verlangt echte Impact-Glyphen
vor dem Satz und im sichtbaren Titel jeder Karte. Der dritte Aufruf verwendet
den normalen verlustfreien Encoder und schreibt ausschließlich in den
Arbeitsordner. Der letzte Aufruf prüft 148 neue Fassungen, die gemessenen
Impact-Glyphen und unveränderte Quellbindungen. Er schreibt
`proposed-166.images.json` mit 74 neu gebundenen und 92 unverändert
übernommenen Drucken. Die beiden Satzquellenprüfsummen für Ausgangs- und
Neurender stehen im Rendernachweis; ältere unveränderte Dateien werden
nicht als neu gerendert ausgegeben.

## Lokale Sichtprüfung und Aktivierung

- Vor Satzfreigabe insbesondere C78/Mauer und C80/Code-Tor vertikal prüfen;
  C79/Wächter, einen langen Titel und beide Sprachen pro Layoutfamilie auf
  abgeschnittene Titel/Symbole, unlesbaren Regeltext und Motivüberdeckung
  kontrollieren. Bei Dreibrücken sind alle drei Wege wichtig; bei Geisterstadt
  müssen der orange Umweg und die blaue Sperre im Zuschnitt lesbar bleiben.
- Vollständige DE-/EN-Titel und Texte, vorgeschriebene Symbole, Stärke,
  Kosten, MU, Typen und Flavour prüfen. Es gibt keinen freigegebenen
  Vollkartensatz, falls der Renderer zu kleine oder fehlende Glyphen oder
  einen anderen Quellenstand meldet.
- Erst nach Sichtprüfung die neuen verlustfreien Dateien aus
  `$W/webp/generated-maintenance-window/` an die im Vorschlagsmanifest
  gebundenen Zielpfade in `data/local-assets/card-images/` übernehmen;
  keine historischen Dateien löschen. Dann das geprüfte Vorschlagsmanifest
  als `data/card-assets/maintenance-window/cards.images.json` einsetzen und
  nur den Wartungsfenster-Umfang in `scripts/card-image-manifests.json` auf
  166 erhöhen. Keine manuelle Änderung am generierten Browser-Index.
- `corepack pnpm assets:activate` und `corepack pnpm check:display-assets`
  ausführen. Verifizieren: 166 Drucke, 332 reguläre DE-/EN-Fassungen sowie
  unveränderte französische Argus-Fassung. Im Spielkatalog einige neu
  gerenderte Corp-/Runner-Karten aus beiden Sprachvarianten öffnen.

Der abschließende Impact-Render, die Sichtprüfung, der Browsertest und diese
Aktivierung gehören zum lokalen Folgeauftrag, nicht zu Dot.
