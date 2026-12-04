# Wartungsfenster: vollständige Kartenproben

Die Kartenproben verwenden die zehn vorhandenen eigenen Typvorlagen aus
`docs/ui-designsets/maintenance-window/frames.mjs`. Das Außenformat bleibt
einheitlich; Rahmen und Textfelder werden pro Typ geführt.
Agenden besitzen eine breite kobaltblaue, gemusterte Textplatte mit einem
opaken hellen Innenfenster und durchgehenden blauen Seiten. Derselbe Rahmen
setzt auch alle 33 deutschen Originalset-Agenden.
Das gemeinsame Trashfeld verwendet ein gezeichnetes Abfalleimer-Symbol mit
der Zahl im Behälter anstelle des früheren beschrifteten Rechtecks.

Walls und Code Gates verwenden links einen mittelblauen, fein gerasterten Hintergrund. Die
Typzeile steht in Times New Roman, der Regeltext in Arial Narrow mit engerem
Zeilen- und Absatzabstand. „Ice-Wall“ und „Ice-Code Gate“ verwenden einen
einfachen Bindestrich ohne angrenzende Leerzeichen und leicht negative Laufweite.
Der untere Bereich ist dunkelblau: Walls tragen übereinanderliegende
Metallplatten, Code Gates senkrechte Binärspuren und einen geometrischen
Netzport. Die Auswahl folgt dem strukturierten CardSpec-Untertyp, nicht dem
übersetzten Text. Dunkler Grund und Technikmuster blenden sich weich in den
blauen Hintergrund ein. Sentrys zeigen die breite eigene Illustration oben
und den vollständigen Regeltext darunter.
Subroutinenanfänge erhalten einen eigenen gebogenen
Pfeil; aufeinanderfolgende Subroutinen stehen ohne zusätzliche Leerzeile.
Einzelne Zeilenwechsel und Auswahlpunkte bleiben beim Satz erhalten.
Die zentrierte Stärkeziffer unten links ist um 90° im Uhrzeigersinn gedreht.

Alle Kartentypen verwenden in beiden Sprachen durchgängig mattschwarze
Credit-Münzen mit weißen, zentrierten Beträgen im Regeltext, einschließlich
Programmen, Icebreakern, Zahlungen und Gewinnen. Die gemeinsame Symbolquelle
enthält keine goldene Credit-Variante.
Alle zehn ICE-Karten werden in beiden Sprachen über diese normalen Typrahmen
veröffentlicht. Oben rechts steht die helle Rezkostenzahl
direkt im grünen Kostenfeld. Wall, Code Gate und Sentry teilen sich dieselbe
Stärkeanzeige: Mittelpunkt 116/946, Außenradius 64 und Zifferngröße 64 Pixel,
um 90° gedreht. `scripts/lib/ice-strength-field.mjs` ist ihre gemeinsame Quelle.
Der Sentry-Rahmen in `scripts/lib/sentry-card-renderer.mjs` wird regulär über
`frames.mjs` gewählt. Seine Texte besitzen einen hängenden Subroutineneinzug
und umfließen das Stärkefeld links. Eigene Probevarianten sind nicht erforderlich.

Alle Typen wählen die größte vollständig passende Regeltextgröße bis 36 Pixel;
der Satz verkleinert sie bei Bedarf in Schritten von 0,5 Pixeln. Kurze Regeln
werden dadurch größer gedruckt. Schriftmessung und SVG verwenden dieselbe
Schriftfamilie. Die obere Textkante bleibt auch bei kleinerer Schrift dicht
unter der Typzeile; Text, Symbole und ausgesparte Zahlenfelder werden gemeinsam
vermessen. Der Profilwert von 28 Pixeln bleibt die Lesbarkeitsmarke für die
ausdrücklich ausgewiesenen kompakten Fassungen.

Die normale Druckfassung von Vorrangrelais / Priority Relay (671) verwendet
die am 03.12.2026 freigegebene Ausnahme: feste 23,5 Pixel und das normale
Bildfenster. `normalCardGeometry` führt diese Vorgabe unabhängig von den
Studioentwürfen. Überlauf scheitert sichtbar; Schrift und Bildfenster werden
bei dieser festen Vorgabe nicht automatisch verändert.

Der kanonische Studioentwurf umfasst 65 Karten. Daraus
entstehen 130 vollständige Proben, je eine deutsche und englische Fassung.
Titel, Regeltext, gedruckte Werte, Untertypen, MU und Einzigartigkeit kommen
aus den aktuellen Kartenartefakten. Die alten Pilottexte werden nicht benutzt.
Alle Proben bleiben Entwürfe; ein vollständiger Satz ist kein Nachweis guter
Lesbarkeit oder fertiger Druckdaten.

Mit `--normal-card-images` erzeugt derselbe Renderer vollständige normale
Kartenbilder ohne Entwurfsfußzeile. Der Publisher
`tools/set-design-studio/scripts/publish-normal-card-images.mjs` übernimmt
diese Fassungen unter ihren normalen Printing-IDs. Die Oberfläche wählt die
Bildsprache und skaliert nur das fertige PNG; Frame und Text werden nicht
zur Laufzeit zusammengesetzt. Einzelne Satz- und Motiveinstellungen lassen
sich vor erneutem Rendern korrigieren. Eine spätere französische Fassung
nutzt denselben Weg mit eigenen übersetzten Texten.

Normale Kartenbilder lesen Typ, gedruckte Werte und DE-/EN-Texte direkt aus
den registrierten aktuellen CardSpecs. Ihre Fußzeile nennt den lokalisierten
Settitel und die eindeutige CardSpec-Sammelnummer des Sets, etwa `MW-C33`.
Interne Studio-IDs bleiben in der Manifestbindung und werden nicht gedruckt.
Eine fehlende oder mehrdeutige Sammelnummer bricht den normalen Satz ab.
Die Studiofassung bindet die Herkunft der eigenen Illustration. Spätere redaktionelle Korrekturen im normalen
Kartentext werden dadurch ebenfalls gedruckt. Jede normale Bildfassung
enthält den SHA-256 ihrer CardSpec-Quelle; der Publisher prüft ihn vor der
Übernahme erneut. Studioentwurfsproben drucken weiterhin die Studiofassung.

`frameSHA256` bezeichnet das zuletzt veröffentlichte Renderer-Quellenbündel.
Auch die native Einzelkartenproduktion aktualisiert diesen Wert und erhält
dabei alle anderen Karteneinträge. Ein geänderter Bündelhash allein belegt
deshalb keine Änderung am Upgrade-Rahmen.

Aktions- und Creditsbeträge verwenden dieselben eigenen Symbole wie der
bestehende deutsche Kartenrenderer. Ihre gemeinsame Quelle ist
`scripts/lib/card-rule-symbols.mjs`. Die Rohtexte bleiben unverändert; die
Satzdaten erhalten das vollständige Originalwort jeder symbolischen Stelle.
Unbezifferte Phasenangaben bleiben Text, Null-Creditangaben behalten ihre Null.
Mehrere Aktionen erscheinen als mehrere Aktionssymbole. Ziffern und Umrandung
der Creditsymbole verwenden die jeweilige helle oder dunkle Textfarbe.

Die [verbindliche Credit-Layoutvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
setzt jeden Betrag vollständig und zentriert in seine Münze, auch bei `0`,
mehrstelligen Werten und variablen Kosten. Für
[Subroutinen](../../architecture/card-rules/card-rule-text-formatting-spec.md#ice-subroutines)
stehen die Symbole links in einer eigenen Spalte; Folgezeilen beginnen unter
dem zugehörigen Text.

Die Fettschreibung folgt den geprüften privaten Originalbildern von Data Wall
(`onr_v1_237`), Quandary (`onr_v1_261`), Hunter (`onr_v1_249`), Codecracker
(`onr_v1_014`), Jackhammer (`onr_v1_036`) und Minotaur (`onr_proteus_031`).
Codecracker und Minotaur heben „code gate“ beziehungsweise „wall“ hervor,
Jackhammer außerdem „stealth“; Hunter hebt „Trace“ vor seinem Tracewert hervor.
Normale Effektsätze, Rollennamen, Zahlen und Kartenselbstnamen bleiben regulär.
Analog werden die expliziten Untertypbegriffe in deutschen und englischen
Regeltexten fett gesetzt: Code Gate, Wall, Sentry, Stealth, Noisy, Icebreaker,
Virus, Killer, Worm, Fracter, Decoder, Detection und Connection sowie ihre
unterstützten Pluralformen. „Trace“ erhält diese Hervorhebung vor einem
numerischen Tracewert. Das ist reine Darstellung; Originalwortlaut und
Mechanik bleiben erhalten. Die Satzmessung berücksichtigt die fette Schrift
vor dem Umbruch, und der SVG-Satz verwendet dieselbe Gewichtung.

Die [gemeinsame Fettschriftregel](../../architecture/card-rules/card-rule-text-formatting-spec.md#keywords-und-typen)
hebt außerdem vollständige definierte Markernamen bei jeder Nennung hervor:
Belastungsmarker, Überlastungsmarker und Wiederaufbaumarker sowie ihre
festgelegten Sprachfassungen aus dem Produktglossar, einschließlich Plural-
und gebeugter Formen.
Zahlen und allgemeine Markerbezeichnungen bleiben regulär. Neue Mechanikmarker
werden bei ihrer Definition entsprechend zugeordnet. Lastregler verwendet die
Hervorhebung sowohl bei der Vergabe als auch bei der Reparatur seiner Belastung.
Agenden heben gezielt Node und Upgrade als Zieltypen hervor; Selbstbezüge auf
die Agenda bleiben regulär. Wiederaufbauplan verwendet die gekürzte DE-/EN-
Fassung in zwei Absätzen und passt mit 33,5 beziehungsweise 36 Pixeln in sein
normales Textfenster.

Operations verwenden den asymmetrischen Kupferrahmen aus
`scripts/lib/operation-card-frame.mjs`: hochgezogene Ecke, 50 Pixel breite
und 178 Pixel lange linke Metallzunge, größeres rechtes Technikmodul und
offene Unterkante. Die beige Textfläche reicht bis zum linken und unteren
Innenrand. Typzeile und Regeln beginnen im Standard bei y=669 und y=717;
der vollständige Text darf bis y=957 reichen. Alle 38 deutschen Operations
aus Originalset, Proteus und Classic passen mit mindestens 30 Pixeln in
dieses Standardprofil. Die sieben Wartungsfenster-Operations verwenden
denselben Rahmen in DE/EN. Für Systempflege wird das Bildfenster anhand
der gemessenen vollständigen Regeln verkürzt; Papierfläche, Querträger und
obere Metallteile folgen dem Inset, Kopfzeile und unteres rechtes Gehäuse
bleiben fest. Der Standard wird nur bei gemessenem Bedarf erweitert.

Agenda- und
Icebreakertexte nutzen den unteren Platz links neben ihrem runden Punkte-
beziehungsweise Stärkefeld. Der Umbruch folgt dessen Rundung mit Abstand;
Nodes und Upgrades sparen das Trashfeld aus. Diese Geometrie wird bereits
beim Messen der Zeilen berücksichtigt, nicht erst beim Zeichnen überdeckt.

Upgrades verwenden einen eigenen kühl silbernen Metallrahmen: gebürstete
Außenkante, abgestufter Querträger, seitliche Metallschienen und ein opakes
hellgraues Regelfeld. Titelkante und Trashgehäuse gehören zur gleichen
Silberpalette; das grüne Rezkostenfeld bleibt der gemeinsame Corp-Hinweis.
Das normale Bildfenster ist 676 × 528 Pixel groß; der Querträger folgt seiner
unteren Kante. Der Regeltext beginnt im Standardprofil bei y=720. Der auf
300 Zeichen (DE) und 283 Zeichen (EN) gekürzte Drucktext von Lastregler /
Load Regulator mit „Reparatur:“ / „Repair:“ passt darin vollständig mit 28 Pixeln.
Eine vergrößerte Textfläche ist dafür nicht mehr nötig. Die unveränderte
Illustration zeigt wieder Steueranlage, Energieverbindung und ICE-Verteidiger
im vollständigen Standardbildfenster.

Auch Programme beginnen im Standardbildfenster mit 676 × 528 Pixeln und dem
Regeltext bei y=694. Die Kurzfassung von Lichtbogenlampe / Arc Lamp folgt Argus:
fette Überschriften `Überlastung:` und `Wartung:` beziehungsweise `Overload:`
und `Maintenance:`, ausdrückliche Markerentfernung und ein kleiner kursiver
Klammerhinweis zur Abschaltung. Nur bei gemessenem Platzbedarf vergrößert der
Renderer wie bei Upgrades die Textfläche; der pauschale Programminset entfällt.
Dasselbe Messverfahren gilt für Nodes, Hardware, Ressourcen und Operations. Vollständige
Regeln und der kleinere Hinweis bleiben getrennt; längere Texte erhalten nur
den tatsächlich benötigten zusätzlichen Platz statt einer Unterschreitung der
Lesbarkeitsmarke. `Reparatur:` / `Repair:` für Belastungsabbau wird wie die
Überlastungs- und Wartungsüberschrift fett gesetzt.

Einzigartige Karten erhalten bei freiem Platz unten eine kleinere
Regelerinnerung in ihrer Bildsprache: „Einzigartig: Du darfst nur ein Exemplar
dieser Karte gleichzeitig installiert haben.“ beziehungsweise „Unique: You
may have only one copy of this card installed at a time.“ Maßgeblich ist
`characteristics.unique`, nicht die Typbeschriftung. Der Satz misst den
vollständigen Regeltext zuerst und fügt die Erinnerung nur mit Abstand zu
Text und Zahlenfeldern ein. Sie verkleinert oder verdrängt keinen Regeltext
und entfällt auf vollen Karten. Auch die Satzquelle
`scripts/lib/card-face-layout.mjs` gehört zum gemeinsamen Rahmenhash.

## Typen und Bildfenster

Außenformat für alle Typen: **63 × 88 mm**, Studienauflösung **756 × 1056 px**.
Koordinaten und Maße der folgenden Tabelle sind Pixel dieser Studienauflösung.
Das Regelfeld nennt linke Kante, erste Grundlinie, Breite und untere Grenze.

| Typvorlage | Karten | Bildfenster x/y · Breite × Höhe | Regelfeld x/y · Breite · Untergrenze | Gedruckte Zusatzfelder                      |
| ---------- | -----: | ------------------------------- | ------------------------------------ | ------------------------------------------- |
| Agenda     |      5 | 40/42 · 676 × 528               | 103/708 · 563 · 977, Rundung rechts  | Entwicklungsbedarf, Agendapunkte            |
| ICE Wall / Code Gate | 6 | 366/42 · 350 × 964          | 65/244 · 281 · 746                   | Rezkosten, Untertypen, Stärke               |
| ICE Sentry |      4 | 40/42 · 676 × 522               | 82/676 · 606 · 982, Rundung links   | Rezkosten, Untertypen, Stärke               |
| Node       |      6 | 40/42 · 676 × 528               | 96/694 · 580 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Upgrade    |      4 | 40/42 · 676 × 528               | 116/720 · 524 · 977, Trashgehäuse rechts | Rezkosten, Trashkosten                   |
| Operation  |      7 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |
| Programm   |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, MU, Untertypen         |
| Icebreaker |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Stärke |
| Hardware   |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten                         |
| Ressource  |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, Untertypen             |
| Prep       |      9 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |

Walls und Code Gates verwenden den geteilten Hochkantaufbau mit Regeln links
und Illustration rechts. Sentrys und andere Typen zeigen Bild oben und Regeln unten.
Die letzten Node-/Upgrade-Regelzeilen werden neben dem vorhandenen Trashfeld
schmaler gesetzt, damit Text und Zahlenfeld sich nicht überdecken.

## Motivzuschnitt

Die 66 ursprünglichen Studioillustrationen haben jeweils 1448 × 1086 px. Das
normale Bildfenster erhält beim mittigen Füllen etwa 96 % ihrer Breite. Das
Wall-/Code-Gate-Fenster erhielte nur **27,2 %**: Ein beliebiger mittiger Ausschnitt ist dort
keine tragfähige Bildentscheidung. Die obere Titelleiste überdeckt zudem einen
Teil des Bildfensters; wichtige Gesichter gehören unter diese Überdeckung.

| ICE-Slot                         | Gewählte Bildquelle                                   | Konkrete Motivprüfung im schmalen Fenster                                                                 |
| -------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| C06 Boreas                       | ursprüngliches Querbild                               | Wind und durchgehende Eiswand bleiben erkennbar.                                                          |
| C07 Sibyl                        | `type-variants/mw-c07-sibyl-portrait-v1.png`          | Gesicht, empfangende Hand sowie menschliche Zahlung mit Kapsel bleiben zusammen.                          |
| C08 Mungo / Mongoose             | `mw-c08-mongoose-v1.png`, breites Original              | Das breite Sentry-Fenster erhält das Tier mit Kopf, Pfoten und Schwanz.                                 |
| C09 Verbundwall / Composite Wall | ursprüngliches Querbild                               | Das wiederholte Verbundplattenmotiv verträgt den schmalen Ausschnitt.                                     |
| C10 Drehkreuz / Turnstile        | `type-variants/mw-c10-turnstile-portrait-v1.png`      | Hauptspindel, drei Dreharme und die Energielinie bleiben erkennbar.                                       |
| C11 Argus                        | `mw-c11-argus-v1.png`, breites Original                 | Hauptauge, verbundene Nebenaugen und Blickstrahl stehen im breiten Hallenmotiv.                           |
| C12 Iris                         | `type-variants/mw-c12-iris-portrait-v1.png`           | Vollständiger Irisring, Lamellenöffnung und unterer Antrieb passen hinein.                                |
| C13 Waran / Monitor Lizard       | `mw-c13-monitor-lizard-v1.png`, breites Original        | Das breite Sentry-Fenster zeigt das ursprüngliche Waranmotiv.                                           |
| C14 Schichtwall / Layered Wall   | ursprüngliches Querbild                               | Mehrere hintereinanderliegende Wand-/Energieschichten bleiben ablesbar.                                   |
| C15 Tausendfüßer / Millipede     | `mw-c15-millipede-v1.png`, breites Original             | Das breite Sentry-Fenster erhält das ursprüngliche Gliedertiermotiv.                                    |

Die drei Code Gates verwenden weiterhin die gezielten Hochkantvarianten.
Sentrys verwenden wieder die breiten Originalillustrationen. Die alternativen
eigenen Motive bleiben über das bestehende Bildmanifest im Studio auswählbar;
ihre Prompts liegen neben den Bildquellen.

Bei C19, C20 und R11 überdeckt die Titelleiste Teile der Köpfe. Die
Aktenhandlung beziehungsweise Hardware bleiben erkennbar; für die endgültige
Bildauswahl sollte die Kopfposition unterhalb der Leiste liegen. Diese
kleineren Satz-/Motivbefunde sind neben der offenen Textlesbarkeit zu beachten.

## Satzbefund

Der vollständige normale Satz umfasst **130 Sprachfassungen**. **91 Fassungen**
verwenden mehr als die früheren 31 Pixel, davon **79 die Maximalgröße 36 Pixel**.
**106 Fassungen** erreichen mindestens den Profilwert von **28 Pixeln**,
entsprechend etwa **6,6 pt** bei 63 × 88 mm. **24 Fassungen** benötigen weiterhin
einen kleineren Kompaktsatz. Alle 20 ICE-Sprachfassungen erreichen mindestens
28 Pixel. Kein Wort wird ausgelassen, keine Mechanik gekürzt und keine
abweichende Übersetzung als Ersatz benutzt.

| Slot | DE / EN in px | Weiterer Bedarf |
| --- | --- | --- |
| C04 | 24 / 27,5 | Regeltext redaktionell verkürzen |
| C18 | 24 / 25 | Regeltext redaktionell verkürzen |
| C19 | 24 / 24,5 | Regeltext redaktionell verkürzen |
| C20 | 22 / 24 | Regeltext redaktionell verkürzen |
| C29 | 23,5 / 25 | Regeltext redaktionell verkürzen |
| C32 | 22,5 / 23 | Regeltext redaktionell verkürzen |
| R13 | 21 / 23 | Regeltext redaktionell verkürzen |
| R15 | 21 / 22 | Regeltext redaktionell verkürzen |
| R16 | 24,5 / 27,5 | Regeltext redaktionell verkürzen |
| R20 | 26,5 / 26,5 | Regeltext redaktionell verkürzen |
| R21 | 20,5 / 21 | Regeltext redaktionell verkürzen |
| R29 | 25,5 / 26 | Regeltext redaktionell verkürzen |

Diese langen Texte bleiben eine redaktionelle Entwurfsaufgabe. Eine fachlich
gleiche kürzere DE-/EN-Regelfassung muss in der kanonischen Kartenquelle
entstehen; der Renderer entscheidet das nicht. Die folgenden Einzelkartenbindungen
dokumentieren ihre erste Erzeugung vor dieser Satzanpassung.

### Stellwerk / Switchyard als Region

Die aktuelle Illustration `mw-c23-switchyard-region-v3.png` zeigt einen festen
Schaltbezirk mit Schaltwarte und mehreren Datenbrücken. Sie ersetzt das
Geräteporträt. DE-/EN-Regeltext und Regionshinweis sind redaktionell gekürzt;
die Kosten stehen als „2 Credits“ beziehungsweise „2 credits“ im CardSpec.
Die normale Textbox bleibt fest: Bildfenster 676 × 528, Typgrundlinie y=659,
Regelgrundlinie y=720. Der Renderer vergrößert die Textfläche nicht automatisch.
Passt ein vollständiger Text nicht bei Mindestschrift, meldet er
`RULE_TEXT_EXCEEDS_FRAME`. Die aktuelle Bildbindung steht im normalen
`data/card-assets/maintenance-window/cards.images.json`.

### Upgrade-Rahmen und Kalibrierstation

Die vier normalen Upgrades Lastregler, Sicherheitszone, Stellwerk und
Kalibrierstation verwenden einen eigenen silbernen Geräte-Rahmen mit
angefasten Seitenmodulen, eingelassenen Schrauben, Schalterkassette,
Lüftungsschlitzen und Kontaktblock. Die privaten Originalfassungen von
Olivia Salazar und Red Herrings dienten nur als Formreferenz; sämtliche neuen
Rahmenformen sind eigene Vektoren.

Die Typzeile „Upgrade“ verwendet bei ausreichender Breite 44 Pixel und steht
über dem Fließtext. Credit-Symbole sind mattschwarz mit weißer zentrierter Zahl.
Kalibrierstations kurzer DE-/EN-Text aus dem aktuellen CardSpec wählt die Sorte
bei jedem Rez. Er passt bei 36 Pixeln in das normale Bild-/Textverhältnis;
das Bildfenster ist wieder 676 × 528 Pixel groß. Längere Upgrade-Texte werden
redaktionell gekürzt und erhalten keine automatisch größere Textbox.
Vollständiger Text und die bestehende Mindestschriftgröße bleiben verpflichtend.

Die acht normalen DE-/EN-Bilder sind im gemeinsamen
`data/card-assets/maintenance-window/cards.images.json` gebunden. Die
Illustrationsherkunft bleibt an die jeweiligen Studio-Revisionen gebunden;
spätere Regelkorrekturen stammen aus dem kanonischen CardSpec. Die Sichtprüfung
umfasst den kurzen Kalibrierstations-Text, die größere Typzeile, Seitenmodule,
Credit-Münzen und Trashfeld sowie beide langen Lastregler-Fassungen.
Die Untertypenentscheidung steht im normalen Setvertrag.

## Dunkle Runnerrahmen

Programme, Icebreaker, Hardware, Ressourcen und Preps verwenden seit dem
04.12.2026 die gewählten dunklen Rahmen aus `scripts/lib/runner-card-frame.mjs`.
Graphitmodule, dunkler Stahl mit Messing, olivfarbene Kabelzüge und
auberginefarbene Impulsrahmen unterscheiden die Typen durch Form und Material.
Icebreaker bleiben Teil der Programmfamilie und tragen das eigene geometrische
Stärkedial. Die normalen Kartenbilder und Studioansichten wählen dieselbe
Quelle; die frühere nachträgliche Gestaltungsstudie ist abgelöst.

Die 70 vorhandenen DE-/EN-Bilder der 35 Runnerkarten verwenden vollständige
aktuelle CardSpec-Texte mit mindestens 28 Pixeln. Sieben längere Karten behalten
ihre bestehenden größeren Textfelder als feste Sprachprofile in
`normalCardGeometry`; neue Karten verwenden das Standardfenster. Die feste
Profilwahl erweitert Textfelder nicht automatisch. Preps verwenden einen
Zeilenabstand von 1,2. Schriftfarben,
Titel-/Kostenfassungen und Stärkefeld gehören zur jeweiligen Materialpalette.
Die Typ-Trennlinie bleibt oberhalb der ersten Regelzeile; das gemeinsame
Kreisaussparungsprofil hält den Regeltext vom Stärkefeld frei. Die
[Runner-Bildübersicht](../runner-frames/README.md) zeigt den vollständigen Bestand.

## Erzeugung und Studioanzeige

Im Checkout mit installiertem Workspace, installierten Studio-Abhängigkeiten
und vorhandenem Chromium:

```powershell
node tools/set-design-studio/scripts/render-type-card-previews.mjs
```

Der Renderer liest ausschließlich die normale Studio-Sitzung und den aktuellen
Setstand über `http://127.0.0.1:4891`. Er startet keine Agenten und verändert
keine Studioartefakte. `--studio-url` ändert die Adresse; `--snapshot` liest
stattdessen einen ausdrücklich gewählten JSON-Snapshot.

Die Rahmenquelle wird standardmäßig aus `snapshot.sourceRepository` gelesen.
`--frames-source` erlaubt denselben vorhandenen Rahmen aus einem anderen
Checkout. `--art-directory` und `--output` bestimmen Bildquellen und Ausgabe.
`--measure-only` erzeugt nur den Satzplan.

Ausgaben bleiben als abgeleitete Laufzeitdaten unter
`data/local/set-design-studio/card-previews/`: 120 PNGs und `manifest.json` mit
Kartenfassung, Sprache, Bildhash, tatsächlicher Satzgröße, verwendeter eigener
Bildquelle und Rahmenhash. Im Studio-Codecheckout rendern oder `--output` auf
dessen Probenverzeichnis setzen. Es gibt keine zweite Kartenregistry.

Der normale Kartendialog lädt diese Daten über `/api/card-previews` und bietet
beide Sprachfassungen in Originalauflösung an. Aktuelle und abweichende
Entwurfsfassungen werden ausdrücklich unterschieden. Live-Refresh und
„Oberfläche neu laden“ lesen das Manifest neu, auch wenn die Studio-Datenbank
unverändert bleibt. Fehlende Proben zeigen den Zustand „noch nicht gerendert“;
kaputte vorhandene Quellen zeigen die konkrete Diagnose.

## Vorrangrelais: Geräteporträt im Node-Rahmen

Die Bildquelle darf eine explizite `framePlacement` mit oberem Abstand
`topInset` und vertikalem SVG-Bildanker `fit` führen. Der Renderer setzt diese
Platzierung innerhalb des bestehenden Bildfensters um und hält sie im
Bildnachweis fest. Rahmen, Titel, Kosten und Regeltext bewegen sich dadurch
nicht. Ohne diese Einstellung gilt der normale mittige Bildausschnitt.

Vorrangrelais verwendet seit der Nutzerfreigabe vom 01.12.2026 das große
Geräteporträt `mw-c18-priority-relay-v2.png`. `topInset: 76` und
`fit: xMidYMin slice` setzen das Bild bei y=118 unter die Titelzeile. Der
charakteristische Kupferbügel bleibt vollständig sichtbar; der untere Sockel
darf angeschnitten sein. Beide normalen Sprachfassungen wurden mit dem
vollständigen aktuellen CardSpec-Text gerendert und visuell geprüft.
Die am 03.12.2026 freigegebene kurze Variante 2 setzt beide normalen
Sprachfassungen mit festen 23,5 Pixeln Hauptschrift und 17,86 Pixeln für den
gedruckten Hinweis. Das Standardbildfenster bleibt 676 × 528 Pixel groß,
die Regeln beginnen bei y=694. Wartung und Überlastungshinweis bleiben
vollständig. `scripts/lib/priority-relay-card-layout.test.mjs` prüft die
aktuellen DE-/EN-Texte und einen sichtbaren Fehler bei künftigem Überlauf.

## Node-Rahmen: Platinenmodul

Der vom Nutzer am 02.12.2026 gewählte gemeinsame Rahmen setzt alle sechs
Nodes in Deutsch und Englisch als dunkelgrüne Platinenmodule mit
asymmetrischen Busleisten und kantigen Anschlüssen. Die zwölf normalen
Kartenbilder stammen aus den aktuellen CardSpecs und den vorhandenen
eigenen Illustrationen. Vollständige Regeln und Hinweise bleiben erhalten;
neue Fassungen müssen in die feste Standardtextbox passen.
Vorrangrelais behält mit seiner freigegebenen kleineren Schrift das normale
Bildfenster; alle übrigen Nodes behalten die Lesbarkeitsmarke von 28 Pixeln.
Papierfläche, Querträger und Anschlussmodule folgen derselben Geometrie.

Die gemeinsame Quelle `scripts/lib/node-card-frame.mjs` ist Teil des
Renderquellenhashs. Node-Hintergrund, Blueprint und Typvorschau verwenden
dieselbe Quelle. Die Sichtprüfung umfasst alle zwölf Bilder einschließlich
der langen Vorrangrelais-Fassungen; die gezielten Layout-, Bildplatzierungs-
und Rahmenprüfungen bestehen.

Aktentresor / Records Vault verwendet mit den knappen DE-/EN-Regeltexten
wieder das Standardprofil des Node-Rahmens: 528 Pixel Bildhöhe und
Regelbeginn bei y=694. Die vollständigen Regeln mit „bis zu 2“ / „up to 2“
passen in beiden Sprachen mit mindestens 28 Pixeln; Wartung und
Überlastungshinweis bleiben vollständig.
`scripts/lib/records-vault-card-layout.test.mjs` prüft dafür die
aktuellen CardSpec-Texte mit der gemeinsamen Schriftmessung.

## Geräteporträts und Figurenvariation

Der Nutzerauftrag vom 02.12.2026 überarbeitet sechs gegenständliche Motive.
Phantomsender, Pufferkern, Aktentresor, Reservestation und Stellwerk besitzen
neue eigene Geräteporträts ohne Personen. Antennenring, Wabengitter mit
Pufferzellen, diagonale Tresorverriegelung, Kartuschenkarussell und
Kreuzschlitten unterscheiden die Gegenstände auch in kleiner Darstellung.
Die Lichtbogenlampe verwendet die bestehende Originalillustration weiter;
der Lampenkörper liegt nun sichtbar unterhalb der Titelzeile.

Alle sechs Bildquellen führen `topInset: 76` und `fit: xMidYMin slice`.
Die fünf neuen 1536 × 1024-Pixel-Illustrationen passen damit fast vollständig
in das normale sichtbare Bildfenster. Der reguläre Renderer prüft den
festen Regelraum gegen den aktuellen DE-/EN-CardSpec-Text; beide vollständigen
Sprachfassungen wurden gesichtet. Die Figurenvariation folgt den
[globalen Bildvorgaben](../../set-design/knowledge/set-design-defaults.md#namen-und-gestaltung)
und dem [Setbrief](../../set-design/sets/maintenance-window/brief.md#namen-und-bildsprache).

Die angenommenen Varianten `mw-r16-phantom-transmitter-v4.png` und
`mw-r11-buffer-core-v3.png` behalten Geräteform und `framePlacement` bei.
Etwas mehr Umgebung und die jeweils eigene Farbpalette ergänzen die
stärker bildfüllenden übrigen Geräteporträts. Die Motivgröße bleibt eine
Gestaltungsentscheidung der jeweiligen Karte. Beide Varianten wurden mit
vollständigem deutschem und englischem Text im bestehenden Rahmen geprüft.

Bei erweitertem Regelraum folgen Papierfläche, Trennleiste und obere
Schrauben derselben gemessenen Rahmengeometrie wie Bild und Text. Das gilt
auch für Hardware, Nodes, Programme und Ressourcen; die Trennleiste darf
keine gedruckte Typ- oder Regelzeile überdecken.
