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

Der normale Bestand umfasst 148 Karten mit je einer deutschen und englischen
Vollkarte sowie der französischen Argus-Fassung. Titel, Regeltext, Werte,
Untertypen, MU und Einzigartigkeit kommen aus den aktuellen CardSpecs. Die
Satzmessung berücksichtigt Fettdruck und Hinweise.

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
| Agenda     |     12 | 40/42 · 676 × 528               | 103/708 · 563 · 977, Rundung rechts  | Entwicklungsbedarf, Agendapunkte            |
| ICE Wall / Code Gate |     14 | 366/42 · 350 × 964          | 65/244 · 281 · 746                   | Rezkosten, Untertypen, Stärke               |
| ICE Sentry |      7 | 40/42 · 676 × 522               | 90/676 · 598 · 982, Rundung links   | Rezkosten, Untertypen, Stärke               |
| Node       |     15 | 40/42 · 676 × 528               | 96/694 · 580 · 977, Trashfeld rechts | Rezkosten, Trashkosten                      |
| Upgrade    |     12 | 40/42 · 676 × 528               | 116/720 · 524 · 977, Trashgehäuse rechts | Rezkosten, Trashkosten                   |
| Operation  |     14 | 40/42 · 676 × 528               | 104/717 · 548 · 957                 | Ausspielkosten                              |
| Programm   |     10 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Technikfenster ohne Stärkewert |
| Icebreaker |     12 | 40/42 · 676 × 528               | 72/694 · 606 · 977, Rundung rechts   | Installationskosten, MU, Untertypen, Stärke |
| Hardware   |     15 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten                         |
| Ressource  |     17 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Installationskosten, Untertypen             |
| Prep       |     20 | 40/42 · 676 × 528               | 72/694 · 606 · 977                   | Ausspielkosten                              |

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
führt 148 deutsche und 148 englische Karten sowie Argus auf Französisch.
Die Einzelbefunde der nachfolgenden Studioproduktion ergänzen die ursprüngliche
Satzmessung. Von den ursprünglich geprüften 241 Fassungen erreichten 239
nominal mindestens 28 Pixel. Helix R-4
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
