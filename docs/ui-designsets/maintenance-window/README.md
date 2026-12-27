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
lesbare Mindestschrift bleiben auch bei längeren Texten erhalten. Die
Standardgrößen von Bildfenster und Textbox sind fest; zu lange Kartentexte
gehen in die Regelredaktion. Automatisches Vergrößern der Textbox ist kein
zulässiger Weg zum fertigen Kartenbild.

Rahmen und Illustrationen sind eigene Gestaltungen. Die
[Bildsprache](../../set-design/knowledge/set-design-defaults.md#bildsprache-des-klassischen-netrunner)
verbindet Konzern-Noir, industrielle Technik und surreale Netzmetaphern.
Offizielle Originalbilder und Kartenrahmen werden nicht übernommen. Die
normalen Kartenbilder werden über das Designstudio erzeugt und veröffentlicht;
die Musterdateien dieses Ordners sind keine zusätzliche Regelquelle.

Die [Bildregel für Format, Titelzone und Motivlesbarkeit](../../set-design/knowledge/set-design-defaults.md#titelzone-und-motivlesbarkeit)
gilt auch für neue Illustrationen bestehender Karten: normale Rohbilder im
Querformat 16:9, Walls und Code Gates passend zum schmalen Hochformatfenster.
Die vollständige Szene setzt sich mit natürlichen Umgebungsdetails bis zum
oberen Bildrand fort; es entsteht kein freigehaltener oder flächiger
Querstreifen. Hauptmotiv und entscheidende Handlung liegen unterhalb der
Titelüberlagerung. Der endgültige Zuschnitt wird im tatsächlichen Typrahmen
geprüft.

## Quellen und Wiederverwendung

- Die aktuellen regulären CardSpecs führen Namen, Werte, Untertypen und vollständige Regeln.
- `frames.mjs` wählt die zehn eigenen Typrahmen und die strukturierten ICE-Profile.
- `scripts/lib/card-rule-symbols.mjs` zeichnet Aktions-, Credit-, Trash- und Selbsttrash-Symbole.
- Die weiteren gemeinsamen Module führen Schriftmessung, Textflächen, ICE-Stärke,
  Sentry-Aufbau und den Node-Platinenrahmen. Ihre vollständige Liste steht im
  [gemeinsamen Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json).
- `studio/app/scripts/render-type-card-previews.mjs` setzt Studioentwürfe
  oder mit `--normal-card-images` die aktuellen CardSpec-Texte. Derselbe Renderer
  wird für normale Kartenaufträge und Studioarbeit verwendet.
- Die eigenen Illustrationen und ihr Zuschnitt kommen aus
  `docs/ui-designsets/maintenance-window-studio/art/manifest.json`.
  Die Hochformate sind direkt den jeweiligen Karten zugeordnet.

Rahmen, Illustration und Beschriftung bleiben getrennt. Die SVGs besitzen
Gruppen für Rahmen, Illustration, Titel, Kosten, Typ, Regeln und Zusatzwerte.
Regeltexte werden in ihrer Autorenquelle korrigiert und anschließend neu
gesetzt. Programm und Icebreaker verwenden verwandte Profile mit unterschiedlichen
Zusatzfeldern. Frühere Pilotstudien führen keine aktuellen Kartentexte.

Programme und Upgrades verwenden ein Bildfenster von 676 × 528 Pixeln.
Programmregeln beginnen bei y=694, Upgraderegeln bei y=720. Alle 120 Karten
behalten ihre typabhängigen Standardfenster in beiden Sprachen. Die zwölf
längeren Texte sind in ihren CardSpecs gekürzt; feste kartenspezifische
Vergrößerungen entfallen. Der vollständige Satz berücksichtigt Fettdruck,
Symbole und kleine Hinweise und scheitert unter der Mindestschrift von
28 Pixeln sichtbar mit `RULE_TEXT_EXCEEDS_FRAME`. Den aktuellen Profilvertrag
führen die [Typkartenprofile](../maintenance-window-studio/type-card-previews.md).
Für die normalen DE-/EN-Drucke von Helix R-4 / Helix R-4 (671) gilt
die Nutzerfreigabe vom 03.12.2026: feste 23,5 Pixel und das unverkleinerte
Bildfenster. Der vollständige Text muss in dieses feste Profil passen.
Kern & Söhne (721) verwendet im unveränderten Node-Fenster Arial Narrow;
der vollständige freigegebene Text erreicht 28,5 Pixel auf Deutsch und
29 Pixel auf Englisch.

Der [gemeinsame Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
bindet diese Beschreibung, die Typkartenprofile, Text-/Symbolregeln und das
vollständige Renderbündel für normale Kartenaufträge und Studioarbeit.

## Runnerrahmen: eigene dunkle Materialfamilien

Seit der Auswahl vom 05.12.2026 verwenden Programme, Icebreaker, Hardware,
Ressourcen und Preps die gemeinsamen dunklen Vektorrahmen aus
`scripts/lib/runner-card-frame.mjs`. Programme und Icebreaker verwenden
gebürstete Metallkonsolen mit gleich großen, in die Rahmenecke eingelassenen
Anzeigen. Programme zeigen eine technische Applikation ohne Stärkewert;
Code-Gate-, Wall- und Sentry-Brecher besitzen eigene Bildtrenner und
Matrix-, Metallsegment- beziehungsweise Radarmotive. Die Brechziele der
aktuellen CardSpec führen die Profilwahl. Hardware zeigt dunklen Stahl,
Messingbeschläge und eine kräftige gelb-schwarze Warnleiste rechts.
Olivgrüne runde Spangen und Kabelzüge unterscheiden Ressourcen; Aubergine,
Kupfersteg, Kontaktmodul und seitliche Kabel die Preps. Die gemeinsame Renderquelle wählt
diese Profile regulär und bindet sie in den Quellenhash ein.

Alle 60 eigenen Runnerkarten verwenden in Deutsch und Englisch diese
Rahmen und die Standardfenster. Aktuelle CardSpec-Texte, vorhandene
Illustrationen und gemeinsame Symbole werden zusammen gesetzt. Die
[Runner-Bildübersicht](../runner-frames/README.md) führt Bestand, Gestaltung,
Renderweg und lokale Prüfungsgalerie.

## Operationsrahmen: asymmetrisches Kupfer

Der am 03.12.2026 freigegebene Rahmen aus
`scripts/lib/operation-card-frame.mjs` verbindet eine hochgezogene Ecke mit
einer größeren linken Metallzunge und einem abgestuften rechten Technikmodul.
Beiger Hintergrund bis zum linken und unteren Innenrand und eine offene
Unterkante ersetzen die gleichmäßige gemusterte Umrandung. Alle Sets und
Sprachen nutzen diese gemeinsame Quelle.

Die 13 Wartungsfenster-Operations verwenden das gemeinsame Standardfenster.
Der separate Satz dieser Kartenfamilie erfolgt mit
`node --import tsx scripts/render-maintenance-window-operations.mjs`.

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
die Lesbarkeitsmarke von 28 Pixeln bleiben erhalten; die ausdrücklich
freigegebene Helix R-4-Fassung verwendet das oben beschriebene feste Profil.

Alle zwölf aktuellen Wartungsfenster-Nodes sind als vollständige deutsche
und englische Kartenbilder neu gesetzt und visuell geprüft. Die gemeinsame
Renderquelle bindet das neue Rahmenmodul in ihren Quellenhash ein.

## Vollständige Kartenbilder

Der Renderer setzt die vollständigen Regeln mit denselben Symbolen,
Schriftmaßen, Zahlenfeldern und Bildfenstern in allen unterstützten Sprachen.
Normale Bilder werden durch
`studio/app/scripts/publish-normal-card-images.mjs` unter ihren
regulären Printing-IDs übernommen. Die normale Oberfläche skaliert das fertige
WebP-Bild. Sie setzt Rahmen und Regeln nicht erneut zusammen.

Vorhandene passende eigene Illustrationen werden weiterverwendet. Eine neue
Illustration, ein typgerechter Rahmen oder ein erfolgreicher Satz belegen
jeweils ihren eigenen Gegenstand und keine abschließende Spielbalance.

## Archivierte Rahmenstudie 0.2

Die zwölf Pilotkarten, ihre Manifeste und die PDF-Anleitung beschreiben
einen früheren Entwurf. Die Galerie und die beiden fertigen PDFs bleiben
direkt lesbar. Das Vorlagen-ZIP enthält die damaligen Illustrationen.
Der heutige Rahmen und der aktuelle Pilottext gehören zu anderen Fassungen.

Für die ursprünglichen PNG-Vorschauen und die passende PDF-Erzeugung
den damaligen Stand aus einem vollständigen lokalen Git-Checkout in einen
freien Ordner unter `output/` holen. Im Projektstamm ausführen.

```powershell
$ziel = 'output/rahmenstudie-36065fe3'
New-Item -ItemType Directory -Path $ziel -ErrorAction Stop
git archive --format=zip --output="$ziel/studie.zip" 36065fe313a6df293b3ddd37f924eb9c8ffaad83 docs/ui-designsets/maintenance-window docs/architecture/card-rules/wartungsfenster-pilot-card-designs.md scripts/lib
Expand-Archive -LiteralPath "$ziel/studie.zip" -DestinationPath $ziel
```

Im exportierten Ordner `docs/ui-designsets/maintenance-window/` liegen die
Eingaben für `python make-pdfs.py` (ReportLab und Windows-Schriften).
Für eine neue Vorschau dort `node build-study.mjs` verwenden. Je nach
Renderumgebung können die Pixel abweichen. Für einen exakten Vergleich
die exportierten Vorschauen unverändert verwenden. Die Skripte und
Manifeste der Studie im aktuellen Checkout sind historische Unterlagen.
