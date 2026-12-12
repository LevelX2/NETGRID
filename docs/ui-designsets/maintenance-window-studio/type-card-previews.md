# Wartungsfenster: vollständige Kartenproben

## Revisor / Auditor (1250, MW-C73): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`65cee7f06969aaee6b837073ded69ecb95e1f6f14c457c6172815df7c4c22d78`
und die unveränderte CardSpec mit SHA-256
`71191aea9760216ee7c7df3cba58eebcb11466537f907c452538f96513bfa35b`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-65cee7f06969.png` beziehungsweise `-en-65cee7f06969.png`;
beide PNGs messen 756 × 1056 Pixel.

Der erste Standardsatz passt mit 29 Pixeln auf Deutsch und 28 Pixeln
auf Englisch, verkleinert jedoch die Subroutinenmarker auf 26,68
beziehungsweise 25,76 Pixel. Ausschließlich `normalCardGeometry(1250)`
setzt deshalb `rules.symbolScale: 1`; eine falsche Rahmenfamilie oder
ICE-Sorte scheitert ausdrücklich. Arial Narrow, Zeilenhöhe 1,15,
Sentry-Standardbildfenster 676 × 522 Pixel bei x=40/y=42, Regelursprung
x=90/y=676, Regelbreite 598 Pixel und Textuntergrenze y=982 bleiben
einschließlich der linken Stärkefeld-Aussparung erhalten. Deutsch umfasst
zehn Zeilen mit 29 Pixeln, Englisch neun Zeilen mit 28 Pixeln.
Beide Subroutinenmarker verwenden nun dieselben Größen und erreichen
die Mindestgröße von 28 Pixeln. Textzeichen erben die nominale
Regelschrift; ihr rechnerisches Token-`size` ist kein eigenes
SVG-Schriftattribut. Die Textunterkanten liegen bei y=977,11
beziehungsweise y=933,32; sämtliche Zeilen passen horizontal.
Beide vollständigen Titel verwenden 57 Pixel, die Typzeilen
„Ice-Wächter“ und „Ice-Sentry“ jeweils 34 Pixel.
Andere Kartenprofile, Regelinhalt und Werte bleiben unverändert.

Rez 3, feste Stärke 4, freie Positionswahl ausschließlich bei normaler
HQ-Installation, freiwilliges Ziehen von 1 Karte, die vor Begegnungsbeginn
festgelegte letzte ICE-Passage desselben Runs und deren ausgeführte
Subroutine als Bedingung für das Run-Ende sind vollständig lesbar.
Auch der abschließende Satz über ungerezztes oder umgangenes ICE ist
vollständig enthalten. Beide Subroutinen besitzen links ausgerichtete
eigene Marker; Folgezeilen berücksichtigen den hängenden Einzug und das
Stärkefeld. Die Stärke 4 steht im gemeinsamen um 90° gedrehten Feld links
unten. Die lokalisierten Setfußzeilen nennen MW-C73. Die aus den Satz-Tokens
rekonstruierten Texte stimmen vollständig mit der gebundenen Freigabe und
der aktuellen CardSpec überein.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,88 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Vollständiger Kopf, erhobene Stopphand, gehaltenes
bernsteinfarbenes Prüfblatt und dessen Hand bleiben gemeinsam erkennbar.
Leitungen und die industrielle Netzarchitektur setzen die Szene natürlich
hinter der Titelzone fort; das Hauptmotiv liegt darunter. Äußere Seitenränder
werden beschnitten; der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, zwei getrennte
Subroutinen, Mindestgrößen, Satzgrenzen sowie Karten-, CardSpec- und
Illustrationsbindungen wurden zusätzlich programmatisch geprüft.
Alle acht gemeinsamen Satzregressionen in
`scripts/lib/card-face-layout.test.mjs` bestehen. PNG-SHA-256:

- DE: `94b6e35e55d507087049594e825a1460c15b64c1807500d2bec6f86764afe382`
- EN: `671fe92242ff4e73206888fca687818994642f73741fc7dd54cec850c3185dec`

Die Typentabelle dieser Quelle nennt nun die aktuellen Sentry-Regelmaße
x=90 und Breite 598 statt der veralteten Werte 82 und 606, entsprechend
der gemeinsamen Rahmenquelle und der Textformatierungsspezifikation.
Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Notsteg / Emergency Footbridge (1251, MW-C74): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`2ac1c08c75b10b98067d2a911a7d0c42937d5d4662d1b02ad64f16898cf72cc4`
und die unveränderte CardSpec mit SHA-256
`df8b790423967d86fda691848b4d5d1d8aedef3f2e18564131de00bd587cba85`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-2ac1c08c75b1.png` beziehungsweise `-en-2ac1c08c75b1.png`;
beide PNGs messen 756 × 1056 Pixel.

Der erste Standardsatz passt mit 29 Pixeln auf Deutsch und 30,5 Pixeln
auf Englisch, verkleinert jedoch die deutschen Credit- und
Subroutinensymbole auf 26,68 Pixel. Ausschließlich
`normalCardGeometry(1251)` setzt deshalb `rules.symbolScale: 1`;
eine falsche Rahmenfamilie oder ICE-Sorte scheitert ausdrücklich.
Arial Narrow, Zeilenhöhe 1,15, Code-Gate-Standardbildfenster 350 × 964 Pixel
bei x=366/y=42, Regelursprung x=65/y=244, Regelbreite 281 Pixel und
Textuntergrenze y=746 bleiben erhalten. Deutsch umfasst 16 Zeilen mit
29 Pixeln, Englisch 15 Zeilen mit 30,5 Pixeln. Die Symbole verwenden nun
dieselben Größen; Text und Symbole erfüllen die Mindestgröße von 28 Pixeln.
Die Textunterkanten liegen bei y=745,21 und y=737,37; sämtliche Zeilen
passen horizontal. Beide vollständigen Titel sind lesbar, mit 57 Pixeln
auf Deutsch und 56 Pixeln auf Englisch. Die gemeinsamen Typzeilen
„Ice-Code-Tor“ und „Ice-Code Gate“ verwenden jeweils 34 Pixel.
Andere Kartenprofile bleiben unverändert.

Rez 1, feste Stärke 4, freie Positionswahl ausschließlich bei normaler
HQ-Installation, der unmittelbar innere Nachbar, sofortiger Gewinn von
3 Credits und das gekoppelte Umgehen genau dieses ICE bei seiner nächsten
Annäherung im selben Run unter fortbestehendem Schutz desselben Forts
sind vollständig lesbar. Die einzige Subroutine besitzt einen eigenen
links ausgerichteten Marker; ihre Folgezeilen beginnen unter dem Text.
Die schwarze Credit-Münze zeigt die weiße 3 zentriert. Die Stärke 4 steht
im gemeinsamen um 90° gedrehten Feld links unten. Die lokalisierten
Setfußzeilen nennen MW-C74. Die aus den Satzzeilen rekonstruierten Texte
stimmen vollständig mit der gebundenen Freigabe überein; der Renderer
verwendet die aktuelle CardSpec. Regelinhalt und Werte bleiben unverändert.

Die unveränderte Hochkantillustration von 756 × 2079 Pixeln behält beim
mittigen Füllen rund 99,84 Prozent ihrer Breite und ihre volle Höhe vor
der Titelüberdeckung. Der orange provisorische Steg mit seinen Übergängen
führt erkennbar um genau die grün beleuchtete Kontrollstation herum.
Schachtarchitektur und Leitungen setzen die Szene hinter der Titelzone
natürlich fort; das Hauptmotiv bleibt darunter vollständig erkennbar.
Eine Änderung der Bildplatzierung ist nicht erforderlich. Der generische
Ausgabewert `needs_visual_review` bleibt im erzeugten Manifest bestehen;
die tatsächliche Sichtprüfung ist hier dokumentiert.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, eine einzelne
Subroutine, Mindestgrößen, Satzgrenzen sowie Karten-, CardSpec- und
Illustrationsbindungen wurden zusätzlich programmatisch geprüft.
Alle acht gemeinsamen Satzregressionen in
`scripts/lib/card-face-layout.test.mjs` bestehen. PNG-SHA-256:

- DE: `5039952112ce9a5e8d5f26562697a339bf01b04849a5c60ecb879692d2c32f0e`
- EN: `bbe64758deaac18021902b8203a35171ed64b4dc5388f39335ef43bb6effcaa7`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Vorschaltrelais / Prestage Relay (1249, MW-C72): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`b70adfaca46238bc0974cc2d800b81f730548366da483680115e95a95d740a7e`
und die unveränderte CardSpec mit SHA-256
`44ac10e44c6702c10be6cf5b961f0f15f945700d0a599d05b5d194b26286a1b7`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-b70adfaca462.png` beziehungsweise `-en-b70adfaca462.png`;
beide PNGs messen 756 × 1056 Pixel.

Der erste Standardsatz scheitert mit `RULE_TEXT_EXCEEDS_FRAME`: Deutsch
benötigt in Arial Narrow 25,5 statt mindestens 28 Pixeln. Ausschließlich
`normalCardGeometry(1249)` verwendet deshalb Agency FB mit Zeilenhöhe 1
und `rules.symbolScale: 1`; eine falsche Rahmenfamilie oder ICE-Sorte
scheitert ausdrücklich. Das Code-Gate-Standardbildfenster 350 × 964 Pixel
bei x=366/y=42, Regelursprung x=65/y=244, Regelbreite 281 Pixel und
Textuntergrenze y=746 bleiben erhalten. Deutsch umfasst 18 Zeilen mit
29 Pixeln, Englisch 17 Zeilen mit 29,5 Pixeln. Die Credit- und
Subroutinensymbole verwenden dieselben Größen und liegen ebenfalls über
der Mindestschrift von 28 Pixeln. Die Textunterkanten liegen bei y=737,96
und y=717,08; sämtliche Zeilen passen horizontal. Beide vollständigen
Titel verwenden 57 Pixel, die gemeinsamen Typzeilen „Ice-Code-Tor“ und
„Ice-Code Gate“ jeweils 34 Pixel. Andere Kartenprofile bleiben unverändert.

Rez 3, feste Stärke 3, freie Positionswahl ausschließlich bei normaler
HQ-Installation, Bindung des unmittelbar inneren Nachbarn, der nächste
Rez dieses bestimmten ICE bei seiner nächsten Annäherung im selben Run,
2 Credits Rabatt bis mindestens 0, ungerezzter Zustand, Schutz desselben
Forts und Ablauf nach dieser Annäherung oder am Runende sind vollständig
lesbar. Die zweite Subroutine beendet unabhängig davon den Run. Beide
Subroutinen besitzen links ausgerichtete eigene Marker; Folgezeilen der
ersten beginnen unter ihrem Text. Die schwarzen Credit-Münzen zeigen die
weißen Beträge 2 und 0 zentriert. Die Stärke 3 steht im gemeinsamen um
90° gedrehten Feld links unten. Die lokalisierten Setfußzeilen nennen
MW-C72. Die aus den Satzzeilen und Symbol-Rohtexten rekonstruierten Texte
stimmen vollständig mit der gebundenen Freigabe überein; der Renderer
verwendet die aktuelle CardSpec. Regelinhalt und Werte bleiben unverändert.

Die unveränderte Hochkantillustration von 756 × 2079 Pixeln behält beim
mittigen Füllen rund 99,84 Prozent ihrer Breite und ihre volle Höhe vor
der Titelüberdeckung. Das vordere Relais mit Kupferspule und geschlossenem
Sperrbügel, seine einzelne leuchtende Verbindung und das hintere Zielmodul
bleiben in beiden Karten gemeinsam erkennbar. Architektur und Netzumgebung
setzen sich natürlich hinter der Titelzone fort; das Hauptmotiv liegt
darunter. Eine Änderung der Bildplatzierung ist nicht erforderlich.
Der generische Ausgabewert `needs_visual_review` bleibt im erzeugten
Manifest bestehen; die tatsächliche Sichtprüfung ist hier dokumentiert.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, zwei getrennte
Subroutinen, Mindestschrift, Satzgrenzen sowie Karten-, CardSpec- und
Illustrationsbindungen wurden zusätzlich programmatisch geprüft.
Alle acht gemeinsamen Satzregressionen in
`scripts/lib/card-face-layout.test.mjs` bestehen. PNG-SHA-256:

- DE: `75626367026e8e459f06d373fdaa04eea6fefd1f9b3cab3deb7c2eb5ef23d7e6`
- EN: `cc72c2d5f1b5bc5063abfa8da0a1345099f89449d929049c84c3d1d0139a5de6`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Wo ist die Lieferung? / Where’s the Shipment? (1248, MW-R74): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`13617be9c64583ed453520ad4907585ad906cfc0c559ea1db3a7f79bab8a2199`
und die unveränderte CardSpec mit SHA-256
`66475f8edbff94047b2d47c897989bf54a7f0cc1e6a1ee541dc8e832139b7820`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-13617be9c645.png` beziehungsweise `-en-13617be9c645.png`;
beide PNGs messen 756 × 1056 Pixel.

Der vorhandene auberginefarbene Prep-Rahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelbreite 606 Pixel
und Textuntergrenze y=977 bleiben erhalten. Beide vollständigen Regelsätze
umfassen sieben Zeilen in Arial, mit 35,5 Pixeln auf Deutsch und 36 Pixeln
auf Englisch. Die Textzeichen erben diese Regelschrift; das rechnerische
`size`-Feld der Text-Tokens ist kein eigenes SVG-Schriftattribut.
Die Credit-Symbole messen 32,66 beziehungsweise 33,12 Pixel. Beide
Sprachfassungen erfüllen die Mindestschrift von 28 Pixeln. Die Textunterkanten
liegen bei y=957,12 und y=961,84; sämtliche Zeilen passen horizontal.
Die vollständigen Titel verwenden 57 Pixel auf Deutsch und 53,5 Pixel auf
Englisch, die Typzeilen „Vorbereitung – Sabotage“ / „Prep – Sabotage“ 33 Pixel.

Spielkosten 1, freie Fortwahl, Erfolg ausschließlich auf dem gewählten Fort,
2 Credits vor den Zugriffen und die anschließende freiwillige Verlagerung
von 1 offenem Ersatzteil auf einer dort installierten Korp-Karte offen nach
Archives sind vollständig lesbar. Die schwarze Credit-Münze zeigt die weiße
2 zentriert; die Ersatzteilmenge 1 bleibt normaler Text. Die lokalisierten
Setfußzeilen nennen MW-R74. Die aus den Satzzeilen rekonstruierten Texte
stimmen exakt mit der aktuellen CardSpec und der gebundenen Freigabe überein.
Werte und Regelinhalt bleiben unverändert.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und die gesamte Höhe vor der
Titelüberdeckung. Vollständiger Kopf, beide Hände, das herausgezogene
Ersatzteil und die intakte Hostanlage bleiben in beiden Karten gemeinsam
erkennbar. Dachträger, Leitungen und Hallenumgebung setzen sich natürlich
hinter der Titelzone fort; das Hauptmotiv liegt darunter. Äußere Seitenränder
werden beschnitten; der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Prep-Kopf zeigt die helle
Spielkostenziffer 1 über KOSTEN/COST ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Prep-Rahmen. Die bezifferte
Creditnennung im Regeltext erfüllt die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Mindestschrift,
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen wurden
zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `edfd0953f11e84981e887c36a1294623a12eefb4a27dc28f0d5331d8797a218d`
- EN: `4bef1b2f62c864b18bc5f5db776e49ddf66dd881712210bd0be796678990eefa`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Vom Versuch in die Serie / From Prototype to Production (1246, MW-C71): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`fccc7b301b554667af19ab2c1de48dfa4b94ca03f37ca15e0e8efcd2624408ff`
und die unveränderte CardSpec mit SHA-256
`bc87be4d5929dd43b1aa3a4c25b2a420344b4f437a97862e2945763b8275b4cb`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-fccc7b301b55.png` beziehungsweise `-en-fccc7b301b55.png`;
beide PNGs messen 756 × 1056 Pixel.

Der vorhandene Agenda-Rahmen benötigt keine kartenspezifische Anpassung.
Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelursprung x=103/y=708,
Regelbreite 563 Pixel und Textuntergrenze y=977 bleiben einschließlich
der Punktefeld-Aussparung erhalten. Deutsch umfasst acht Zeilen mit
30,5 Pixeln Arial, Englisch sieben Zeilen mit 28 Pixeln Arial. Die
Textzeichen erben diese Regelschrift; das rechnerische `size`-Feld der
Text-Tokens ist kein eigenes SVG-Schriftattribut. Beide Sprachfassungen
erfüllen die Mindestschrift von 28 Pixeln. Die Textunterkanten liegen bei
y=972,925 und y=913,36; sämtliche Zeilen passen horizontal.
Die vollständigen Titel verwenden 50 Pixel auf Deutsch und 43 Pixel auf
Englisch, die Typzeilen „Agenda – Forschung“ / „Agenda – Research“ 33 Pixel.

Entwicklung 3, 2 Agendapunkte, freiwillige Installation von 1 ICE aus HQ bei
eigener Wertung zu normalen Installationskosten ohne zusätzliche Aktion und
freie Positionswahl ausschließlich bei einer unmittelbar zuvor im eigenen
Punktebereich liegenden Forschungsagenda sind vollständig lesbar. Die
lokalisierten Setfußzeilen nennen MW-C71. Die aus den Satz-Tokens
rekonstruierten Texte stimmen exakt mit der gebundenen Freigabe und der
aktuellen CardSpec überein. Werte und Regelinhalt bleiben unverändert.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und die gesamte Höhe vor der
Titelüberdeckung. Roboterarm mit gehaltenem Sicherheitsmodul, freie
Einbauposition zwischen vorhandenen Modulen und der separate Prototyp auf
dem Prüfstand bleiben in beiden Karten gemeinsam erkennbar. Träger,
Leitungen und die industrielle Umgebung setzen die Szene natürlich hinter
der Titelzone fort; das Hauptmotiv liegt darunter. Äußere Seitenränder
werden beschnitten; der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Mindestschrift,
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen wurden
zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `9e5e2a6ef657f4c40d255129b805b2c45d741c7c59021fccc9ff1ffd9ea8b7d2`
- EN: `c5a08ec5f9f2c05ef2c7f0733af2b3a01068623e53467aa6221e6ed3fdc534aa`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Rückrufcontainer / Recall Container (1239, MW-C67): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`6978961de814c6e024100b099d1d99506823d6267941162fd507ac5202029f0c`
und die unveränderte CardSpec mit SHA-256
`a26a20c448f1a0a441402dc016a590877cc03bff65501ad4598702ff15ba5c18`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-6978961de814.png` beziehungsweise `-en-6978961de814.png`;
beide PNGs messen 756 × 1056 Pixel.

Der vorhandene Node-Platinenrahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelursprung
x=96/y=694, Regelbreite 580 Pixel und Textuntergrenze y=977 bleiben erhalten.
Beide vollständigen Regelsätze umfassen sieben Zeilen in Arial, mit
31 Pixeln auf Deutsch und 33,5 Pixeln auf Englisch. Die kleinsten gemessenen
Tokens einschließlich der Symbole messen 28,52 beziehungsweise 30,82 Pixel
und liegen über der Mindestgröße von 28 Pixeln. Die Textunterkanten liegen
bei y=939,48 und y=961,68; sämtliche Zeilen passen horizontal und beachten
die Aussparung des Trashgehäuses. Beide vollständigen Titel verwenden
57 Pixel, die Typzeilen „Datenknoten – Hinterhalt“ / „Node – Ambush“ 33 Pixel.

Rez 2, Trash 1, Zugriff auf die installierte Karte, vorhandene Runner-Hardware,
freiwillige Zahlung von 2 Credits auch ungerezzt und der anschließende
Pflichttrash von 1 eigener installierter Hardware nach Wahl des Runners
sind vollständig lesbar. Die getrennte Aktionsfähigkeit zeigt 1 Aktion und
Selbsttrash als Kosten sowie den Gewinn von 4 Credits. Aktions- und
Selbsttrash-Symbole sowie schwarze Credit-Münzen mit weißen, zentrierten
Beträgen 2 und 4 sind klar erkennbar. Die lokalisierten Setfußzeilen nennen
MW-C67. Die aus den Satzzeilen rekonstruierten Texte stimmen exakt mit der
gebundenen Freigabe und der aktuellen CardSpec überein. Werte und
Regelinhalt bleiben unverändert.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Container mit beiden Verriegelungen und Hebeösen,
mechanische Prüfklemme, geöffnetes Hardwaremodul und Teilekorb bleiben in
beiden Karten gemeinsam erkennbar. Wand, Laufsteg und Rohrleitung setzen
die Servicebucht natürlich hinter der Titelzone fort; das Hauptmotiv liegt
darunter. Äußere Seitenränder werden beschnitten; der generische
Ausgabewert `landscape_window_near_full_frame` beschreibt keinen nahezu
vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht nötig.

Gemeinsamer Rahmenbefund: Der bestehende Node-Kopf zeigt die helle
Rezkostenziffer 2 über REZ ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Node-Rahmen. Die bezifferten
Creditnennungen im Regeltext erfüllen die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Mindestgrößen,
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen wurden
zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `f0ae19d75ffe26e309aa1380205673d1723c917b515321c52050187c74fd40c0`
- EN: `91e09efc50f302a9800c95b5aadac2a08f9af8d0ef2062687225095a713313b8`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Ersatzteilkatalog / Spare Parts Catalogue (1247, MW-R73): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`8e41556fcf11ee23c7511d4e79ae6b82534e088998be56cd11947bac2ca56726`
und die unveränderte CardSpec mit SHA-256
`5ce4eb716bc4391f64dd8844b36da7bd5aac150f9f03d9b89e0341a79376a537`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-8e41556fcf11.png` beziehungsweise `-en-8e41556fcf11.png`;
beide PNGs messen 756 × 1056 Pixel.

Der bestehende auberginefarbene Prep-Rahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelbeginn
x=72/y=694, Regelbreite 606 Pixel und Textuntergrenze y=977 bleiben erhalten.
Beide vollständigen Regelsätze umfassen sieben Zeilen mit 36 Pixeln Arial,
oberhalb der Mindestschrift von 28 Pixeln. Textzeichen erben diese
Regelschrift; das rechnerische `size`-Feld der Text-Tokens ist kein eigenes
SVG-Schriftattribut. Die Textunterkante liegt jeweils bei y=961,84;
sämtliche Zeilen passen horizontal. Die vollständigen Titel verwenden
57 Pixel auf Deutsch und 56 Pixel auf Englisch, beide Typzeilen 33 Pixel.

Spielkosten 1, Suche nach bis zu 1 Hardware im Stack, Vorzeigen, Handaufnahme,
Mischen und anschließende freiwillige Installation derselben gefundenen
Hardware zu normalen Kosten ohne zusätzliche Aktion sind vollständig lesbar.
Die aus den Satz-Tokens rekonstruierten Texte stimmen exakt mit der
gebundenen Freigabe und der aktuellen CardSpec überein. „Vorbereitung“ /
„Prep“ und die lokalisierten Setfußzeilen mit MW-R73 sind unbeschnitten.
Werte und Regelinhalt bleiben unverändert.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und die gesamte Höhe vor der
Titelüberdeckung. Aufgeschlagener Katalog, markiertes orangefarbenes
Hardwaremodul und das passende reale Gerät in seiner Schale bleiben
gemeinsam erkennbar. Schubladenwand, Träger und Leitungen setzen die
Werkstattumgebung natürlich hinter der Titelzone fort; das Hauptmotiv
liegt darunter. Äußere Seitenränder werden beschnitten; der generische
Ausgabewert `landscape_window_near_full_frame` beschreibt keinen nahezu
vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht nötig.

Gemeinsamer Rahmenbefund: Der bestehende Prep-Kopf zeigt die helle
Spielkostenziffer 1 über KOSTEN/COST ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Diese bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; die Karte verwendet den gebundenen Prep-Rahmen. Im Regeltext
stehen keine bezifferten Creditbeträge.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestschrift und Satzgrenzen
wurden zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `f67ce131646e1bf9a78e7945ab7f83eeebffb1a989fe71e8af9ac950132594c5`
- EN: `2ba65c63e2829b206c1d48bee20a479e9f703bbc8bafb333b826e74fd682b5b6`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

Layoutprüfungen, Schriftmesswerte und Zuschnittabnahmen werden in dieser
Layoutquelle dokumentiert. Die Illustrationsmanifeste unter `art/` binden
die Bilddatei, ihren Prompt und die Kartenrevision aus der Illustrationsstufe;
sie bleiben während der Layoutstufe unverändert. Auch ein reiner Prüfvermerk
gehört deshalb hierher und wird nicht in das `brief`-Feld eines Bildes geschrieben.

## Reservehalle Delta / Delta Reserve Hall (1243, MW-C69): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`4f73031a8f7402827580d9f26b5977e69b968d2230f195203354a1214b2600ce`
und die unveränderte CardSpec mit SHA-256
`40f88685201f5ad7aec895b8d83d1dfd36b3cb217e51d148b9e202f8e7e9f6f4`.
Die Dateinamen enden auf `-de-4f73031a8f74.png` beziehungsweise
`-en-4f73031a8f74.png`; beide PNGs messen 756 × 1056 Pixel.

Der erste Standardsatz scheitert mit `RULE_TEXT_EXCEEDS_FRAME`: Deutsch
benötigt in Arial 22 statt mindestens 28 Pixeln. Ausschließlich
`normalCardGeometry(1243)` verwendet deshalb Agency FB mit Zeilenhöhe 1
und `rules.symbolScale: 1`. Das Agenda-Standardbildfenster 676 × 528 Pixel
bei x=40/y=42, Regelursprung x=103/y=708, Regelbreite 563 Pixel und
Textuntergrenze y=977 bleiben einschließlich der Punktefeld-Aussparung
erhalten. Beide vollständigen Regelsätze umfassen zehn Zeilen mit
29 Pixeln auf Deutsch und 29,5 Pixeln auf Englisch. Die Credit-Symbole
verwenden dieselben Größen und liegen ebenfalls über der Mindestschrift.
Die Textunterkanten liegen bei y=969,96 und y=974,58; sämtliche Zeilen
passen horizontal. Beide vollständigen Titel verwenden 57 Pixel,
die Typzeilen „Agenda – Anlage“ / „Agenda – Asset“ jeweils 33 Pixel.
Andere Kartenprofile, Regelinhalt und Werte bleiben unverändert.

Entwicklung 4, 2 Agendapunkte, freiwillige Einlagerung von bis zu 2 ICE aus
Archives bei Wertung, offene Ablage ohne Installation oder aktive Fähigkeiten,
Punktebereichsbindung, freiwilliger Einbau von 1 Ersatzteil zu Beginn des
eigenen Zuges ohne zusätzliche Aktion, 2 Credits Installationsrabatt bis
mindestens 0 und Rückgabe der übrigen Teile offen nach Archives bei Verlassen
des Punktebereichs sind vollständig lesbar. Die schwarze Credit-Münze zeigt
die weiße 2 zentriert. Die lokalisierten Setfußzeilen nennen MW-C69.
Die aus den Satzzeilen und Symbol-Rohtexten rekonstruierten Texte stimmen
vollständig mit der gebundenen Freigabe und der aktuellen CardSpec überein.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Beide unterschiedlichen stillgelegten ICE-Module,
ihre Lagerschlitten, abgezogene Kupplungen und die Bodenschiene bleiben in
beiden Karten gemeinsam erkennbar. Hallenträger, Laufsteg und Leitungen
setzen die Umgebung natürlich hinter der Titelzone fort; das Hauptmotiv
liegt darunter. Äußere Seitenränder werden beschnitten; der generische
Ausgabewert `landscape_window_near_full_frame` beschreibt keinen nahezu
vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht nötig.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Mindestgrößen,
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen wurden
zusätzlich programmatisch geprüft. Alle acht gemeinsamen Satzregressionen
in `scripts/lib/card-face-layout.test.mjs` bestehen. PNG-SHA-256:

- DE: `8fa26cd6379997fd5097ade3d120fc2f466b0a3c1e7e0f21fc1e1fb2a9e853ee`
- EN: `0332a1e47812169167db7e97cacf154cf2fc0f55c4cfbd37de2d198a7951c9e2`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Mika Noll, Wareneingang / Mika Noll, Receiving Clerk (1245, MW-C70): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`13660944150ee52c436cec21fbca435d13b75d0ccf46ec629e1c010e952a38f6`
und die unveränderte CardSpec mit SHA-256
`579c8501e891f51e439c368161eb3a1ceb411ac61ed0941275087c95a4d2a860`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-13660944150e.png` beziehungsweise `-en-13660944150e.png`;
beide PNGs messen 756 × 1056 Pixel.

Der vorhandene Node-Platinenrahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelbeginn
x=96/y=694, Regelbreite 580 Pixel und Textuntergrenze y=977 bleiben erhalten.
Deutsch umfasst fünf Zeilen, Englisch vier Zeilen mit jeweils 36 Pixeln
Arial. Die kleinsten gemessenen Tokens und beide Symbole messen 33,12 Pixel
und liegen über der Mindestgröße von 28 Pixeln. Die Textunterkanten liegen
bei y=879,76 und y=835,48; sämtliche Zeilen passen horizontal und bleiben
oberhalb des Trashgehäuses. Die vollständigen Titel verwenden 50,5 Pixel
auf Deutsch und 48,5 Pixel auf Englisch; die Typzeilen „Datenknoten“ und
„Node“ ohne Untertypen verwenden jeweils 33 Pixel.

Rez 1, Trash 3, Aktivierung für 1 Aktion, Ziehen von 3 Karten,
anschließendes Abwerfen von 2 frei gewählten HQ-Karten und insgesamt
1 Credit bei mindestens einem so abgeworfenen ICE sind vollständig lesbar.
Das Aktionssymbol und die schwarze Credit-Münze mit weißer, zentrierter 1
bleiben deutlich erkennbar. Die lokalisierten Setfußzeilen nennen MW-C70.
Die aus den Satzzeilen rekonstruierten Texte stimmen exakt mit der
gebundenen Freigabe und der aktuellen CardSpec überein. Werte und
Regelinhalt bleiben unverändert; eine Einzigartigkeitsmarkierung wird
entsprechend der Freigabe nicht ergänzt.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Mikas vollständiger Kopf, beide Hände, das gehaltene
Prüfgerät, die aussortierten Sicherheitsmodule in der roten Wanne und die
kleine Materialgutschrift im Ausgabefach bleiben in beiden Karten gemeinsam
erkennbar. Werkstattlicht, Träger und Leitungen setzen die Umgebung
natürlich hinter der Titelzone fort. Äußere Seitenränder werden beschnitten;
der generische Ausgabewert `landscape_window_near_full_frame` beschreibt
keinen nahezu vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung
ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Node-Kopf zeigt die helle
Rezkostenziffer 1 über REZ ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Node-Rahmen. Die bezifferte
Creditnennung im Regeltext erfüllt die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Symbole,
Mindestgrößen, Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen
wurden zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `1f4104bf87096d93fb3556ae80f0a678b58f8e75676cae1ae0f6b20bd86a9d96`
- EN: `ba0ce1777ebe5c42f28162c7c8a3b837b54a2836d0cfb10db61ba555038b8c7a`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Nuri Fenn, Teileprüfer / Nuri Fenn, Parts Inspector (1244, MW-R72): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`2d4261886fc9f3fd3dc325c450445ec008aec8a435212c86457ce903e296df7f`
und die unveränderte CardSpec mit SHA-256
`5d335013112f86064c5a39c218301d5958dc7008a96a76af7839d9248fed7396`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-2d4261886fc9.png` beziehungsweise `-en-2d4261886fc9.png`;
beide PNGs messen 756 × 1056 Pixel.

Der vorhandene Ressourcenrahmen benötigt keine kartenspezifische Anpassung.
Bildfenster 676 × 528 Pixel, Regelbeginn x=72/y=694, Regelbreite 606 Pixel
und Textuntergrenze y=977 bleiben erhalten. Beide vollständigen Regelsätze
umfassen drei Zeilen mit 36 Pixeln Arial; die kleinsten gemessenen Tokens
messen 33,12 Pixel und liegen über der Mindestgröße von 28 Pixeln.
Die Textunterkante liegt bei y=791,20; sämtliche Zeilen passen horizontal.
Die vollständigen Titel verwenden 57 Pixel auf Deutsch und 49 Pixel auf
Englisch, beide Typzeilen „Ressource – Connection“ / „Resource – Connection“
33 Pixel. Installation 3, Aktivierung für 1 Aktion, Ziehen von 2 Karten,
anschließendes Abwerfen von 1 frei gewählten Handkarte und Gewinn von
1 Credit sind vollständig lesbar. Die aus den Satzzeilen rekonstruierten
Texte stimmen exakt mit der gebundenen Freigabe und der CardSpec überein.
Das Aktionssymbol und die schwarze Credit-Münze mit weißer, zentrierter 1
bleiben klar erkennbar. Die lokalisierten Setfußzeilen nennen MW-R72.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Nuris vollständiger Kopf, beide Hände, das ausgewählte
Bauteil auf der Prüfunterlage, das aussortierte Teil über der Metallwanne
und die kleine Münze bleiben in beiden Karten gemeinsam erkennbar.
Leitungen, Regale und Werkstattumgebung setzen sich natürlich hinter der
Titelzone fort. Äußere Seitenränder werden beschnitten; der generische
Ausgabewert `landscape_window_near_full_frame` beschreibt keinen nahezu
vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht
erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Ressourcen-Kopf zeigt die helle
Installationskostenziffer 3 über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Ressourcenrahmen.
Die bezifferte Creditnennung im Regeltext erfüllt die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Mindestgrößen,
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen wurden
zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `135e1c5f0fbb65e6ba09353ac981f4f0c03caeda02d5526be194f6e953c08fe4`
- EN: `d209253e552cec3d8527d21910410815ae2c4438bafae08db00becc159965a26`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Werkstatt unter Gleis vier / Workshop Under Track Four (1242, MW-R71): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`b7bebc924e481353efcb0d0e6dc8c7e33d9e52c8a5f9d3efb282cff28d5c7213`
und die unveränderte CardSpec mit SHA-256
`2026f8ae23246de68e626de483f7c8f0a4b561c65d35f536bc0d9236ca31fc6d`.
Die Dateinamen enden auf `-de-b7bebc924e48.png` beziehungsweise
`-en-b7bebc924e48.png`; beide PNGs messen 756 × 1056 Pixel.

Der erste Standardsatz scheitert mit `RULE_TEXT_EXCEEDS_FRAME`: Deutsch
benötigt in Arial 24 Pixel. Ausschließlich `normalCardGeometry(1242)`
verwendet deshalb Agency FB mit Zeilenhöhe 1 und `rules.symbolScale: 1`.
Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelbeginn x=72/y=694,
Regelbreite 606 Pixel und Textuntergrenze y=977 bleiben erhalten.
Deutsch umfasst zehn Zeilen mit 31 Pixeln, Englisch neun Zeilen mit
34 Pixeln; Aktions- und Credit-Symbole verwenden dieselbe Größe.
Die Textunterkanten liegen bei y=976,44 und y=972,16; sämtliche Zeilen
passen horizontal. Die vollständigen Titel verwenden 49 beziehungsweise
45,5 Pixel, beide Typzeilen „Ressource“ / „Resource“ ohne Untertypen
33 Pixel. Andere Kartenprofile, Regelinhalt und Werte bleiben unverändert.

Installation 3, Vorbereitung für 1 Aktion und das Trashen eines Chips aus
der Hand, eine andere Hardware aus dem Heap, der leere Ersatzteilplatz,
die offene Ablage ohne Installation oder aktive Fähigkeiten, freiwilliger
Einbau zu Beginn des eigenen Zuges ohne zusätzliche Aktion mit 2 Credits
Rabatt bis mindestens 0 und die Rückgabe des Ersatzteils in den Heap beim
Quellenverlust sind vollständig lesbar. Das Aktionssymbol steht am Beginn
der Kostenzeile; die schwarze Credit-Münze zeigt die weiße 2 zentriert.
Die lokalisierten Setfußzeilen nennen MW-R71. Die aus Satzzeilen und
Symbol-Rohtexten rekonstruierten Texte stimmen in beiden Sprachen vollständig
mit der gebundenen Freigabe und der CardSpec überein.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Das offene Gerät in seiner rostorangefarbenen Werkbankwanne,
die separate Chipablage, der abgezogene Stecker und die beleuchtende
Arbeitslampe bleiben in beiden Karten gemeinsam erkennbar. Gleisunterbau,
Betonpfeiler, Leitungen und Werkstattgeräte setzen die Umgebung natürlich
hinter der Titelzone fort. Äußere Seitenränder werden beschnitten; der
generische Ausgabewert `landscape_window_near_full_frame` beschreibt keinen
nahezu vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist
nicht erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Ressourcen-Kopf zeigt die helle
Installationskostenziffer 3 über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Ressourcenrahmen.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestgrößen und Satzgrenzen
wurden zusätzlich programmatisch geprüft. Alle acht gemeinsamen
Satzregressionen in `scripts/lib/card-face-layout.test.mjs` bestehen.
PNG-SHA-256:

- DE: `185fc5026cae1dabb32d4863e7cfa952824063dba52c30714f12626ed0970f5c`
- EN: `3bd7c84d74371b865b4d665a878bb252cf39b1bbbe773a555e734c7b73d154e2`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Pico T-5, Bauteiltester / Pico T-5 Component Tester (1236, MW-R67): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`bea0a3f44192c8dff4bd724bfad9a19294df769488f0878900f7ab4abe47a6a7`
und den unveränderten CardSpec-Quellenhash
`3e9a19bc7ce29b5f7e5f96b5efc5ff6fd1da57f4b4501ae6e8d723ebea51be97`.
Die Dateinamen tragen den gebundenen Slot und enden auf
`-de-bea0a3f44192.png` beziehungsweise `-en-bea0a3f44192.png`;
beide PNGs messen 756 × 1056 Pixel.

Der bestehende Hardware-Rahmen benötigt keine kartenspezifische Anpassung.
Bildfenster 676 × 528 Pixel, Regelursprung x=72/y=694, Regelbreite 606 Pixel
und Textuntergrenze y=977 bleiben erhalten. Beide vollständigen Regelsätze
umfassen sieben Zeilen mit 36 Pixeln Arial; die kleinsten gemessenen
Text-Tokens messen 33,12 Pixel und liegen über der Mindestschrift von
28 Pixeln. Die Textunterkante liegt bei y=968,32; sämtliche Zeilen passen
horizontal. Die vollständigen Titel verwenden 57 Pixel auf Deutsch und
47 Pixel auf Englisch, die Typzeilen „Hardware – Chip“ jeweils 33 Pixel.
Installation 1, Sichtung der obersten 5 Stackkarten, freiwilliges Vorzeigen
und Handaufnahme von 1 Hardwarekarte sowie die beliebige Reihenfolge der
übrigen angesehenen Karten unter dem Stack sind vollständig lesbar.
Die aus den Satz-Tokens rekonstruierten Texte stimmen exakt mit der
gebundenen Freigabe und der aktuellen CardSpec überein. Die lokalisierten
Setfußzeilen nennen MW-R67. Regelinhalt und Werte bleiben unverändert.

Der mittige Zuschnitt der unveränderten Illustration von 1672 × 941 Pixeln
behält vor der Titelüberdeckung rund 72,06 Prozent ihrer Breite und die
volle Höhe. Petrolfarbenes Diagnosemodul, offene Platine, Keramikkante,
fünf getrennte Kupfer-Prüfkontakte, geprüfte Geräteplatine, Werkbankaufnahme
und grüne Prüfleuchte bleiben in beiden Karten gemeinsam erkennbar.
Das Hauptmotiv liegt unterhalb der Titelzone; die Werkstattumgebung setzt
sich dahinter natürlich fort. Äußere Seitenränder werden beschnitten;
`landscape_window_near_full_frame` beschreibt keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Hardware-Kopf zeigt die helle
Installationskostenziffer 1 über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
bekannte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt sichtbar;
diese Karte verwendet den gebundenen Hardware-Rahmen. Im Regeltext stehen
keine bezifferten Creditbeträge.

PNG-Signaturen, Abmessungen, Dateihashes, vollständige Texte, Mindestgrößen,
Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen wurden
zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `12c1a95ab6e8274c79ccb8ffa4cf53a3b12dd1b365f19deacb5d92b6819d3f36`
- EN: `fed8819119d5bf6bbc2bee3ab3c2dc84d628e84ba938a52935df9fc08455a6d4`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

## Frisch zusammengesteckt / Freshly Rigged (1240, MW-R70): Layoutprüfung vom 12.12.2026

Beide vollständigen Kartenbilder wurden mit der exakt gebundenen
`basicDesign.production.layoutCommand` erzeugt und mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`23b46710ced16c7f936db50ba176e749e82af1fa2e0476c436bda616a2e588e2`
und den unveränderten CardSpec-Quellenhash
`2496a00729c098173cb359868e5552ab78e7bcba57810e92ddff4366f9cef442`.
Die Dateinamen enden auf `-de-23b46710ced1.png` beziehungsweise
`-en-23b46710ced1.png`; beide PNGs messen 756 × 1056 Pixel.

Der bestehende auberginefarbene Prep-Rahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel, Regelbreite 606 Pixel und
Textuntergrenze y=977 bleiben erhalten. Deutsch umfasst neun Zeilen mit
29 Pixeln, Englisch acht Zeilen mit 31,5 Pixeln. Die tatsächlichen
Textzeichen erben diese Regelschrift; das rechnerische `size`-Feld der
Text-Tokens ist kein eigenes SVG-Schriftattribut. Beide Texte enthalten
keine Regelsymbole. Die Unterkanten y=972,36 und y=962,16 sowie alle
Zeilenbreiten liegen innerhalb der Satzgrenzen. Die vollständigen Titel
verwenden 47,5 beziehungsweise 57 Pixel, beide Typzeilen 33 Pixel.

Spielkosten 1, die vorherige Installation mindestens eines Programms oder
einer Hardwarekarte aus Heap oder eigener offener Ersatzteilablage im
laufenden Zug, HQ/F&E beziehungsweise HQ/R&D als Runziel und zwei zusätzliche
gespeicherte Karten bei Erfolg auf dem gewählten Fort sind vollständig
lesbar. Die aus den Satz-Tokens rekonstruierten Texte stimmen mit Freigabe
und CardSpec überein. „Vorbereitung“ / „Prep“ und die lokalisierten
Setfußzeilen mit MW-R70 sind unbeschnitten. Werte und Regelinhalt bleiben gleich.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und die gesamte Höhe vor der
Titelüberdeckung. Zusammengestecktes Gerät, kupferfarbene Verbindungsspange,
grüne Bereitschaftsanzeige, Schraubendreher, leere Ersatzteilschale und
türkisfarbener Angriffsimpuls bleiben gemeinsam erkennbar. Die industrielle
Umgebung reicht natürlich hinter die Titelzone. Äußere Seitenränder werden
beschnitten; `landscape_window_near_full_frame` belegt hier keinen nahezu
vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht nötig.

Gemeinsamer Rahmenbefund: Der bestehende Prep-Kopf zeigt die helle
Spielkostenziffer 1 über KOSTEN/COST ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Diese bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; die Karte verwendet den gebundenen Prep-Rahmen.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, tatsächliche Mindestschrift
und Satzgrenzen sind zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `cec7de0e12a34e4644528270f00c6b194e91a027fd6ca745032f469b9cd7b56b`
- EN: `b6a3a63bf9c721845ad16b817240f46cdacf5042c39bd591a8740e1ff124f64f`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

Konzession für den Nachtbetrieb / Night Operations Concession (1241, MW-C68)
ist am 12.12.2026 mit der exakt gebundenen
`basicDesign.production.layoutCommand` als vollständiges deutsches und
englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt. Beide fertigen
PNGs wurden mit `netgrid_production.view_image` auf Textvollständigkeit,
Zahlen, Lesbarkeit und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`04c98b262e876369ae901b37efd1fa8ad781d2a1256bf2a6e13feaea072aa00f`
und die unveränderte CardSpec mit SHA-256
`78919203900563bac56562357d7c338508fc02ef39e33cdb714f5a5e6c866069`.

Das unveränderte Agenda-Standardprofil verwendet ein Bildfenster von
676 × 528 Pixeln, Regelbeginn x=103/y=708, Regelbreite 563 Pixel und
Textuntergrenze y=977 einschließlich der Aussparung für das Punktefeld.
Beide vollständigen Regelsätze umfassen vier Zeilen mit 36 Pixeln;
die kleinsten Regeltext-Tokens und Symbole messen 33,12 Pixel, oberhalb
der Mindestschrift von 28 Pixeln. Sämtliche Zeilen passen horizontal,
die Textunterkante liegt bei y=849,48. Die vollständigen Titel verwenden
38,5 Pixel auf Deutsch und 43 Pixel auf Englisch; beide Typzeilen 33 Pixel.
Eine kartenspezifische Anpassung der Vorlage ist nicht erforderlich.

Entwicklung 3, 1 Agendapunkt, „Agenda – Graue Operation“ / „Agenda – Gray Ops“,
die Bedingung des Korp-Punktebereichs sowie die Fähigkeit für 1 Aktion und
2 Credits sind vollständig lesbar. Die schwarze Credit-Münze zeigt die weiße
2 zentriert; die Aktion steht als eigenes Symbol mit Doppelpunkt am Beginn
der Fähigkeitszeile. Die lokalisierten Setfußzeilen nennen MW-C68.
Die aus den Satz-Tokens rekonstruierten kanonischen Texte stimmen in beiden
Sprachen vollständig mit der gebundenen Freigabe und der CardSpec überein.
Regelinhalt und Werte bleiben unverändert.

Die Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen rund
72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Disponent mit grauem Zopf und orangefarbener Arbeitsjacke, Freigabehebel,
Konzessionsplakette und Frachtkiste im beleuchteten Durchgang bleiben in
beiden Karten erkennbar. Hallenträger, Leitungen und Nachtfenster führen die
Szene hinter der Titelzone fort; das Hauptmotiv liegt unterhalb des Titels.
Äußere Seitenränder werden beschnitten. Der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt hier keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestgrößen und Satzgrenzen
sind zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `23418c82c037eb50cc7332d384afb68f85562a6ae133b6bb197421fd0c022bef`
- EN: `f76f65d427d5b6079f88107cdc829d76e051d912f785d10c60db18a707ad8701`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Einzelabfertigung / One at a Time (1234, MW-C65) ist am 12.12.2026 mit der
exakt gebundenen `basicDesign.production.layoutCommand` als vollständiges
deutsches und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt.
Beide fertigen PNGs wurden mit `netgrid_production.view_image` auf
Textvollständigkeit, Zahlen, Lesbarkeit und Zuschnitt geprüft. Ausgabemanifest
und PNGs unter `data/local/set-design-studio/produced-faces/` binden die
freigegebene Kartenrevision
`2a8b1b1312a8fc40143df49bf3ea6760e3f578110e594b9feab1d84ff4636650`
und die unveränderte CardSpec mit SHA-256
`80c2ca7f791614fe5adc377d25496db95be76beed4ab2a79865b45cc60ceb906`.
Die PNG-Dateinamen tragen den gebundenen Slot und enden auf
`-de-2a8b1b1312a8.png` beziehungsweise `-en-2a8b1b1312a8.png`.

Der deutsche Standardsatz scheiterte mit `RULE_TEXT_EXCEEDS_FRAME` bei
27,5 statt mindestens 28 Pixeln. `normalCardGeometry(1234)` verwendet deshalb
ausschließlich für diese Karte Arial Narrow und `rules.symbolScale: 1`.
Die Zeilenhöhe bleibt 1,23. Das Upgrade-Standardbildfenster 676 × 528 Pixel,
Typgrundlinie y=659, Regelursprung x=116/y=720, Regelbreite 524 Pixel und
Textuntergrenze y=977 bleiben einschließlich der Trashfeld-Aussparung erhalten.
Deutsch umfasst sieben Zeilen mit 30 Pixeln, Englisch sechs mit 33,5 Pixeln.
Die Textunterkanten liegen bei y=943,6 und y=932,065. Alle Zeilen passen
horizontal, auch die schmaleren letzten Zeilen neben dem Trashgehäuse.
Die vollständigen Titel verwenden 57 Pixel, die Typzeilen
„Upgrade – Zugriffsschutz“ / „Upgrade – Access Control“ 43 beziehungsweise
41,5 Pixel. Andere Kartenprofile bleiben unverändert.

Rez 1, Trash 3, die Installation nur in HQ oder F&E/R&D, der erfolgreiche
Run auf das eigene Fort, die freiwillige Selbsttrash-Zahlung vor dem ersten
Zugriff, höchstens ein gespeicherter Zugriff für diesen Run und die
unberührten Wurzelzugriffe sind vollständig lesbar. Die aus den Satzzeilen
rekonstruierten kanonischen Texte stimmen in beiden Sprachen exakt mit der
gebundenen Freigabe und der CardSpec überein. Das Upgrade-Kopfkostenfeld
verwendet die ausdrücklich erlaubte helle Rezkostenziffer. Die lokalisierten
Setfußzeilen nennen MW-C65. Inhalt und freigegebene Wirkung bleiben gleich.

Die unveränderte Illustration von 1671 × 941 Pixeln behält beim mittigen
Füllen rund 72,10 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Die einzelne leuchtende Datenausgabe, die zurückgehaltenen
weiteren Träger, die rote Sperrklinke, das offene Einwegmodul mit Sicherungsstift
und beide Nebenbuchsen bleiben in beiden Kartenbildern erkennbar. Das Hauptgerät
liegt vollständig unterhalb der Titelzone; Wand und Kabel setzen die Umgebung
hinter dem Titel fort. Äußere Seitenränder werden beschnitten;
`landscape_window_near_full_frame` beschreibt hier keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestgrößen und Satzgrenzen
sind zusätzlich programmatisch geprüft. Alle acht gemeinsamen Satzregressionen
in `scripts/lib/card-face-layout.test.mjs` bestehen. PNG-SHA-256:

- DE: `3a9d922eb8889346d92e5bac29bcd1099e37a0773c82f8d2a48cab6c8a09fbb2`
- EN: `38498ca1759f861bc1f00c6512d8cbcec1976f5c83d56fc204719f9008ad4d2b`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Graumarkt am Ring / Ring Road Grey Market (1238, MW-R69) ist am
12.12.2026 mit der exakt gebundenen `basicDesign.production.layoutCommand`
als vollständiges deutsches und englisches Kartenbild von jeweils
756 × 1056 Pixeln erzeugt. Beide fertigen PNGs wurden mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`010b32354250a2b50984e5723022559d189203230f24946e975a74c60ad0510f`
und die unveränderte CardSpec mit SHA-256
`6adac22096b3dbf167a76172e7b96d8d13e180ebe337fee9e2639def42ab0973`.

Der erste Standardsatz scheitert mit `RULE_TEXT_EXCEEDS_FRAME`: Deutsch
benötigt in Arial 23,5 Pixel. Ausschließlich `normalCardGeometry(1238)`
verwendet deshalb Agency FB mit Zeilenhöhe 1 und `rules.symbolScale: 1`.
Bildfenster 676 × 528 Pixel bei x=40/y=42, Regelbeginn x=72/y=694,
Regelbreite 606 Pixel und Textuntergrenze y=977 bleiben erhalten.
Deutsch umfasst zehn Zeilen mit 31 Pixeln, Englisch neun Zeilen mit
32,5 Pixeln; Aktions- und Credit-Symbole verwenden dieselbe Größe.
Die Textunterkanten liegen bei y=976,44 und y=958,8, sämtliche Zeilen passen
horizontal. Die vollständigen Titel verwenden 57 beziehungsweise 55,5 Pixel,
beide Typzeilen „Ressource“ / „Resource“ ohne Untertypen 33 Pixel.
Andere Kartenprofile, Regelinhalt und Werte bleiben unverändert.

Installation 1, die Vorbereitung für 1 Aktion, höchstens ein offenes
inaktives Ersatzteil aus Programm oder Hardware, die Wahl zu Beginn des
nächsten eigenen Zuges zwischen endgültigem Verkauf für 4 Credits,
direktem Einbau ohne zusätzliche Aktion mit 2 Credits Rabatt bis mindestens
0 und Rücknahme auf die Hand sowie der Heap-Verbleib beim Quellenverlust
sind vollständig lesbar. Die schwarzen Regeltext-Münzen zeigen 4, 2 und 0
weiß und zentriert. Die lokalisierten Setfußzeilen nennen MW-R69.
Die aus den Satzzeilen rekonstruierten kanonischen Texte stimmen in beiden
Sprachen vollständig mit der gebundenen Freigabe und der CardSpec überein.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Elektronikmodul mit Kühlrippen, asymmetrischem Tragebügel
und Datenkassette sowie die vollständige rostorange Transportwanne bleiben
in beiden Kartenbildern erkennbar. Ringstraße, Marktstand und Morgenlicht
erhalten die Umgebung; Architektur setzt sich natürlich hinter der Titelzone
fort. Äußere Seitenränder werden beschnitten; der generische Manifestwert
`landscape_window_near_full_frame` beschreibt keinen nahezu vollständigen
Breitenerhalt. Eine Änderung der Bildplatzierung ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Ressourcen-Kopf zeigt die helle
Installationskostenziffer 1 über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Ressourcenrahmen.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestgrößen und Satzgrenzen
sind zusätzlich programmatisch geprüft. Alle acht gemeinsamen
Satzregressionen in `scripts/lib/card-face-layout.test.mjs` bestehen.
PNG-SHA-256:

- DE: `b80d35f6e57f3b37b50b3d6dfb1ad61816a1128b64898c7aa8bfcd2e3a7437ab`
- EN: `f393430965f41a62da8c38e0784f0e7ed23807a90c46b3ed21950ade1ddc85ac`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

Ungeeichter Prüfadapter / Uncalibrated Test Adapter (1237, MW-R68) ist am
12.12.2026 mit der exakt gebundenen `basicDesign.production.layoutCommand`
als vollständiges deutsches und englisches Kartenbild von jeweils
756 × 1056 Pixeln erzeugt. Beide fertigen PNGs wurden mit
`netgrid_production.view_image` auf Textvollständigkeit, Zahlen, Lesbarkeit
und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`b9b299aa75e837c8b5e00b77d3ae129e1f1d39ddfe56832dca31ad7b29d1b248`
und die unveränderte CardSpec mit SHA-256
`49cb99f5a94cf8fbb7107b2b58db4f256812a641c42c0b10f2ad70b87064cfa8`.

Der erste Standardsatz hielt die Regelschrift ein, setzte aber die
Nullkosten-Münze nur mit 26,22 beziehungsweise 26,68 Pixeln.
`normalCardGeometry(1237)` verwendet deshalb ausschließlich für diese
Hardware `rules.symbolScale: 1`. Arial, die Standardfenster mit
676 × 528 Pixeln Bildfläche, Regelbeginn y=694, Regelbreite 606 Pixel
und Textuntergrenze y=977 bleiben erhalten. Deutsch umfasst neun Zeilen
mit 28,5 Pixeln, Englisch acht Zeilen mit 29 Pixeln; die Nullkosten-Münze
hat jeweils dieselbe Größe wie die Regelschrift. Die Textunterkanten liegen
bei y=974,28 und y=943,65; sämtliche Zeilen passen horizontal. Die
vollständigen Titel verwenden 50,5 beziehungsweise 48 Pixel, beide
Typzeilen 33 Pixel. Andere Kartenprofile bleiben unverändert.

Installation 2, Aktivierung für 0 Credits, ein eigener aktiver installierter
Icebreaker als Ziel, die vorherige Wahl zwischen +1 Stärke und W6,
kein Bonus bei 1–3, +3 Stärke bei 4–6, Begegnungsdauer und höchstens eine
Nutzung pro Run sind vollständig lesbar. Die schwarze Credit-Münze zeigt
die weiße 0 zentriert; die Typzeilen lauten „Hardware – Zufall“ und
„Hardware – Random“. Die lokalisierten Setfußzeilen nennen MW-R68.
Die aus den Satzzeilen rekonstruierten kanonischen Texte stimmen in beiden
Sprachen vollständig mit der gebundenen Freigabe und der CardSpec überein.
Regelinhalt und Werte wurden nicht geändert.

Die unveränderte Illustration von 1672 × 941 Pixeln behält beim mittigen
Füllen rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung. Das orange Prüfgerät, Analoganzeige mit Zeiger und grünem
Bereich, Umschalter, offene Seitenklappe und sichtbare Verdrahtung bleiben
in beiden Kartenbildern erkennbar. Die Werkstattumgebung setzt sich hinter
der Titelzone natürlich fort. Äußere Seitenränder werden beschnitten;
`landscape_window_near_full_frame` beschreibt hier keinen nahezu
vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung ist nach
Sichtprüfung nicht erforderlich.

Gemeinsamer Rahmenbefund: Der bestehende Hardware-Kopf zeigt die helle
Installationskostenziffer 2 über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Diese bereits
bekannte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt sichtbar;
die Karte verwendet den gebundenen Hardware-Rahmen. Die Nullkosten im
Regeltext erfüllen die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestgrößen und Satzgrenzen
sind zusätzlich programmatisch geprüft. Alle acht gemeinsamen
Satzregressionen in `scripts/lib/card-face-layout.test.mjs` bestehen.
PNG-SHA-256:

- DE: `bff788e45a41a3bf7a5ae14dcf4295563fc9cbe9d83cdfcb547b36a5cea68964`
- EN: `c14f3dfa47d1cf0061193d6b2168f018b88236bdcb52d544c3e13ac70b1fbcf4`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

Gegenlager / Backstop (1235, MW-C66) ist am 12.12.2026 mit der exakt
gebundenen `basicDesign.production.layoutCommand` als vollständiges deutsches
und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt. Beide fertigen
PNGs wurden mit `netgrid_production.view_image` auf Textvollständigkeit,
Zahlen, Lesbarkeit und Zuschnitt geprüft. Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`85a596a3d283d85aacb0bb1834ed2b744681a17375fbd0a3d479fb761f175394`
und die unveränderte CardSpec mit SHA-256
`c217be8b39352f86e9e2ee489d3fcfea391ef4bbd824f5af9f5d23cb937f5d39`.
Die PNG-Dateinamen tragen den gebundenen Slot und enden auf
`-de-85a596a3d283.png` beziehungsweise `-en-85a596a3d283.png`.

Das unveränderte silberne Upgradeprofil behält das Bildfenster 676 × 528 Pixel,
den Regelbeginn bei x=116/y=720, die Regelbreite 524 Pixel und die
Textuntergrenze y=977. Beide vollständigen Titel verwenden 57 Pixel;
„Upgrade – Leittechnik“ verwendet 44 Pixel, „Upgrade – Control System“
41,5 Pixel. Beide vollständigen Regelsätze umfassen zwei Zeilen mit
36 Pixeln. Die kleinsten Regeltext-Tokens messen 33,12 Pixel, oberhalb
der Mindestschrift von 28 Pixeln. Alle Zeilen passen vollständig in das
Regelfeld. Titel, Typzeilen, Rez 2, Trash 3 und die lokalisierten Setfußzeilen
mit MW-C66 sind lesbar und unbeschnitten. Die statische Wirkung bleibt exakt
„Das innerste ICE an diesem Fort hat +2 Stärke.“ beziehungsweise
„The innermost ice on this fort has +2 strength.“ Die aus den Satz-Tokens
rekonstruierten kanonischen Texte stimmen exakt mit der Freigabe und der
CardSpec überein. Das Upgrade-Kopfkostenfeld verwendet die ausdrücklich
erlaubte helle Rezkostenziffer; +2 Stärke ist kein Creditbetrag.
Eine kartenspezifische Änderung an Vorlage oder Text ist nicht erforderlich.

Die gebundene Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen
rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Beide gegabelten Stahlstützen, der kupferorange Druckblock, die gestützte
innere violette Schutzlamelle, die beiden blasseren äußeren Lamellen sowie
Bodenschienen und Steuerleitungen bleiben in beiden Kartenbildern erkennbar.
Das Hauptgerät liegt vollständig unterhalb der Titelüberlagerung; die äußeren
Seitenränder werden beschnitten. Der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt hier keinen nahezu vollständigen
Breitenerhalt; maßgeblich sind die numerischen Zuschnittwerte und die
Sichtprüfung. Eine Änderung der Bildplatzierung ist nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Regeltext,
Mindestschrift, Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen
sind zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `d0b39feff5c2ade85a22c4c7584dca6b571d782c71106119ad49569474d1a81c`
- EN: `e92012f0cca97b6c6b7dc013949de5ecb3627a8038aff35c6882a29ab00a7ee7`

Illustration, Prompt und Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Servicebucht / Service Bay (1229, MW-C62) ist am 12.12.2026 mit der exakt
gebundenen `basicDesign.production.layoutCommand` als vollständiges deutsches
und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt. Beide fertigen
PNGs wurden mit `netgrid_production.view_image` auf vollständigen Text, Zahlen,
Lesbarkeit und Zuschnitt geprüft. Manifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`0888a5097b589eb90e18628c652415d5be833104e92cd844afc3075cf22219e5`
und den unveränderten CardSpec-Quellenhash
`e2a9d19c08021236621ba197bbcaa50b6387b1bdcc2245f315184e91e0938799`.

Der vollständige deutsche Text benötigt im Standardsatz 20,5 Pixel und
scheitert damit an `RULE_TEXT_EXCEEDS_FRAME`. Die vorhandene Vorlage
`normalCardGeometry(1229)` verwendet deshalb ausschließlich für Servicebucht
Tw Cen MT Condensed mit Zeilenhöhe 0,9 auf Deutsch und 1 auf Englisch.
Beide Fassungen verwenden 28 Pixel Regelschrift und gleich große Symbole.
Die explizite Vorlagenoption `rules.symbolScale: 1` hält auch Aktions- und
Credit-Symbole bei mindestens 28 Pixeln; andere Profile behalten ihre
bisherige Skalierung von 92 Prozent. Der gemeinsame Satz liest diese Option
bei der Messung; der vorhandene Symbolrenderer übernimmt die gemessene Größe.
Das Upgrade-Standardbildfenster 676 × 528 Pixel, Typgrundlinie y=659,
Regelursprung x=116/y=720, Breite 524 Pixel und Untergrenze y=977 bleiben
unverändert, einschließlich der Aussparung für das Trashfeld.

Deutsch umfasst elf, Englisch zehn Regelzeilen. Die Textunterkanten liegen
jeweils bei y=971,72; sämtliche Zeilen passen horizontal. Beide Titel stehen
mit 57 Pixeln vollständig im Kopf, die Typzeilen „Upgrade – Leittechnik“ /
„Upgrade – Control System“ mit 44 beziehungsweise 41,5 Pixeln. Sichtbar sind
Rez 2, Trash 4, die Aktivierung für 1 Aktion, höchstens ein offenes inaktives
Ersatz-ICE aus Archives, beide Einbauauslöser, die innerste Installation ohne
weitere Aktion, 2 Credits Rabatt mit Minimum 0, die anschließende Annäherung
und die offene Rückgabe eines verbliebenen Ersatzteils beim Verlassen der
Installation. Die aus den Satzzeilen rekonstruierten Texte stimmen vollständig
mit der gebundenen Freigabe und der CardSpec überein. Das Credit-Symbol zeigt
weiß die 2 auf Schwarz; das Upgrade-Kopfkostenfeld verwendet die ausdrücklich
erlaubte helle Rezkostenziffer. Die lokalisierten Setfußzeilen nennen MW-C62.

Eine kompaktere Vorfassung berührte im englischen Satz mit ihrem Aktionssymbol
die darüberliegende Zeile. Die endgültige sprachabhängige Zeilenhöhe vermeidet
diesen Kontakt. Eine zusätzliche Konturprüfung mit dem gemeinsamen
Symbolrenderer bei vierfacher Auflösung findet zwischen benachbarten
Regelzeilen beider Endfassungen keine überlappenden Deckungspixel oberhalb
von 32/255 Alpha. Mindestgrößen und Satzgrenzen sind separat geprüft.

Der mittige Standardzuschnitt erhält vor der Titelüberdeckung die volle Höhe
und rund 72,06 Prozent der Breite der Illustration von 1672 × 941 Pixeln.
Genau ein Ersatzmodul, Einbauschiene, orangefarbene Verriegelungen und der
offene innere Anschluss bleiben gemeinsam erkennbar. Die industrielle
Umgebung reicht natürlich hinter die Titelzone. Äußere Seitenränder werden
beschnitten; `landscape_window_near_full_frame` ist kein numerischer Nachweis
für nahezu vollständigen Breitenerhalt. Eine Änderung der Bildplatzierung
ist nach Sichtprüfung nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger Regeltext, tatsächliche
Mindestgrößen, Satzgrenzen sowie Karten-, CardSpec- und Illustrationsbindungen
sind zusätzlich programmatisch geprüft. Alle acht gemeinsamen Satzregressionen
in `scripts/lib/card-face-layout.test.mjs` bestehen, einschließlich der neuen
DE-/EN-Gegenprobe für den vollständigen Servicebucht-Text, unveränderte
Standardfenster und mindestens 28 Pixel große Textzeichen und Symbole.
PNG-SHA-256:

- DE: `1e1b06c2190b0b5eb6600818aef14e19c204f247e3b339286847533260248bc4`
- EN: `e7e8dae108332b235e825414a0de6d6ce56788ae6835bb67a4d3dcdbffce69dc`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

Puls L-2, Logikanalysator / Pulse L-2 Logic Analyzer (1232, MW-R66)
ist am 12.12.2026 mit der exakt gebundenen
`basicDesign.production.layoutCommand` als vollständiges deutsches und
englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt. Beide fertigen
PNGs wurden mit `netgrid_production.view_image` auf Textvollständigkeit,
Zahlen, Lesbarkeit und Zuschnitt geprüft. Manifest und PNGs unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`23effcabafc3d3ca7f207ea63813686cd41c576dc1fbc41a6e2f5f1b2fe1ee83`
und den unveränderten CardSpec-Quellenhash
`a2def9756b1013463b817d82db8e5625486f5587b221bb94593bae4bff1dabbb`.

Der erste Standardsatz scheiterte für Deutsch mit
`RULE_TEXT_EXCEEDS_FRAME` bei 25,5 statt mindestens 28 Pixeln.
`normalCardGeometry(1232)` verwendet deshalb ausschließlich für diese
Hardware Agency FB mit Zeilenhöhe 1 und einer Profiluntergrenze von 30,5
Pixeln. Standardbildfenster 676 × 528 Pixel, Regelbreite 606 Pixel,
Regelbeginn y=694 und Untergrenze y=977 bleiben erhalten.
Der vollständige deutsche Satz umfasst zehn Zeilen mit 31 Pixeln, der
englische neun Zeilen mit 31,5 Pixeln. Die kleinsten Symbolgrößen betragen
28,52 beziehungsweise 28,98 Pixel; gewöhnliche Textknoten erben die
Regelschrift. Die Unterkanten y=976,44 und y=949,56 sowie sämtliche
Zeilenbreiten liegen innerhalb der Satzgrenzen. Die vollständigen Titel
verwenden 51 beziehungsweise 53 Pixel, die Hardware-Typzeilen 33 Pixel.

Installation 2, Aktivierung für 1 Aktion und 1 Credit, Zielersatz,
bedingtes Aufdecken, erste Begegnung im nächsten selbst begonnenen Run,
Senkung um 2 Stärke und sämtliche Endbedingungen sind vollständig lesbar.
Die aus den Satzzeilen rekonstruierten DE-/EN-Regeltexte stimmen mit der
gebundenen Freigabe und der aktuellen CardSpec überein. Das Aktionssymbol
und die schwarze Credit-Münze mit weißer 1 bleiben klar erkennbar.
Die lokalisierten Setfußzeilen nennen MW-R66. Regelinhalt und Werte
wurden nicht geändert.

Der mittige Zuschnitt der unveränderten Illustration von 1672 × 941 Pixeln
erhält rund 72,06 Prozent ihrer Breite und die gesamte Höhe vor der
Titelüberdeckung. Tragegriff, Gerät, Bildschirm mit Signalspuren, drei
Bedienelemente und Kabel mit Messsonde bleiben in beiden Karten gemeinsam
erkennbar. Hinter der Titelzone setzt sich die Werkstattumgebung fort.
Der generische Manifestwert `landscape_window_near_full_frame` bedeutet
hier keinen nahezu vollständigen Breitenerhalt; die Sichtprüfung erfordert
keine Änderung der Bildplatzierung.

Gemeinsamer Rahmenbefund: Der bestehende Hardware-Kopf zeigt die helle
Installationskostenziffer 2 über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt
sichtbar; diese Karte verwendet den gebundenen Hardware-Rahmen.
Die bezifferte Creditnennung im Regeltext erfüllt die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, Karten-, CardSpec- und
Illustrationsbindungen, vollständige Texte, Mindestgrößen und Satzgrenzen
sind zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `9ef164c29d6a57df8cdbf1d5633430f8132fc2da676f498c187181839a4ac7d4`
- EN: `b7b653179820c17e09435b26c25ae4447c5231202199b6051c41cbed6047bb9a`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Abnahme schließt die bei der
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten, Schriftprofile und Layoutbefunde bleiben erhalten.

Anika Pell, Sicherheitsdienst / Anika Pell, Security Officer (1233, MW-C64)
ist am 12.12.2026 mit dem exakt gebundenen Produktionsbefehl als vollständiges
deutsches und englisches Kartenbild von jeweils 756 × 1056 Pixeln gesetzt
und in beiden fertigen PNGs mit `netgrid_production.view_image` visuell geprüft.
Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/ca31090d-b660-4874-bd81-0f595ebe7d20/`
binden die freigegebene Kartenrevision
`e62f229c614628ff9fcf93cc202fe5230fbbdd1fb5c1894570b52a36fcf30fe2`
und die aktuelle CardSpec mit SHA-256
`18947fc0a43b7a89b23cb28719ffe0e5eaae7f97efa57d526b1c47c6cb565bed`.

Das unveränderte silberne Upgradeprofil behält das Bildfenster 676 × 528 Pixel,
den Regelbeginn bei x=116/y=720, die Regelbreite 524 Pixel und die
Textuntergrenze y=977. Die vollständigen Titel verwenden 43,5 Pixel auf
Deutsch und 47,5 Pixel auf Englisch; „Upgrade – Sysop“ verwendet 44 Pixel.
Beide vollständigen Regelsätze umfassen drei Zeilen mit 36 Pixeln.
Die kleinsten Regeltext-Tokens messen 33,12 Pixel, oberhalb der Mindestschrift
von 28 Pixeln. Die Textunterkanten liegen bei y=817,20; alle Zeilen passen
in die tatsächlich verfügbare Breite. Titel, Rez 2, Trash 2 und die lokalisierten
Setfußzeilen mit MW-C64 sind vollständig lesbar. Die Auszahlung von 2 Credits
nach dem ersten örtlichen erfolglosen Run-Ende in jedem Runnerzug bleibt
vollständig erhalten. Der Betrag steht weiß in einer schwarzen Münze;
das Upgrade-Kopfkostenfeld verwendet seine ausdrücklich erlaubte helle Ziffer.
Die aus den Satz-Tokens rekonstruierten kanonischen Regeltexte stimmen in
beiden Sprachen exakt mit der gebundenen Freigabe und der CardSpec überein.
Eine kartenspezifische Änderung an Vorlage oder Text ist nicht erforderlich.

Die Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen rund
72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Anikas vollständiges Gesicht, beide Hände, der bediente Hebel, die Konsole
mit Creditablage und das rote Monitorsignal bleiben in beiden fertigen
Kartenbildern erkennbar. Die industrielle Umgebung setzt sich hinter der
Titelzone natürlich fort. Äußere Seitenränder werden beschnitten; der
generische Manifestwert `landscape_window_near_full_frame` beschreibt hier
keinen nahezu vollständigen Breitenerhalt. Maßgeblich sind die numerischen
Zuschnittwerte und die Sichtprüfung. Eine Änderung der Bildplatzierung ist
nicht erforderlich.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Regeltext,
Creditbetrag, Mindestschrift, horizontale und vertikale Satzgrenzen sowie
Karten-, CardSpec- und Illustrationsbindungen sind zusätzlich programmatisch
geprüft. PNG-SHA-256:

- DE: `5c951198110a74895f9af9492b09dc929e5d11ff8e027e9fa7958eb957f66af2`
- EN: `6311f19c23cef087acc8553ff7989429f8bf87a734410c7be7568092b952f80e`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Oskar Lehn, Teilekundler / Oskar Lehn, Parts Expert (1228, MW-R64) ist am
12.12.2026 mit dem exakt gebundenen Produktionsbefehl als vollständiges
deutsches und englisches Kartenbild von jeweils 756 × 1056 Pixeln gesetzt
und in beiden fertigen PNGs mit `netgrid_production.view_image` visuell geprüft.
Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/5150b864-d208-4aad-aa1c-11c2f9ac650f/`
binden die freigegebene Kartenrevision
`0451c386ba0b73a7b2842ae19ecbe9874cc448d07a9efa41b9882f685e4d8e0c`
und die aktuelle CardSpec mit SHA-256
`4b99d5a1c698fb4b6d15a8eb40547afb005a97a64596df11e2f3701de4fb3701`.

Das unveränderte dunkle olivgrüne Ressourcenprofil behält das Bildfenster
676 × 528 Pixel, die Regelbreite 606 Pixel, den Regelbeginn bei y=694 und
die Textuntergrenze y=977. Die vollständigen Titel verwenden 51 Pixel auf
Deutsch und 52,5 Pixel auf Englisch; die Typzeilen verwenden 33 Pixel.
Beide vollständigen Regelsätze umfassen fünf Zeilen mit 36 Pixeln.
Die kleinsten Regeltext-Tokens messen 33,12 Pixel, oberhalb der Mindestschrift
von 28 Pixeln. Beide Textunterkanten liegen bei y=879,76; alle Zeilen passen
in die tatsächlich verfügbare Breite. Titel, „Ressource – Connection“ /
„Resource – Connection“, Installationskosten 1 und die lokalisierten
Setfußzeilen mit MW-R64 sind vollständig lesbar. Die erste passende
Programm- oder Hardwareinstallation im eigenen Zug, Heap oder eigene offene
Ersatzteilablage als Herkunft und das optionale Ziehen genau einer Karte
bleiben vollständig erhalten. Die rekonstruierten kanonischen Regeltexte
stimmen mit der unveränderten CardSpec und der gebundenen Freigabe überein.
Eine kartenspezifische Änderung an Vorlage oder Text ist nicht erforderlich.

Die Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen rund
72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Oskars vollständiges Gesicht, die auf den Anschlussplan zeigende Hand,
der Plan und das offene Gerät mit seiner zweiten Hand bleiben in beiden
fertigen Kartenbildern gemeinsam erkennbar. Die Szene setzt sich hinter
der Titelzone natürlich fort. Äußere Seitenränder werden beschnitten;
der generische Manifestwert `landscape_window_near_full_frame` beschreibt
hier keinen nahezu vollständigen Breitenerhalt. Maßgeblich sind die
numerischen Zuschnittwerte und die Sichtprüfung. Eine Änderung der
Bildplatzierung ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Das bestehende Ressourcen-Kopfkostenfeld zeigt
die helle Installationskostenziffer 1 über INSTALL ohne Credit-Münze.
Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
bekannte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt auch
hier sichtbar; die Karte verwendet den gebundenen vorhandenen Rahmen.
Der Regeltext dieser Karte enthält keine Creditbeträge.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Regeltext,
Mindestschrift, horizontale und vertikale Satzgrenzen sowie Karten-,
CardSpec- und Illustrationsbindungen sind zusätzlich programmatisch geprüft.
PNG-SHA-256:

- DE: `8bf82378cc2f93eabd91c1e2b25413b4d453dd0844a2823c932f62e3e1d618f1`
- EN: `943a2532b995d0c17deefe1419f4e46ff921daac5ceba4b06463e42670968085`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Nordkai Leasing / North Quay Leasing (1227, MW-C61) ist am 12.12.2026
mit dem exakt gebundenen Produktionsbefehl als vollständiges deutsches und
englisches Kartenbild von jeweils 756 × 1056 Pixeln gesetzt und in beiden
fertigen PNGs mit `netgrid_production.view_image` visuell geprüft.
Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/684b0a95-121b-46af-838d-62aa75613eea/`
binden die freigegebene Kartenrevision
`d5b9d4eec180b99fad374b552b5a4c63f8628708dd2a3dab8a7ca8750cce6178`
und die aktuelle CardSpec mit SHA-256
`fc71f871591dfdac7481e16ce4e87f93e5516d794d0ef9203a87f7bb733617ec`.

Der vorhandene Node-Platinenrahmen behält das Bildfenster 676 × 528 Pixel,
die Regelbreite 580 Pixel und die Textuntergrenze y=977. Beide vollständigen
Titel verwenden 57 Pixel, die Typzeilen 33 Pixel. Der vollständige Regelsatz
umfasst je sieben Zeilen mit 34,5 Pixeln auf Deutsch und 36 Pixeln auf Englisch.
Die kleinsten Regeltext-Tokens messen 31,74 beziehungsweise 33,12 Pixel,
oberhalb der Mindestschrift von 28 Pixeln. Die Textunterkanten liegen bei
y=954,89 und y=968,32; alle Zeilen berücksichtigen das Trashfeld und passen
in die tatsächlich verfügbare Breite. Titel, „Datenknoten – Transaktionen“ /
„Node – Transactions“, Rez 3, Trash 3 und die lokalisierten Setfußzeilen
mit MW-C61 sind vollständig lesbar. Die drei Regelabsätze erhalten den
Rez-Auslöser mit 9 Bankcredits, die Entnahme von bis zu 3 eigenen
Vorratscredits zu Beginn des eigenen Zuges und den verpflichtenden Selbsttrash
bei leerem Vorrat. Die Beträge 9 und 3 stehen weiß in schwarzen Münzen.
Der aus den Satz-Tokens rekonstruierte vollständige Rohtext stimmt in beiden
Sprachen exakt mit der gebundenen Freigabe und der unveränderten CardSpec
überein. Eine kartenspezifische Änderung an Vorlage oder Text ist nicht nötig.

Die gebundene Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen
rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Alle drei verriegelten Leasingfächer, die Ausgabeschiene, die offene Schale
mit Creditwafern und die industrielle Kaibucht bleiben in beiden fertigen
Kartenbildern erkennbar. Äußere Seitenränder werden beschnitten; der generische
Manifestwert `landscape_window_near_full_frame` beschreibt hier keinen nahezu
vollständigen Breitenerhalt. Maßgeblich sind die numerischen Zuschnittwerte
und die Sichtprüfung. Das nahezu 16:9 große Werkzeugbild benötigt keine
Änderung seiner Platzierung.

Gemeinsamer Rahmenbefund: Das vorhandene Node-Kopfkostenfeld zeigt die helle
Rezkostenziffer 3 über REZ ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt auch
hier sichtbar; die Karte verwendet den gebundenen vorhandenen Rahmen.
Beide Creditbeträge im Regeltext erfüllen die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Regeltext,
Mindestschrift, horizontale und vertikale Satzgrenzen sowie Karten-,
CardSpec- und Illustrationsbindungen sind zusätzlich programmatisch geprüft.
PNG-SHA-256:

- DE: `6c5d373a0eef3493cc825de46d572522b3d589f20212de6b956ad9b8d7f765f0`
- EN: `b54599c1ad484aabfd35cd3f073e372b7ec2add127647973441277c31d1c63a9`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Nicht meine Adresse / Not My Address (1226, MW-R63) ist am 12.12.2026
mit dem exakt gebundenen Produktionsbefehl als vollständiges deutsches und
englisches Kartenbild von jeweils 756 × 1056 Pixeln gesetzt und in beiden
fertigen PNGs mit `netgrid_production.view_image` visuell geprüft.
Ausgabemanifest und PNGs unter
`data/local/set-design-studio/produced-faces/bc41f53f-80a2-4a95-91cf-b37ce6e7216d/`
binden die freigegebene Kartenrevision
`542b993c4de4e24d5ea11a00e177a40b805bfbd56d91f964f29195ea8928c189`
und die aktuelle CardSpec mit SHA-256
`a3ab95ba6dafad5792eb9c8df6bb35503940e33557526005cd238f7b3b18789e`.

Der erste Satzlauf scheiterte sichtbar mit
`Missing explicit subtype label: hidden`. Die gemeinsame explizite
Untertypzuordnung im Renderer ergänzt dafür die freigegebenen Bezeichnungen
„Verdeckt“ und „Hidden“. Der erneut ausgeführte identische Produktionsbefehl
erzeugt beide Fassungen erfolgreich. Kartenregeln und Werte bleiben gleich;
die vorhandene Ressourcen-Vorlage benötigt keine Geometrieänderung.

Das dunkle olivgrüne Ressourcenprofil behält das Bildfenster 676 × 528 Pixel,
den Regelbeginn bei y=694 und die Textuntergrenze y=977. Beide vollständigen
Titel verwenden 57 Pixel, die Typzeilen 33 Pixel und der Regelsatz 36 Pixel.
Die kleinsten Regeltext-Tokens messen 33,12 Pixel und liegen über der
Mindestschrift von 28 Pixeln. Beide Fassungen umfassen vier Regelzeilen
mit Textunterkante y=835,48. Vollständige Titel, „Ressource – Verdeckt“ /
„Resource – Hidden“, Installationskosten 1 und die lokalisierten Setfußzeilen
mit MW-R63 sind lesbar. Verdeckte Installation, freiwillige Reaktion vor
mindestens einem Tag, Selbsttrash als Kosten, Vermeidung genau eines dieser
Tags und Ziehen genau einer Karte bleiben vollständig erhalten. Die
Selbsttrash-Kosten werden gemäß dem gemeinsamen Symbolvertrag als
Abfalleimer-Symbol vor dem Doppelpunkt gesetzt. Die rekonstruierten
kanonischen Regeltexte stimmen in beiden Sprachen exakt mit der Freigabe
und der unveränderten CardSpec überein; kein Text wird abgeschnitten.

Die gebundene Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen
rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Zustellfach, abkippende helle Adressfolie, einzelner roter Ortungspunkt,
dunkler Abwurfschacht und frischer Informationsstreifen bleiben in beiden
fertigen Kartenbildern gemeinsam sichtbar. Die tiefe Position der Folie
funktioniert im tatsächlichen Ressourcenfenster; eine Änderung des Zuschnitts
ist nicht erforderlich. Äußere Seitenränder werden beschnitten; der generische
Manifestwert `landscape_window_near_full_frame` beschreibt hier keinen nahezu
vollständigen Breitenerhalt. Maßgeblich sind die numerischen Zuschnittwerte
und die Sichtprüfung.

Gemeinsamer Rahmenbefund: Das bestehende Ressourcen-Kopfkostenfeld zeigt
die helle Installationskostenziffer 1 über INSTALL ohne Credit-Münze.
Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
bekannte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt auch hier
sichtbar; die Karte verwendet den gebundenen vorhandenen Rahmen. Der
Regeltext dieser Karte enthält keine Creditbeträge.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Regeltext,
Selbsttrash-Symbole, Mindestschrift, horizontale und vertikale Satzgrenzen
sowie Karten-, CardSpec- und Illustrationsbindungen sind zusätzlich
programmatisch geprüft. PNG-SHA-256:

- DE: `eb957d9dd4c3e25c628bbe5eb160e939c32b7eb53424ead34ea02b115928c849`
- EN: `2f7f26d14704ed58e0bdd65c83e15f03bf1b3e807d852ff16e80b873c7110a27`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Spindel S-2 / Spindle S-2 (1225, MW-R62) ist am 12.12.2026 mit dem exakt
gebundenen Produktionsbefehl als vollständiges deutsches und englisches
Kartenbild von jeweils 756 × 1056 Pixeln gesetzt und in beiden fertigen PNGs
mit `netgrid_production.view_image` visuell geprüft. Ausgabemanifest und PNGs
unter `data/local/set-design-studio/produced-faces/f78ebae9-3fd3-4c3f-9c66-b5e41244b459/`
binden die freigegebene Kartenrevision
`ed5166dcd2a52249a943ae8c75b9eafc9a711d92f40bf43620ea281652400333`
und die aktuelle CardSpec mit SHA-256
`e4c2720fa066102c4b120574370274278b17b8662cc783a6f9bab425b6066a86`.
Das gemeinsame Decoderprofil behält das Bildfenster 676 × 528 Pixel,
den Regelbeginn bei y=694 und die Textuntergrenze y=977. Beide vollständigen
Titel verwenden 57 Pixel, die Typzeilen 33 Pixel und der Regelsatz 36 Pixel.
Die kleinsten Regeltext-Tokens messen 33,12 Pixel und liegen über der
Mindestschrift von 28 Pixeln. Deutsch umfasst fünf, Englisch vier Regelzeilen;
die Textunterkanten liegen bei y=879,76 beziehungsweise y=835,48.

Titel, Programmtyp mit lokalisiertem Icebreaker-Untertyp, 1 MU,
Installationskosten 4, Grundstärke 2 und die lokalisierten Setfußzeilen mit
MW-R62 sind vollständig lesbar. Die Hardwarebedingung mit +2 Stärke für
diesen Zug sowie beide getrennten bezahlten Fähigkeiten sind vollständig:
1 Credit für 1 Code-Gate-Subroutine und 1 Credit für +1 Stärke für diese
Begegnung. Die Creditbeträge stehen weiß in schwarzen Münzen; Code-Gate
beziehungsweise code gate ist fett gesetzt. Wortlaut, Zahlen und Wirkung
stimmen mit der CardSpec und der freigegebenen Kartenrevision überein.
Text und Stärkefeld überdecken sich nicht. Eine kartenspezifische Änderung
an Vorlage oder Regeltext ist nicht erforderlich.

Die Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen rund
72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Schwebende kupferfarbene Spindel, angeschlossenes kleines Hardwaremodul,
leuchtende Verbindungen und rechter Entschlüsselungsring bleiben in beiden
Kartenfenstern gemeinsam erkennbar. Äußere Seitenränder werden beschnitten;
der generische Manifestwert `landscape_window_near_full_frame` beschreibt
hier keinen nahezu vollständigen Breitenerhalt. Maßgeblich sind die
numerischen Zuschnittwerte und die Sichtprüfung. Das gebundene, nahezu
16:9 große Werkzeugbild benötigt keine Änderung seiner Platzierung.

Gemeinsamer Rahmenbefund: Das bestehende Icebreaker-Kopfkostenfeld zeigt
die helle Installationskostenziffer 4 über INSTALL ohne Credit-Münze.
Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
bekannte Abweichung der gemeinsamen Kopfkostenpräsentation bleibt auch
hier sichtbar; die Karte verwendet den gebundenen vorhandenen Rahmen.
Beide Creditbeträge im Regeltext erfüllen die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Regeltext,
Mindestschrift, horizontale und vertikale Satzgrenzen sowie Karten-,
CardSpec- und Illustrationsbindungen sind zusätzlich programmatisch geprüft.
PNG-SHA-256:

- DE: `08db6719af76de67daa33918d1e87641bda8c9fcfaced72a43bff8c6edac2af6`
- EN: `f27b7af9079f8665d39a254b0cf521a1132070aa980500c4610a2d3bcca41822`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Diese Layoutabnahme schließt die bei
Illustrationserstellung noch offene Rahmen- und Zuschnittprüfung ab.
Vorhandene Karten und ihre Layoutbefunde bleiben erhalten.

Hat noch Restwert / Still Worth Something (1224, MW-R61) ist am 12.12.2026
mit dem exakt gebundenen Produktionsbefehl als vollständiges deutsches und
englisches Kartenbild von jeweils 756 × 1056 Pixeln gesetzt und in beiden
fertigen PNGs visuell geprüft. Ausgabemanifest und PNG-Dateinamen unter
`data/local/set-design-studio/produced-faces/c28279e6-334f-4a65-bf22-6f49c3c19715/`
binden die Kartenrevision
`b01d98c390657a6e8e2af3c9d935e61ebb8ca744b22786712f45522038449ca1`
und die aktuelle CardSpec mit SHA-256
`39ebf7071ef185b3292c93fd05a8a8e149bc3ce00ec917364b75da050c18f8bd`.
Das unveränderte dunkle Prep-Profil behält das Bildfenster 676 × 528 Pixel,
den Regelbeginn bei y=694 und die Textuntergrenze y=977. Beide Fassungen
verwenden 57 Pixel für den vollständigen Titel, 33 Pixel für die Typzeile
und 36 Pixel Regelschrift. Die kleinsten Regeltext-Tokens messen 33,12 Pixel
und liegen über der Mindestschrift von 28 Pixeln. Deutsch umfasst vier,
Englisch fünf Regelzeilen; ihre Textunterkanten liegen bei y=832,24
beziehungsweise y=875,44. Spielkosten 0, genau 1 eigene installierte Hardware
als zusätzliche Spielkosten, schwarze 4-Credit-Münze, anschließendes Ziehen
von 1 Karte und lokalisierte Setfußzeile mit MW-R61 sind vollständig lesbar.
Wortlaut und freigegebene Wirkung bleiben unverändert.

Die gebundene Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen
rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Gebrauchtes Gerät, Kupferkontakte, freies Kabelende mit Stecker, beide
Austauschhände, Annahmeschale und Bezahlung bleiben gemeinsam erkennbar.
Äußere Seitenränder werden beschnitten; der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt hier keinen nahezu vollständigen
Breitenerhalt. Maßgeblich sind die numerischen Zuschnittwerte und die
Sichtprüfung beider fertigen Karten. Das bereits gebundene, nahezu 16:9 große
Werkzeugbild wird unverändert verwendet. Eine Änderung von Vorlage, Text
oder Zuschnitt ist nicht erforderlich. Illustration, Prompt und beide
Illustrationsmanifeste einschließlich ihrer `brief`-Felder bleiben unverändert;
diese Layoutabnahme schließt die bei Illustrationserstellung noch offene
Rahmen- und Zuschnittprüfung ab.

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

Der normale Bestand umfasst 116 Karten mit je einer deutschen und englischen
Vollkarte sowie der französischen Argus-Fassung. Titel, Regeltext, Werte,
Untertypen, MU und Einzigartigkeit kommen aus den aktuellen CardSpecs. Die
Satzmessung prüft alle 233 Fassungen einschließlich Fettdruck und Hinweisen.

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
dieses Standardprofil. Die sieben Wartungsfenster-Operations verwenden
denselben Rahmen in DE/EN. Einmal durchwischen verwendet nach der Regeltextkürzung wie die übrigen
Operations das Standardfenster; beide Sprachen erreichen 28,5 Pixel.

Einsatzprotokoll / Incident Log (728, MW-C57) ist am 07.12.2026 mit dem
exakt gebundenen Produktionsbefehl als vollständiges deutsches und englisches
Kartenbild von jeweils 756 × 1056 Pixeln gesetzt und in beiden fertigen PNGs
visuell geprüft. Ausgabemanifest und PNG-Dateinamen unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`2244db5fbcdba867a69062479c4d56a09edce7d312f32e7f67f3ab513ad1f7ed`;
der CardSpec-Quellenhash lautet
`5b96ba439dd4264f1c8eaf4a95f01586505ac46cb8519d8deae9780590ac5764`.
Das unveränderte Operationsprofil verwendet das Bildfenster 676 × 528 Pixel
und die Textuntergrenze y=957. Der Satz erreicht 32 Pixel auf Deutsch und
36 Pixel auf Englisch; die kleinsten Regeltext-Tokens messen 29,44
beziehungsweise 33,12 Pixel und liegen über der Mindestschrift von 28 Pixeln.
Die sieben deutschen beziehungsweise sechs englischen Regelzeilen reichen
vollständig bis y=956,84 beziehungsweise y=947,04. Titel mit 57 Pixeln,
Typzeile, Spielkosten 1, schwarze 3-Credit-Münze, Bedingung von mindestens
1 begonnenen Run im letzten Runnerzug, anschließende freiwillige Wahl von
Trace 3 und die Erfolgsfolge von 1 Tag sowie die lokalisierten Setfußzeilen
mit MW-C57 sind lesbar und unbeschnitten. Die Regeltexte stimmen mit der
freigegebenen Kartenfassung überein; eine Änderung der Vorlage oder Texte
ist nicht erforderlich.

Die Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen rund
72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Vorfallsregister mit Ringschiene und Verbindungsdaten, Creditwafer im
Ausgabefach, Datenspule, Abtastlinse und aufrechter Handhebel bleiben in
beiden Kartenfenstern erkennbar. Äußere Seitenränder werden beschnitten;
der generische Ausgabewert `landscape_window_near_full_frame` beschreibt
hier keinen nahezu vollständigen Breitenerhalt. Maßgeblich sind die
numerischen Zuschnittwerte und die Sichtprüfung. Das bereits gebundene,
nahezu 16:9 große Werkzeugbild wird unverändert verwendet. Illustration,
Prompt und beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder
bleiben in dieser Layoutstufe unverändert; die Layoutabnahme schließt die
dort aus der Illustrationsstufe noch offen beschriebene Prüfung ab.

Außendienstbudget / Field Operations Budget (727, MW-C56) ist am 06.12.2026
mit dem exakt gebundenen Produktionsbefehl als vollständiges DE-/EN-Kartenbild
von jeweils 756 × 1056 Pixeln gesetzt und in beiden fertigen PNGs visuell geprüft.
Die Bilder und ihr Ausgabemanifest unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`2feb0985c94fe99315c2f916fbe81773efcf8d28c9d39a2714fb4d857d53164f`
und die aktuelle CardSpec mit SHA-256
`84d687facb99cf4317823c479a79715f0d1d57affded9a346c26aac3c0e1f176`.
Das normale Kupferprofil behält das Bildfenster 676 × 528 Pixel,
die Regelgrundlinie y=717 und die Textuntergrenze y=957.
Der Satz meldet in beiden Sprachen Regelschrift 36 Pixel; die kleinsten
Regeltext-Tokens messen 33,12 Pixel und liegen über der Mindestschrift von
28 Pixeln. Deutsch umfasst fünf, Englisch sechs vollständige Regelzeilen;
die Textunterkanten liegen bei y=902,76 beziehungsweise y=947,04.
Die vollständigen Titel mit 57 beziehungsweise 52,5 Pixeln, Typzeile,
Spielkosten 2, Wahl beim Spielen, schwarze 5-Credit-Münze, Bedingung von
mindestens 1 Tag, 3 Körperschaden und lokalisierte Setfußzeile mit MW-C56
sind lesbar und unbeschnitten. Die Wahlpunkte bleiben getrennt.
Die Illustration von 1672 × 941 Pixeln behält beim mittigen Füllen rund
72,06 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Hand, einzelner Creditwafer, Geldschale, beide Kofferverschlüsse,
Schutzhandschuh und Ortungspunkt bleiben in beiden Kartenfenstern erkennbar.
Der generische Ausgabewert `landscape_window_near_full_frame` beschreibt
hier keinen nahezu vollständigen Breitenerhalt; maßgeblich sind die
numerischen Zuschnittwerte und die Sichtprüfung. Eine Anpassung von
Vorlage, Regeltext oder Zuschnitt ist nicht erforderlich.
Illustrationsmanifeste und Prompt bleiben unverändert; die Layoutabnahme
schließt die dort aus der Illustrationsstufe noch offen beschriebene Prüfung ab.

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
Eine vergrößerte Textfläche ist dafür nicht mehr nötig. Die unveränderte
Illustration zeigt wieder Steueranlage, Energieverbindung und ICE-Verteidiger
im vollständigen Standardbildfenster.

Hinterausgang / Back Exit (700, MW-C40) verwendet nach der Textkürzung
wieder das Standardbildfenster 676 × 528 Pixel und die Regelgrundlinie y=720.
Die deutsche Fassung erreicht 32,5 Pixel, die englische 34 Pixel.

Bitte ausweisen / Identification, Please (725, MW-C54) ist am 06.12.2026
mit dem gebundenen Produktionsbefehl als vollständiges DE-/EN-Kartenbild
von jeweils 756 × 1056 Pixeln gesetzt und in beiden PNGs visuell geprüft.
Beide Fassungen binden die Kartenrevision
`5ad12b71ca51d9eab0be7e910e3ca4909b73d5a94eef31e8406995a15b92654c`
und die aktuelle CardSpec mit SHA-256
`4aae40eb157c1b6b81d0787663527ae49166bb715e5f55b1ae279bcb9dfa46ad`.
Das normale silberne Upgradeprofil behält sein Bildfenster 676 × 528 Pixel
und die Regelgrundlinie y=720. Der Satz meldet in beiden Sprachen
Regelschrift 36 Pixel; die kleinsten Regeltext-Tokens messen 33,12 Pixel
und liegen über der Mindestschrift von 28 Pixeln. Deutsch umfasst fünf,
Englisch vier vollständige Regelzeilen. Beide Titel, Upgrade-Typzeile,
Rez 2, Trash 3, die Zahlungsalternative mit schwarzer 2-Credit-Münze,
1 Tag und die lokalisierte Setfußzeile mit MW-C54 sind lesbar und unbeschnitten.
Die 1420 × 1108 Pixel große Illustration behält beim mittigen Füllen
rund 99,90 Prozent ihrer Breite und ihre volle Höhe vor der Titelüberdeckung.
Scanner, Handkontakt, Zahlungsschlitz, Creditwafer, Aufzeichnungsleitung
und offener Durchgang bleiben in beiden Kartenfenstern erkennbar.
Eine Anpassung von Vorlage, Text oder Zuschnitt ist nicht erforderlich.
Illustrationsmanifeste und Prompt bleiben unverändert; die Layoutabnahme
schließt die dort aus der Illustrationsstufe noch offen beschriebene Prüfung ab.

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
| Agenda     |      8 | 40/42 · 676 × 528               | 103/708 · 563 · 977, Rundung rechts  | Entwicklungsbedarf, Agendapunkte            |
| ICE Wall / Code Gate | 10 | 366/42 · 350 × 964          | 65/244 · 281 · 746                   | Rezkosten, Untertypen, Stärke               |
| ICE Sentry |      5 | 40/42 · 676 × 522               | 90/676 · 598 · 982, Rundung links   | Rezkosten, Untertypen, Stärke               |
| Node       |     10 | 40/42 · 676 × 528               | 96/694 · 580 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Upgrade    |      7 | 40/42 · 676 × 528               | 116/720 · 524 · 977, Trashgehäuse rechts | Rezkosten, Trashkosten                   |
| Operation  |     11 | 40/42 · 676 × 528               | 104/717 · 548 · 957                 | Ausspielkosten                              |
| Programm   |      9 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Technikfenster ohne Stärkewert |
| Icebreaker |      9 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Stärke |
| Hardware   |      9 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten                         |
| Ressource  |      9 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, Untertypen             |
| Prep       |     13 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |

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
| C09 Bastion / Bastion | ursprüngliches Querbild                               | Das wiederholte Verbundplattenmotiv verträgt den schmalen Ausschnitt.                                     |
| C10 Charon                      | `type-variants/mw-c10-turnstile-portrait-v1.png`      | Hauptspindel, drei Dreharme und die Energielinie bleiben erkennbar.                                       |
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

Alle 100 Karten und 200 DE-/EN-Fassungen sind gegen das Standardfenster
vermessen. 198 Fassungen erreichen mindestens 28 Pixel. Nur Helix R-4
behält die ausdrücklich freigegebenen festen 23,5 Pixel bei unverändertem
Standardfenster. Kein normales Kartenbild verwendet eine vergrößerte Textbox.

Zwölf Karten besitzen gekürzte, mechanisch unveränderte DE-/EN-Regeltexte.
Alle anderen CardSpec-Felder bleiben erhalten. Die vollständigen gesetzten
Texte einschließlich Symbole und Fettdruck sind gegen die Autorenquellen
geprüft; die 24 neuen Bilder verwenden die bestehenden Illustrationen.

| Karte | DE / EN in px |
| --- | --- |
| Kaltarchiv | 29 / 31 |
| Einmal durchwischen | 28,5 / 28,5 |
| Hinterausgang | 32,5 / 34 |
| Notfallwagen | 36 / 36 |
| Wechselschacht | 32 / 32,5 |
| Phantomsender | 35 / 35 |
| Boxenteam | 29 / 29 |
| Vorschuss | 32,5 / 35,5 |
| Narkose | 34,5 / 36 |
| Störenfried | 31 / 31 |
| Brechstange | 32 / 36 |
| Leibwächter | 31,5 / 35 |

Die normalen Bilder und ihre tatsächlichen SHA-256-Hashes führt
data/card-assets/maintenance-window/cards.images.json. Die gegenübergestellten
vorherigen und neuen Fassungen liegen als beauftragte lokale Bildausgabe unter
docs/Berichte/Kartentexte-Wartungsfenster-2026-12-04/.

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

Die 98 DE-/EN-Bilder aller 49 Runnerkarten verwenden vollständige aktuelle
CardSpec-Texte mit mindestens 28 Pixeln und Standardfenster. Die größeren
Sprachprofile sind entfernt. Preps verwenden einen
Zeilenabstand von 1,2. Schriftfarben,
Titel-/Kostenfassungen und Stärkefeld gehören zur jeweiligen Materialpalette.
Die Typ-Trennlinie bleibt oberhalb der ersten Regelzeile; das gemeinsame
Kreisaussparungsprofil hält den Regeltext vom Stärkefeld frei. Die
[Runner-Bildübersicht](../runner-frames/README.md) zeigt den vollständigen Bestand.

## Bezahlter Stresstest / Paid Stress Test: Layoutprüfung

Bezahlter Stresstest / Paid Stress Test (730, MW-R50) ist am 07.12.2026 mit
der exakt gebundenen `basicDesign.production.layoutCommand` als vollständiges
deutsches und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt
und mit `netgrid_production.view_image` in beiden fertigen PNGs geprüft.
Die Bilder und ihr Ausgabemanifest unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`32f961ac296446f2ef7462182b2d7fb87bcac4e8faf6889ab03ab7b6a81f90cc`
und die aktuelle CardSpec mit SHA-256
`b0c2832c574fc07cef7fbd81f8b076a9eb15110cd04d266a27c21605e2862d61`.
PNG-Signaturen, Abmessungen sowie Bild-, Illustrations- und Quellenhashes
sind zusätzlich programmatisch geprüft.

Das unveränderte Prep-Standardprofil behält das Bildfenster 676 × 528 Pixel
und die Regelgrundlinie y=694. Beide Titel erreichen 57 Pixel, die Typzeile
33 Pixel und die Regelschrift 36 Pixel. Die kleinsten Regeltext-Tokens
messen 33,12 Pixel und liegen über der Mindestschrift von 28 Pixeln.
Die zwei vollständigen Regelzeilen enden bei y=745,84 vor der Satzgrenze
y=977. Titel, Prep-Typzeile, Spielkosten 0, zuerst 2 Netzschaden und danach
5 Credits sowie die lokalisierten Setfußzeilen mit MW-R50 sind lesbar und
unbeschnitten. Die schwarze Credit-Münze enthält die weiße 5 vollständig.
Die gesetzten DE-/EN-Regeltexte entsprechen der freigegebenen Kartenfassung.
Eine Änderung von Vorlage, Werten oder Texten ist nicht erforderlich.

Die bereits gebundene Illustration von 1672 × 941 Pixeln bleibt unverändert.
Der mittige Zuschnitt erhält rund 72,06 Prozent ihrer Breite und ihre volle
Höhe vor der Titelüberdeckung. Vollständiger Kopf mit Zöpfen, beide Hände,
Hebel, Neuralverbindung, violettweißer Impuls und Vergütung hinter der
Ausgabeklappe bleiben in beiden Kartenfenstern erkennbar. Natürliche
Industriearchitektur füllt den Bereich unterhalb der Titelleiste.
Der generische Ausgabewert `landscape_window_near_full_frame` beschreibt
hier keinen nahezu vollständigen Breitenerhalt; maßgeblich sind die
numerischen Zuschnittwerte und die Sichtprüfung. Das nahezu 16:9 große
Werkzeugbild behält die in der Illustrationsstufe dokumentierte
Formatabweichung. Beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder sowie Illustration und Prompt bleiben unverändert;
diese Layoutabnahme schließt die dort noch offen beschriebene Prüfung ab.

## Splitterfänger / Fragment Catcher: Layoutprüfung

Splitterfänger / Fragment Catcher (733, MW-R53) ist am 06.12.2026 mit der
exakten gebundenen `basicDesign.production.layoutCommand` als vollständiges
deutsches und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt
und mit `netgrid_production.view_image` in beiden fertigen PNGs geprüft.
Ausgabeverzeichnis: `data/local/set-design-studio/produced-faces/`.
Beide Bilder und das Ausgabemanifest binden die Kartenrevision
`0db75f08d619496e6ad8c5a030235375628c0b854d7e5f1edf3c0c9dba8f2867`
und die unveränderte CardSpec mit SHA-256
`dc237b941ade0c53adabaa600470812474b96853f8d62d2ab018f682b162811b`.

Das Standard-Hardwareprofil behält das Bildfenster 676 × 528 Pixel und
sein 606 Pixel breites Regelfeld mit Untergrenze y=977. Beide Titel erreichen
57 Pixel, die Typzeilen 33 Pixel. Die Regelschrift beträgt DE 30,5 und
EN 32,5 Pixel; die tatsächlich kleinsten Haupttext-Tokens messen 28,06
beziehungsweise 29,9 Pixel und erreichen die Mindestschrift von 28 Pixeln.
Die fünf deutschen beziehungsweise sechs englischen Haupttextzeilen enden
bei y=874,44 beziehungsweise y=927,575. Ihre größte Breite beträgt
603,60 beziehungsweise 589,49 Pixel. Der vollständige Abschaltungshinweis
bleibt gemäß Satzvertrag kleiner und kursiv mit 23,18 beziehungsweise
24,7 Pixeln und endet in beiden Sprachen bei y=977; der definierte
Markername bleibt darin fett. Es gibt keinen Überlauf.

Die vollständigen Titel, Hardware-Typzeile, Installation 2, maximale
Handgröße +2, Überlastung gegen bis zu 2 Netz- oder Körperschaden desselben
Effekts, Wartung für 1 Aktion plus 1 Credit und die lokalisierte Setfußzeile
mit MW-R53 sind lesbar und unbeschnitten. Die schwarze Credit-Münze zeigt
ihren Betrag vollständig; das Aktionssymbol bleibt erkennbar. Der gesetzte
DE-/EN-Text einschließlich Hinweis entspricht nach Normalisierung der
Satzumbrüche vollständig der gebundenen Fassung. Der englische Handbonus
bricht vor der Zahl 2 um; der vollständige Satz bleibt eindeutig lesbar.

Die unveränderte Illustration `mw-r53-fragment-catcher-v1.png` mit
1672 × 941 Pixeln wird mittig mit `xMidYMid slice` gesetzt. Vor der
Titelüberdeckung bleiben rund 72,06 Prozent ihrer Breite und die gesamte
Höhe erhalten. Beide Griffe, cyanfarbene Speicherfächer, Schutzlamellen,
Splitterkontakt und Werkbank bleiben gemeinsam erkennbar; die Titelzone
überdeckt nur Umgebung. Der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt keinen nahezu vollständigen
Breitenerhalt; maßgeblich sind die numerischen Zuschnittwerte und die
Sichtprüfung. Die bereits dokumentierte geringfügige Rohformatabweichung
von 16:9 erfordert keine Layoutausnahme. Eine kartenspezifische Anpassung
von Vorlage, Geometrie, Text oder Zuschnitt ist nicht erforderlich.

PNG-Signaturen, Abmessungen, tatsächliche Dateihashes, CardSpec- und
Illustrationsbindung, vollständiger DE-/EN-Satz, Mindestschrift und
horizontale sowie vertikale Satzgrenzen sind programmatisch geprüft.
PNG-SHA-256:

- DE: `fd9c941f7cda0c9adb478ec81d9a5e6bb3e5b6da9a6b7fd1a72d1a7bb3ada68f`
- EN: `ac010b104a0eed613fa93b250362d9e93f8ff2e5787543e05ec9be644e0560f5`

Beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder sowie
Illustration und Prompt bleiben bytegleich zum Eingang dieser Layoutstufe.
Der dortige damalige Hinweis auf die ausstehende Layoutprüfung bleibt
als Stand bei Illustrationserstellung erhalten; die Abnahme steht hier.
Mechanik und abgenommene Implementierung bleiben unverändert.

## Bauchredner / Ventriloquist: Layoutprüfung

Bauchredner / Ventriloquist (1219, MW-R57) ist am 06.12.2026 mit der exakt
gebundenen `basicDesign.production.layoutCommand` als vollständiges deutsches
und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt und mit
`view_image` in beiden fertigen PNGs visuell geprüft. Ausgabeverzeichnis:
`data/local/set-design-studio/produced-faces/`. Beide Bilder und das dortige
Manifest binden die Kartenrevision
`37da1ca1e266025be15dc26e5a594a6ce8e914a780b449e87a6a10fdb83e670b`
und die unveränderte CardSpec mit SHA-256
`32dcdca85670fbeeddd23c067e4b9fe793d76c304b5c63385c87927a4fb8801f`.

Das normale Decoderprofil behält das Bildfenster 676 × 528 Pixel und die
feste Textuntergrenze y=977. Die Regelschrift beträgt DE 32,5 und EN 36 Pixel;
die kleinsten Haupttext-Tokens messen 29,9 beziehungsweise 33,12 Pixel und
liegen über der Mindestschrift von 28 Pixeln. Der vollständige gedruckte
Abschaltungshinweis bleibt gemäß Satzvertrag kleiner und kursiv mit
24,7 beziehungsweise 26 Pixeln. Beide Hinweise enden bei y=977 und umfließen
das Stärkefeld; die Hauptregeln enden bei y=897,675 beziehungsweise y=924,04.
Beide Titel, Typzeile, Installationskosten 4, 1 MU, Stärke 2, Bruchkosten 1,
Stärkekosten 2 für +3, Tracebeginn vor Zahlungen, +4 Link nur für diesen
Trace sowie Wartung für 1 Aktion und 2 Credits sind vollständig lesbar und
unbeschnitten. Die Credit-Münzen und das Aktionssymbol behalten ihre Beträge.

Der mittige Standardzuschnitt der Illustration von 1672 × 941 Pixeln erhält
rund 72,06 Prozent ihrer Breite und die gesamte Höhe vor Titelüberdeckung.
Keramikmaske, cyanfarbene zweite Stimme, Mundverbindung, Ortungsstrahl,
glühende Halsspule und untere Decoderfortsätze bleiben gemeinsam erkennbar.
Die Titelzone überdeckt nur Bildumgebung. Keine kartenspezifische Anpassung
von Text, Vorlage oder Zuschnitt ist erforderlich. Beide Illustrationsmanifeste
und ihre `brief`-Felder bleiben bytegleich zum Eingang dieser Layoutstufe.
Der dortige damalige Hinweis auf die ausstehende Layoutprüfung bleibt erhalten.

Der erste direkte Node-Aufruf scheiterte beim nativen CardSpec-Import mit
`ERR_UNSUPPORTED_DIR_IMPORT`: Die TypeScript-Quelle importiert das öffentliche
Kartenmodul über einen Verzeichnispfad. Der Renderer lädt diese Quelle nun
mit dem vorhandenen `tsImport` aus `tsx/esm/api` statt mit dem nativen
ESM-Import. Damit funktioniert der unveränderte Produktionsbefehl ohne
zusätzliche Startargumente oder Änderung der CardSpec. Die Profilwahl bleibt
an den strukturierten Brechzielen der CardSpec gebunden.

PNG-Signaturen, Abmessungen, Dateihashes, CardSpec- und Illustrationsbindung,
vollständige gesetzte Sprachtexte, Satzgrenzen und die Ausgabe über
`cardPreviewCatalog` / `cardPreviewBytes` sind programmatisch geprüft.
Alle 15 bestehenden Tests aus `card-preview-quality.test.ts` bestehen.
PNG-SHA-256:

- DE: `019a6b45ae5d862af0afb7558c2824e157c9e38bd013801266bb37a3cd06228b`
- EN: `751ef01a115b642ea1e875795320b2e373707ac504611b09d71ba4a9650b875c`

## Rückkanal / Return Channel: Layoutprüfung

Rückkanal / Return Channel (1216, MW-R55) ist am 07.12.2026 mit der exakt
gebundenen `basicDesign.production.layoutCommand` als vollständiges deutsches
und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt. Beide
fertigen PNGs wurden mit `netgrid_production.view_image` betrachtet.
Ausgabeverzeichnis: `data/local/set-design-studio/produced-faces/`.
Das Ausgabemanifest und beide Dateinamen binden die Kartenrevision
`46f62082d8799690a3e2fba6621752a1246db4c613d34d8a11819d5af362b9f2`;
der unveränderte CardSpec-Quellenhash lautet
`3f463b4143d11571024a5a5297b84fe7014f860156f3950fb75b5ba73cc68b0b`.

Der dunkle Hardware-Stahlrahmen mit Messing und rechter Warnleiste behält
sein Standardbildfenster 676 × 528 Pixel und das 606 Pixel breite Regelfeld
mit Untergrenze y=977. Beide Titel erreichen 57 Pixel, die Typzeilen 33 Pixel.
Die tatsächlich geerbte SVG-Regelschrift beträgt DE 28 und EN 31,5 Pixel;
die erste Grundlinie liegt bei y=686 beziehungsweise y=690. Deutsch umfasst
acht, Englisch sieben vollständige Regelzeilen. Ihre Unterkanten y=972,44
und y=973,5 sowie die größten Zeilenbreiten 597,64 und 593,56 Pixel bleiben
innerhalb der Satzgrenzen. `layout.lines[].items[].size` bezeichnet hier
die mit 0,92 skalierte Symbolgröße (25,76 beziehungsweise 28,98 Pixel),
nicht die geerbte Schriftgröße der normalen SVG-Textknoten. Der deutsche
Regeltext erreicht die Mindestschrift von 28 Pixeln ohne Unterschreitung.

Titel, Installation 3, Hardware-Typzeile, +1 MU, sofortige Erstbefüllung mit
2 Credits, Auffüllen aus der Bank auf 2 zu Beginn jedes eigenen Zuges und
ausschließliche Verwendung für Linkerhöhungen bei Traces sind vollständig
lesbar und unbeschnitten. Die schwarze Credit-Münze zeigt die weiße 2;
beide lokalisierten Setfußzeilen führen MW-R55. Alle vier Regelabsätze
stimmen nach Normalisierung der Satzumbrüche mit der gebundenen Fassung
überein. Untertypen oder Einzigartigkeitshinweise werden nicht ergänzt.
Eine kartenspezifische Änderung von Vorlage, Werten oder Text ist nicht nötig.

Die unveränderte Illustration `mw-r55-return-channel-v1.png` mit
1672 × 941 Pixeln wird mittig mit `xMidYMid slice` gesetzt. Vor der
Titelüberdeckung bleiben rund 72,06 Prozent ihrer Breite und die gesamte
Höhe erhalten. Modulfront, cyanfarbene Speicherwafer, beide bernsteinfarbenen
Reservezellen, kupferne Rückleitung, beide Keramiksockel und der Anschluss
zum Rig bleiben gemeinsam erkennbar. Die Titelleiste überdeckt Umgebung.
Die bereits dokumentierte geringfügige Abweichung vom Rohformat 16:9
verlangt keine Änderung des Zuschnitts. Der generische Ausgabewert
`landscape_window_near_full_frame` bedeutet hier keinen nahezu vollständigen
Breitenerhalt; maßgeblich sind die numerischen Werte und die Sichtprüfung.

Gemeinsamer Rahmenbefund: Der Hardware-Kopf zeigt die Installationskosten
als helle 3 direkt über INSTALL, ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Diese vorhandene
Abweichung betrifft die gemeinsame Kopfkostenpräsentation; Rückkanal
verwendet unverändert den vorhandenen Hardware-Rahmen. Die bezifferte
Creditnennung im Regeltext verwendet die vorgeschriebene Münze.

PNG-Signaturen, Abmessungen, Dateihashes, Karten- und Illustrationsbindung,
CardSpec-Quellenhash, vollständiger DE-/EN-Satz und horizontale sowie
vertikale Satzgrenzen sind zusätzlich programmatisch geprüft.
PNG-SHA-256:

- DE: `70fecaec0b3b6ae141bce665a80c8cc7988ca0ed8127d69fe0524a02bcaaec7f`
- EN: `5c28bc0a906817d52b64c05566f80af10b8440d2e7a4bbc8120e4780007166e8`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben bytegleich zum Eingang dieser Layoutstufe. Der dortige
Hinweis auf eine ausstehende Layoutprüfung beschreibt den Stand bei
Illustrationserstellung; die abgeschlossene Prüfung steht hier.
Die abgenommene Implementierung und die Rendererquellen bleiben unverändert.

## Erzeugung und Studioanzeige

Im Checkout mit installiertem Workspace, installierten Studio-Abhängigkeiten
und vorhandenem Chromium:

```powershell
node studio/app/scripts/render-type-card-previews.mjs
```

Der Renderer liest ausschließlich die normale Studio-Sitzung und den aktuellen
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

## Verschleißmarker in regulären Kartenbildern

Die sieben betroffenen Karten drucken auf Deutsch **Verschleißmarker**
und auf Englisch **wear counter**, einschließlich ihrer gebeugten Formen
und der zugehörigen Reparaturtexte. Der gemeinsame Satz hebt den vollständigen
Markernamen fett hervor. Überlastungsmarker behalten ihre Bezeichnung und
Hervorhebung. Englisch verwendet für den Zustand **wear** beziehungsweise **worn ICE**.

Alle 14 deutschen und englischen Bilder sind mit 756 × 1056 Pixeln visuell geprüft;
vollständiger Wortlaut, PNG-Hash und CardSpec-Quellenhash sind gebunden.
Die festen Textflächen und ihre Mindestschriften bleiben erhalten:

| Karte | Profilschrift (px) | Unterkante DE / EN / Satzgrenze (px) |
| --- | ---: | ---: |
| Lastregler | 28 | 972,68 / 972,68 / 977 |
| Maultier | 36 | 974,44 / 974,44 / 982 |
| Betrieb auf Verschleiß | 33,5 | 975,68 / 975,68 / 977 |
| Spundwand | 36 | 718,84 / 636,04 / 746 |
| Mara Voss, Außendienst | 36 | 968,32 / 879,76 / 977 |
| Dr. Keens Diagnose | 36 | 835,48 / 791,20 / 977 |
| Kavitation | 36 | 968,32 / 924,04 / 977 |

Die Profilschrift bezeichnet den nominalen Satzwert des jeweiligen Rahmens.
Normale Bilder verwenden die aktuellen CardSpecs; die Studio-Kartenrevision
bindet weiterhin die Herkunft der Illustration.

## Betrieb auf Verschleiß: Standard-Agendafenster

Betrieb auf Verschleiß / Running on Borrowed Time (702, MW-C41) verwendet
das unveränderte Standardprofil für Agenden: Bildfenster 676 × 528 Pixel,
Typgrundlinie y=660 und Regelgrundlinie y=708. Der kurze aktuelle
CardSpec-Text passt in beiden Sprachen mit 33,5 Pixeln in die
feste Textbox. Das eigene Druckprofil mit verkleinertem Bildfenster und
Arial Narrow entfällt.

„Nach dem Werten“ / „Once scored“ bezeichnet die dauerhafte Agenda-Fähigkeit.
Gerezztes ICE mit Verschleißmarkern hat die zusätzliche letzte Subroutine
kontinuierlich, auch außerhalb einer Begegnung. Mit dem letzten entfernten
Marker entfällt sie sofort. Der besondere Begegnungsbeginn und sein
Klammerhinweis entfallen; Überlastung folgt der gemeinsamen Abschaltregel.
Reparatur steht mit eigenem Absatz linksbündig und mit Abstand unter der
Subroutine und nennt die Zielwahl ausdrücklich. Preise und Agendawerte
bleiben unverändert.

Beide vollständigen Sprachfassungen sind mit dem gemeinsamen Renderer aus
der aktuellen CardSpec gesetzt, auf vollständigen Text und Mindestschrift
geprüft und visuell gesichtet. Der mittige Zuschnitt erhält die gesamte
Bildhöhe und etwa 96 Prozent der Bildbreite. Aktive Netzmembran,
zusätzlicher Kupferriegel und Ersatzteil auf dem Servicewagen bleiben sichtbar.

## Helix R-4: Geräteporträt im Node-Rahmen

Die Bildquelle darf eine explizite `framePlacement` mit oberem Abstand
`topInset` und vertikalem SVG-Bildanker `fit` führen. Der Renderer setzt diese
Platzierung innerhalb des bestehenden Bildfensters um und hält sie im
Bildnachweis fest. Rahmen, Titel, Kosten und Regeltext bewegen sich dadurch
nicht. Ohne diese Einstellung gilt der normale mittige Bildausschnitt.

Helix R-4 verwendet seit der Nutzerfreigabe vom 01.12.2026 das große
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
Helix R-4 behält mit seiner freigegebenen kleineren Schrift das normale
Bildfenster; alle übrigen Nodes behalten die Lesbarkeitsmarke von 28 Pixeln.
Papierfläche, Querträger und Anschlussmodule folgen derselben Geometrie.

Die gemeinsame Quelle `scripts/lib/node-card-frame.mjs` ist Teil des
Renderquellenhashs. Node-Hintergrund, Blueprint und Typvorschau verwenden
dieselbe Quelle. Die Sichtprüfung umfasst alle zwölf Bilder einschließlich
der langen Helix R-4-Fassungen; die gezielten Layout-, Bildplatzierungs-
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
Phantomsender, Aster B-3, Aktentresor, Reservestation und Stellwerk besitzen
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

## Sanduhr: mittiger Zuschnitt im Code-Gate-Rahmen

Die Layoutprüfung zur Kartenrevision
`0ca8990472485eac2ba5e9be2238f47713036c56f163a176859709cbd3061342`
verwendet die Originalillustration `mw-c44-hourglass-v1.png` mit
880 × 1787 Pixeln im Standardbildfenster 350 × 964. Der mittige Zuschnitt
erhält die gesamte Bildhöhe und rund 73,7 Prozent der Breite. Beide
Glaskammern, Sandstrom, Notfallring und Servicepanel bleiben sichtbar;
seitliche Keramiküberstände dürfen am Bildrand angeschnitten sein.

Die vollständig gerenderten DE-/EN-Karten wurden im Layoutauftrag am
04.12.2026 gesichtet: Titel, Rez 3, Stärke 4, beide Wahlmodi, Wartung für
1 Aktion und 2 Credits sowie der vollständige Überlastungshinweis bleiben
lesbar und unbeschnitten. Die gemessene Hauptschrift beträgt 31,5 Pixel
in Deutsch und 34 Pixel in Englisch. Bild, Standardrahmen und freigegebene
Wirkung benötigen dafür keine Änderung.

Der Wiederholungslauf mit der exakt gebundenen `layoutCommand` erzeugt beide
756 × 1056-Pixel-PNGs unter `data/local/set-design-studio/produced-faces/`.
Die erneute Sichtprüfung bestätigt den Befund. Das Ausgabemanifest bindet
beide Bilder und ihre Illustration an die oben genannte Kartenrevision;
PNG-Signaturen, Maße, Dateihashes, CardSpec-Quellenhash, vollständige Regeln
und Satzgrenzen sind geprüft. Die PNG-SHA-256 lauten:

- DE: `c7cac443d7f2970e1460cd7cde1339afdf708d08dce000f62e912c486e292640`
- EN: `7d6e3cda1ef2024e7ff27c5c81c32ca9f0d7248d2e61ee0cf79314ee21d359dd`

Der automatisch aus der Bildquelle übernommene Status `needs_visual_review`
im Ausgabemanifest bleibt unverändert; die abgeschlossene Sichtprüfung
steht hier in der Layoutquelle. Bildmanifest und Illustration wurden im
Wiederholungslauf nicht verändert.

## Mara Voss: Zuschnitt im Standard-Node-Rahmen

Die Layoutprüfung zur Kartenrevision
`332e76ed669d5f9d96e78ebde28d5a6f3c4c95863dfd3f86ac3a8789466031fb`
verwendet die Originalillustration `mw-c47-mara-voss-field-service-v1.png`
mit 1448 × 1086 Pixeln im Standardbildfenster 676 × 528. Der mittige
Zuschnitt erhält die gesamte Bildhöhe und rund 96 Prozent der Breite.
Gesicht, beide Hände, Werkzeugkontakt, Servicepanel, Werkzeugkoffer und
zweites Netztor bleiben sichtbar.

Die vollständig gerenderten DE-/EN-Karten wurden im Layoutauftrag am
04.12.2026 gesichtet: Vollständige Regeln, Rez 2, Trash 3 und Sammelnummer
MW-C47 sind lesbar und unbeschnitten. Beide Fassungen passen mit 36 Pixeln
Regelschrift in die feste Standardtextbox einschließlich ihrer Aussparung
für das Trashfeld. Rahmen, Illustration und freigegebene Wirkung benötigen
dafür keine Änderung.

Der Wiederholungslauf mit der exakt gebundenen `layoutCommand` erzeugt beide
756 × 1056-Pixel-PNGs unter `data/local/set-design-studio/produced-faces/`.
Beide fertigen Bilder wurden erneut mit `netgrid_production.view_image`
gesichtet. Das Ausgabemanifest bindet beide Sprachfassungen und die Illustration
an die oben genannte Kartenrevision. PNG-Signaturen, Maße, tatsächliche
Dateihashes, CardSpec-Quellenhash, vollständiger DE-/EN-Regelwortlaut und
Satzgrenzen sind geprüft. Die PNG-SHA-256 lauten:

- DE: `056c2ca30095ef1d557c8bdd418734d35f03090a2dfa5549c88102905f4b9579`
- EN: `d96e9430cd8a268783017ef45599d7fb5b6ee0e800f4231975f44054208b8330`

Bildmanifest und Illustration bleiben gegenüber dem Layout-Eingangsstand
bytegleich. Die abgeschlossene Sichtprüfung steht ausschließlich hier in
der Layoutdokumentation; Bildquelle und freigegebene Wirkung bleiben erhalten.

## Rechenzeit zu vermieten: Layoutprüfung

Kartenrevision: `bee1542a94c9792481f0b7355520584acbdf32abac6d7571fef5b6e66919b9e5`.
Bildquelle: `mw-c45-cycles-for-lease-v1.png`.

Beide vollständigen DE-/EN-Kartenbilder mit dem gebundenen Produktionsbefehl gerendert und mit view_image geprüft: Titel, vollständige Regeln einschließlich der Anfangsausnahme, Rez 2 und Trash 3 sind lesbar und unbeschnitten. Der Standardzuschnitt erhält Rechenschränke, Mieterterminals, Zugangstor und Zahlungskapsel bei etwa 96 Prozent Bildbreite. Beide Fassungen verwenden 36 Pixel Regelschrift im unveränderten Node-Rahmen. PNG-Signaturen, 756 × 1056 Pixel, Bildprüfsummen, vollständige Satztexte sowie CardSpec- und Artefaktbindung geprüft; keine kartenspezifische Layoutausnahme erforderlich.

Der Wiederholungslauf mit der exakt gebundenen `layoutCommand` bestätigt
Satz und Sichtprüfung. Beide PNGs liegen unter
`data/local/set-design-studio/produced-faces/`. Ihre SHA-256 lauten:

- DE: `a1f5b520ab6e032440a6cbe369a70f07aca7500d9c36a703d592145272966290`
- EN: `4127aaa66020da8c7c9e5e07878468c9a5fc525597a050e71927b1a06cba3100`

Das Illustrationsmanifest bleibt zum Eingang dieser Layoutstufe bytegleich.
Sein damaliger Hinweis auf die ausstehende Layoutprüfung beschreibt weiterhin
den Stand der Illustrationserstellung; die aktuelle Abnahme steht hier.

## Kreuzkupplung: Layoutprüfung im Standard-Upgrade-Rahmen

Kartenrevision: `c8d33dd94709ad58b707e13ce7fafedae2d6e5e8aa40f1d7b318b8da5e7dc8e5`.
Bildquelle: `mw-c48-cross-coupling-v1.png`, 1447 × 1087 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
unter `data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder
wurden am 04.12.2026 mit `netgrid_production.view_image` gesichtet: Titel,
vollständiger Regeltext, Rez 3, Trash 3, Austausch für 2 Credits und MW-C48
sind lesbar und unbeschnitten. Die Regelschrift beträgt 33,5 Pixel auf Deutsch
und 34 Pixel auf Englisch; der Text bleibt vollständig innerhalb der festen
Textbox und außerhalb des Trashfelds. Der mittige Standardzuschnitt im
676 × 528-Pixel-Bildfenster erhält die gesamte Bildhöhe und rund 96,2 Prozent
der Breite. Gekreuzte Routingbrücken, vier Anschlüsse, mechanischer Riegel
und beide Netztore bleiben sichtbar. Eine Layoutausnahme ist nicht nötig.

PNG-Signaturen, 756 × 1056 Pixel, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext, Satzgrenzen, CardSpec-Quellenhash und Bindung beider Bilder
samt Illustration an die Kartenrevision sind geprüft. PNG-SHA-256:

- DE: `eee718caed82804bf6d43e92b7ece41c34d2c4f2840462fada13fc38f1e773c5`
- EN: `994287b76724773a42441c87308618d03c16b915a58268412821ba77d8c37f90`

Illustration, Bildmanifest, Rahmen und freigegebene Wirkung bleiben erhalten.
Der Hinweis auf eine ausstehende Layoutprüfung im Illustrationsmanifest
beschreibt dessen Erstellungsstand; die abgeschlossene Sichtprüfung steht hier.

## Stimmgabel: Layoutprüfung im Standard-Icebreaker-Rahmen

Kartenrevision: `fbe46d44c3e55ffff81c0da79fb572e2afee279e5d3f292cb7ccb7795c845b1c`.
Bildquelle: `mw-r41-tuning-fork-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
unter `data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder
wurden am 04.12.2026 mit `netgrid_production.view_image` gesichtet: Titel,
Installation 3, 1 MU, Stärke 3, beide vollständigen Fähigkeiten und MW-R41
sind lesbar und unbeschnitten. Der Doppelbruch für 1 Credit behält die
Stärkevoraussetzung und das begegnete Code-Gate als Ziel; die zweite Fähigkeit
kostet 2 Credits für +1 Stärke bis zum Begegnungsende. Beide Fassungen
verwenden 36 Pixel Regelschrift, oberhalb der Mindestgröße von 28 Pixeln.
Schwarze Credit-Münzen, Typzeile und Stärkedial bleiben klar voneinander
getrennt; der vollständige Regeltext endet vor dem Stärkefeld.

Der mittige Standardzuschnitt im 676 × 528-Pixel-Bildfenster erhält die gesamte
Bildhöhe und rund 96 Prozent der Breite. Beide Zinken, Griff, Resonanzwellen
und beide Verriegelungskontakte bleiben sichtbar. Eine kartenspezifische
Layoutausnahme ist nicht nötig; der gemeinsame dunkle Icebreaker-Rahmen passt.

PNG-Signaturen, 756 × 1056 Pixel, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext sowie CardSpec-Quellenhash und Bindung beider Bilder samt
Illustration an die Kartenrevision sind geprüft. PNG-SHA-256:

- DE: `2a8429cee51999a41756b97b7091a9329f612e84fd944bd4b7ea415a5dd147a1`
- EN: `618bb40a7b222bc322490a446cf01979f6aca8691b5b6261e53911b4cbdc9253`

Illustrationsmanifeste und ihr `brief`-Feld bleiben unverändert. Der dortige
Hinweis auf eine ausstehende Layoutprüfung beschreibt den Stand bei der
Illustrationserstellung; die abgeschlossene Prüfung steht in dieser Layoutquelle.

## Brechstange und Leibwächter im Standardfenster

Beide Icebreaker verwenden das vollständige Bildfenster 676 × 528 Pixel und
die Regelgrundlinie y=694. Brechstange erreicht 32 Pixel (DE) / 36 Pixel (EN),
Leibwächter 31,5 Pixel (DE) / 35 Pixel (EN). Ihre vier Fähigkeiten, Kosten,
Stärke und MU bleiben erhalten. Der normale Stärkenvergleich gilt auch für
Brechstanges Gesamtbruch. Haupttext und kleine kursive Abschaltungshinweise
bleiben außerhalb des Stärkefelds. Die Illustrationen bleiben unverändert;
der Standardzuschnitt zeigt wieder mehr vom vorhandenen Motiv.

## Dr. Keens Diagnose: Layoutprüfung im Standard-Programmrahmen

Kartenrevision: `e1c7be3b68824cdc13edcfa3bfbdc18a9bc4c3aff68a02bb185ab6f519190cc6`.
Bildquelle: `mw-r43-dr-keens-diagnosis-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
unter `data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder
wurden am 04.12.2026 mit `netgrid_production.view_image` gesichtet: Titel,
Installation 2, Programm mit 1 MU, vollständige Begegnungsbedingung mit
mindestens 1 Verschleißmarker, +2 Stärke für die eigenen aktiven installierten
Icebreaker und MW-R43 sind lesbar und unbeschnitten. Die definierten
Markernamen und Icebreakerreferenzen stehen fett; Zahlen und übriger
Effekttext bleiben regulär. Die Karte erhält weder Icebreaker-Untertyp
noch Stärkefeld oder Einzigartigkeitshinweis.

Der gemeinsame dunkle Programmrahmen passt ohne kartenspezifische Ausnahme:
Bildfenster 676 × 528 Pixel, Regelbeginn bei y=694. Beide Sprachfassungen
verwenden nominal 36 Pixel Regelschrift; die tatsächlich gesetzten Textsegmente
haben 33,12 Pixel und liegen damit ebenfalls über der Mindestschrift von
28 Pixeln. Der vollständige deutsche Text umfasst vier Zeilen und endet
bei y=835,48; Englisch umfasst drei Zeilen und endet bei y=791,20.
Beide bleiben innerhalb der unteren Satzgrenze y=977 und der verfügbaren
Zeilenbreite. Helle Schrift, dunkle Textfläche und grüne Typfassung bieten
klaren Kontrast ohne Überschneidung mit Rahmen oder Illustration.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96 Prozent der Breite. Diagnoselinse, vergrößerter Riss, Lichtverbindung
zum tatsächlich beschädigten ICE und beide separaten Runnerwerkzeuge
bleiben erkennbar. Die Titelleiste verdeckt keine zentrale Motivhandlung.

PNG-Signaturen, 756 × 1056 Pixel, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext, Satzgrenzen, aktueller CardSpec-Quellenhash und Bindung
beider Bilder samt Illustration an die Kartenrevision sind geprüft.
PNG-SHA-256:

- DE: `918a28b5b18d6d5760f86fcd699660ef49352ee6281a73f82dc0102ce63023b4`
- EN: `10774790c0fbce0ca52f81f5a42026b31c31e087f886413a620f2af8599f1465`

Die Illustrationsmanifeste und ihr `brief`-Feld bleiben unverändert. Der
dortige Hinweis auf eine ausstehende Layoutprüfung beschreibt den Stand
bei der Illustrationserstellung. Die abgeschlossene Prüfung steht in dieser
Layoutquelle; CardSpec, Illustration und freigegebene Wirkung bleiben erhalten.
Keine Abweichung von den aktuellen Rahmen- und Satzvorgaben ist erforderlich.

## Koffer für alle Fälle: Layoutprüfung im Standard-Hardwarerahmen

Kartenrevision: `c3f2a7d67aefa4c20a38e0135ce868659f6c9b953f09ad9c5a49cb10c4e59700`.
Bildquelle: `mw-r45-for-the-next-breakdown-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
unter `data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder
wurden am 04.12.2026 mit `netgrid_production.view_image` gesichtet: Titel,
Installation 1, Hardware-Typzeile und alle drei Regelabsätze sind vollständig
lesbar und unbeschnitten. Der Installationsvorrat von 3 Credits erscheint
als schwarze Münze mit weißem zentriertem Betrag. Bankherkunft, freiwillige
Verwendung ausschließlich für normale Wartungsaktionen eigener installierter
Karten und verpflichtender Selbsttrash bei leerem Vorrat bleiben in beiden
Sprachen vollständig erhalten. Die Fußzeilen zeigen den jeweiligen Settitel
und MW-R45; MU-, Stärke- und Einzigartigkeitsfelder werden nicht hinzugefügt.

Der gemeinsame dunkle Hardware-Rahmen mit Stahl, Messingbeschlägen und
Warnkerben benötigt keine kartenspezifische Anpassung. Das Standardbildfenster
bleibt 676 × 528 Pixel groß. Beide Sprachfassungen verwenden nominal 33 Pixel
Regelschrift; die tatsächlich gesetzten Textsegmente haben 30,36 Pixel und
liegen ebenfalls über der Mindestschrift von 28 Pixeln. Je sieben Textzeilen
enden mit ihrer gemessenen Unterkante bei y=972,82 innerhalb der Satzgrenze
y=977. Alle Zeilen passen in die verfügbare Breite von 606 Pixeln. Die helle
Schrift bleibt auf der dunklen Textfläche klar erkennbar, mit Abstand zu
Rahmen und Fußzeile. Titelgrößen: 51 Pixel (DE), 53,5 Pixel (EN).

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96 Prozent der Breite. Geöffneter Koffer, alle drei Verbrauchspakete,
Tragegriff, Scharniere und Messingverschlüsse bleiben erkennbar. Die
Titelleiste verdeckt keine wesentlichen Teile des Koffers; Werkbank,
Arbeitslicht und Regenfenster erhalten den räumlichen Zusammenhang.

PNG-Signaturen, 756 × 1056 Pixel, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext gegen die aktuelle CardSpec, Satzgrenzen und aktueller
CardSpec-Quellenhash sind geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision. PNG-SHA-256:

- DE: `ac4c80f089bc65c3a8bd2c4f63160d6a5313aea6a89681755962c2d087992210`
- EN: `54f288a1072ad71a29a5fb98b2850adcba175eabe97e74247f6855804b71d732`

Beide Illustrationsmanifeste bleiben gegenüber dem Eingang dieser
Layoutstufe bytegleich, einschließlich aller `brief`-Felder. Der dortige
Hinweis auf eine ausstehende Layoutprüfung beschreibt den Stand bei der
Illustrationserstellung. Die abgeschlossene Prüfung steht in dieser
Layoutquelle; CardSpec, Illustration und freigegebene Wirkung bleiben erhalten.
Keine Abweichung von den aktuellen Rahmen- und Satzvorgaben ist erforderlich.

## Kavitation: Layoutprüfung im Standard-Programmrahmen

Kartenrevision: `c20bca613293073db504d2deaaaa3b0728d2f4d18a437f768b16c7fbb7e91e4a`.
Bildquelle: `mw-r44-cavitation-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
unter `data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder
wurden am 04.12.2026 mit `netgrid_production.view_image` gesichtet: Titel,
Installation 3, Programm mit 1 MU und vollständige Regeln sind lesbar und
unbeschnitten. Einmal pro Run, unmittelbares Passierfenster, gerezztes ICE
mit mindestens 1 Subroutine, vollständiges Brechen in derselben Begegnung,
freiwillige Zahlung von 2 Credits und anschließende Vergabe von genau
2 Verschleißmarkern bleiben in beiden Sprachen erhalten. Die schwarze
Credit-Münze zeigt die weiße zentrierte 2; die definierten Markernamen
stehen fett. Die Fußzeilen nennen den jeweiligen Settitel und MW-R44.
Die Karte erhält weder Virus- oder Icebreaker-Untertyp noch Stärkefeld
oder Einzigartigkeitshinweis.

Der gemeinsame dunkle Programmrahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel und Regelbeginn bei y=694 bleiben
im Standardprofil. Beide Sprachfassungen verwenden nominal 36 Pixel
Regelschrift; die tatsächlich gesetzten Textsegmente haben 33,12 Pixel
und liegen über der Mindestschrift von 28 Pixeln. Deutsch umfasst sieben
Zeilen mit gemessener Unterkante y=968,32; Englisch umfasst sechs Zeilen
mit Unterkante y=924,04. Alle Zeilen passen in die verfügbare Breite von
606 Pixeln und bleiben innerhalb der unteren Satzgrenze y=977. Helle
Schrift, dunkles Regelfeld und grüne Typfassung bieten klaren Kontrast;
Rahmen und Fußzeile überdecken keinen Text.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96 Prozent der Breite. Das schwebende mintfarbene Runnerprogramm mit
Kupferkern, seine gerichteten Druckwellen, beide Hohlraumgruppen und das
offene Tor bleiben sichtbar. Die beschädigte Keramik-Kupfer-Verteidigung
steht weiterhin aufrecht und zeigt aktive Signale. Die Titelleiste verdeckt
keine zentrale Motivhandlung.

PNG-Signaturen, 756 × 1056 Pixel, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext gegen die aktuelle CardSpec, Satzgrenzen und aktueller
CardSpec-Quellenhash sind geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision. PNG-SHA-256:

- DE: `cb41e74252da34c87b94d75c6b66d0b3585d35bee792e70dababd3f5595143f5`
- EN: `9ee85b353cffadef08e10feeccda5ef2c10f0abae5192c57baa40d121b157c90`

Beide Illustrationsmanifeste bleiben gegenüber dem Eingang dieser
Layoutstufe bytegleich, einschließlich aller `brief`-Felder. Der dortige
Hinweis auf eine ausstehende Layoutprüfung beschreibt den Stand bei der
Illustrationserstellung. Die abgeschlossene Prüfung steht in dieser
Layoutquelle; CardSpec, Illustration und freigegebene Wirkung bleiben erhalten.
Keine Abweichung von den aktuellen Rahmen- und Satzvorgaben ist erforderlich.

## Nachtapotheke / All-Night Pharmacy: Layoutprüfung

Nachtapotheke / All-Night Pharmacy (732, MW-R52) ist am 07.12.2026 mit der
exakt gebundenen `basicDesign.production.layoutCommand` als vollständiges
deutsches und englisches Kartenbild von jeweils 756 × 1056 Pixeln erzeugt.
Beide fertigen PNGs wurden mit `netgrid_production.view_image` betrachtet.
Die Bilder und ihr Ausgabemanifest unter
`data/local/set-design-studio/produced-faces/` binden die Kartenrevision
`5109886ffe3104a3efb7cfb89c6f462f1a0f769eb4b3763995183e9cab41fd77`
und die aktuelle CardSpec mit SHA-256
`1157ae661c21e024cf34c8c10173beb4108048aecd6e36a66294e13fe8468069`.

Beide vollständigen Titel mit 57 Pixeln, Typzeilen mit 33 Pixeln,
Installation 3 und lokalisierte Setfußzeilen mit MW-R52 sind lesbar und
unbeschnitten. Die bezahlte Dreierziehung zeigt ein Aktionssymbol und eine
schwarze Credit-Münze mit weißer zentrierter 1. Die anschließende optionale
Ziehung von 1 Karte nach dem ersten tatsächlich erlittenen Schaden eines
Zuges ist in beiden Sprachfassungen vollständig erhalten. Die englische
Schlusszeile „1 card.“ gehört vollständig zur Reaktion. Untertypen und ein
Einzigartigkeitshinweis werden nicht ergänzt.

Der gemeinsame dunkle Ressourcenrahmen mit olivfarbenen Kabelzügen behält
das Standardbildfenster 676 × 528 Pixel und den Regelbeginn bei y=694.
Beide Sprachen erreichen nominal 36 Pixel Regelschrift; die kleinsten
Regeltext-Tokens messen 33,12 Pixel und liegen über der Mindestschrift von
28 Pixeln. Je vier Regelzeilen bleiben innerhalb der verfügbaren Breite von
606 Pixeln; die gemessene Unterkante y=835,48 liegt vor der Satzgrenze y=977.
Helle Schrift, Typzeile, Installation und Fußzeile bleiben klar getrennt.
Eine Anpassung von Vorlage oder freigegebenem Regeltext ist nicht erforderlich.

Die gebundene Illustration von 1672 × 941 Pixeln wird unverändert verwendet.
Der mittige Standardzuschnitt erhält rund 72,06 Prozent ihrer Breite und die
volle Höhe vor der Titelüberdeckung. Beide Gesichter, die ausgestreckten
Hände, das Tablett mit Versorgungspäckchen, Flasche und Verband sowie die
Apothekenschubladen bleiben in beiden Kartenfenstern erkennbar. Die
Titelleiste verdeckt keine entscheidende Handlung. Das bereits gebundene,
nahezu 16:9 große Werkzeugbild weicht geringfügig vom exakten Seitenverhältnis
ab; ein anderer Zuschnitt ist nicht erforderlich. Der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt hier keinen nahezu vollständigen
Breitenerhalt; maßgeblich sind die numerischen Zuschnittwerte und die Sichtprüfung.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext gegen
die freigegebene Fassung, Satzgrenzen sowie CardSpec- und Illustrationshash
sind zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `cf6e200765b07361bbff531197c8fafee0de7829c3a9b467a3ca677ba58e59f5`
- EN: `aa98c3e3c54e55673b55b62fd86495c6be62cacb6a56d4dcbe63598d10d720db`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Der dortige Hinweis auf eine ausstehende
Layoutprüfung beschreibt den Stand bei Illustrationserstellung; die
abgeschlossene Prüfung steht hier.

## Offene Rechnung: Layoutprüfung im Standard-Ressourcenrahmen

Offene Rechnung / An Open Tab (734, MW-R54) ist am 07.12.2026 mit der
exakt gebundenen `layoutCommand` als vollständiges deutsches und englisches
Kartenbild von jeweils 756 × 1056 Pixeln gesetzt. Beide fertigen PNGs wurden
mit `netgrid_production.view_image` betrachtet. Die Ausgabedateien und ihr
Manifest unter `data/local/set-design-studio/produced-faces/` binden die
Kartenrevision
`31ddb2f5378b24df2b3a63b197b6d9302df534e17f533c54b8bd8a7506408762`
und den aktuellen CardSpec-Quellenhash
`1b8b4e2392e05471e3caec94009cb05fc7acb6b0da1614407a23a5966dcf4dd7`.

Beide Titel mit 57 Pixeln, Typzeile mit 33 Pixeln, Installation 2 und
lokalisierte Setfußzeile mit MW-R54 sind vollständig lesbar und unbeschnitten.
Der erste erfolgreiche Run im eigenen Zug, die freiwillige Aufnahme von
1 Tag und die an den tatsächlichen Erhalt durch diese Fähigkeit gebundene
Auszahlung von 4 Credits bleiben in beiden Sprachfassungen vollständig
erhalten. Die schwarze Credit-Münze zeigt die weiße zentrierte 4.
Es gibt keinen Untertyp und keinen Einzigartigkeitshinweis.

Der unveränderte dunkle Ressourcenrahmen mit olivfarbenen Kabelzügen behält
das Bildfenster 676 × 528 Pixel und den Regelbeginn bei y=694. Beide Sprachen
erreichen nominal 36 Pixel Regelschrift; die kleinsten Satz-Tokens messen
33,12 Pixel und liegen über der Mindestschrift von 28 Pixeln. Deutsch umfasst
fünf, Englisch vier Regelzeilen. Ihre gemessenen Unterkanten y=879,76 und
y=835,48 bleiben innerhalb der Satzgrenze y=977 und der Breite von 606 Pixeln.
Auf Deutsch steht die vollständige 4-Credit-Münze mit Schlusspunkt auf einer
eigenen letzten Zeile; es fehlt kein Text.

Die gebundene Illustration von 1672 × 941 Pixeln wird unverändert verwendet.
Der mittige Standardzuschnitt erhält rund 72,06 Prozent ihrer Breite und die
volle Höhe vor der Titelüberdeckung. Beide Hände, die ausgezahlten
Creditwafer, Daumenkontakt, bernsteinfarbene Verbindung zur Aufzeichnungsspule
und cyanfarbene Datenkapsel neben dem Cyberdeck bleiben in beiden fertigen
Rahmen sichtbar. Die Titelleiste verdeckt keine entscheidende Handlung.
Das nahezu 16:9 große Werkzeugbild weicht geringfügig vom exakten
Seitenverhältnis ab; eine Änderung des Zuschnitts ist nicht erforderlich.
Der generische Ausgabewert `landscape_window_near_full_frame` bedeutet hier
keinen nahezu vollständigen Breitenerhalt; maßgeblich sind die numerischen
Zuschnittwerte und die Sichtprüfung.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext gegen
die freigegebene Fassung, Satzgrenzen und CardSpec-Quellenhash sind geprüft.
PNG-SHA-256:

- DE: `cd7425dc05827f356aaf6553d8bb9eb9d2111ad657b4543af184c494fcba112f`
- EN: `7b19df3928f30da70778b5fbf3abfd0e8dec8d94b1bcb58abf6dd0a61df86c13`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben gegenüber dem Eingang der Layoutstufe bytegleich.
Der dortige Hinweis auf eine ausstehende Layoutprüfung beschreibt den Stand
bei Illustrationserstellung; die abgeschlossene Prüfung steht hier.
CardSpec, freigegebene Wirkung und Vorlagen benötigen keine Änderung.

## Lena zahlt pünktlich: Layoutprüfung im Standard-Ressourcenrahmen

Kartenrevision: `08549b5de5099d09b992668cf7ffaf2fbe5f1c700e7f0e7cea816ef0a2fceedc`.
Bildquelle: `mw-r47-lena-pays-on-time-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
unter `data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder
wurden am 04.12.2026 mit `netgrid_production.view_image` gesichtet: Titel,
Installation 1, Ressource ohne Untertypen und vollständiger Regeltext sind
lesbar und unbeschnitten. Zugbeginn, Gewinn von 1 Credit und mindestens
1 begonnener Run im letzten eigenen Zug bleiben in beiden Sprachen erhalten.
Die schwarze Credit-Münze zeigt die weiße zentrierte 1. Die Fußzeilen nennen
den jeweiligen Settitel und MW-R47. Ein Einzigartigkeitshinweis wird nicht
hinzugefügt.

Der gemeinsame dunkle Ressourcenrahmen mit olivfarbenen Kabelzügen benötigt
keine kartenspezifische Anpassung. Bildfenster 676 × 528 Pixel und Regelbeginn
bei y=694 bleiben im Standardprofil. Beide Sprachen verwenden nominal
36 Pixel Regelschrift; die tatsächlich gesetzten Textsegmente haben
33,12 Pixel und liegen über der Mindestschrift von 28 Pixeln. Je drei Zeilen
bleiben innerhalb der verfügbaren Breite von 606 Pixeln; die gemessene
Unterkante y=791,2 liegt deutlich vor der Satzgrenze y=977. Helle Schrift auf
dunklem Grund, Typzeile, Installation und Fußzeile bleiben klar getrennt.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96 Prozent der Breite. Beide Gesichter, Lenas ausgestreckte Hand mit der
Zahlung, die empfangende Hand des Runners, Cyberdeck und nasse Tasche bleiben
sichtbar. Die Titelleiste verdeckt keine zentrale Motivhandlung.

PNG-Signaturen, 756 × 1056 Pixel, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext gegen die aktuelle CardSpec, Satzgrenzen und aktueller
CardSpec-Quellenhash sind geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision. PNG-SHA-256:

- DE: `529168f6fd565f4c6cd0ed84e3a39ef14a33e133f113747f8862239e5d92a3cb`
- EN: `b90d2b06ceea0a84dc6a80b6f3fa6f2d2c8c84bb322002cf5c49dbe37358ec0b`

Die Illustrationsmanifeste einschließlich ihrer `brief`-Felder bleiben in
dieser Layoutstufe unverändert. Der dortige Hinweis auf eine ausstehende
Layoutprüfung beschreibt den Stand bei Illustrationserstellung; die
abgeschlossene Prüfung steht hier. CardSpec, Illustration und freigegebene
Wirkung bleiben erhalten. Keine Abweichung von den aktuellen Rahmen- und
Satzvorgaben ist erforderlich.

## Kestrel M-2: Layoutprüfung im Standard-Hardwarerahmen

Kartenrevision: `1f13660888de6eabdac0cc1ff41f47b3189e2591b8b4aeb926a1aef2a5eca3a2`.
Bildquelle: `mw-r46-kestrel-m-2-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
mit 756 × 1056 Pixeln unter `data/local/set-design-studio/produced-faces/`.
Beide fertigen Bilder wurden am 04.12.2026 mit
`netgrid_production.view_image` gesichtet: Titel, Installation 4, Hardware
und vollständiger Regeltext sind lesbar und unbeschnitten. +2 MU, das
Aktionssymbol für 1 Aktion, beide Programmziele, Legalität und Bezahlbarkeit
nach der Rücknahme, normale Installationskosten und die entfallende weitere
Installationsaktion bleiben in beiden Sprachen erhalten. Die Fußzeilen
nennen den jeweiligen Settitel und MW-R46. Untertyp, MU-Verbrauch,
Stärkefeld oder Einzigartigkeitshinweis werden nicht hinzugefügt.

Der gemeinsame dunkle Stahl-/Messingrahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel und Regelbeginn bei y=694 bleiben
im Standardprofil. Beide Sprachen verwenden 28,5 Pixel Regelschrift, oberhalb
der Mindestschrift von 28 Pixeln. Die Textsegmente erben diese Größe aus der
SVG-Regelgruppe; `items[].size` von 26,22 Pixeln bemisst die Symbole und ist
keine abweichende Textschrift. Deutsch umfasst neun Zeilen mit gemessener
Unterkante y=974,28, Englisch acht Zeilen mit Unterkante y=939,225. Alle
Zeilen passen in die verfügbare Breite von 606 Pixeln und bleiben vor der
unteren Satzgrenze y=977. Heller Text auf dunklem Grund, Typzeile, Querträger
und Fußzeile bleiben klar getrennt.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96 Prozent der Breite. Rigrahmen, beide Speicherbänke, offener Wechselschacht
mit Kontakten sowie das ausgezogene und das bereitliegende Programmmodul
bleiben erkennbar. Die Titelleiste verdeckt keine zentrale Gerätefunktion.

PNG-Signaturen, Abmessungen, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext gegen die aktuelle CardSpec, Satzgrenzen und aktueller
CardSpec-Quellenhash sind geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision. PNG-SHA-256:

- DE: `a4554933c19bda1df1659f4806ccda8c916729aeb6305a1f621a34ce10665db3`
- EN: `7f06f5735835ea745a85ddf1b68955eee635b724a793c40f2fb93fde82e1e132`

Beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder bleiben
gegenüber dem Eingang dieser Layoutstufe bytegleich. Der dortige Hinweis
auf eine ausstehende Layoutprüfung beschreibt den Stand bei der
Illustrationserstellung; die abgeschlossene Prüfung steht hier. CardSpec,
Illustration und freigegebene Wirkung bleiben erhalten. Keine Abweichung
von den aktuellen Rahmen- und Satzvorgaben ist erforderlich.

## Nur eine Kleinigkeit: Layoutprüfung im Standard-Prep-Rahmen

Kartenrevision: `e43c82432f7dd65353232ebf58af8115b1286e08ef5f52fabbfd7d1ba398f018`.
Bildquelle: `mw-r48-just-a-small-favor-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `layoutCommand` erzeugt beide vollständigen DE-/EN-PNGs
mit 756 × 1056 Pixeln unter `data/local/set-design-studio/produced-faces/`.
Beide fertigen Bilder wurden am 04.12.2026 mit
`netgrid_production.view_image` gesichtet: „Nur eine Kleinigkeit“ und
„Just a Small Favor“, Spielkosten 0, Typ Prep und vollständiger Regeltext
sind lesbar und unbeschnitten. Zuerst 2 Credits erhalten, anschließend
1 Karte ziehen bleibt in beiden Sprachen erhalten. Die schwarze Credit-Münze
zeigt eine weiße zentrierte 2. Die Fußzeilen nennen den jeweiligen Settitel
und MW-R48. Zusätzliche Aktionskosten, Untertypen oder ein
Einzigartigkeitshinweis werden nicht gedruckt.

Der gemeinsame dunkle Prep-Rahmen mit auberginefarbenen Flächen und kupfernen
Impulslinien benötigt keine kartenspezifische Anpassung. Bildfenster
676 × 528 Pixel und Regelbeginn bei y=694 bleiben im Standardprofil.
Beide Sprachen verwenden 36 Pixel Regelschrift, oberhalb der Mindestschrift
von 28 Pixeln. Je eine Regelzeile passt in die verfügbare Breite von
606 Pixeln: gemessen 459,39 Pixel DE und 397,32 Pixel EN. Die gemessene
Unterkante y=702,64 liegt vor der Satzgrenze y=977. Helle Schrift auf dunklem
Grund, Typ-Trennlinie, Kostenfeld und Fußzeile bleiben klar getrennt.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96 Prozent der Breite. Beide Gesichter, die Übergabe von Zahlung und
Information, das verschnürte Paket und die Werkstatttheke bleiben sichtbar.
Die Titelleiste verdeckt keine zentrale Motivhandlung.

PNG-Signaturen, Abmessungen, tatsächliche Dateihashes, vollständiger
DE-/EN-Satztext gegen die aktuelle CardSpec, Satzgrenzen und aktueller
CardSpec-Quellenhash sind geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision. PNG-SHA-256:

- DE: `c7cf8a735bff2c8d081731a6f7f5c4065090a1b4e77a4f99246b9e8447372c3a`
- EN: `488d7a961fe920f60c263f3b13da58c77352036cc173930418183e090d362e00`

Die Illustrationsmanifeste einschließlich ihrer `brief`-Felder bleiben in
dieser Layoutstufe unverändert. Der dortige Hinweis auf eine ausstehende
Layoutprüfung beschreibt den Stand bei Illustrationserstellung; die
abgeschlossene Prüfung steht hier. CardSpec, Illustration und freigegebene
Wirkung bleiben erhalten. Keine Abweichung von den aktuellen Rahmen- und
Satzvorgaben ist erforderlich.

## Das lag hier noch: Layoutprüfung im Standard-Prep-Rahmen

Kartenrevision: `8bb2ac0fdaeac189c28f66230e1f6aca1db804d28392b01ad8fcc5b0f3160922`.
Definition 719, Printing `maintenance_window_mw-r49`, Sammelnummer MW-R49.
Bildquelle: `mw-r49-look-what-turned-up-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `basicDesign.production.layoutCommand` erzeugt die
vollständigen deutschen und englischen PNGs mit dem vorhandenen Renderer
unter `data/local/set-design-studio/produced-faces/`. Beide Dateien haben
756 × 1056 Pixel und wurden am 04.12.2026 mit
`netgrid_production.view_image` vollständig gesichtet. Titel, Spielkosten 0,
Typ Prep, beide vollständigen Regeltexte und die lokalisierten Setfußzeilen
mit MW-R49 bleiben lesbar und unbeschnitten. Die Reihenfolge bleibt gleich:
2 Karten ziehen, danach optional 1 Programm oder 1 Hardware aus der Hand
zu normalen Installationskosten und ohne zusätzliche Aktion installieren.

Der gemeinsame dunkle Prep-Rahmen benötigt keine kartenspezifische
Geometrieänderung. Bildfenster 676 × 528 Pixel, Regelbeginn y=694 und
Regelbreite 606 Pixel bleiben im Standardprofil. Beide Sprachen verwenden
36 Pixel Regelschrift bei einer Mindestschrift von 28 Pixeln. Deutsch
belegt sechs Zeilen mit höchstens 586,37 Pixeln Breite und Unterkante
y=918,64; Englisch fünf Zeilen mit höchstens 602,35 Pixeln Breite und
Unterkante y=875,44. Beide bleiben vor der Satzgrenze y=977. Helle Schrift,
Typ-Trennlinie, Kostenfeld und Fußzeile überdecken einander nicht.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96,02 Prozent der Breite. Gesicht, beide Hände, die zwei Datenträger,
das türkisfarbene Modul und der offene Steckplatz bleiben sichtbar.
Die Titelleiste verdeckt keine zentrale Motivhandlung. Illustration,
Prompt und beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder
bleiben unverändert; die endgültige Zuschnittprüfung ist hier dokumentiert.

Abweichender gemeinsamer Vorlagenstand: Das Kopfkostenfeld des ausgewählten
Prep-Rahmens zeigt die helle 0 direkt über KOSTEN beziehungsweise COST,
ohne Credit-Münze. Die allgemeine Coinvorgabe in der
[Symbol- und Layoutspezifikation](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt diese Runner-Kopfkosten nicht als Ausnahme. Dieser gemeinsame
Rahmenbefund bleibt ausdrücklich ausgewiesen; der Kartenauftrag verändert
weder die typübergreifende Kostenpräsentation noch die freigegebenen Werte.
Der Regeltext dieser Karte enthält keinen bezifferten Creditbetrag.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext gegen
die aktuelle CardSpec sowie horizontale und vertikale Satzgrenzen sind
programmatisch geprüft. Beide Ausgabeeinträge und die Illustration binden
die oben genannte Kartenrevision; der CardSpec-Quellenhash lautet
`1873626282a3a43485af4541ae5800457565e32be82b03e0d7ec3d4f56879d3f`.
PNG-SHA-256:

- DE: `e401493fc206ed72398283f3f7f5a708801a92612ddb475767169b58f5cf8680`
- EN: `c979f59cd03743018afb0003a5b6d9e48fad59c7366284851ee15cda017407e9`

## Ein Stempel reicht: Layoutprüfung im Standard-Operationsrahmen

Kartenrevision: `8ec36949beaa3a94650448813273f58599a3fa0a8d1bd7df4f4e5eee52814a21`.
Definition 720, Printing `maintenance_window_mw-c49`, Sammelnummer MW-C49.
Bildquelle: `mw-c49-parallel-sign-off-v1.png`, 1420 × 1108 Pixel.

Die exakt gebundene `basicDesign.production.layoutCommand` erzeugt beide
vollständigen DE-/EN-PNGs mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder wurden
am 05.12.2026 mit `netgrid_production.view_image` gesichtet. Titel,
Spielkosten 3, Typ Operation, vollständige Regeltexte und lokalisierte
Setfußzeilen mit MW-C49 bleiben lesbar und unbeschnitten. Genau zwei
verschiedene eigene installierte entwickelbare Karten und die feste
Verteilung von 2 und 1 Entwicklungsmarkern bleiben in beiden Sprachen erhalten.

Der gemeinsame asymmetrische Kupferrahmen benötigt keine kartenspezifische
Anpassung. Bildfenster 676 × 528 Pixel und Regelbreite 548 Pixel bleiben
im Standardprofil. Deutsch verwendet 34,5 Pixel Regelschrift, Englisch
36 Pixel; beide liegen über der Mindestschrift von 28 Pixeln. Je sechs
Zeilen passen vollständig: maximale Breite 544,59 Pixel DE beziehungsweise
524,36 Pixel EN, Unterkante y=935,455 beziehungsweise y=947,04 vor der
Satzgrenze y=957. Typ, Regeln, Kostenfeld und Fußzeile überdecken einander nicht.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
99,90 Prozent der Breite. Beide Baupläne, die gemeinsame Freigabepresse,
die bedienende Hand und die Materialkontingente 2:1 bleiben sichtbar.
Die Titelleiste verdeckt keine zentrale Motivhandlung. Illustration,
Prompt und beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder
bleiben in dieser Layoutstufe unverändert.

Abweichender gemeinsamer Vorlagenstand: Das Kopfkostenfeld des ausgewählten
Operationsrahmens zeigt die helle 3 direkt über KOSTEN beziehungsweise COST,
ohne Credit-Münze. Die allgemeine Coinvorgabe in der
[Symbol- und Layoutspezifikation](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt dieses Operations-Kopfkostenfeld nicht als Ausnahme. Dieser gemeinsame
Rahmenbefund bleibt ausdrücklich ausgewiesen; die kartenspezifische
Layoutprüfung verändert die gemeinsame Kostenpräsentation nicht.
Der Regeltext dieser Karte enthält keinen bezifferten Creditbetrag.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext gegen
das gebundene Kartenartefakt, Titel und horizontale/vertikale Satzgrenzen
sind programmatisch geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision; der geprüfte aktuelle
CardSpec-Quellenhash lautet
`91a94d7a62f5124373e5e7993d665d23bdba9ec3cfa346f0946607cdc6edc2f4`.
PNG-SHA-256:

- DE: `dd08606b1101b82b4216d019299137ac0f9a7495bfd5153e3559c17b1503b893`
- EN: `5a82b5a994ad515e3829ee18c1264f57a1162419f2b3b7a16d406374293aabf6`

## Kern & Söhne: Layoutprüfung mit kartenspezifischer Schriftwahl

Kartenrevision: `7bc9e40dd9a93ca7b5ee983ebe6a93131b50db606c66bbd7fe1efacc7e213f35`.
Definition 721, Printing `maintenance_window_mw-c50`, Sammelnummer MW-C50.
Bildquelle: `mw-c50-prototype-works-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `basicDesign.production.layoutCommand` erzeugt beide
vollständigen DE-/EN-PNGs mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Beide fertigen Bilder wurden
am 05.12.2026 mit `netgrid_production.view_image` gesichtet. Titel, Rez 3,
Trash 3, Typ Node, vollständige Regeln einschließlich des kleineren kursiven
Abschaltungshinweises und lokalisierte Setfußzeilen mit MW-C50 sind lesbar
und unbeschnitten. Die ersten zwei Grundaktionen Entwickeln, der Rabatt von
1 Credit bis mindestens 0, genau zwei Entwicklungsmarker auf genau ein
eigenes entwickelbares Ziel mit ununterbrochener Installation seit Zugbeginn
sowie Überlastung und Wartung für jeweils eine Aktion plus 2 Credits bleiben
in beiden Sprachen erhalten. Aktionssymbole, schwarze Credit-Münzen und
fette Mechaniküberschriften beziehungsweise Markernamen sind klar erkennbar.

Die Standardschrift Arial scheitert mit dem unveränderten vollständigen Text
sichtbar an der Mindestschrift: Deutsch benötigt 24 Pixel, Englisch 25,5.
Die bestehende Vorlage `normalCardGeometry` wählt deshalb ausschließlich für
Definition 721 Arial Narrow, dieselbe Schriftfamilie wie die gemeinsamen
Wall-/Code-Gate-Regeln. Eine falsche Rahmenfamilie scheitert ausdrücklich.
Bildfenster 676 × 528 Pixel, Regelbeginn y=694, Regelbreite 580 Pixel,
Zeilenabstand 1,23, Absatzabstand und Trashfeldaussparung bleiben im
Standardprofil. Weder Textkürzung noch Vergrößerung des Textfensters oder
Absenkung der Mindestschrift ist erforderlich.

Deutsch erreicht 28,5 Pixel Regelschrift mit sechs Zeilen und Unterkante
y=869,115; Englisch 29 Pixel mit sieben Zeilen und Unterkante y=908,98.
Die größten Zeilenbreiten betragen 578,844 beziehungsweise 575,490 Pixel
und passen in den verfügbaren Raum. Der vollständige gedruckte Hinweis
verwendet 21,66 Pixel in zwei Zeilen (DE) beziehungsweise 22,04 Pixel in
einer Zeile (EN); seine Unterkante liegt bei der Satzgrenze y=977.
Beide Titel verwenden 57 Pixel. Kein Text überdeckt Rahmen oder Trashfeld.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96,02 Prozent der Breite. Versuchspresse, beide Werkzeugköpfe, bearbeitetes
Werkstück, wiederverwendbare Schablonen, Stellrad und Bedienhebel bleiben
erkennbar. Die Titelleiste verdeckt keine zentrale Motivhandlung.
Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben gegenüber dem Eingang der Layoutstufe bytegleich.
Der dortige damalige Hinweis auf eine ausstehende Layoutprüfung bleibt erhalten.

Abweichender gemeinsamer Vorlagenstand: Das grüne Node-Kopfkostenfeld zeigt
die helle 3 direkt über REZ, ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Dieser gemeinsame
Rahmenbefund bleibt ausdrücklich ausgewiesen; die kartenspezifische
Schriftanpassung verändert die gemeinsame Kostenpräsentation nicht.
Die bezifferten Creditnennungen im Regeltext verwenden die vorgeschriebenen Münzen.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext gegen
das gebundene Kartenartefakt, Titel und horizontale/vertikale Satzgrenzen
sind programmatisch geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision; beide Bilder führen den aktuellen
CardSpec-Quellenhash
`944fb6c6de92861d15cf9e4caca0142209531e094afb7cbe6411325587475988`.
PNG-SHA-256:

- DE: `a13bb52cfb0370b5b31ef89c23ad31bf5efc6171669036cfa685f7de06f3f009`
- EN: `4d94e2868aa59720e9163fcc5c05a60a16220f40b382f14439a726c0a4027877`

## Linie Neun: Layoutprüfung im Upgrade-Standardrahmen

Kartenrevision: `0286b995442e4590b49e5323bf8bbde94c56a791b970b35681c792b848be0507`.
Definition 722, Printing `maintenance_window_mw-c51`, Sammelnummer MW-C51.
Bildquelle: `mw-c51-prefabrication-line-v1.png`, 1448 × 1086 Pixel.

Die exakt gebundene `basicDesign.production.layoutCommand` erzeugt beide
vollständigen DE-/EN-PNGs mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Beide fertigen Kartenbilder
wurden am 05.12.2026 mit `netgrid_production.view_image` gesichtet. Titel,
Typ Upgrade, Rez 3, Trash 3 und die lokalisierten Setfußzeilen mit MW-C51
sind vollständig lesbar und unbeschnitten. Die vollständigen Regeln nennen
in beiden Sprachen den ersten örtlichen Grundaktions-Entwicklungsschritt
im eigenen Zug, ein eigenes Ziel im Inneren dieses Forts und die optionale
Zahlung von 1 Credit für 1 zusätzlichen Entwicklungsmarker auf dasselbe Ziel.
Die schwarze Credit-Münze zeigt die weiße 1 zentriert; die Markeranzahl bleibt
als normale Zahl erhalten. Keine Region, Einzigartigkeit oder fremden Werte
werden ergänzt. Der silberne Upgrade-Rahmen verwendet die ausdrücklich
zugelassene helle Rezkostenziffer direkt im grünen Kopfkostenfeld.

Der unveränderte Standardrahmen mit Bildfenster 676 × 528 Pixeln setzt je
sieben Regelzeilen mit 33 Pixeln (DE) beziehungsweise 33,5 Pixeln (EN).
Beide Fassungen bleiben über der Mindestschrift von 28 Pixeln.
Die Satzunterkanten y=968,46 und y=972,27 bleiben innerhalb der Grenze y=977.
Alle Zeilen passen in ihre verfügbare Breite; die Aussparung des Trashfelds
bleibt frei. Titel mit 57 Pixeln und Typzeile mit 44 Pixeln passen vollständig.
Es ist keine kartenspezifische Vorlagenänderung oder Abweichung erforderlich.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
96,02 Prozent der Breite. Greifer, vorgefertigtes geripptes Bauteil,
aufnehmende Maschine und Förderstrecke bleiben erkennbar. Die Titelleiste
verdeckt keine zentrale Motivhandlung. Illustration, Prompt und beide
Illustrationsmanifeste einschließlich ihrer `brief`-Felder bleiben in dieser
Layoutstufe unverändert; der historische Hinweis auf die damals ausstehende
Layoutprüfung bleibt erhalten.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext gegen
das gebundene Kartenartefakt, Titel und horizontale/vertikale Satzgrenzen
sind programmatisch geprüft. Beide Ausgabeeinträge und die Illustration
binden die oben genannte Kartenrevision; die Bilder führen den aktuellen
CardSpec-Quellenhash
`480ed898d2c238d56878ff3e331ca3a568de04a1c3b3bf9325df040f3212ccc2`.
PNG-SHA-256:

- DE: `cec4ac9b04ea3a41273af88e12c1d437669231d4813076b826067e150ed47da5`
- EN: `9c4a38980c3628a5853c85ee669917d35442479c304d2b5ab8afcfe67c55a032`

## Glühdraht / Hot Wire (1218, MW-C59): Layoutprüfung vom 06.12.2026

Die exakt gebundene `basicDesign.production.layoutCommand` erzeugt die beiden
vollständigen normalen Kartenbilder unter
`data/local/set-design-studio/produced-faces/`. Beide PNGs wurden mit
`netgrid_production.view_image` gesichtet. Manifest und Dateinamen binden
Kartenrevision
`b9f11c137c5fae349e4cdbf81e40e16c7548581d4fcf2dccd9b90e61f6da0097`;
die Druckquelle ist die reguläre CardSpec mit SHA-256
`d5bea8d954582a77781668d8cd99c6deed7bbea0d3bd18ab3fd44b3e30706f11`.

Titel, Typzeile `Ice-Wall / AP`, Rez 5, gedrehte Stärke 3 und die
lokalisierten Setfußzeilen mit MW-C59 sind vollständig und lesbar.
Der vollständige DE-/EN-Regeltext enthält die freiwillige Begegnungswahl
für +3 Stärke, anschließend 1 Verschleißmarker auf dasselbe ICE am Ende
dieser Begegnung sowie getrennte Subroutinen für 2 Netzschaden und Runende.
Die Subroutinenmarker stehen auf einer gemeinsamen linken Achse; die deutsche
Folgezeile zum Netzschaden verwendet den hängenden Einzug. Der definierte
Markername ist in beiden Sprachen vollständig fett gesetzt. Es gibt keine
Textkürzung, Überdeckung oder Änderung an Werten und Wirkung.

Der gemeinsame Renderer erhielt die bisher fehlende explizite Beschriftung
`ap: "AP"`. Der erste unveränderte Renderaufruf scheiterte zuvor sichtbar mit
`Missing explicit subtype label: ap`; nach dieser Ergänzung war derselbe
gebundene Aufruf erfolgreich. Der normale Wall-Rahmen und seine Standardfenster
bleiben erhalten; eine kartenspezifische Geometrieausnahme ist nicht nötig.

Bei 756 × 1056 Pixeln verwendet der Satz 35 Pixel (DE) beziehungsweise
36 Pixel (EN); die tatsächlich gesetzten Regelzeichen und Symbole sind
mindestens 32,2 beziehungsweise 33,12 Pixel groß und damit über der
Mindestschrift von 28 Pixeln. Die Textunterkanten y=744,9 (DE) und y=677,44
(EN) liegen innerhalb der festen Grenze y=746. Titel und Typzeile passen
mit 57 beziehungsweise 34 Pixeln vollständig.

Das Standardbildfenster 350 × 964 Pixel erhält beim mittigen Füllen des
880 × 1787 Pixel großen Rohbildes die gesamte Höhe und rund 73,73 Prozent
der Breite. Die glühenden Drahtzüge, mehrere Isolatoren und der angegriffene
Anschluss bleiben gemeinsam erkennbar. Die Titelleiste verdeckt keine
wesentliche Motivinformation. Der bei der Illustration dokumentierte
Unterschied im Rohbildseitenverhältnis erfordert keine Layoutabweichung.
Illustration, Prompts und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder wurden in dieser Layoutstufe nicht verändert.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satztext,
Mindestschrift, CardSpec-Quellenhash und Bindung beider Bilder samt
Illustration an die Kartenrevision sind programmatisch geprüft.
PNG-SHA-256:

- DE: `16f5e7573866c4a5e07764381d8bac767785dc87f394c1745bfb0be1eaf0d0b7`
- EN: `3b6d0198feb2843e328a918a6bf575bb0b7ba0af7aded2f1e1fa24eebf55c907`

## Peilzentrale / Direction-Finding Hub (726, MW-C55): Layoutprüfung vom 06.12.2026

Kartenrevision: `858303b817f612326d2784ebe88bcfd34d391e544f8509eed96284b9e0fd56f1`.
Printing: `maintenance_window_mw-c55`. Die exakt gebundene
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Die Dateinamen enthalten die
Sprachkennung und den Revisionspräfix `858303b817f6`; das Ausgabemanifest
bindet beide Bilder und ihre Illustration an den vollständigen Kartenhash.
Die CardSpec-Quelle hat SHA-256
`8e2b82703a00d67b578f5c185541ed7f791efa753cae7d27c92efe5b10e7205c`.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Vollständige Titel, Node-Typzeile, Rez 2, Trash 3 und lokalisierte Setfußzeilen
mit MW-C55 sind lesbar und unbeschnitten. Die Regeln enthalten in beiden
Sprachen die Geldaktion für 2 Credits, den Tracebeginn vor den Zahlungen,
den Schub um 3 Basisstärke ausschließlich für diesen Trace, Wartung für
1 Aktion plus 1 Credit und den vollständigen kursiven Abschaltungshinweis.
Mechaniküberschriften und definierte Markernamen sind hervorgehoben;
Creditbeträge stehen weiß zentriert in schwarzen Münzen. Keine Einzigartigkeit,
zusätzlichen Subtypen oder Wirkungen werden ergänzt.

Der erste Satz mit Arial ergab auf Deutsch eine nominale Regelgröße von
29,5 Pixeln, tatsächlich jedoch nur 27,14 Pixel große Haupttextzeichen und
Symbole. `normalCardGeometry` wählt deshalb ausschließlich für Definition
726 Arial Narrow, wie bereits bei anderen längeren Node-Texten. Der erneute
identische Renderaufruf setzt fünf Haupttextzeilen je Sprache mit nominal
33,5 Pixeln (DE) beziehungsweise 34 Pixeln (EN); tatsächlich sind Zeichen und
Symbole 30,82 beziehungsweise 31,28 Pixel groß und damit über der
28-Pixel-Mindestschrift. Die vorgeschriebenen kleineren kursiven Hinweise
verwenden 25,46 beziehungsweise 25,84 Pixel und bleiben vollständig.
Haupttextunterkanten y=895,68 und y=898,72 sowie Hinweisunterkante y=977
passen in die feste Grenze y=977; alle Zeilen bleiben in ihrer verfügbaren
Breite und sparen das Trashfeld aus. Titel und Typzeile passen vollständig
mit 57 beziehungsweise 33 Pixeln. Wortlaut, Werte, Bildfenster 676 × 528
Pixel und Textfeldgeometrie bleiben unverändert.

Der mittige Standardzuschnitt erhält die gesamte Höhe und rund 99,58 Prozent
der Breite der Illustration mit 1422 × 1106 Pixeln. Drei Richtantennen,
gemeinsamer Messring, zentraler Koppler und Leitungen zum Betriebsraum
bleiben gemeinsam erkennbar. Die Titelleiste verdeckt keine zentrale
Motivinformation. Illustration, Prompt und beide Illustrationsmanifeste
bleiben einschließlich ihrer `brief`-Felder gegenüber dem Eingang der
Layoutstufe bytegleich; ihr damaliger Hinweis auf die ausstehende
Layoutprüfung wird nicht redigiert.

Bestehende gemeinsame Rahmenabweichung: Auch dieses Node-Kopfkostenfeld
zeigt die helle Rezkostenziffer direkt über REZ. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
führt dafür nur ICE und Upgrades als ausdrückliche Ausnahmen. Der vorhandene
Node-Rahmen wird für diese Karte beibehalten; die kartenspezifische
Schrifteinstellung ändert die gemeinsame Kostenpräsentation nicht.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger Haupttext und
Hinweis gegen die CardSpec, Karten- und Illustrationsbindung, tatsächliche
Haupttext-Mindestschrift sowie horizontale und vertikale Satzgrenzen sind
programmatisch geprüft. PNG-SHA-256:

- DE: `81397a49c7fbe7b458a6c102a231aa59cb9e74c1053656b7967c16b67096b23d`
- EN: `75843d5141a72155e11590c8bb77e6f8b458554713c1e46b36a062347bdf0db2`

## Schleiereule / Barn Owl (729, MW-C58): Layoutprüfung vom 06.12.2026

Kartenrevision: `dfa49b08c09be3dfed038b9aaffa4ce72211292be3f914934726b5e66dd5be1e`.
Printing: `maintenance_window_mw-c58`. Der exakt gebundene Aufruf aus
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Ihre Dateinamen enthalten die
Sprachkennung und den Revisionspräfix `dfa49b08c09b`; das Ausgabemanifest
bindet beide PNGs und die Illustration an den vollständigen Kartenhash.
Die gedruckte CardSpec-Quelle hat SHA-256
`79792944cf8c50f52146a6a318c5739374907a873d4a474656210dcbbe855cdd`.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Titel, Typzeile Ice-Sentry / Bloodhound, Rez 4, um 90° gedrehte Stärke 3
und lokalisierte Setfußzeilen mit MW-C58 sind vollständig und lesbar.
Die erste Subroutine enthält Trace 4 und bei Erfolg genau 1 Tag für den
Runner; die zweite beendet unabhängig davon den Run. Beide besitzen
getrennte, links ausgerichtete Pfeile. „Trace“ steht fett; die Fortsetzung
„Tag.“ beziehungsweise „tag.“ beginnt unter dem Subroutinentext. Keine
Wirkung, Zahl oder Zeile fehlt; Text und Zahlenfelder überdecken sich nicht.

Der gemeinsame Sentry-Rahmen setzt beide Fassungen mit nominal 36 Pixeln
Regelschrift; die tatsächlichen Haupttextzeichen und Symbole sind
33,12 Pixel groß und liegen über der Mindestschrift von 28 Pixeln.
Titel und Typzeile passen mit 57 beziehungsweise 34 Pixeln. Je drei
Regelzeilen enden bei y=767,44 vor der Textfeldgrenze y=982. Das feste
Bildfenster 676 × 522 Pixel, Textfeld und freigegebener Wortlaut bleiben
erhalten; eine kartenspezifische Vorlagenkorrektur ist nicht erforderlich.

Der mittige Standardzuschnitt erhält die gesamte Bildhöhe und rund
97,13 Prozent der Breite. Das herzförmige Gesicht mit Augen und Schnabel,
beide Füße auf dem Querträger, die türkisfarbene Ortungsspur und der
verriegelte Schleusendurchgang bleiben gemeinsam erkennbar. Die Titelleiste
überdeckt die obere Bildumgebung, ohne diese Motivinformationen zu verdecken.
Illustration, Prompt und Illustrationsmanifeste einschließlich ihrer
`brief`-Felder werden in dieser Layoutstufe nicht verändert. Der damalige
Hinweis auf eine ausstehende Layoutprüfung bleibt als Illustrationsstand
bestehen. Es gibt keine zusätzliche Layoutabweichung.

PNG-Signaturen, Abmessungen, Dateihashes, CardSpec-Hash, Karten- und
Illustrationsbindung sowie die vollständigen gesetzten DE-/EN-Regeltexte
und Satzgrenzen sind programmatisch geprüft. PNG-SHA-256:

- DE: `eff038aba78163ffcd2a50a589a62535e1429a4e96d737d22d1a823dab160d8b`
- EN: `40674ae658ec795990531a1fd7e7dd5b453a1c117754d616ee8090f4ed8404ac`

## Notfallvollmacht / Emergency Mandate (724, MW-C53): Layoutprüfung vom 06.12.2026

Kartenrevision: `ba5b776e7bc2b85730a95b8277fe500163c5208e930ec2089736de98235a7870`.
Printing: `maintenance_window_mw-c53`. Der exakt gebundene Aufruf aus
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Die Dateinamen enthalten die
Sprachkennung und den Revisionspräfix `ba5b776e7bc2`; das Ausgabemanifest
bindet beide PNGs und die Illustration an den vollständigen Kartenhash.
Die gedruckte CardSpec-Quelle hat SHA-256
`9d3a88023390daaaa8be44e3b27b7687ffd57d35d7cb56ccc193a2fa966bb535`.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Vollständige Titel, Agenda-Typzeile, Entwicklungsbedarf 5, Agendapunkte 3
und lokalisierte Setfußzeilen mit MW-C53 sind lesbar und unbeschnitten.
Die vollständigen Regeltexte nennen den Korp-Punktebereich, 2 Netzschaden
am Runner nach dem ersten tatsächlichen Erhalt von mindestens 1 Tag je
Zug. Es fehlt keine Bedingung, Zahl oder Textzeile; Regeln und Punktefeld
überdecken sich nicht. Die nicht einzigartige Agenda erhält weder
Einzigartigkeitshinweis noch zusätzliche Untertypen oder Kosten.

Der gemeinsame Agendarahmen setzt beide Fassungen mit nominal 36 Pixeln
Regelschrift; die tatsächlich gesetzten Haupttextzeichen sind 33,12 Pixel
groß und liegen über der Mindestschrift von 28 Pixeln. Titel und Typzeile
passen mit 57 beziehungsweise 33 Pixeln. Sechs deutsche Regelzeilen enden
bei y=938,04, fünf englische bei y=893,76 innerhalb der festen Grenze y=977.
Bildfenster 676 × 528 Pixel, Typgrundlinie y=660 und Regelgrundlinie y=708
bleiben unverändert. Eine kartenspezifische Vorlagenkorrektur ist nicht nötig;
freigegebener Wortlaut, Werte und Wirkung bleiben gleich.

Der mittige Standardzuschnitt der Illustration
`mw-c53-emergency-mandate-v1.png` mit 1419 × 1109 Pixeln erhält die gesamte
Breite und rund 99,94 Prozent der Höhe. Vollmachtsiegel, mechanische
Verriegelung, orangefarbener Eingriffsimpuls und türkisfarbene Ortungsspur
bleiben gemeinsam erkennbar. Die Titelleiste überdeckt die obere
Bildumgebung, ohne die entscheidende Siegelzeichnung oder den Impuls zu
verdecken. Die abweichende Rohbildgröße erfordert keine Layoutausnahme.
Illustration, Prompt und Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben in dieser Layoutstufe unverändert; der damalige
Hinweis auf eine ausstehende Layoutprüfung bleibt als Illustrationsstand
bestehen.

PNG-Signaturen, Abmessungen, Dateihashes, CardSpec-Quellenhash, Karten- und
Illustrationsbindung, vollständige gesetzte DE-/EN-Regeltexte, tatsächliche
Mindestschrift sowie horizontale und vertikale Satzgrenzen sind
programmatisch geprüft. Beide Illustrationsmanifeste sind gegenüber dem
Eingang dieser Layoutstufe bytegleich. PNG-SHA-256:

- DE: `944fc9ae851371c9cb50d223a9dba4a9e48924e2f8878e0ac34b9454fa05a0d8`
- EN: `6949cf75eedec7728dc28b31c3148a3cd5040ba22b8582eb88e9a46c0a270ef7`

## Versiegelte Lieferung / Sealed Shipment (723, MW-C52): Layoutprüfung vom 06.12.2026

Kartenrevision: `dac31826c6990457e3a10aef962ec0bba37e35a19e75e6e2262906d40d94052d`.
Printing: `maintenance_window_mw-c52`. Der exakt gebundene Aufruf aus
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Ihre Dateinamen enthalten
die Sprachkennung und den Revisionspräfix `dac31826c699`; das Ausgabemanifest
bindet beide PNGs und die Illustration an den vollständigen Kartenhash.
Die gedruckte CardSpec-Quelle hat SHA-256
`8a71caf55f3c7f5586302383207d7a56a67c2c49baeb0e9d7c2eae0808de7fad`.

Der erste Renderlauf scheiterte mit `Missing explicit subtype label: ambush`.
Die gemeinsame Typbeschriftung im vorhandenen Renderer führt diesen Untertyp
jetzt ausdrücklich als „Hinterhalt“ auf Deutsch und „Ambush“ auf Englisch.
Sprachabhängige Bezeichnungen werden vor dem Satz auf eine vorhandene
Sprachbindung geprüft; fehlende Untertypen oder Sprachbindungen brechen
weiterhin sichtbar ab. Andere gemeinsame Untertypbezeichnungen bleiben
erhalten. Dafür sind weder eine neue Vorlage noch Änderungen am freigegebenen
Regeltext, den Werten oder der Wirkung nötig.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Die vollständigen Titel, „Node – Hinterhalt“ beziehungsweise „Node – Ambush“,
Rez 0, Trash 2 und die lokalisierten Setfußzeilen mit MW-C52 sind lesbar und
unbeschnitten. Der Zugriff auf die installierte Node, die freiwillige Zahlung
von 2 Credits, 3 Netzschaden und die Ausnahme für den ungerezzten Zustand
stehen vollständig im ersten Absatz. Die zweite Fähigkeit zeigt eine Aktion
und Selbsttrash als gemeinsame Kosten für 3 Karten. Credit-Münze,
Aktionssymbol und Selbsttrash-Symbol sind klar unterscheidbar; Regeltext
und Trashfeld überdecken sich nicht. Die nicht einzigartige Node erhält
keinen Einzigartigkeitshinweis.

Beide Fassungen verwenden nominal 36 Pixel Regelschrift; die tatsächlich
gesetzten Haupttextzeichen und Symbole messen 33,12 Pixel und liegen über
der Mindestschrift von 28 Pixeln. Titel und Typzeile passen mit 57
beziehungsweise 33 Pixeln. Sechs deutsche Regelzeilen enden mit ihrer letzten
Grundlinie bei y=931,96 und ihrer gemessenen Unterkante bei y=940,60; fünf
englische bei y=887,68 beziehungsweise y=896,32. Alle Zeilen passen vollständig
in ihre verfügbare Breite und bleiben innerhalb der festen Untergrenze y=977.
Bildfenster 676 × 528 Pixel, Typgrundlinie y=645 und Regelgrundlinie y=694
bleiben unverändert.

Der mittige Standardzuschnitt der Illustration
`mw-c52-sealed-shipment-v1.png` mit 1448 × 1086 Pixeln erhält rund 96,02
Prozent der Breite und die gesamte Höhe. Tragegriff, beide Kupferbänder,
Zugriffssiegel, Datensonde mit violettem Abwehrimpuls und das Sichtfenster
mit der Datenfracht bleiben gemeinsam erkennbar. Die Titelleiste überdeckt
nur die obere Bildumgebung. Eine kartenspezifische Zuschnitt- oder
Geometrieausnahme ist nicht nötig.

PNG-Signaturen, Abmessungen, Dateihashes, CardSpec-Quellenhash, Karten- und
Illustrationsbindung, vollständige gesetzte DE-/EN-Regeltexte, tatsächliche
Mindestschrift sowie horizontale und vertikale Satzgrenzen sind
programmatisch geprüft. Beide Illustrationsmanifeste sind gegenüber dem
Eingang dieser Layoutstufe bytegleich; ihre `brief`-Felder und der damalige
Hinweis auf eine ausstehende Layoutprüfung bleiben unverändert.
PNG-SHA-256:

- DE: `16c76320dd2123e100677428cb85d469f50a07ac8be324b4bee14fcce1feb940`
- EN: `9433b15fc4038fa92cc12dd9f14b86b3d393f60e1bf10c806f10dd5844642f03`

## Durch die Funken / Through the Sparks (731, MW-R51): Layoutprüfung vom 06.12.2026

Der exakt gebundene Produktionsbefehl erzeugt beide vollständigen Kartenbilder
mit 756 × 1056 Pixeln unter `data/local/set-design-studio/produced-faces/`.
Das Ausgabemanifest und beide PNG-Dateinamen binden die Kartenrevision
`36d004f72a77a3b857bb2c58cc58763bb8a8c9b266c66769b14682a809574e13`.
Die normale Kartenbildprojektion verwendet die aktuelle CardSpec mit SHA-256
`986a327951c58d1e3077b5c04f40c917c7b8d2cae2c5cb006db3056fdb77c03a`.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` betrachtet.
Die vollständigen Titel, Spielkosten 0, Typ Prep, alle drei Regelsätze und
die lokalisierte Setfußzeile mit MW-R51 sind lesbar und unbeschnitten.
Der zusätzliche Preis von 1 unverhinderbarem Netzschaden, die Wahl HQ oder
F&E beziehungsweise R&D, der Run auf dieses Fort und 2 zusätzliche dort
gespeicherte Zugriffe bei Erfolg desselben Runs auf dem gewählten Fort
bleiben vollständig erhalten. Keine Untertypen oder Einzigartigkeitshinweise
werden ergänzt. Der gesetzte Text stimmt nach Normalisierung der
Satzumbrüche vollständig mit der freigegebenen DE-/EN-Fassung überein.

Das normale dunkle Prep-Profil behält das Bildfenster 676 × 528 Pixel bei
x=40/y=42 und das 606 Pixel breite Regelfeld mit Untergrenze y=977.
Beide Titel erreichen 57 Pixel, die Typzeilen 33 Pixel. Der Renderer meldet
34 Pixel Regelschrift auf Deutsch und 36 Pixel auf Englisch; die tatsächlich
kleinsten Text-Tokens messen 31,28 beziehungsweise 33,12 Pixel und liegen
über der Mindestschrift von 28 Pixeln. Beide Fassungen umfassen sieben
Regelzeilen. Ihre ersten Grundlinien liegen bei y=692 beziehungsweise y=694,
ihre gemessenen Unterkanten bei y=944,96 beziehungsweise y=961,84.
Die breitesten Zeilen messen 604,78 beziehungsweise 604,34 Pixel und bleiben
innerhalb der 606 Pixel. Helle Schrift, dunkle Textfläche, Typ-Trennlinie,
Seitenkabel und Fußzeile überdecken einander nicht.

Die unveränderte Illustration `mw-r51-through-the-sparks-v1.png` mit
1672 × 941 Pixeln wird mittig mit `xMidYMid slice` gesetzt. Vor der
Titelüberlagerung bleiben rund 72,06 Prozent ihrer Breite und die gesamte
Höhe erhalten. Der vollständige Kopf liegt unterhalb der Titelleiste;
beide Hände, Cyberdeck, Stecker, Funken, Neuralverbindung, zerfallendes
Datenfragment und Archivöffnung bleiben gemeinsam erkennbar. Der generische
Ausgabewert `landscape_window_near_full_frame` beschreibt hier keinen nahezu
vollständigen Breitenerhalt; maßgeblich sind die numerischen Zuschnittwerte
und die Sichtprüfung. Eine kartenspezifische Änderung von Zuschnitt,
Vorlage, Geometrie oder Regeltext ist nicht erforderlich.

PNG-Signaturen, Abmessungen, tatsächliche Dateihashes, CardSpec-Quellenhash,
Karten- und Illustrationsbindung, vollständiger DE-/EN-Satz, tatsächliche
Mindestschrift sowie horizontale und vertikale Satzgrenzen sind
programmatisch geprüft. PNG-SHA-256:

- DE: `c79851010363e22e00639a6baca508bef6db089a40e5dc0b15428f0fe95b65cd`
- EN: `919208b1d7c735c8eb6f7ee42017f6d748b561ffdee0450acd51adf5af353f23`

Die Illustrationsmanifeste, ihre `brief`-Felder, der Prompt und die
Illustration bleiben in dieser Stufe unverändert. Der dortige Hinweis auf
eine ausstehende Layoutprüfung beschreibt den Stand bei Illustrationserstellung;
die abgeschlossene Prüfung steht hier. Die bereits dokumentierte Abweichung
der Rohbildmaße erfordert keine Layoutausnahme. Von den aktuellen Rahmen-
und Satzvorgaben wird nicht abgewichen.

## Einen Schritt voraus / One Step Ahead (1217, MW-R56): Layoutprüfung vom 07.12.2026

Der exakt gebundene Produktionsbefehl `basicDesign.production.layoutCommand`
erzeugt beide vollständigen Kartenbilder mit 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/`. Das Ausgabemanifest und
beide PNG-Dateinamen binden die Kartenrevision
`275e465cf04e847f5874cce3f9fd8945dcb9b8cce08fc8c0ed22bcea77c485d1`.
Die normale Kartenbildprojektion verwendet die unveränderte aktuelle
CardSpec mit SHA-256
`442646ed75de3bbc4e4025beffe80d9292533772d45c293f5a54fabde30c48da`.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` betrachtet.
Die vollständigen Titel, Spielkosten 1, Typ Prep, beide Regelsätze und
die lokalisierte Setfußzeile mit MW-R56 sind lesbar und unbeschnitten.
„Ziehe 3 Karten.“ und „Du darfst 1 Tag entfernen.“ beziehungsweise
„Draw 3 cards.“ und „You may remove 1 tag.“ bleiben vollständig und in
derselben Reihenfolge erhalten. Es werden weder Untertypen noch ein
Einzigartigkeitshinweis ergänzt.

Der gemeinsame dunkle Prep-Rahmen mit Kupfersteg und seitlichen Kabeln
behält sein Standardbildfenster 676 × 528 Pixel bei x=40/y=42 und das
606 Pixel breite Regelfeld mit Untergrenze y=977. Beide Titel erreichen
57 Pixel, die Typzeilen 33 Pixel und die Regelschrift 36 Pixel; die
Mindestschrift von 28 Pixeln wird nicht unterschritten. Je zwei Regelzeilen
stehen auf den Grundlinien y=694 und y=737,2. Die gemessene Unterkante
y=745,84 und die maximalen Zeilenbreiten DE 416,25 / EN 368,88 Pixel
bleiben innerhalb der Satzgrenzen. Eine kartenspezifische Änderung von
Text, Vorlage oder Geometrie ist nicht erforderlich.

Die gebundene Illustration `mw-r56-one-step-ahead-v1.png` mit
1672 × 941 Pixeln wird unverändert mittig mit `xMidYMid slice` gesetzt.
Vor der Titelüberlagerung bleiben rund 72,06 Prozent ihrer Breite und die
gesamte Höhe erhalten. Der vollständige Kopf liegt unterhalb der Titelleiste;
beide Hände, Tasche mit drei cyanfarbenen Datenwafern, Überwachungssensor,
sein Lichtkegel und die leere Übergabenische bleiben gemeinsam erkennbar.
Das äußere Sensorgehäuse wird am rechten Bildrand teilweise angeschnitten;
die Linse und die Überwachungshandlung bleiben sichtbar. Die im
Illustrationsbericht angeregte Verschiebung nach rechts ist daher im
fertigen Rahmen nicht erforderlich. Die bereits dokumentierte Abweichung
der Rohbildmaße verlangt keine Layoutausnahme. Der generische Ausgabewert
`landscape_window_near_full_frame` bezeichnet hier keinen nahezu
vollständigen Breitenerhalt; maßgeblich sind die numerischen Werte und
die Sichtprüfung.

Gemeinsamer Rahmenbefund: Der Prep-Kopf zeigt die Spielkosten als helle 1
über KOSTEN beziehungsweise COST, ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Diese vorhandene
Abweichung betrifft die gemeinsame Kopfkostenpräsentation; die Karte
verwendet den gebundenen vorhandenen Prep-Rahmen. Im Regeltext dieser Karte
kommt kein Creditbetrag vor.

PNG-Signaturen, Abmessungen, Dateihashes, Karten- und Illustrationsbindung,
CardSpec-Quellenhash, vollständiger DE-/EN-Satz sowie horizontale und
vertikale Satzgrenzen sind zusätzlich programmatisch geprüft. PNG-SHA-256:

- DE: `b7517502efc8d3cf40dbb4fb110bdbcd0a1cccdcf9e9f1626e39dbb593e965c9`
- EN: `89728b7fd1c467f70f73ec5e5843d68579e7a16832036c2be7f9dc058facb002`

Beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder, die
Illustration und der Prompt bleiben bytegleich zum Eingang dieser
Layoutstufe. Der dortige Hinweis auf eine ausstehende Layoutprüfung
beschreibt den Stand bei Illustrationserstellung; die abgeschlossene
Prüfung steht hier. Die abgenommene Implementierung bleibt erhalten.

## Blindstecker / Dummy Plug (1220, MW-R58): Layoutprüfung vom 11.12.2026

Der exakt gebundene Produktionsbefehl erzeugt beide vollständigen normalen
Kartenbilder unter
`data/local/set-design-studio/produced-faces/9e56a06a-f5be-44ab-a34c-639696910a58/`.
Das Ausgabemanifest und beide PNG-Dateinamen binden die Kartenrevision
`ad15a7ce2167843b79f3e3b3f1c129826577d46e384d4907ba688780b45503b8`;
der CardSpec-Quellenhash lautet
`cb342a9c436bee85d2266ce6c62b1a2731e402e28c702cbba63d809602e202d1`.
Die zunächst fehlende deklarierte Studio-Abhängigkeit `ajv` wurde durch
lokale Installation der unveränderten Studio-Paketdefinition wiederhergestellt.
Danach besteht derselbe Renderbefehl ohne Quell- oder Vorlagenänderung.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Das Außenformat beträgt jeweils 756 × 1056 Pixel. Der gemeinsame dunkle
universelle Icebreaker-Rahmen behält sein Standardbildfenster 676 × 528 Pixel,
die erste Regelgrundlinie y=694 und die Textuntergrenze y=977. Titel mit
57 Pixeln, Typzeilen mit 33 Pixeln, Installation 1, 1 MU, feste Stärke 0
und die lokalisierten Setfußzeilen mit MW-R58 sind vollständig und lesbar.
Die einzelne Fähigkeit zeigt die schwarze 2-Credit-Münze und Selbsttrash
vor dem Doppelpunkt. Genau 1 ungebrochene Subroutine des aktuellen ICE
wird unabhängig von dessen Stärke gebrochen; beide Drucktexte entsprechen
vollständig der freigegebenen DE-/EN-Fassung und der aktuellen CardSpec.

Der Satz verwendet in beiden Sprachen 36 Pixel Regelschrift; die kleinsten
Regeltext-Tokens messen 33,12 Pixel und liegen über der Mindestschrift von
28 Pixeln. Deutsch umfasst vier, Englisch drei vollständige Regelzeilen.
Die Textunterkanten liegen bei y=835,48 beziehungsweise y=791,20 und bleiben
mit deutlichem Abstand vor dem Stärkefeld. Eine kartenspezifische Anpassung
von Text, Vorlage oder Zuschnitt ist nicht erforderlich.

Die unveränderte Illustration von 1672 × 941 Pixeln wird mittig gefüllt.
Dabei bleiben rund 72,06 Prozent ihrer Breite und ihre volle Höhe vor der
Titelüberdeckung erhalten. Vollständige Zugöse, Stecker, durchbrennende
Opferbrücke, aktive Kontaktstelle und beide geschlossenen Sperrzungen sind
in beiden fertigen Kartenbildern gemeinsam sichtbar. Die Hallenarchitektur
setzt sich natürlich hinter der Titelzone fort. Der generische Ausgabewert
`landscape_window_near_full_frame` beschreibt hier keinen nahezu vollständigen
Breitenerhalt; maßgeblich sind die numerischen Werte und die Sichtprüfung.
Die bereits dokumentierte Abweichung des Rohbildformats benötigt keine
Layoutausnahme.

Gemeinsamer Rahmenbefund: Der bestehende Icebreaker-Kopf zeigt die
Installationskosten als helle 1 über INSTALL, ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Diese vorhandene
Abweichung betrifft die gemeinsame Kopfkostenpräsentation; Blindstecker
verwendet unverändert den gebundenen vorhandenen Icebreaker-Rahmen.
Die 2-Credit-Münze im Regeltext erfüllt die Coinvorgabe.

PNG-Signaturen, Abmessungen, tatsächliche Dateihashes, Karten- und
Illustrationsbindung, CardSpec-Quellenhash, vollständiger DE-/EN-Satz sowie
horizontale und vertikale Satzgrenzen sind zusätzlich programmatisch geprüft.
PNG-SHA-256:

- DE: `71b5fe700acb6a69e6fc47c7abef741cc516705830b3e6fdb88e1b19d9935c64`
- EN: `2f1714c79b3f9dad0bb80029e6c484dc40452505f99f9a031c51e06fc034f78d`

Beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder, Illustration
und Prompt bleiben unverändert. Der dortige Hinweis auf eine ausstehende
Layoutprüfung beschreibt den Stand bei Illustrationserstellung; die
abgeschlossene Prüfung steht hier. Vorhandene Karten und Implementierungen
bleiben erhalten.

## Rückholfaden / Recovery Thread (1221, MW-R59): Layoutprüfung vom 11.12.2026

Kartenrevision: `084149d188803d390ce3602d2d9d216fb1514a8827fb68e1181b67dc01913455`.
Printing: `maintenance_window_mw-r59`. Der exakt gebundene Aufruf aus
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit jeweils 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/d1fdefe7-159a-4514-b066-dca58d854817/`.
Die Dateinamen enthalten die Sprachkennung und den Revisionspräfix
`084149d18880`; das Ausgabemanifest bindet beide PNGs und die Illustration
an den vollständigen Kartenhash. Die gedruckte CardSpec-Quelle hat SHA-256
`8e8037b1f8ce765c0f19e17469f0ddb0b3562cee35d9378e0a800d109a4f87a6`.

Der unveränderte Standardsatz unterschreitet auf Deutsch mit nominal
24 Pixeln die Mindestschrift. Die vorhandene Vorlage `normalCardGeometry`
verwendet deshalb ausschließlich für Definition 1221 die verfügbare schmale
Schrift Agency FB und einen Zeilenabstand von einer nominalen Schriftgröße.
Die tatsächlichen Regelzeichen und Symbole werden mit 92 Prozent der
nominalen Größe gezeichnet; die kartenspezifische Mindestgröße von 30,5
Pixeln schützt deshalb die tatsächliche 28-Pixel-Grenze. Das feste Bildfenster
676 × 528 Pixel, Textbeginn y=694, Regelbreite 606 Pixel, Untergrenze y=977
und die Aussparung für die Programmanzeige bleiben unverändert. Dies ist
eine kartenspezifische Satzanpassung im beauftragten Layout; Wortlaut,
Mechanik, Werte und andere Kartenprofile bleiben erhalten.

Der abschließende identische Renderaufruf setzt zehn deutsche Regelzeilen
mit nominal 31 Pixeln und neun englische mit nominal 32,5 Pixeln.
Die tatsächlichen kleinsten Regeltext-Tokens messen 28,52 beziehungsweise
29,9 Pixel. Die Textunterkanten y=976,44 und y=958,8 bleiben innerhalb der
festen Untergrenze; alle Zeilen passen in ihre verfügbare Breite und sparen
die Programmanzeige aus. Titel mit 57 Pixeln und Typzeilen mit 33 Pixeln
bleiben vollständig.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Vollständige Titel, Programm / Program – 1 MU, Installationskosten 2,
das Aktionssymbol und die lokalisierten Setfußzeilen mit MW-R59 sind lesbar
und unbeschnitten; ein Stärkewert wird nicht gedruckt. Die Regeln enthalten
in beiden Sprachen den optionalen erfolgreichen Archives-Run, genau
1 Programm aus dem Heap, die offene Bereitstellung nur bei freiem Platz,
Nichtinstallation und inaktive Fähigkeiten, Installation für 1 Aktion
mit 2 Credits Rabatt und Untergrenze 0, die Bereitstellung vor Beginn des
aktuellen Zuges sowie die Rückgabe des verbliebenen Ersatzteils beim
Verlassen der Installation. Die deutschen Creditbeträge 2 und 0 sowie
der englische Creditbetrag 2 stehen zentriert in schwarzen Münzen.
Der englische Wortlaut „a minimum of 0“ bleibt unverändert.

Der mittige Standardzuschnitt erhält die volle Höhe und rund 72,06 Prozent
der Breite der Illustration von 1672 × 941 Pixeln vor der Titelüberdeckung.
Spule mit geöffnetem Deckel, leuchtender Verbindungsfaden, genau ein
schwebendes Programmfragment und der leere technische Sockel bleiben
gemeinsam erkennbar. Architektur und Rohrleitungen setzen die Umgebung
hinter der Titelzone fort. Die äußeren Seitenränder werden beschnitten;
der generische Ausgabewert `landscape_window_near_full_frame` beschreibt
keinen nahezu vollständigen Breitenerhalt. Maßgeblich sind die numerischen
Zuschnittwerte und die Sichtprüfung. Eine Änderung der Illustration oder
ihrer Platzierung ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Das bestehende Programm-Kopfkostenfeld zeigt
die helle Installationskostenziffer über INSTALL ohne Credit-Münze.
Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Rückholfaden
behält die gebundene gemeinsame Kopfkostenpräsentation; die Creditbeträge
im Regeltext erfüllen die Coinvorgabe.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satz gegen
CardSpec und freigegebene Revision, tatsächliche Mindestschrift,
horizontale und vertikale Satzgrenzen sowie Karten- und Illustrationsbindung
sind zusätzlich programmatisch geprüft. Alle neun bestehenden Tests in
`scripts/lib/runner-card-frame.test.mjs` bestehen. PNG-SHA-256:

- DE: `0e4a2152744a02eeb0c3b29744af583c7a430cacc7e51f1dc3a4a0cfddeeeaca`
- EN: `fc29f93f7cd0d8809f6ff9be1da51649331d541de6107fbc9a36c6755ce9586a`

Beide Illustrationsmanifeste einschließlich ihrer `brief`-Felder,
Illustration und Prompt bleiben unverändert. Der dortige Hinweis auf
die ausstehende Layoutprüfung beschreibt den Stand bei Illustrationserstellung;
die abgeschlossene Abnahme steht hier.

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

## Ersatz laut Stückliste / Replacement by Parts List (1230, MW-C63): Layoutprüfung vom 12.12.2026

Kartenrevision: `5481c767b8fe3a527498be4fe062ae0b049dc6ee00f7f4a7c294da53d0b23fea`.
Printing: `maintenance_window_mw-c63`. Der exakt gebundene Aufruf aus
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit jeweils 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/eb2b71be-59b1-477f-bc0b-f754d34d0a73/`.
Dateinamen mit Sprachkennung und Revisionspräfix `5481c767b8fe` sowie das
Ausgabemanifest binden beide PNGs an den vollständigen Kartenhash.
Die gedruckte CardSpec-Quelle hat SHA-256
`d811689f9d9e7ca08934fc3bd0f72e060988f833110e0c760d556580c4b67f94`.

Der vollständige deutsche Text unterschreitet im unveränderten Standardsatz
mit 21,5 Pixeln die Mindestschrift. Die vorhandene Vorlage
`normalCardGeometry` verwendet deshalb ausschließlich für Definition 1230
die verfügbare schmale Schrift Tw Cen MT Condensed, Zeilenabstand 0,865
und eine nominale Mindestgröße von 30,5 Pixeln. Diese Untergrenze schützt
auch mit 92 Prozent skalierte Symbole; gewöhnliche Textzeichen erben die
nominale Schriftgröße. Die Karte enthält keine solchen Regelsymbole.
Das Standardbildfenster 676 × 528 Pixel bei x=40, y=42,
Typgrundlinie y=669, Regelursprung x=104, y=717, Regelbreite 548 Pixel und
Untergrenze y=957 bleiben erhalten. Die Schriftwahl und der Zeilenabstand
sind eine kartenspezifische Satzanpassung im beauftragten Layout; Wortlaut,
Mechanik, Werte und andere Kartenprofile bleiben unverändert.

Der abschließende identische Renderaufruf setzt zehn deutsche Regelzeilen
mit 30,5 Pixeln und neun englische mit 31 Pixeln. Die konservativen
92-Prozent-Tokenmaße betragen 28,06 beziehungsweise 28,52 Pixel;
die tatsächlichen SVG-Textgrößen sind 30,5 beziehungsweise 31 Pixel.
Die gemessenen Textuntergrenzen liegen bei y=956,7625 beziehungsweise
y=934,96 und damit innerhalb des festen Fensters. Alle Zeilen passen
horizontal. Die tatsächlichen Zeichenkonturen benachbarter Zeilen haben
mindestens 0,3825 beziehungsweise 0,815 Pixel vertikalen Abstand;
die Zeilen überschneiden sich nicht. Beide Typzeilen erreichen 33 Pixel,
die vollständigen Titel 57 beziehungsweise 48,5 Pixel.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Titel, Spielkosten 1, Operation – Graue Operation / Operation – Gray Ops
und die lokalisierten Setfußzeilen mit MW-C63 sind lesbar und unbeschnitten.
Beide Regeln enthalten vollständig den eigenen gerezzten Vorgänger mit
mindestens 1 Subtyp, die Suche in F&E / R&D nach bis zu 1 andersnamigen
Upgrade mit gemeinsamem Subtyp, Legalität und Bezahlbarkeit, Vorzeigen,
Trash des Vorgängers, Installation am selben Fort ohne zusätzliche Aktion,
normale Installations- und gegebenenfalls Pflicht-Rezkosten, den Forterhalt
auch beim Austausch seiner letzten Karte sowie das abschließende Mischen.
Die Texte stimmen exakt mit der freigegebenen Revision und der CardSpec überein.

Der mittige Standardzuschnitt erhält die volle Höhe und rund 72,06 Prozent
der Breite der Illustration von 1672 × 941 Pixeln vor der Titelüberdeckung.
Altgerät in der Rücknahmewanne, anders geformtes Ersatzmodell an der
erhaltenen Einbauschiene, orangefarbene kompatible Anschlüsse und
aufgeschlagene Stückliste bleiben gemeinsam erkennbar. Schrank und
Industrieumgebung reichen hinter die Titelzone. Die äußeren Seitenränder
werden beschnitten; der generische Manifestwert
`landscape_window_near_full_frame` bezeichnet hier keinen nahezu
vollständigen Breitenerhalt. Maßgeblich sind die numerischen Zuschnittwerte
und die Sichtprüfung. Eine Änderung der Illustration oder ihrer Platzierung
ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Das bestehende Operations-Kopfkostenfeld zeigt
die helle 1 direkt über KOSTEN beziehungsweise COST ohne Credit-Münze.
Die allgemeine [Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die Karte behält
die gebundene gemeinsame Kopfkostenpräsentation; derselbe Befund ist bereits
bei Ein Stempel reicht dokumentiert.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satz gegen
CardSpec und freigegebene Revision, Spielkosten und Subtyp, tatsächliche
Mindestschrift, Satzgrenzen, Abstand der Zeichenkonturen sowie Karten-,
CardSpec- und Illustrationsbindungen sind zusätzlich programmatisch geprüft.
Alle sieben bestehenden Tests in `scripts/lib/card-face-layout.test.mjs`
bestehen. PNG-SHA-256:

- DE: `3e2b774b54a4b008539b4c2987b97491ac27656ee29f4a1f77969c063ab1c2af`
- EN: `3d7f2441776bf60bef1e174b9a24cdff227c6bc689642f06b92d752a0dfa5dde`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Der dortige Hinweis auf die ausstehende
Layoutprüfung beschreibt den Stand bei Illustrationserstellung und wird
nicht redigiert; die abgeschlossene Abnahme steht hier.

## Sockeladapter K-2 / K-2 Socket Adapter (1231, MW-R65): Layoutprüfung vom 12.12.2026

Kartenrevision: `9c06eb698d1413d5a9b434c72245d5c6a3ad2b6eb7e14db2e9046bd7a33c9d8c`.
Printing: `maintenance_window_mw-r65`. Der exakt gebundene Aufruf aus
`basicDesign.production.layoutCommand` erzeugt beide vollständigen normalen
DE-/EN-Kartenbilder mit jeweils 756 × 1056 Pixeln unter
`data/local/set-design-studio/produced-faces/104aecff-1bf0-4118-90b3-9147d0360691/`.
Dateinamen mit Sprachkennung und Revisionspräfix `9c06eb698d14` sowie das
Ausgabemanifest binden beide PNGs an den vollständigen Kartenhash.
Die gedruckte CardSpec-Quelle hat SHA-256
`6f673501f3bbc60b654857185d13706b5d0e66a889d8ce0812212f23e158648b`.

Der erste Standardsatz scheitert sichtbar mit `RULE_TEXT_EXCEEDS_FRAME`:
Deutsch benötigt nominal 25,5 Pixel und unterschreitet die Mindestschrift.
Die vorhandene Vorlage `normalCardGeometry` verwendet deshalb ausschließlich
für Definition 1231 die verfügbare schmale Schrift Agency FB, Zeilenabstand 1
und eine nominale Mindestgröße von 30,5 Pixeln. Diese Untergrenze schützt
auch das mit 92 Prozent skalierte Aktionssymbol. Die gewöhnlichen Textzeichen
erben die nominale Schriftgröße. Das Standardbildfenster 676 × 528 Pixel
bei x=40/y=42, Typgrundlinie y=645, Regelursprung x=72/y=694,
Regelbreite 606 Pixel und Untergrenze y=977 bleiben erhalten.
Dies ist eine kartenspezifische Satzanpassung im beauftragten Layout;
Wortlaut, Mechanik, Werte und andere Kartenprofile bleiben unverändert.

Der abschließende identische Renderaufruf setzt acht deutsche Regelzeilen
mit 34,5 Pixeln und neun englische mit 34 Pixeln. Die Aktionssymbole messen
31,74 beziehungsweise 31,28 Pixel; sämtliche Regelzeichen und Symbole
bleiben über der Mindestschrift von 28 Pixeln. Die gemessenen
Textuntergrenzen liegen bei y=942,78 beziehungsweise y=972,16 und damit
innerhalb des festen Fensters. Alle Zeilen passen horizontal. Die tatsächlichen
Zeichenkonturen benachbarter Textzeilen haben mindestens 0,5 beziehungsweise
1 Pixel vertikalen Abstand und überschneiden sich nicht. Beide vollständigen
Titel verwenden 57 Pixel, die Typzeilen 33 Pixel.

Beide fertigen PNGs wurden mit `netgrid_production.view_image` gesichtet.
Titel, Installationskosten 1, Hardware ohne Untertyp, das Aktionssymbol und
die lokalisierten Setfußzeilen mit MW-R65 sind lesbar und unbeschnitten.
Alle fünf Regelabschnitte bleiben vollständig: +1 MU; für 1 Aktion genau
1 Hardware aus dem eigenen Heap offen als Ersatzteil nur bei freiem Platz;
Nichtinstallation und inaktive Fähigkeiten des Ersatzteils; +1 weitere MU
bei vorhandenem Ersatzteil; Rückführung des Ersatzteils in den eigenen Heap,
wenn der Adapter die Installation verlässt. Beide vollständigen Regeltexte
stimmen mit der freigegebenen Revision und der aktuellen CardSpec überein.

Der mittige Standardzuschnitt erhält die volle Höhe und rund 72,06 Prozent
der Breite der Illustration von 1672 × 941 Pixeln vor der Titelüberdeckung.
U-förmiger Adapter, bernsteinfarbener Kontaktsockel, genau eine eingespannte
gebrauchte Platine und Verbindung zum neueren Rig bleiben gemeinsam
erkennbar. Die petrolfarbene Werkbanknische reicht hinter die Titelzone.
Die äußeren Seitenränder werden beschnitten; der generische Manifestwert
`landscape_window_near_full_frame` bezeichnet hier keinen nahezu
vollständigen Breitenerhalt. Maßgeblich sind die numerischen Zuschnittwerte
und die Sichtprüfung. Eine Änderung der Illustration oder ihrer Platzierung
ist nicht erforderlich.

Gemeinsamer Rahmenbefund: Das bestehende Hardware-Kopfkostenfeld zeigt die
helle 1 direkt über INSTALL ohne Credit-Münze. Die allgemeine
[Coinvorgabe](../../architecture/card-rules/card-rule-text-formatting-spec.md#credit-symbol)
nennt nur ICE- und Upgrade-Kopfkostenfelder als Ausnahme. Die bereits
dokumentierte gemeinsame Abweichung bleibt auch hier sichtbar; die Karte
verwendet den gebundenen vorhandenen Hardware-Rahmen. Ihr Regeltext enthält
keine Creditbeträge.

PNG-Signaturen, Abmessungen, Dateihashes, vollständiger DE-/EN-Satz gegen
CardSpec und freigegebene Revision, tatsächliche Mindestschrift, Satzgrenzen,
Abstand der Zeichenkonturen sowie Karten-, CardSpec- und Illustrationsbindungen
sind zusätzlich programmatisch geprüft. Alle sieben bestehenden Tests in
`scripts/lib/card-face-layout.test.mjs` bestehen. PNG-SHA-256:

- DE: `430494096f762cc81d4aaf83f3bb5adc7d4220d807481feabd277bee48c2daac`
- EN: `aa120a80e2ac8233b23a2ce643b43c922dc83c4a7fc686035510670953084145`

Illustration, Prompt und beide Illustrationsmanifeste einschließlich ihrer
`brief`-Felder bleiben unverändert. Die Unverändertheit beider Manifeste
ist zusätzlich per SHA-256 geprüft. Vorhandene Karten und ihre Layoutbefunde
bleiben erhalten; die abgeschlossene Rahmen- und Zuschnittprüfung steht hier.
