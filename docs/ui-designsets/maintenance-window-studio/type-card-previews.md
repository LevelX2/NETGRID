# Wartungsfenster: vollständige Kartenproben

Die Kartenproben verwenden die zehn vorhandenen eigenen Typvorlagen aus
`docs/ui-designsets/maintenance-window/frames.mjs`. Rahmen, Feldgeometrie und
Außenformat bleiben erhalten.
Agenden besitzen eine breite kobaltblaue, gemusterte Textplatte mit einem
opaken hellen Innenfenster und durchgehenden blauen Seiten. Derselbe Rahmen
setzt auch alle 33 deutschen Originalset-Agenden.
Das gemeinsame Trashfeld verwendet ein gezeichnetes Abfalleimer-Symbol mit
der Zahl im Behälter anstelle des früheren beschrifteten Rechtecks.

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

Aktions- und Creditsbeträge verwenden dieselben eigenen Symbole wie der
bestehende deutsche Kartenrenderer. Ihre gemeinsame Quelle ist
`scripts/lib/card-rule-symbols.mjs`. Die Rohtexte bleiben unverändert; die
Satzdaten erhalten das vollständige Originalwort jeder symbolischen Stelle.
Unbezifferte Phasenangaben bleiben Text, Null-Creditangaben behalten ihre Null.
Mehrere Aktionen erscheinen als mehrere Aktionssymbole. Ziffern und Umrandung
der Creditsymbole verwenden die jeweilige helle oder dunkle Textfarbe.

Operations besitzen eine durchgehende braun-orange Textmaske. Agenda- und
Icebreakertexte nutzen den unteren Platz links neben ihrem runden Punkte-
beziehungsweise Stärkefeld. Der Umbruch folgt dessen Rundung mit Abstand;
Nodes und Upgrades sparen das Trashfeld aus. Diese Geometrie wird bereits
beim Messen der Zeilen berücksichtigt, nicht erst beim Zeichnen überdeckt.

## Typen und Bildfenster

Außenformat für alle Typen: **63 × 88 mm**, Studienauflösung **756 × 1056 px**.
Koordinaten und Maße der folgenden Tabelle sind Pixel dieser Studienauflösung.
Das Regelfeld nennt linke Kante, erste Grundlinie, Breite und untere Grenze.

| Typvorlage | Karten | Bildfenster x/y · Breite × Höhe | Regelfeld x/y · Breite · Untergrenze | Gedruckte Zusatzfelder                      |
| ---------- | -----: | ------------------------------- | ------------------------------------ | ------------------------------------------- |
| Agenda     |      5 | 40/42 · 676 × 528               | 103/708 · 563 · 977, Rundung rechts  | Entwicklungsbedarf, Agendapunkte            |
| ICE        |     10 | 366/42 · 350 × 964              | 65/259 · 281 · 746                   | Rezkosten, Untertypen, Stärke               |
| Node       |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Upgrade    |      4 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Operation  |      7 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |
| Programm   |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, MU, Untertypen         |
| Icebreaker |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Stärke |
| Hardware   |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten                         |
| Ressource  |      6 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, Untertypen             |
| Prep       |      9 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |

ICE erhält den vorhandenen geteilten Hochkantaufbau mit Regeln links und
Illustration rechts. Alle anderen Typen behalten Bild oben und Regeln unten.
Die letzten Node-/Upgrade-Regelzeilen werden neben dem vorhandenen Trashfeld
schmaler gesetzt, damit Text und Zahlenfeld sich nicht überdecken.

## Motivzuschnitt

Die 66 ursprünglichen Studioillustrationen haben jeweils 1448 × 1086 px. Das
normale Bildfenster erhält beim mittigen Füllen etwa 96 % ihrer Breite. Das
ICE-Fenster erhielte nur **27,2 %**: Ein beliebiger mittiger Ausschnitt ist dort
keine tragfähige Bildentscheidung. Die obere Titelleiste überdeckt zudem einen
Teil des Bildfensters; wichtige Gesichter gehören unter diese Überdeckung.

| ICE-Slot                         | Gewählte Bildquelle                                   | Konkrete Motivprüfung im schmalen Fenster                                                                 |
| -------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| C06 Boreas                       | ursprüngliches Querbild                               | Wind und durchgehende Eiswand bleiben erkennbar.                                                          |
| C07 Sibyl                        | `type-variants/mw-c07-sibyl-portrait-v1.png`          | Gesicht, empfangende Hand sowie menschliche Zahlung mit Kapsel bleiben zusammen.                          |
| C08 Mungo / Mongoose             | `type-variants/mw-c08-mongoose-portrait-v1.png`       | Kopf, Auge, greifende Pfote, Creditwafer und gebogener Schwanz bleiben sichtbar.                          |
| C09 Verbundwall / Composite Wall | ursprüngliches Querbild                               | Das wiederholte Verbundplattenmotiv verträgt den schmalen Ausschnitt.                                     |
| C10 Drehkreuz / Turnstile        | `type-variants/mw-c10-turnstile-portrait-v1.png`      | Hauptspindel, drei Dreharme und die Energielinie bleiben erkennbar.                                       |
| C11 Argus                        | `type-variants/mw-c11-argus-portrait-v1.png`          | Hauptauge und mehrere verbundene Nebenaugen ersetzen den zuvor weitgehend leeren Hallenausschnitt.        |
| C12 Iris                         | `type-variants/mw-c12-iris-portrait-v1.png`           | Vollständiger Irisring, Lamellenöffnung und unterer Antrieb passen hinein.                                |
| C13 Waran / Monitor Lizard       | `type-variants/mw-c13-monitor-lizard-portrait-v1.png` | Kopf, Rückenpanzer, greifende Klauen und geschwungener Schwanz bleiben zusammen.                          |
| C14 Schichtwall / Layered Wall   | ursprüngliches Querbild                               | Mehrere hintereinanderliegende Wand-/Energieschichten bleiben ablesbar.                                   |
| C15 Tausendfüßer / Millipede     | `type-variants/mw-c15-millipede-portrait-v1.png`      | Kopf, nach innen gerichtete Antennen, viele Körpersegmente und berührter Datenanschluss bleiben zusammen. |

Die sieben gezielten Hochkantvarianten bearbeiten die vorhandenen eigenen
Motive. Sie erfinden keine Rahmen. Originale bleiben erhalten; die Prompts
liegen neben den Varianten. Das bestehende Bildmanifest wird um diese
Sammlung ergänzt, sodass rohe Illustration und vollständige Karte im selben
Kartendialog sichtbar sind. Eine passende Komposition ist noch keine
endgültige Bildauswahl.

Bei C19, C20 und R11 überdeckt die Titelleiste Teile der Köpfe. Die
Aktenhandlung beziehungsweise Hardware bleiben erkennbar; für die endgültige
Bildauswahl sollte die Kopfposition unterhalb der Leiste liegen. Diese
kleineren Satz-/Motivbefunde sind neben der offenen Textlesbarkeit zu beachten.

## Satzbefund

Das bisherige Regeltextminimum der Vorlagen beträgt **28 px**, entsprechend
etwa **6,6 pt** bei 63 × 88 mm. **83 der 120 Sprachfassungen** passen innerhalb
dieser bestehenden Größen. **37 Fassungen** benötigen einen kleineren
Kompaktsatz. Dessen tatsächliche Größe und offener Lesbarkeitsbefund erscheinen
am Bild im Studio. Kein Wort wird ausgelassen, keine Mechanik gekürzt und
keine abweichende Übersetzung als Ersatz benutzt.

| Slot | DE / EN in px        | Weiterer Bedarf                               |
| ---- | -------------------- | --------------------------------------------- |
| C04  | 24 / 27,5            | Regeltext redaktionell verkürzen              |
| C11  | 21 / 21,5            | Regeltext redaktionell verkürzen              |
| C12  | 26 / 27              | Satz und Text verdichten                      |
| C18  | 14 / 15              | Vorrangig überarbeiten: nur etwa 3,3 / 3,5 pt |
| C19  | 21 / 22              | Regeltext redaktionell verkürzen              |
| C20  | 20 / 22              | Regeltext redaktionell verkürzen              |
| C22  | 22 / 23              | Regeltext redaktionell verkürzen              |
| C23  | 19 / 20              | Regeltext redaktionell verkürzen              |
| C24  | 27,5 / mindestens 28 | Deutschen Satz prüfen                         |
| C29  | 26 / 27              | Satz und Text verdichten                      |
| R04  | 17 / 18              | Vorrangig überarbeiten: etwa 4,0 / 4,3 pt     |
| R05  | 27 / 27              | Satz und Text verdichten                      |
| R08  | 22,5 / 23            | Regeltext redaktionell verkürzen              |
| R13  | 20 / 20,5            | Regeltext redaktionell verkürzen              |
| R15  | 21 / 21              | Regeltext redaktionell verkürzen              |
| R16  | 24 / 24,5            | Regeltext redaktionell verkürzen              |
| R20  | 17 / 18,5            | Vorrangig überarbeiten: etwa 4,0 / 4,4 pt     |
| R21  | 19 / 20,5            | Regeltext redaktionell verkürzen              |
| R29  | 25,5 / 26            | Satz und Text verdichten                      |

Diese langen Texte sind eine konkrete offene Entwurfsaufgabe. Die Proben
machen sie sichtbar. Eine fachlich gleiche kürzere DE-/EN-Regelfassung muss
im kanonischen Kartenentwurf entstehen; der Renderer entscheidet das nicht.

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

Im Checkout mit installiertem Workspace und vorhandenem Chromium:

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
vollständigen aktuellen CardSpec-Text gerendert und visuell geprüft. Der
bestehende kompakte Textsatz bleibt bei 24 Pixeln (DE) und 25 Pixeln (EN).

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
in das normale sichtbare Bildfenster. Der reguläre Renderer bestimmt den
nötigen Regelraum aus dem aktuellen DE-/EN-CardSpec-Text; beide vollständigen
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
