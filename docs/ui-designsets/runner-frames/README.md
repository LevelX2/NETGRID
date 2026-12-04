# Dunkle Runner-Kartenrahmen

Stand: 04.12.2026

Die vom Nutzer gewählte Gestaltung unterscheidet Programme, Icebreaker,
Hardware, Ressourcen und Preps durch Material, Kontur und Applikationen.
Die gemeinsame dunkle Runner-Atmosphäre steht der helleren Korp-Seite gegenüber.
Die eigenen Vektoren aus
[`scripts/lib/runner-card-frame.mjs`](../../../scripts/lib/runner-card-frame.mjs)
sind regulär in
[`frames.mjs`](../maintenance-window/frames.mjs) eingebunden. Es gibt keinen
separaten Proben- oder Nachbearbeitungspfad für veröffentlichte Runnerrahmen.

| Typ | Material und Erkennungsmerkmale |
| --- | --- |
| Programm | Graphitgehäuse, abgestufte Traverse, grüner Anschluss und digitale Signalbahnen |
| Icebreaker | Verwandtes Modul mit mintfarbenen Signalen und geometrischem Stärkedial |
| Hardware | Dunkler gebürsteter Stahl, Messingquerträger, große Schrauben und Warnkerben |
| Ressource | Mattes Oliv, gerundete Textfassung und geschwungene Kabelzüge |
| Prep | Schwarzes Aubergine, unterbrochene diagonale Bildkante und kupferne Impulslinien |

Die privaten Originalbilder von Afreet, Codecracker, Arasaka Portable Prototype,
Access to Kiribati und All-Nighter dienten als Formreferenz. Es werden keine
Originalbilder oder Rahmenbestandteile daraus übernommen. Programme und
Icebreaker bleiben eine gemeinsame Familie. Muster und Kabel liegen in den
Rahmenzonen; die Leseflächen bleiben ruhig.

## Vorhandener Kartenbestand

Die 35 eigenen Runnerkarten aus Wartungsfenster verwenden die Rahmen in
beiden vorhandenen Sprachfassungen: 70 vollständige deutsche und englische
Kartenbilder. Illustrationen, gedruckte Werte und Kartentexte stammen aus dem
vorhandenen Bestand beziehungsweise den aktuellen regulären CardSpecs.

- [Kartenübersicht mit Sprach- und Typauswahl](gallery.html)
- [Deutsche Typübersicht](runner-cards-de.png)
- [Englische Typübersicht](runner-cards-en.png)

Das normale Bildmanifest
[`cards.images.json`](../../../data/card-assets/maintenance-window/cards.images.json)
bindet die neuen Bilder unter ihren regulären Printing-IDs. Katalog, Deckbau
und Spiel verwenden dieselben vollständigen Bilder. Alte Testset-Dateien im
lokalen Illustrationsbestand enthalten keine gesetzten Runner-Kartenschablonen.

## Render- und Satzvertrag

Die normale Kartenproduktion verwendet weiterhin den gemeinsamen Renderer
[`render-type-card-previews.mjs`](../../../tools/set-design-studio/scripts/render-type-card-previews.mjs)
mit `--normal-card-images`. Der
[Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
führt das neue Rahmenmodul als Teil des gemeinsamen Renderbündels. Die
[Typkartenprofile](../maintenance-window-studio/type-card-previews.md) führen
die bestehenden Bild-/Textfenster und Schriftgrenzen.

Titel, Kosten, Typ, Regeln und Stärke bleiben getrennte SVG-Gruppen.
Die Mindestschrift von 28 Pixeln bleibt erhalten. Sieben bereits veröffentlichte
Karten behalten ihre größeren Textfelder als feste Sprachprofile in
`normalCardGeometry`: Phantomsender, Wechselschacht, Vorschuss, Notfallwagen,
Boxenteam, Polymorph und Störenfried. Sie wurden aus den tatsächlich vorhandenen
Bild-/Textgrenzen übernommen; es gibt keine automatische Textraumerweiterung.
Die übrigen Karten verwenden das Standardfenster. Preps verwenden einen
Zeilenabstand von 1,2 für gut lesbaren Satz einschließlich Modulwechsel.
Trennlinien enden oberhalb der ersten Regelzeile. Der Regeltext
umfließt das Stärkefeld; vorhandene gedruckte Hinweise und der Hinweis zur
Einzigartigkeit bleiben erhalten. Aktions-, Credit- und Selbsttrash-Symbole
kommen aus derselben gemeinsamen Symbolquelle wie auf Korp-Karten.

Die Regression in
[`runner-card-frame.test.mjs`](../../../scripts/lib/runner-card-frame.test.mjs)
prüft die tatsächliche Wahl aller fünf Rahmen im normalen Renderer,
aufgelöste SVG-Referenzen, eindeutige Ebenen, gültige Rahmenmaße und freie
Regeltextbereiche. Das Stärkefeld unterstützt Deutsch, Englisch und Französisch.
