# Deutsche Originalset-Upgrades

Stand: 29.11.2026

Diese Quelle bindet die eigenen Bildmotive und vollständigen Prompts der
ersten fünf deutschen Originalset-Upgrades. Alle fünf Illustrationen und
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

## Bindung und Textprüfung

| Definition | Printing                                 | Originaltitel                 | Deutscher Titel                  | Rez / Trash |
| ---------- | ---------------------------------------- | ----------------------------- | -------------------------------- | ----------- |
| 561        | onr_v1_349_aardvark                      | Aardvark                      | Erdferkel                        | 0 / 4       |
| 562        | onr_v1_350_antiquated-interface-routines | Antiquated Interface Routines | Veraltete Schnittstellenroutinen | 2 / 1       |
| 563        | onr_v1_351_bizarre-encryption-scheme     | Bizarre Encryption Scheme     | Bizarre Verschlüsselung          | 0 / 1       |
| 564        | onr_v1_352_chester-mix                   | Chester Mix                   | Chester Mix                      | 0 / 3       |
| 565        | onr_v1_353_chimera                       | Chimera                       | Chimäre                          | 2 / 3       |

Die Texte sind gegen die jeweiligen Originalset-CardSpecs und die privat
vorhandenen Originalkarten gelesen. Bizarre Verschlüsselung folgt der
[Errata 1.70](<../../source/Netrunner Errata 1.70.md>) statt dem abweichenden
alten Drucktext. Die verzögerte Agenda-Wertung ist ausdrücklich kein
erneuter Zugriff und kein Stehlen; die aktuelle Engine führt die Agenda
zu Beginn des Runner-Zuges direkt in dessen Punktebereich über.
Chimäre betrifft einen installierten Daemon des Runners. Chester Mix
reduziert Installationskosten, nicht Rezkosten.

Die fünf Titel kollidieren im geprüften aktuellen Katalog einschließlich
deutscher CardSpec-Titel und der 33 lokalisierten Agenden nicht mit anderen
Titeln. Chester Mix bleibt als Eigenname erhalten. Die Satzmessung im
vorhandenen Silberrahmen erhält sämtliche Texte: Erdferkel 28 px,
die übrigen Regeln 31 px; auch der lange Titel der Schnittstellenroutinen
passt innerhalb der bestehenden Titelgrenzen. Die fünf vollständigen Kartenbilder sind auf Motiv, Ausschnitt, Typrahmen,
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
