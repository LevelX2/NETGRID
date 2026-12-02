# Maintenance Window Kartenrahmen

Diese Quellen liefern die eigenen typabhängigen Rahmen für Wartungsfenster.
Der Kartenrenderer verwendet `frames.mjs` für die vollständigen deutschen und
englischen Kartenbilder. Regeln und Werte kommen aus den regulären CardSpecs;
den spielbaren Stand führt der
[Laufzeitvertrag](../../architecture/card-rules/maintenance-window-pilot-contract.md).

## Zweck

Titel und Kosten stehen oben, Typ, Regeltext und Zusatzwerte in ihren eigenen
Bereichen. Walls und Code Gates verwenden einen geteilten Hochkantaufbau;
Sentrys und andere Typen zeigen die Illustration oberhalb des Regeltexts.
Alle Kartentypen verwenden im Regeltext schwarze Credit-Münzen mit weißen,
zentrierten Beträgen für Zahlungen, Gewinne und andere Creditbeträge.
Alle ICE verwenden dasselbe um 90° gedrehte Stärkefeld links unten.
Die getrennten SVG-Gruppen und die
lesbare Mindestschrift bleiben auch bei längeren Texten erhalten.

Rahmen und Illustrationen sind eigene Gestaltungen. Die gemalte Bildsprache
verbindet Konzern-Noir, industrielle Technik und surreale Netzmetaphern.
Offizielle Originalbilder und Kartenrahmen werden nicht übernommen. Die
normalen Kartenbilder werden über das Designstudio erzeugt und veröffentlicht;
die Musterdateien dieses Ordners sind keine zusätzliche Regelquelle.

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
werden. Programm und Icebreaker verwenden dieselbe Bildsprache mit
unterschiedlichen Zusatzfeldern. Der Programmrahmen reserviert für vollständige
Regeltexte einschließlich gemeinsamer Virusvorräte 200 Pixel mehr Satzhöhe:
Das Bildfenster ist 676 × 328 Pixel groß, die Typzeile liegt bei y=445,
der Regeltext beginnt bei y=494. Damit passt auch die geprüfte Kurzfassung
von Störenfried / Troublemaker ohne weitere Textkürzung. Die Mindestschrift
bleibt bei 28 Pixeln; der Icebreaker-Rahmen behält sein bisheriges Bildfenster
und Stärkefeld.

Der Upgrade-Rahmen reserviert für Lastregler / Load Regulator 180 Pixel mehr
Satzhöhe: Bildfenster 676 × 348 Pixel, Typzeile bei y=465 und Regeltextbeginn
bei y=514. Silberplatte, Querträger und oberer Rand des hellen Regelfelds
folgen der Bildkante; das Trashfeld bleibt unten rechts ausgespart. Die
gebundene Kurzfassung passt damit vollständig mit 28 Pixeln (DE) und 29 Pixeln
(EN). Im geprüften mittigen Zuschnitt bleiben Steueranlage, Energieverbindung
und beanspruchter ICE-Verteidiger sichtbar.

## Node-Rahmen: Platinenmodul

Seit der Auswahl vom 02.12.2026 verwenden Nodes den eigenen
Platinenmodul-Rahmen aus `scripts/lib/node-card-frame.mjs`. Dunkelgrüne
Platine, asymmetrische Busleisten, Leiterbahnen und kantige Anschlüsse
geben dem Typ eine eigene Materialwirkung. Kräftiges Grün, schräge schwarze
Titelfläche, Rezkosten oben rechts und Trash unten rechts erhalten die
Verbindung zu den Original-Nodes. Deren private Fassungen von BBS Whispering
Campaign und City Surveillance dienten ausschließlich als Formreferenz.

Typzeile und Regeln beginnen bei x=94 beziehungsweise x=96; die Regelbreite
beträgt 580 Pixel. Das helle Textfenster bleibt frei von Leiterbahnen.
Querträger, oberer Panelrand und seitliche Anschlüsse folgen der gemessenen
Bild-/Textgrenze auch bei erweitertem Regelraum. Die bestehenden Symbole und
die Mindestschriftgröße von 28 Pixeln bleiben erhalten.

Alle sechs aktuellen Wartungsfenster-Nodes sind als vollständige deutsche
und englische Kartenbilder neu gesetzt und visuell geprüft. Die gemeinsame
Renderquelle bindet das neue Rahmenmodul in ihren Quellenhash ein.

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
