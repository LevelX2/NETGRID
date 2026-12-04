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

Rahmen und Illustrationen sind eigene Gestaltungen. Die gemalte Bildsprache
verbindet Konzern-Noir, industrielle Technik und surreale Netzmetaphern.
Offizielle Originalbilder und Kartenrahmen werden nicht übernommen. Die
normalen Kartenbilder werden über das Designstudio erzeugt und veröffentlicht;
die Musterdateien dieses Ordners sind keine zusätzliche Regelquelle.

## Quellen und Wiederverwendung

- Die aktuellen regulären CardSpecs führen Namen, Werte, Untertypen und vollständige Regeln.
- `frames.mjs` wählt die zehn eigenen Typrahmen und die strukturierten ICE-Profile.
- `scripts/lib/card-rule-symbols.mjs` zeichnet Aktions-, Credit-, Trash- und Selbsttrash-Symbole.
- Die weiteren gemeinsamen Module führen Schriftmessung, Textflächen, ICE-Stärke,
  Sentry-Aufbau und den Node-Platinenrahmen. Ihre vollständige Liste steht im
  [gemeinsamen Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json).
- `tools/set-design-studio/scripts/render-type-card-previews.mjs` setzt Studioentwürfe
  oder mit `--normal-card-images` die aktuellen CardSpec-Texte. Derselbe Renderer
  wird für normale Kartenaufträge und Studioarbeit verwendet.
- Die eigenen Illustrationen und ihr Zuschnitt kommen aus
  `docs/ui-designsets/maintenance-window-studio/art/manifest.json` und dessen Typvarianten.

Rahmen, Illustration und Beschriftung bleiben getrennt. Die SVGs besitzen
Gruppen für Rahmen, Illustration, Titel, Kosten, Typ, Regeln und Zusatzwerte.
Regeltexte werden in ihrer Autorenquelle korrigiert und anschließend neu
gesetzt. Programm und Icebreaker verwenden verwandte Profile mit unterschiedlichen
Zusatzfeldern. Frühere Pilotstudien führen keine aktuellen Kartentexte.

Programme und Upgrades verwenden im Standard ein Bildfenster von
676 × 528 Pixeln. Programmregeln beginnen bei y=694, Upgraderegeln bei y=720.
Erst wenn die vollständigen Regeln mit dem getrennten kleinen Hinweis nicht
passen, erweitert der gemeinsame Satzalgorithmus den Textbereich um den
gemessenen Bedarf. Ein pauschaler Inset von 200 beziehungsweise 180 Pixeln
ist nicht mehr vorgesehen. Die Kurzfassungen von Lichtbogenlampe und
Lastregler passen wieder in die Standardprofile. Der Icebreaker-Rahmen
behält sein eigenes Stärkefeld; Nodes, Hardware, Ressourcen und Operations verwenden
dieselbe bedarfsgesteuerte Textraumerweiterung. Die Lesbarkeitsmarke liegt
bei 28 Pixeln. Den vollständigen aktuellen Profilvertrag führen die
[Typkartenprofile](../maintenance-window-studio/type-card-previews.md).
Für die normalen DE-/EN-Drucke von Vorrangrelais / Priority Relay (671) gilt
die Nutzerfreigabe vom 03.12.2026: feste 23,5 Pixel und das unverkleinerte
Bildfenster. Der vollständige Text muss in dieses feste Profil passen.

Der [gemeinsame Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
bindet diese Beschreibung, die Typkartenprofile, Text-/Symbolregeln und das
vollständige Renderbündel für normale Kartenaufträge und Studioarbeit.

## Runnerrahmen: eigene dunkle Materialfamilien

Seit der Auswahl vom 04.12.2026 verwenden Programme, Icebreaker, Hardware,
Ressourcen und Preps die gemeinsamen dunklen Vektorrahmen aus
`scripts/lib/runner-card-frame.mjs`. Programme besitzen Graphitgehäuse mit
grünen Anschlüssen; Icebreaker ergänzen mintfarbene Signale und ein geometrisches
Stärkedial. Hardware zeigt dunklen Stahl, Messingbeschläge und Warnkerben.
Olivfarbene Kabelzüge unterscheiden Ressourcen, Aubergine und kupferne
Impulslinien die offener gefassten Preps. Die gemeinsame Renderquelle wählt
diese Profile regulär und bindet sie in den Quellenhash ein.

Die 35 vorhandenen eigenen Runnerkarten sind in Deutsch und Englisch neu
gesetzt. Sieben längere Karten behalten ihre vorhandenen größeren Textfelder
als feste deutsche/englische Druckprofile in `normalCardGeometry`; alle anderen
verwenden das Standardfenster. Aktuelle CardSpec-Texte, vorhandene Illustrationen
und gemeinsame Symbole bleiben erhalten. Die
[Runner-Bildübersicht](../runner-frames/README.md) führt Bestand, Gestaltung,
Renderweg und lokale Prüfungsgalerie.

## Operationsrahmen: asymmetrisches Kupfer

Der am 03.12.2026 freigegebene Rahmen aus
`scripts/lib/operation-card-frame.mjs` verbindet eine hochgezogene Ecke mit
einer größeren linken Metallzunge und einem abgestuften rechten Technikmodul.
Beiger Hintergrund bis zum linken und unteren Innenrand und eine offene
Unterkante ersetzen die gleichmäßige gemusterte Umrandung. Alle Sets und
Sprachen nutzen diese gemeinsame Quelle.

Die sieben Wartungsfenster-Operations sind in DE/EN neu gesetzt. Die
Motive bleiben erhalten. Systempflege besitzt mehr reale Bildumgebung um
den vollständigen Kopf und erhält für beide Modi gemessenen zusätzlichen
Textraum. Reproduzierbar mit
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
freigegebene Vorrangrelais-Fassung verwendet das oben beschriebene feste Profil.

Alle sechs aktuellen Wartungsfenster-Nodes sind als vollständige deutsche
und englische Kartenbilder neu gesetzt und visuell geprüft. Die gemeinsame
Renderquelle bindet das neue Rahmenmodul in ihren Quellenhash ein.

## Vollständige Kartenbilder

Der Renderer setzt die vollständigen Regeln mit denselben Symbolen,
Schriftmaßen, Zahlenfeldern und Bildfenstern in allen unterstützten Sprachen.
Normale Bilder werden durch
`tools/set-design-studio/scripts/publish-normal-card-images.mjs` unter ihren
regulären Printing-IDs übernommen. Die normale Oberfläche skaliert das fertige
PNG; sie setzt Rahmen und Regeln nicht erneut zusammen.

Vorhandene passende eigene Illustrationen werden weiterverwendet. Eine neue
Illustration, ein typgerechter Rahmen oder ein erfolgreicher Satz belegen
jeweils ihren eigenen Gegenstand und keine abschließende Spielbalance.
Die gemalten Motive zeigen Konzern-Noir, industrielle Technik und surreale
Netzmetaphern; Bildausschnitte richten sich nach dem jeweiligen Typfenster.
