# Runner-Kartenrahmen

Stand: 11.12.2026

Die vom Nutzer gewählte Gestaltung unterscheidet Programme, ICE-Brecher,
Hardware, Ressourcen und Vorbereitungen durch Material, Kontur und Applikationen.
Die dunklen Leseflächen und typgebundenen Materialien unterscheiden die Runner-Seite.
Die eigenen Vektoren aus
[`scripts/lib/runner-card-frame.mjs`](../../../scripts/lib/runner-card-frame.mjs)
sind regulär in
[`frames.mjs`](../maintenance-window/frames.mjs) eingebunden. Es gibt keinen
separaten Proben- oder Nachbearbeitungspfad für veröffentlichte Runnerrahmen.

| Typ | Material und Erkennungsmerkmale |
| --- | --- |
| Programm | Gebürstete Metallkonsole, grüner Bildtrenner und eingelassenes Technikfenster ohne Stärkewert |
| ICE-Brecher | Dieselbe Metallkonsole mit eigenem Bildtrenner je Profil. Code-Tore verwenden eine cyanfarbene Matrix, Mauern Messingsegmente und Wächter ein korallfarbenes Radar. |
| Hardware | Dunkler gebürsteter Stahl, Messingquerträger, große Schrauben und kräftige gelb-schwarze Warnleiste rechts |
| Ressource | Olivgrüne Fassung, gerundetes Textfenster, Kabel und runde Spangen an Bildtrenner und Seiten |
| Vorbereitung | Aubergine, sichtbarer Kupfersteg mit Kontaktmodul, Kabel links und Kontaktkassette unten rechts |

Die privaten Originalbilder von Afreet, Codecracker, Arasaka Portable Prototype,
Access to Kiribati und All-Nighter dienten als Formreferenz. Es werden keine
Originalbilder oder Rahmenbestandteile daraus übernommen. Programme und
ICE-Brecher bleiben eine gemeinsame Familie. Die gleich großen runden Anzeigen
sind bei beiden aus der durchgehenden unteren und rechten Metallecke geformt.
Muster und Kabel liegen in den
Rahmenzonen; die Leseflächen bleiben ruhig.

Die am 05.12.2026 gewählte Ressourcenfassung verwendet die runden Spangen;
Grün bleibt der Ressourcenfamilie vorbehalten, Vorbereitungen bleiben auberginefarben.
Die Hardware-Warnleiste ist 26 statt zuvor 21 Pixel breit und verwendet
kräftiges Gelb mit dunklen Zwischenräumen.

## Programm- und Brecherprofile

[`runner-program-console.mjs`](../../../scripts/lib/runner-program-console.mjs)
führt die gemeinsame Metallkonsole, die fünf Bildtrenner und die technischen
Anzeigen. Die normale Produktion leitet das Profil aus den tatsächlichen
`engine.icebreakerAbilities[].matches` der gebundenen CardSpec ab, unabhängig
von Kartentitel, Übersetzung oder optionalem Rollensubtyp. Mehrere oder
wechselnde Brechziele verwenden das violette Universalprofil. Die nativen
Sentry-Untertypen `pit_bull`, `hellhound`, `bloodhound` und `watchdog` bleiben
dem Sentry-Profil zugeordnet. Fehlende oder
unbekannte Bindungen scheitern mit einer konkreten Diagnose. Unimplementierte
Studioentwürfe verwenden ausdrücklich die neutrale Universalvorlage; daraus
folgt keine Aussage über ihre spätere Mechanik.

Programm- und Stärkeanzeigen besitzen dieselbe Öffnung mit Mittelpunkt
654/946 und Radius 46 Pixel. Programme zeigen darin eine technische
Applikation ohne Zahl und ohne Stärkebezeichnung. Der Textumfluss spart
bei beiden Familien die Ecke aus; Bildfenster und übrige Textbox bleiben gleich.

## Vorhandener Kartenbestand

Die 60 Runnerkarten aus Wartungsfenster verwenden die Rahmen in beiden
Sprachfassungen und ergeben 120 deutsche und englische Vollkarten.
Beide Fassungen verwenden dieselbe Illustration. Gedruckte Werte und
Kartentexte stammen aus den aktuellen regulären CardSpecs.

- [Kartenübersicht mit Sprach- und Typauswahl](gallery.html)

Die [lokale Paketvorschau](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
zeigt die aktuellen Karten. Die Kontaktbögen erzeugt
`node --import tsx scripts/build-runner-frame-gallery.mjs`
unter `output/card-gallery-sheets/runner-frames/`.

Das normale Bildmanifest
[`cards.images.json`](../../../data/card-assets/maintenance-window/cards.images.json)
bindet die neuen Bilder unter ihren regulären Printing-IDs. Katalog, Deckbau
und Spiel verwenden dieselben vollständigen Bilder. Alte Testset-Dateien im
lokalen Illustrationsbestand enthalten keine gesetzten Runner-Kartenschablonen.

Zusätzlich besitzen die alten Sets [80 Preps](../runner-preps/README.md) und
[105 Programme](../runner-programs/README.md) mit 47 Icebreakern sowie
[40 Hardwarekarten](../runner-hardware/README.md) und
[66 Ressourcen](../runner-resources/README.md) eigene
DE-/EN-Vollbilder. Diese getrennten Galerien führen ihre Druckfassungen und
Illustrationen. Die Programmproduktion leitet auch das Würfelfeld W6 / D6
von KI-Segen / AI Boon aus dessen nativem Stärkemodell ab.

## Render- und Satzvertrag

Die normale Kartenproduktion verwendet weiterhin den gemeinsamen Renderer
[`render-type-card-previews.mjs`](../../../studio/app/scripts/render-type-card-previews.mjs)
mit `--normal-card-images`. Der
[Quellenkatalog](../../architecture/card-rules/card-authoring-sources.json)
führt das neue Rahmenmodul als Teil des gemeinsamen Renderbündels. Die
[Typkartenprofile](../maintenance-window-studio/type-card-previews.md) führen
die bestehenden Bild-/Textfenster und Schriftgrenzen.

Nach dem normalen Publishing aktualisiert
`node --import tsx scripts/build-runner-frame-gallery.mjs` die Galerie und
beide Typübersichten aus dem veröffentlichten Bildmanifest. Das Werkzeug
prüft Zuordnung, Dateihash und Maße der DE-/EN-Bilder und ordnet ausschließlich
fertige Kartenbilder an; es besitzt keinen eigenen Kartenrenderer.

Titel, Kosten, Typ, Regeln und Stärke bleiben getrennte SVG-Gruppen.
Die Mindestschrift von 28 Pixeln bleibt erhalten. Runnerkarten
behalten mindestens 38 Pixel Titelschrift; sehr lange vollständige Titel
dürfen innerhalb des Titelfelds um höchstens zehn Prozent horizontal
verdichtet werden. Alle Runnerkarten verwenden das Standardfenster.
Die neun längeren Regeltexte von
Phantomsender, Wechselschacht, Vorschuss, Notfallwagen, Boxenteam, Narkose,
Störenfried, Brechstange und Leibwächter sind in ihren CardSpecs gekürzt;
ihre bisherigen größeren Druckprofile sind entfernt. Preps verwenden einen
Zeilenabstand von 1,2 für gut lesbaren Satz einschließlich Modulwechsel.
Trennlinien enden oberhalb der ersten Regelzeile. Der Regeltext
umfließt das Technik- beziehungsweise Stärkefenster; vorhandene gedruckte Hinweise und der Hinweis zur
Einzigartigkeit bleiben erhalten. Aktions-, Credit- und Selbsttrash-Symbole
kommen aus derselben gemeinsamen Symbolquelle wie auf Korp-Karten.

Die Regression in
[`runner-card-frame.test.mjs`](../../../scripts/lib/runner-card-frame.test.mjs)
prüft die tatsächliche Wahl aller fünf Rahmen im normalen Renderer,
aufgelöste SVG-Referenzen, eindeutige Ebenen, gültige Rahmenmaße und freie
Regeltextbereiche sowie die native Brecherprofilwahl und gleich großen
Programm-/Stärkeöffnungen. Das Stärkefeld unterstützt Deutsch, Englisch und Französisch.

## Preps der drei alten Sets

Die 80 Preps aus Originalset, Proteus und Classic verwenden denselben
ausgewählten Prep-Rahmen. Eigene Illustrationen, deutsche Namen und
englische Originaltitel sind in 160 vollständigen Sprachfassungen gesetzt.
Die [Prep-Galerie](../runner-preps/README.md) führt alle Karten und
Kontaktbögen. Die Galerie dieser Seite zeigt die 60 Runnerkarten
aus Wartungsfenster.
