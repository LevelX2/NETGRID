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
den registrierten aktuellen CardSpecs. Die Studiofassung bindet die Herkunft
der eigenen Illustration. Spätere redaktionelle Korrekturen im normalen
Kartentext werden dadurch ebenfalls gedruckt. Jede normale Bildfassung
enthält den SHA-256 ihrer CardSpec-Quelle; der Publisher prüft ihn vor der
Übernahme erneut. Studioentwurfsproben drucken weiterhin die Studiofassung.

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

Operations besitzen eine durchgehende braun-orange Textmaske. Agenda- und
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
286 Zeichen (DE) und 272 Zeichen (EN) gekürzte Drucktext von Lastregler /
Load Regulator passt darin vollständig mit 28 beziehungsweise 29 Pixeln.
Eine vergrößerte Textfläche ist dafür nicht mehr nötig. Die unveränderte
Illustration zeigt wieder Steueranlage, Energieverbindung und ICE-Verteidiger
im vollständigen Standardbildfenster.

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
| Node       |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Upgrade    |      4 | 40/42 · 676 × 348               | 76/514 · 600 · 977, Trashgehäuse rechts | Rezkosten, Trashkosten                   |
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

### Stellwerk / Switchyard: aktueller Einzelkartenlauf

Am 01.12.2026 wurden beide normalen Kartenbilder für die freigegebene
Artefaktrevision `0818fa8aaf05b4cb54b779ce6a2f73620752d0f7b226fc09f7131b1d52144967`
mit dem gebundenen Snapshot und Renderer erzeugt. Die PNGs liegen unter
`data/local/set-design-studio/produced-faces/` als
`mw-c23-de-0818fa8aaf05.png` und `mw-c23-en-0818fa8aaf05.png`; das zugehörige
`manifest.json` bindet beide an dieselbe Revision und die vorhandene Illustration.

Beide Fassungen haben 756 × 1056 Pixel und vollständigen Regeltext bei
Satzgröße 31 Pixeln; die kleinsten Text- und Symbolsegmente haben 28,52 Pixel.
Die Sichtprüfung beider fertiger PNGs bestätigt Titel, Rez 2, Verschiebekosten
2 Credits und Trash 3 ohne Textverlust oder Überdeckung. Der mittige Zuschnitt
erhält die Schaltanlage und den verlegten Verteidiger. Der bestehende
Upgrade-Rahmen genügt ohne weitere Anpassung. Der frühere C23-Kompaktsatzbefund
ist damit für diese Revision erledigt; die obige Gesamtzählung beschreibt den
früheren vollständigen Probenlauf und wurde hier nicht neu erhoben.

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
das Bildfenster ist wieder 676 × 528 Pixel groß. Längere Upgrade-Texte erhalten
nur den durch tatsächliche Satzmessung erforderlichen zusätzlichen Platz.
Vollständiger Text und die bestehende Mindestschriftgröße bleiben verpflichtend.

Die acht normalen DE-/EN-Bilder sind im gemeinsamen
`data/card-assets/maintenance-window/cards.images.json` gebunden. Die
Illustrationsherkunft bleibt an die jeweiligen Studio-Revisionen gebunden;
spätere Regelkorrekturen stammen aus dem kanonischen CardSpec. Die Sichtprüfung
umfasst den kurzen Kalibrierstations-Text, die größere Typzeile, Seitenmodule,
Credit-Münzen und Trashfeld sowie beide langen Lastregler-Fassungen.
Die Untertypenentscheidung steht im normalen Setvertrag.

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
