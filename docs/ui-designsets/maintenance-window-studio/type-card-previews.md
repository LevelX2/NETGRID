# Wartungsfenster: vollständige Kartenproben

Layoutprüfungen, Schriftmesswerte und Zuschnittabnahmen werden in dieser
Layoutquelle dokumentiert. Die Illustrationsmanifeste unter `art/` binden
die Bilddatei, ihren Prompt und die Kartenrevision aus der Illustrationsstufe;
sie bleiben während der Layoutstufe unverändert. Auch ein reiner Prüfvermerk
gehört deshalb hierher und wird nicht in das `brief`-Feld eines Bildes geschrieben.

Die Kartenproben verwenden die zehn vorhandenen eigenen Typvorlagen aus
`docs/ui-designsets/maintenance-window/frames.mjs`. Das Außenformat bleibt
einheitlich; Rahmen und Textfelder werden pro Typ geführt.
Agenden besitzen eine breite kobaltblaue, gemusterte Textplatte mit einem
opaken hellen Innenfenster und durchgehenden blauen Seiten. Derselbe Rahmen
setzt auch alle 33 deutschen Originalset-Agenden.
Das gemeinsame Trashfeld verwendet ein gezeichnetes Abfalleimer-Symbol mit
der Zahl im Behälter anstelle des früheren beschrifteten Rechtecks.

Mauern und Code-Tore verwenden links einen mittelblauen, fein gerasterten Hintergrund. Die
Typzeile steht in Times New Roman, der Regeltext in Arial Narrow mit engerem
Zeilen- und Absatzabstand. „Ice-Mauer“ und „Ice-Code-Tor“ verwenden einen
einfachen Bindestrich ohne angrenzende Leerzeichen und leicht negative Laufweite.
Der untere Bereich ist dunkelblau: Mauern tragen übereinanderliegende
Metallplatten, Code-Tore senkrechte Binärspuren und einen geometrischen
Netzport. Die Auswahl folgt dem strukturierten CardSpec-Untertyp, nicht dem
übersetzten Text. Dunkler Grund und Technikmuster blenden sich weich in den
blauen Hintergrund ein. Wächter zeigen die breite eigene Illustration oben
und den vollständigen Regeltext darunter.
Subroutinenanfänge erhalten einen eigenen gebogenen
Pfeil; aufeinanderfolgende Subroutinen stehen ohne zusätzliche Leerzeile.
Einzelne Zeilenwechsel und Auswahlpunkte bleiben beim Satz erhalten.
Die zentrierte Stärkeziffer unten links ist um 90° im Uhrzeigersinn gedreht.

Alle Kartentypen verwenden in beiden Sprachen durchgängig mattschwarze
Credit-Münzen mit weißen, zentrierten Beträgen im Regeltext, einschließlich
Programmen, ICE-Brechern, Zahlungen und Gewinnen. Die gemeinsame Symbolquelle
enthält keine goldene Credit-Variante.
Alle 17 ICE-Karten werden in beiden Sprachen über diese normalen Typrahmen
veröffentlicht. Oben rechts steht die helle Rezkostenzahl
direkt im grünen Kostenfeld. Mauer, Code-Tor und Wächter teilen sich dieselbe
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

Vollständige Titel werden im unveränderten Titelfeld bis zur jeweiligen
Mindestschriftgröße gesetzt. Bei knapp zu großer Breite darf der gemeinsame
Satz Zeichen und Abstände um höchstens zehn Prozent horizontal verdichten.
Schriftgröße und Feldgeometrie bleiben erhalten; größere Überläufe brechen
sichtbar ab. Der englische Originaltitel von Omnitech „Spinal Tap“ verwendet
diesen Satz mit 38 Pixeln. Die Layoutregression prüft vollständigen Namen,
tatsächliche SVG-Breite und die feste Verdichtungsgrenze.

Die normale Druckfassung von Helix R-4 / Helix R-4 (671) verwendet
die am 03.12.2026 freigegebene Ausnahme: feste 23,5 Pixel und das normale
Bildfenster. `normalCardGeometry` führt diese Vorgabe unabhängig von den
Studioentwürfen. Überlauf scheitert sichtbar; Schrift und Bildfenster werden
bei dieser festen Vorgabe nicht automatisch verändert.

Der normale Bestand umfasst 120 Karten mit je einer deutschen und englischen
Vollkarte sowie der französischen Argus-Fassung. Titel, Regeltext, Werte,
Untertypen, MU und Einzigartigkeit kommen aus den aktuellen CardSpecs. Die
Satzmessung prüft alle 241 Fassungen einschließlich Fettdruck und Hinweisen.

Beim Motivwechsel lohnt sich der Vergleich mit verdeckten Titeln. In
Wartungsfenster stehen etwa die Fotomontage von *Der Vorstand sagt Ja*,
die geflochtenen 3D-Körper von *Flechtwerk* und das grüne Überwachungsbild
von *Du warst nie hier* neben der Comiczeichnung von *Falsch zugestellt*.
Bei der Auswahl auch auf wiederkehrende Gesten und Blickwinkel achten.

Ein Stimmungstext kann die Pointe des Bildes ergänzen. Bei *Bitte ausweisen*
bleibt der Fingerabdruck zurück, bei *Bezahlter Stresstest* hat der zweite
Ausschlag der Messkurve eine persönliche Folge. Für solche Ergänzungen
`text.flavorText` und `text.localizations.de.flavorText` gemeinsam setzen.
Die Satzpläne vor und nach der Ergänzung in beiden Sprachen vergleichen.
Regelschrift, Zeilenumbrüche und Erinnerungstexte behalten ihren Platz.
Fehlt der Raum in einer Sprache, bleibt die Karte ohne zusätzlichen Text.

Mit `--normal-card-images` erzeugt derselbe Renderer vollständige normale
Kartenbilder ohne Entwurfsfußzeile. Der Publisher
`studio/app/scripts/publish-normal-card-images.mjs` übernimmt
diese Fassungen unter ihren normalen Printing-IDs. Die Oberfläche wählt die
Bildsprache und skaliert die fertige WebP-Vollkarte. Einzelne Satz- und
Motiveinstellungen lassen sich vor erneutem Rendern korrigieren.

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
Die Regeltexte heben benannte Untertypen und Kartentypen einschließlich ihrer
unterstützten Beugungsformen hervor. Dazu zählen auf Deutsch ICE-Brecher,
Mauer, Code-Tor, Wächter, Datenknoten und Vorbereitung sowie die vorhandenen
gemeinsamen Begriffe. „Aufspüren“ und „Trace“ sind vor einem numerischen Wert
fett. Die Satzmessung berücksichtigt die Hervorhebung vor dem Umbruch, und
der SVG-Satz verwendet dieselbe Gewichtung.

Die [gemeinsame Fettschriftregel](../../architecture/card-rules/card-rule-text-formatting-spec.md#keywords-und-typen)
hebt außerdem vollständige definierte Markernamen bei jeder Nennung hervor:
Verschleißmarker, Überlastungsmarker, Wiederaufbaumarker und Chaos-Virusmarker sowie ihre
festgelegten Sprachfassungen aus dem Produktglossar, einschließlich Plural-
und gebeugter Formen.
Zahlen und allgemeine Markerbezeichnungen bleiben regulär. Neue Mechanikmarker
werden bei ihrer Definition entsprechend zugeordnet. Lastregler verwendet die
Hervorhebung sowohl bei der Vergabe als auch bei der Reparatur seines Verschleißes.
Agenden heben gezielt Node und Upgrade als Zieltypen hervor; Selbstbezüge auf
die Agenda bleiben regulär. Aus den Resten verwendet die gekürzte DE-/EN-
Fassung in zwei Absätzen und passt mit 33,5 beziehungsweise 36 Pixeln in sein
normales Textfenster.

Operations verwenden den asymmetrischen Kupferrahmen aus
`scripts/lib/operation-card-frame.mjs`: hochgezogene Ecke, 50 Pixel breite
und 178 Pixel lange linke Metallzunge, größeres rechtes Technikmodul und
offene Unterkante. Die beige Textfläche reicht bis zum linken und unteren
Innenrand. Typzeile und Regeln beginnen im Standard bei y=669 und y=717;
der vollständige Text darf bis y=957 reichen. Alle 38 deutschen Operations
aus Originalset, Proteus und Classic passen mit mindestens 30 Pixeln in
dieses Standardprofil. Die 13 Wartungsfenster-Operations verwenden
denselben Rahmen in DE/EN. Einmal durchwischen verwendet nach der Regeltextkürzung wie die übrigen
Operations das Standardfenster; beide Sprachen erreichen 28,5 Pixel.

Agenda-, Programm- und
Icebreakertexte nutzen den unteren Platz links neben ihrem runden Punkte-,
Technik- beziehungsweise Stärkefeld. Der Umbruch folgt dessen Rundung mit Abstand;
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

Hinterausgang / Back Exit (700, MW-C40) verwendet nach der Textkürzung
wieder das Standardbildfenster 676 × 528 Pixel und die Regelgrundlinie y=720.
Die deutsche Fassung erreicht 32,5 Pixel, die englische 34 Pixel.

Programme beginnen im Standardbildfenster mit 676 × 528 Pixeln und dem
Regeltext bei y=694. Überlastung, Wartung und Reparatur verwenden die
gemeinsamen fetten Überschriften. Die Wartungskurzform und der kleinere
kursive Abschaltungshinweis folgen dem [Mechanikvertrag](../../architecture/card-rules/maintenance-state.md).
Programme, Nodes, Hardware, Ressourcen und Operations erhalten keine größeren
Textflächen; zu lange Regeln gehen zurück in die Redaktion.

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
| Agenda     |      9 | 40/42 · 676 × 528               | 103/708 · 563 · 977, Rundung rechts  | Entwicklungsbedarf, Agendapunkte            |
| ICE Wall / Code Gate |     11 | 366/42 · 350 × 964          | 65/244 · 281 · 746                   | Rezkosten, Untertypen, Stärke               |
| ICE Sentry |      6 | 40/42 · 676 × 522               | 82/676 · 606 · 982, Rundung links   | Rezkosten, Untertypen, Stärke               |
| Node       |     12 | 40/42 · 676 × 528               | 96/694 · 580 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Upgrade    |      8 | 40/42 · 676 × 528               | 116/720 · 524 · 977, Trashgehäuse rechts | Rezkosten, Trashkosten                   |
| Operation  |     13 | 40/42 · 676 × 528               | 104/717 · 548 · 957                 | Ausspielkosten                              |
| Programm   |     10 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Technikfenster ohne Stärkewert |
| Icebreaker |     11 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Stärke |
| Hardware   |     11 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten                         |
| Ressource  |     11 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, Untertypen             |
| Prep       |     16 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |

Walls und Code Gates verwenden den geteilten Hochkantaufbau mit Regeln links
und Illustration rechts. Sentrys und andere Typen zeigen Bild oben und Regeln unten.
Die letzten Node-/Upgrade-Regelzeilen werden neben dem vorhandenen Trashfeld
schmaler gesetzt, damit Text und Zahlenfeld sich nicht überdecken.

## Motivzuschnitt

107 Querbilder mit 1672 × 941 Pixeln füllen die regulären Fenster.
Bei 676 × 528 Pixeln sind rund 72 Prozent der Breite sichtbar, bei
Wächtern mit 676 × 522 Pixeln rund 73 Prozent. Titel und Kosten verdecken
einen Teil der oberen Bildfläche. Die sieben Mauern und fünf Code-Tore
verwenden eigene Hochformate von 724 × 2172 Pixeln. Das schmale Fenster
mit 350 × 964 Pixeln erhält die ganze Breite und rund 92 Prozent der Höhe.

Das [Illustrationsmanifest](art/manifest.json) bindet pro Karte genau eine
Bildquelle für alle Sprachen. Der Mittelschnitt hält bei Sibyl Gesicht und
Hand übereinander. Beim Generalschlüssel hält die Diagonale Griff und alle
drei Kontakte im Fenster. Die Titelleiste lässt bei „Der Vorstand sagt Ja“
die drei Gesichter und den Daumen frei. Die [Bildvorgaben](../../set-design/knowledge/set-design-defaults.md#titelzone-und-motivlesbarkeit)
beschreiben die Prüfung in kleiner Darstellung.

## Satzbefund

Das [Vollkartenmanifest](../../../data/card-assets/maintenance-window/cards.images.json)
führt 120 deutsche und 120 englische Karten sowie Argus auf Französisch.
Alle 241 Fassungen nutzen die Standardfenster und passen vollständig ins
jeweilige Profil. 239 erreichen nominal mindestens 28 Pixel. Helix R-4
behält in beiden Sprachen die freigegebenen 23,5 Pixel. Kern & Söhne
und Peilzentrale verwenden Arial Narrow. Rückholfaden verwendet Agency FB
mit einer Profiluntergrenze von 30,5 Pixeln für die verkleinerten Tokens.
Die Kartenprofile stehen in `normalCardGeometry` in [frames.mjs](../maintenance-window/frames.mjs).

## Dunkle Runnerrahmen

Programme, Icebreaker, Hardware, Ressourcen und Preps verwenden seit dem
04.12.2026 die gewählten dunklen Rahmen aus `scripts/lib/runner-card-frame.mjs`.
Graphitmodule, dunkler Stahl mit Messing, olivfarbene Kabelzüge und
auberginefarbene Impulsrahmen unterscheiden die Typen durch Form und Material.
Icebreaker bleiben Teil der Programmfamilie und tragen das eigene geometrische
Stärkedial. Die normalen Kartenbilder und Studioansichten wählen dieselbe
Quelle; die frühere nachträgliche Gestaltungsstudie ist abgelöst.

Die 120 DE-/EN-Bilder aller 60 Runnerkarten verwenden vollständige aktuelle
CardSpec-Texte mit mindestens 28 Pixeln und Standardfenster. Die größeren
Sprachprofile sind entfernt. Preps verwenden einen
Zeilenabstand von 1,2. Schriftfarben,
Titel-/Kostenfassungen und Stärkefeld gehören zur jeweiligen Materialpalette.
Die Typ-Trennlinie bleibt oberhalb der ersten Regelzeile; das gemeinsame
Kreisaussparungsprofil hält den Regeltext vom Stärkefeld frei. Die
[Runner-Bildübersicht](../runner-frames/README.md) zeigt alle 60 Runnerkarten. Die Satzprüfung für Belegschaftskasse folgt unten.

## Erzeugung und Studioanzeige

Im Checkout mit installiertem Workspace, installierten Studio-Abhängigkeiten
und vorhandenem Chromium:

```powershell
node --import tsx studio/app/scripts/render-type-card-previews.mjs
```

Der Renderer liest standardmäßig die normale Studio-Sitzung und den aktuellen
Setstand über `http://127.0.0.1:4891`. Er startet keine Agenten und verändert
keine Studioartefakte. `--studio-url` ändert die Adresse; `--snapshot` liest
stattdessen einen ausdrücklich gewählten JSON-Snapshot. Die Veröffentlichung
regulärer Vollkarten über `publish-normal-card-images.mjs --snapshot <Datei>`
verwendet denselben gebundenen Snapshot.

Der deutsche Wartungsfenster-Satz folgt der
[Begriffswahl des Sets](../../architecture/card-rules/card-rule-translation-glossary.md#deutsche-begriffswahl-für-wartungsfenster).

Die Rahmenquelle wird standardmäßig aus `snapshot.sourceRepository` gelesen.
`--frames-source` erlaubt denselben vorhandenen Rahmen aus einem anderen
Checkout. `--art-directory` und `--output` bestimmen Bildquellen und Ausgabe.
`--measure-only` erzeugt nur den Satzplan.

Ausgaben bleiben als abgeleitete Laufzeitdaten unter
`data/local/set-design-studio/card-previews/`: PNG-Dateien und `manifest.json` mit
Kartenfassung, Sprache, Bildhash, tatsächlicher Satzgröße, verwendeter eigener
Bildquelle und Rahmenhash. Im Studio-Codecheckout rendern oder `--output` auf
dessen Probenverzeichnis setzen. Es gibt keine zweite Kartenregistry.

Der normale Kartendialog lädt diese Daten über `/api/card-previews` und bietet
beide Sprachfassungen in Originalauflösung an. Aktuelle und abweichende
Entwurfsfassungen werden ausdrücklich unterschieden. Live-Refresh und
„Oberfläche neu laden“ lesen das Manifest neu, auch wenn die Studio-Datenbank
unverändert bleibt. Fehlende Proben zeigen den Zustand „noch nicht gerendert“;
kaputte vorhandene Quellen zeigen die konkrete Diagnose.

## Verschleißmarker in regulären Kartenbildern

Betroffene Karten drucken auf Deutsch **Verschleißmarker**
und auf Englisch **wear counter**, einschließlich ihrer gebeugten Formen
und der zugehörigen Reparaturtexte. Der gemeinsame Satz hebt den vollständigen
Markernamen fett hervor. Überlastungsmarker behalten ihre Bezeichnung und
Hervorhebung. Englisch verwendet für den Zustand **wear** beziehungsweise **worn ICE**.

## Node-Rahmen

Die zwölf Nodes verwenden das gemeinsame dunkelgrüne Platinenmodul mit
asymmetrischen Busleisten und kantigen Anschlüssen. Die Quelle
`scripts/lib/node-card-frame.mjs` gehört zum Rahmenhash. Das Standardfenster
bleibt auch beim Aktentresor mit 528 Pixeln Bildhöhe und Regelbeginn bei
y=694 erhalten. Die Regression `scripts/lib/records-vault-card-layout.test.mjs`
prüft die aktuellen CardSpec-Texte mit der gemeinsamen Schriftmessung.

## Belegschaftskasse / Workers' Fund (1222, MW-R60): Layoutprüfung vom 11.12.2026

Beide vollständigen normalen DE-/EN-Kartenbilder sind mit dem exakt gebundenen
Produktionsbefehl und dem gemeinsamen Ressourcenrahmen erzeugt und jeweils
mit `netgrid_production.view_image` betrachtet. PNGs und Ausgabemanifest liegen
unter `data/local/set-design-studio/produced-faces/a5eca303-00c0-4449-9b7b-04fba6a7744f/`.
Beide Dateien messen 756 × 1056 Pixel und binden die Kartenrevision
`6f2c6c233dfe77e46fe63b33cbdd12d265d9af097898872e9657fa67da68e57b`
sowie den CardSpec-Quellenhash
`73d6fbdf4fce42a9987bb4ba353b1894ddd1ccb7ad5f11ef0e13d8cf900d87b4`.

Vollständige Titel, Installation 1, Ressource / Resource ohne Untertypen,
Vorrat von 9 Credits aus der Bank bei Installation, Auszahlung von bis zu
3 Credits für 1 Aktion in den eigenen Creditvorrat und verpflichtender
Selbsttrash bei leerer Karte sind lesbar und unbeschnitten. Die schwarzen
Credit-Münzen enthalten 9 beziehungsweise 3; das Aktionssymbol steht vor
dem Doppelpunkt. Beide lokalisierten Setfußzeilen nennen MW-R60.
Der vollständige Satz stimmt in beiden Sprachen mit der freigegebenen
Kartenfassung und der aktuellen CardSpec überein.

Das Standardbildfenster bleibt bei 676 × 528 Pixeln, das Regelfeld bei
x=72, y=694, Breite 606 und Untergrenze y=977. Beide Fassungen verwenden
Titel mit 57 Pixeln, Typzeilen mit 33 Pixeln und nominal 36 Pixel Regelschrift.
Die kleinsten Satz-Tokens messen 33,12 Pixel, oberhalb der Mindestschrift
von 28 Pixeln. Je sechs Regelzeilen enden gemessen bei y=924,04.
Die größte Zeilenbreite beträgt 593,67 Pixel auf Deutsch und 605,36 Pixel
auf Englisch; beide passen in die feste Breite. Helle Schrift und dunkle
Textfläche bieten klaren Kontrast. Eine kartenspezifische Vorlagenänderung
oder Textkürzung ist nicht erforderlich.

Der mittige Standardzuschnitt erhält die volle Höhe und rund 72,06 Prozent
der Breite der Illustration von 1672 × 941 Pixeln vor der Titelüberdeckung.
Offene rote Kasse mit Deckel und Restvorrat, Auszahlungshand und offener
Stoffbeutel bleiben gemeinsam sichtbar. Werkstattarchitektur setzt sich
hinter der Titelzone fort. Beschnitten werden seitliche Umgebungsränder;
der generische Manifestwert `landscape_window_near_full_frame` beschreibt
keinen nahezu vollständigen Breitenerhalt. Die numerischen Zuschnittwerte
und die Sichtprüfung führen den Befund.

Der bereits bei den Runnerrahmen dokumentierte gemeinsame Kopfkostenbefund
gilt auch hier: Das bestehende Ressourcenfeld zeigt die helle Ziffer über
INSTALL ohne Credit-Münze, während die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme nennt. Die Karte verwendet
die gebundene gemeinsame Vorlage; ihre Creditbeträge im Regeltext erfüllen
die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satz,
Mindestschrift, horizontale und vertikale Satzgrenzen sowie Karten-,
CardSpec- und Illustrationsbindungen sind zusätzlich programmatisch geprüft.
PNG-SHA-256:

- DE: `e8063b163fb95518033abf1e522389fade2d824787891fa05af8fe7461da933c`
- EN: `95c03a2366c9b3b9d9563a5abf6910668af51629e80fd729109b02763610c459`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Die abschließende Zuschnitt- und
Layoutprüfung wird ausschließlich hier dokumentiert.

## Stichprobe / Spot Check (1223, MW-C60): Layoutprüfung vom 11.12.2026

Beide vollständigen normalen DE-/EN-Kartenbilder sind mit dem exakt gebundenen
Produktionsbefehl erzeugt und jeweils mit `netgrid_production.view_image`
betrachtet. PNGs und Ausgabemanifest liegen unter
`data/local/set-design-studio/produced-faces/3b2c65f7-9082-4f89-a4db-4ef6a1130734/`.
Beide Dateien messen 756 × 1056 Pixel und binden die Kartenrevision
`7781d13e97fe4938188c01872404eccd436c891b57e4cdef266741ed2629ce04`
sowie den CardSpec-Quellenhash
`a621f108ef706850dc8a31f8942deb50a0571b7830d8eecf1278b90fb7872275`.

Der erste gebundene Renderlauf scheiterte mit
`Missing explicit subtype label: random`. Der gemeinsame Renderer führt
diesen vorhandenen Untertyp jetzt ausdrücklich als „Zufall“ auf Deutsch und
„Random“ auf Englisch, entsprechend dem Produktglossar. Die vollständigen
Typzeilen „Ice-Wall / Zufall“ und „Ice-Wall / Random“ passen mit 34 Pixeln
ins Standardfeld. Unbekannte Untertypen scheitern weiterhin sichtbar.
Der unveränderte Produktionsbefehl erzeugt anschließend beide Sprachfassungen.

Vollständige Titel, Rez 3, gedrehte Stärke 3, freie Positionswahl bei normaler
HQ-Installation und beide getrennten Subroutinen sind lesbar und unbeschnitten.
Der W6-Ausgang 1–3 gewährt 2 Credits; bei 4–6 darf die Korp 1 Karte ziehen.
Das anschließende Run-Ende bleibt ein eigener Subroutinenblock. Die schwarze
Credit-Münze enthält die weiße 2; beide Subroutinenmarker stehen auf derselben
linken Achse, Folgezeilen unter ihrem Text. Die lokalisierten Setfußzeilen
nennen MW-C60. Der vollständige DE-/EN-Satz stimmt mit der aktuellen CardSpec
und der freigegebenen Wirkung überein.

Das Standardbildfenster des Wall-Rahmens bleibt bei x=366, y=42 und
350 × 964 Pixeln; das Regelfeld bei x=65, y=244, Breite 281 und Untergrenze
y=746. Titel erreichen in beiden Sprachen 57 Pixel. Der vollständige
deutsche Satz verwendet nominal 35 Pixel und 13 Zeilen bis y=734,4;
der englische nominal 36 Pixel und 12 Zeilen bis y=708,04.
Die kleinsten Satz-Tokens messen 32,2 beziehungsweise 33,12 Pixel und
überschreiten die Mindestschrift von 28 Pixeln. Alle Zeilen passen auch
horizontal in ihre feste Breite einschließlich des Subroutineneinzugs.
Eine kartenspezifische Änderung der Rahmengeometrie oder des Regeltexts
ist nicht erforderlich.

Der mittige Standardzuschnitt erhält die volle Höhe und rund 99,89 Prozent
der Breite der Illustration von 756 × 2080 Pixeln. Die Kontrollwand,
der beleuchtete Würfel im Prüfmodul, Münz- und Dokumentenausgabe sowie
der türkisfarbene Datenstrom bleiben gemeinsam erkennbar. Der Titel
überdeckt obere Wandumgebung; Hauptmotiv und Ausgaben liegen darunter.
Das schmale Hochformat passt zum Wall-Fenster. Der technische Manifestwert
`needs_visual_review` ist die automatische Einstufung des Renderers;
die abgeschlossene Sichtprüfung steht hier.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger kanonischer DE-/EN-Text,
zwei getrennte Subroutinen, Mindestschrift, horizontale und vertikale
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen sind
zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `fabd52329d9340241f3ddf0463559f1da258f475dfab4de7071da2ad7c7cf065`
- EN: `c2d355aeeb024b3063bffc5bf97eb176cb3032fd82c8ea2ff4f5ba8cc4689077`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Ihre damalige Angabe der ausstehenden
Layoutprüfung wird nicht redigiert.
