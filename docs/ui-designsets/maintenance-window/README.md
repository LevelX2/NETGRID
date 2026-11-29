# Maintenance Window Kartenmuster

Illustrations- und Layoutstudie für die zwölf Pilotkarten aus
[Entwurf 0.2](../../architecture/card-rules/wartungsfenster-pilot-card-designs.md).
Die Druckfassungen verwenden die englischen Kartennamen, deutschen Regeltexte
und Werte dieser Fassung. Den spielbaren Kartenstand führt der
[Laufzeitvertrag](../../architecture/card-rules/maintenance-window-pilot-contract.md).

## Zweck

Wiederverwendbare eigene Rahmen zeigen die Entwürfe in einer an klassischen
Netrunner-Karten orientierten Lesestruktur: Titel und Kosten oben,
Typzeile und Regeltext in festen Bereichen, Stärke beziehungsweise Punkte
an wiederkehrenden Positionen. ICE verwenden einen geteilten Hochkantaufbau
mit Regelbereich links und großer Bildfläche rechts. Andere Kartentypen
besitzen Bildbereich oben und Regelbereich darunter.

Die Rahmen sind neu gezeichnet. Die zwölf Illustrationen wurden mit dem
integrierten Imagegen-Werkzeug für diese Entwürfe erzeugt. Ihre Bildsprache
verbindet gemalten Cyberpunk, Konzern-Noir, industrielle Technik und
surreale Netzmetaphern der klassischen Karten. Bestehende Originalbilder
werden weder übernommen noch in die Ausgabe eingebettet. Spielregeln,
Katalog und produktive Kartenbildsammlung bleiben unverändert.

## Quellen und Wiederverwendung

- Der Pilotentwurf ist die Quelle für Namen, Werte und vollständige Regeln.
- name-notes.json enthält die Erläuterungen zu Name, Effekt und Einordnung
  in die Bildsprache des bestehenden Pools.
- frames.mjs beschreibt Rahmen, freie Felder und die früheren schematischen
  Motive als ausdrücklich wählbaren Layoutmodus.
- [illustration-prompts.json](illustration-prompts.json) enthält den vollständigen
  Prompt für jede der zwölf neu erzeugten Illustrationen.
- [artwork/manifest.json](artwork/manifest.json) bindet jedes Motiv an genau
  eine Karte, mit Maßen, Bildausschnitt und SHA-256-Prüfsummen.
- build-study.mjs liest den Pilottext, prüft die Bindungen und erzeugt die
  Karten, leeren Hintergründe, beschrifteten Blueprints und die Ansicht.
- make-pdfs.py setzt die gerenderten Karten als Druckbogen und Begleitheft.

Die Beschriftung wird nicht in die Hintergrundbilder eingebacken. Die
SVGs enthalten getrennte Gruppen für Rahmen, Illustration, Titel, Kosten,
Typzeile, Regeln und Zusatzwerte. Neue Karten werden über die Entwurfsdaten
eingesetzt; Regeltexte sollten nicht von Hand in einzelnen Bildern geändert
werden. Programm und Icebreaker verwenden dieselbe Rahmenfamilie mit
unterschiedlichen Zusatzfeldern.

## Ausgabe

- [frames/](frames/): zehn leere SVG-Hintergründe für die Kartentypen und die
  Icebreaker-Variante.
- [blueprints/](blueprints/): dieselben Muster mit benannten Einsetzfeldern.
- [cards/](cards/): zwölf ausgefüllte SVG-Karten.
- [preview/](preview/): hochauflösende PNGs und Übersichten.
- [artwork/originals/](artwork/originals/): zwölf unveränderte erzeugte PNG-Originale.
- [artwork/](artwork/): JPEG-Fassungen für die Einbettung in die Karten.
- [Galerie](gallery.html): lokale Auswahlansicht mit allen Karten und Erklärungen.
- [Druckbogen](maintenance-window-cards-a4.pdf): zwölf Karten in 63 x 88 mm.
- [Begleitheft](maintenance-window-names-and-cards.pdf): Erläuterungen zu jeder Karte.
- [Vorlagenpaket](maintenance-window-templates.zip): die zehn Hintergründe und Blueprints,
  die zwölf SVG-Karten und Illustrationen sowie Quellen und Anleitung.

Diese Ausgabe bleibt eine Beurteilungshilfe und keine Freigabe der Karten
oder ihrer Balance. Die Regeltexte und Werte entsprechen unverändert Entwurf 0.2.

Die normalen Bildflächen sind für querformatige Motive ausgelegt. Die beiden
ICE-Motive wurden eigens hochkant komponiert und werden mittig auf die schmale
Bildfläche beschnitten. Rahmen, Titel, Kosten, Typzeilen und Regeln bleiben
getrennte SVG-Gruppen; die Bilddaten sind direkt eingebettet. Galerie und
einzelne SVG-Karten benötigen deshalb weder einen Server noch externe Bilder.

## Neue Karten einsetzen

Die SVG-Hintergründe in `frames/` können direkt in einem Vektoreditor
verwendet werden. Die beschrifteten SVGs in `blueprints/` zeigen die
Einsetzfelder. Maße und Koordinaten stehen zusätzlich in der Funktion
`geometry()` in `frames.mjs` und im `render-manifest.json`.

Für reproduzierbare Ausgaben aus dem Projektstamm:

```powershell
node docs/ui-designsets/maintenance-window/build-study.mjs
python docs/ui-designsets/maintenance-window/make-pdfs.py
```

Der erste Schritt benötigt das im Projekt vorhandene Playwright mit
Chromium. Für PDFs werden ReportLab sowie Arial und Arial Bold benötigt.
Die erzeugten PNGs haben 756 x 1056 Pixel; bei 63 x 88 mm sind das rund
305 dpi. Der Druckbogen enthält zwei A4-Seiten mit je sechs Vorderseiten
und Schnittmarken. Beim Drucken 100 % beziehungsweise tatsächliche Größe
auswählen.

Andere Karten können im gleichen Markdown-Format mit passenden
Namensnotizen übergeben werden:

```powershell
node docs/ui-designsets/maintenance-window/build-study.mjs --pilot <Entwurf.md> --notes <Namen.json> --output <Zielordner> --illustrations placeholder
```

`generated` ist der Standardmodus und verwendet die zwölf Illustrationen
aus dem Manifest. Fehlende Zuordnungen, falsche Titel und abweichende
Dateiprüfsummen brechen den Aufbau ab. Mit `--artwork <Manifest.json>`
kann eine andere ausdrücklich zugeordnete Bildsammlung verwendet werden.
`placeholder` verwendet bewusst eine freie Bildfläche. `schematic` setzt
die früheren geometrischen Pilotmotive ein. Die PDF-Druckvorlage ist auf diesen
Zwölfkartenpilot zugeschnitten; die einzelnen Rahmen und SVG-Karten sind
unabhängig davon verwendbar. Auf einem anderen Rechner müssen für
identische Zeilenumbrüche dieselben Schriften verfügbar sein.
