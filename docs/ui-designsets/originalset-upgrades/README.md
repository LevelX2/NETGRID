# Deutsche Originalset-Upgrades

Stand: 30.11.2026

Diese Quelle bindet die eigenen Bildmotive und vollständigen Prompts der
ersten zehn deutschen Originalset-Upgrades. Alle zehn Illustrationen und
Kartenbilder sind erzeugt und visuell geprüft. Deutsche Namen und Regeln
führt jeweils `text.localizations.de` der CardSpec; englische Identität und
Mechanik bleiben erhalten. Die [Kartenübersicht](../../../data/card-assets/localized/de/README.md)
bindet die fertigen Vollkarten, Originalwerte und Renderkommandos.

## Gemeinsame Bildrichtung

Die Upgrade-Motive stehen groß im Vordergrund und bleiben mit scharfen
Konturen, klarer Silhouette und präzisen Materialdetails erkennbar. Düstere
Cyberpunk-Illustrationen mit gezielten Neonakzenten; ruhige Hintergründe
ordnen sich dem Motiv unter. Keine verwaschene Malerei, Nebelschleier oder
starke Tiefenunschärfe. Jede Karte erhält eine eigene Szene und
Farbverteilung. Der vorhandene silberne Wartungsfenster-Upgrade-Rahmen
aus `../maintenance-window/frames.mjs` setzt Titel, Werte und Regeln separat.
Die Illustration enthält keine Beschriftung, Rahmen oder Logos. Gesichter
und entscheidende Motivteile liegen unterhalb der späteren Titelleiste;
der Ausschnitt berücksichtigt das Bildfenster 676 × 528 px.

Für diese Originalset-Upgrades bleibt das Textfeld im Standardrahmen
unverändert. Zu lange Texte werden zunächst gleichbedeutend gekürzt.
Betroffene Fassungen und konkrete Kürzungsvorschläge werden dem Nutzer
vor der Übernahme gezeigt und gemeinsam geprüft. Ohne ausdrückliche
Entscheidung werden weder das Textfeld vergrößert noch Texte unter die
Mindestschriftgröße gedrückt.

## Bindung und Textprüfung

| Definition | Printing                                 | Originaltitel                 | Deutscher Titel                  | Rez / Trash |
| ---------- | ---------------------------------------- | ----------------------------- | -------------------------------- | ----------- |
| 561        | onr_v1_349_aardvark                      | Aardvark                      | Erdferkel                        | 0 / 4       |
| 562        | onr_v1_350_antiquated-interface-routines | Antiquated Interface Routines | Veraltete Schnittstellenroutinen | 2 / 1       |
| 563        | onr_v1_351_bizarre-encryption-scheme     | Bizarre Encryption Scheme     | Bizarre Verschlüsselung          | 0 / 1       |
| 564        | onr_v1_352_chester-mix                   | Chester Mix                   | Chester Mix                      | 0 / 3       |
| 565        | onr_v1_353_chimera                       | Chimera                       | Chimäre                          | 2 / 3       |
| 566        | onr_v1_354_crybaby                       | Crybaby                       | Heulsuse                         | 1 / 2       |
| 567        | onr_v1_355_crystal-palace-station-grid   | Crystal Palace Station Grid   | Stationsnetz Crystal Palace      | 5 / 5       |
| 568        | onr_v1_356_dedicated-response-team       | Dedicated Response Team       | Eingreifteam                     | 1 / 2       |
| 569        | onr_v1_357_dieter-esslin                 | Dieter Esslin                 | Dieter Esslin                    | 0 / 3       |
| 570        | onr_v1_358_dr-dreff                      | Dr. Dreff                     | Dr. Dreff                        | 0 / 3       |

Die Texte sind gegen die jeweiligen Originalset-CardSpecs und die privat
vorhandenen Originalkarten gelesen. Bizarre Verschlüsselung folgt der
[Errata 1.70](<../../source/Netrunner Errata 1.70.md>) statt dem abweichenden
alten Drucktext. Die verzögerte Agenda-Wertung ist ausdrücklich kein
erneuter Zugriff und kein Stehlen; die aktuelle Engine führt die Agenda
zu Beginn des Runner-Zuges direkt in dessen Punktebereich über.
Chimäre betrifft einen installierten Daemon des Runners. Chester Mix
reduziert Installationskosten, nicht Rezkosten.

Die zehn Titel kollidieren im geprüften aktuellen Katalog einschließlich
deutscher CardSpec-Titel und der 33 lokalisierten Agenden nicht mit anderen
Titeln. Chester Mix bleibt als Eigenname erhalten. Die Satzmessung im
vorhandenen Silberrahmen erhält sämtliche Texte: Erdferkel 28 px,
Stationsnetz Crystal Palace und Dr. Dreff 29,5 px, die übrigen Regeln 31 px; auch der lange Titel der Schnittstellenroutinen
passt innerhalb der bestehenden Titelgrenzen. Die zehn vollständigen Kartenbilder sind auf Motiv, Ausschnitt, Typrahmen,
Textvollständigkeit und freie Zahlenfelder visuell geprüft.

## 349: Erdferkel

Typ: Upgrade.

Während Runs auf dieses Datenfort darf der Runner keine Worms verwenden.

Verwendet er dort einen Worm, solange Erdferkel ungerezzt ist, darfst du
Erdferkel rezzen und den Worm trashen. Alle für diesen Worm am aktuellen ICE
ausgegebenen Credits verfallen wirkungslos. Der Runner darf das ICE mit
weiteren Icebreakern brechen.

**Motiv:** Ein autonomes Abwehrprogramm in Gestalt eines
metallischen Erdferkels zieht mit einer leuchtenden Zunge einen segmentierten
Datenwurm aus einer Glasfaserleitung. Lange Schnauze, große Ohren und kräftige
Vorderklauen ergeben eine klare Silhouette. Tiefblau und Türkis gegen
orangefarbene Störfunken; dynamische Seitenansicht mit gut sichtbarem Wurm.

Vom Nutzer bestätigte Illustration: [Erdferkel](../../../data/card-assets/localized/de/art/onr_v1_349_aardvark.png).
Das integrierte Imagegen-Werkzeug erzeugte sie am 29.11.2026 mit dem
[gebundenen Prompt](prompts/erdferkel-v1.md). Das Motiv steht groß und scharf
im Vordergrund. Kopf, Vorderklauen und der abgefangene Worm bleiben im
fertigen Kartenausschnitt deutlich sichtbar; Titel, Rahmen und Regeln sind
separat gesetzt.

## 350: Veraltete Schnittstellenroutinen

Typ: Upgrade.

Alle ICE auf diesem Datenfort haben +1 Stärke.

**Motiv:** Ein abgenutzter Großrechner mit Röhrenmonitoren,
massiven Steckverbindern und dicht verdrahteten Relais steuert die Schutzwand
eines modernen Datenforts. Bernsteinfarbene Signale aus der alten Anlage
legen zusätzliche geometrische Schichten um ein kaltes blaues ICE-Tor.
Die alte Technik wirkt sperrig, robust und überraschend wirksam.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_350_antiquated-interface-routines.png) · [Verwendeter Imagegen-Prompt](prompts/schnittstellenroutinen-v1.md)

## 351: Bizarre Verschlüsselung

Typ: Upgrade.

Nur in einem Neben-Datenfort installierbar.

Der Runner wertet Agenden, auf die er von diesem Datenfort aus zugreift,
nicht sofort. Lege sie stattdessen in das Datenfort zurück. Zu Beginn seines
nächsten Zuges wertet er jede dieser Agenden, die sich noch in diesem
Datenfort befindet.

**Motiv:** Ein goldener Datenkern schwebt in einem Schloss aus
unmöglich ineinander verschachtelten Ringen und gefalteten Schlüsselflächen.
Eine behandschuhte Hand erreicht fast den Kern, doch eine neue Schicht
schiebt sich dazwischen. Violett, kaltes Weiß und Gold tragen die räumlich
widersprüchliche Geometrie und den Eindruck einer verzögerten Öffnung.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_351_bizarre-encryption-scheme.png) · [Verwendeter Imagegen-Prompt](prompts/bizarre-verschluesselung-v1.md)

## 352: Chester Mix

Typ: Upgrade – Sysop.

Die Installationskosten für ICE auf diesem Datenfort sind um 2 Credits reduziert.

**Motiv:** Ein pragmatischer Sysop in abgewetzter Arbeitsjacke
setzt an einer überfüllten Werkbank einfache würfel- und tetraederförmige
ICE-Module zusammen. Wiederverwendete Platinen, Kabel und eine modulare
Projektionskonsole zeigen seinen sparsamen Arbeitsstil. Halbfigur bei der
Arbeit, warmes Werkstattlicht gegen grüne und türkise Projektionen.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_352_chester-mix.png) · [Verwendeter Imagegen-Prompt](prompts/chester-mix-v1.md)

## 353: Chimäre

Typ: Upgrade – Hinterhalt.

Wenn der Runner auf Chimäre zugreift, trashe einen installierten Daemon des Runners.

**Motiv:** Eine digitale Mischkreatur mit Löwenkopf, Ziegenhörnern
und einem serpentinenartigen Schweif springt aus einem scheinbar harmlosen
Datentor. Ihre Klauen zerreißen einen schwebenden Daemon-Knoten, dessen
Lichtverbindungen in einzelne Fragmente zerfallen. Dunkles Petrol und
Violett mit scharfem weißblauem Licht am getroffenen Programm; der Sprung
macht den Hinterhalt auch im kleinen Kartenausschnitt erkennbar.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_353_chimera.png) · [Verwendeter Imagegen-Prompt](prompts/chimaere-v1.md)

## Zweite Tranche: 354–358

Heulsuse übersetzt Crybaby in natürliches Deutsch. Der technische Markername
Crying-Counter bleibt wie in der Oberfläche erhalten: jeder Counter senkt
den Link bei jedem Trace-Versuch um zwei; Entfernen kostet eine Aktion und
zwei Credits. Das Stationsnetz erhält Crystal Palace als Eigennamen und
berechnet den zusätzlichen Credit für jede gebrochene Subroutine. Die
Regionsregeln bleiben vollständig: sofortiger Rez bei Installation,
Bezahlbarkeit und Ersetzen älterer Regionen. Eingreifteam verursacht drei
Fleischschaden ausschließlich beim Zugriff eines getaggten Runners.
Dieter Esslin verursacht beim Zugriff einen Netzwerkschaden.

Dr. Dreff verwendet den korrigierten Auslöser aus der Errata: Passage des
letzten ICE oder Run-Beginn ohne ICE. Das gewählte HQ-ICE wird weder
installiert noch gerezzt; halbe, abgerundete Rezkosten bezahlen eine
vorübergehende Begegnung. Erfolg setzt die Passage dieses ICE voraus, nach
der Begegnung wird es getrasht. Das Limit gilt einmal pro Run auf dieses
Datenfort. Die folgenden deutschen Texte erhalten diese Regelbedeutung.

## 354: Heulsuse

Wenn der Runner auf Heulsuse zugreift, gib ihm 1 Crying-Counter. Jeder Crying-Counter reduziert den Link des Runners bei jedem Trace-Versuch um 2.

Der Runner kann für 1 Aktion und 2 Credits einen Crying-Counter entfernen.

**Motiv:** Ein kompakter Störsender mit einer weiß keramischen, klagenden Maskenplatte steht groß im Vordergrund. Cyanfarbene Tränenspuren laufen zu den Antennen; ein Link-Strahl zerfällt in kantige rote Fragmente.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_354_crybaby.png) · [Verwendeter Imagegen-Prompt](prompts/heulsuse-v1.md)

## 355: Stationsnetz Crystal Palace

Bei Runs auf dieses Datenfort muss der Runner zusätzlich zu den normalen Kosten 1 Credit für jede Subroutine bezahlen, die er bricht.

Rezze eine Region bei der Installation. Installiere sie nur, wenn du ihre Rezkosten bezahlen kannst. Pro Datenfort darf nur 1 Region installiert sein; trashe ältere Regionen.

**Motiv:** Ein massiver Stations-Netzknoten aus kantigem Kristallglas und Silber steht in Nahansicht. Wenige optische Leitungen verbinden ihn mit hintereinanderliegenden Schutzgittern; klare Facetten und kaltes Weiß-Cyan tragen das Motiv.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_355_crystal-palace-station-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stationsnetz-crystal-palace-v1.md)

## 356: Eingreifteam

Wenn der Runner auf Eingreifteam zugreift und mindestens 1 Tag hat, verursache bei ihm 3 Fleischschaden.

**Motiv:** Eine Einsatzleiterin in dunkler Konzern-Schutzausrüstung reagiert auf ein orangefarbenes Signal ihres Handgelenkgeräts. Ein zweites Teammitglied steht dicht hinter ihr; beide Figuren bleiben groß und scharf erkennbar.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_356_dedicated-response-team.png) · [Verwendeter Imagegen-Prompt](prompts/eingreifteam-v1.md)

## 357: Dieter Esslin

Wenn der Runner auf Dieter Esslin zugreift, verursache bei ihm 1 Netzwerkschaden.

**Motiv:** Ein kühl lächelnder Sysop mit kurz geschnittenem silbergrauem Haar und dunklem Technikmantel berührt einen großen Datenknoten. Von seinem Kontaktfinger läuft ein scharf begrenzter roter Impuls durch das blaue Netz.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_357_dieter-esslin.png) · [Verwendeter Imagegen-Prompt](prompts/dieter-esslin-v1.md)

## 358: Dr. Dreff

Wenn der Runner das letzte ICE dieses Datenforts passiert oder hier einen Run ohne ICE startet, darfst du ein ICE aus HQ wählen.

Zahle seine halben Rezkosten, abgerundet: Der Runner muss ihm begegnen. Der Run ist erst erfolgreich, wenn er es passiert. Trashe das ICE nach der Begegnung. Nur einmal pro Run auf dieses Datenfort.

**Motiv:** Dr. Dreff steht als eigenständige Wissenschaftlerfigur groß vor einem kompakten ICE-Projektor. Mit einem schwarzen Speicherbaustein in der Hand ruft er eine frei schwebende, scharfkantige ICE-Barriere hervor, deren äußere Segmente schon zerfallen.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_358_dr-dreff.png) · [Verwendeter Imagegen-Prompt](prompts/dr-dreff-v1.md)

## Dritte Tranche in Arbeit: 359–363

Die fünf eigenen Illustrationen sind erzeugt. Die Texte für Stadtnetz
Jerusalem, Stadtnetz New Galveston und Olivia Salazar passen vollständig
in den unveränderten neuen Standardrahmen. Jenny Jett und Namatoki Plaza
sowie vier ältere Umstellungen benötigen die gemeinsame
[Prüfung der Kürzungsvorschläge](text-review-standard-frame.md). Diese
Vorschläge sind noch nicht in den CardSpecs übernommen.

### Jenny Jett

Jenny Jett als großes, scharfes Sysop-Porträt: kurze kupferrote Haare, asymmetrische Technikjacke und ein solides ICE-Modul in der Hand. Sie schiebt es in die innerste Aufnahme einer massiven Sicherheitskonsole; Gesicht, Hand und Mechanik tragen das Motiv.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_359_jenny-jett.png) · [Verwendeter Imagegen-Prompt](prompts/jenny-jett-v1.md)

### Stadtnetz Jerusalem

Ein markantes steinernes Netztor mit hellem Sandstein, tiefen Schutzlamellen und sauber eingelassenen Kupferleitungen steht groß im Vordergrund. Alte Mauerformen und präzise moderne Technik bilden ein wiedererkennbares Stadtnetz-Porträt.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_360_jerusalem-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-jerusalem-v1.md)

### Namatoki Plaza

Ein einzelner prägnanter Plaza-Bau mit zwei breiten Flügeln, einer gläsernen Verbindungsbrücke und großzügigen Eingangshallen füllt das Bild. Gebürstetes Metall, dunkler Stein und warmes Innenlicht geben dem zusätzlichen Raum ein konkretes architektonisches Motiv.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_361_namatoki-plaza.png) · [Verwendeter Imagegen-Prompt](prompts/namatoki-plaza-v1.md)

### Stadtnetz New Galveston

Ein großer, wetterfester Netzverteiler am Hafen steht als eigenständiges Objekt im Vordergrund. Dicke Schutzgehäuse, verriegelte Wartungsklappen und schwere Seewall-Befestigungen vermitteln ein teures, widerstandsfähiges Stadtnetz.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_362_new-galveston-city-grid.png) · [Verwendeter Imagegen-Prompt](prompts/stadtnetz-new-galveston-v1.md)

### Olivia Salazar

Olivia Salazar als klares, großes Sysop-Porträt in einer dunklen Konzernjacke. Mit ruhiger Hand betätigt sie einen mechanischen Rez-Schalter an einer soliden ICE-Konsole; Gesicht und greifbare Bedienung stehen im Mittelpunkt.

[Illustration](../../../data/card-assets/localized/de/art/onr_v1_363_olivia-salazar.png) · [Verwendeter Imagegen-Prompt](prompts/olivia-salazar-v1.md)
