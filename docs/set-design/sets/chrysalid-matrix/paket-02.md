# Chrysalid Matrix · Paket 2

Branchbasis war der geprüfte Paket-1-Stand
`7b57bf11fcbf629d90e7281a8315112c9c1010cc` von PR #31. Der
[zweisprachige Spoiler](../../../spoiler/chrysalid-matrix.md) ist die im
Checkout verfügbare Transkription. Die verlinkten privaten Original-PDFs
wurden nicht eingesehen. Die Illustrationen sind neu erzeugte native
Originale. Die 29 Karten sind mit deutschen und englischen Vollbildern aktiv.

Nach der unabhängigen Integration von Paket 1 wurde dieser Arbeitsbranch
mit `origin/main` (`01a67aa3fe9f7a5da70b8ebcd36f55e7beaadea5`) abgeglichen.
Die dort bereits aktiven 45 zweisprachigen Chrysalid-Familien und
die bestehenden RIP-Vollkarten wurden unverändert übernommen. Der anschließende reine Dokumentationsstand von main
(`fb59cf3134d90b26a3cd7360dc7ba7acb604b23f`) ist ebenfalls
enthalten. Bestehende Zufallszwecke behalten
ihre Wire-IDs; die neuen Würfelzwecke für Deus/Sprachbox verwenden
separate IDs 79 und 80.

## Gruppe 1 · Begegnung, Bruch und Rez

| Quellkennung | App-ID | Printing-ID | Titel | Illustration |
| --- | ---: | --- | --- | --- |
| CM-R003 | 1040 | `chrysalid_matrix_cm-r003` | Unendlicher Spaß / Infinity Jest | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r003.png) |
| CM-C024 | 1024 | `chrysalid_matrix_cm-c024` | Sprachbox / Voicemail | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c024.png) |
| CM-C019 | 1019 | `chrysalid_matrix_cm-c019` | Deus ex Machina / Deus Ex Machina | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c019.png) |
| CM-C037 | 1037 | `chrysalid_matrix_cm-c037` | Gezielte Spannungsspitze / Selective Power Spike | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c037.png) |
| CM-R033 | 1070 | `chrysalid_matrix_cm-r033` | Resonanzschwingungen / Sympathetic Vibrations | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r033.png) |

CM-R003: Der Begegnungsabzug von zwei Stärke endet mit der Begegnung. Die
Kostenquote zählt verschiedene installierte Icebreaker-Titel, nicht die
Instanzen. Der Bruchaufschlag gilt einmal pro Einsatz, auch bei mehreren
gewählten Subroutinen. Stärke-Pumps bleiben unverändert. Kilroys Zugriff
auf normalerweise untrashbares ICE bestätigt den Vorrang des Verbots,
ohne den erlaubten Run oder Zugriff zu blockieren. Korp- und regelbedingtes
Entfernen bleiben davon getrennt.

Die Kontrollbegegnung mit Zombie (gedruckte Stärke 4) und Umgestalter
(Grundpreis 1) liefert neben einem unveränderten Pump für 3 Credits bei
einem, zwei und drei unterschiedlichen Breakernamen die Gesamtpreise
3, 2 und 1. Die Engine bietet den Bruch jeweils bei exaktem Budget an
und bei einem Credit weniger nicht. Die native KI wählt bei exakt
3 Credits den bezahlten Zweifachbruch und führt ihn aus; bei 2 Credits
wählt sie eine andere legale Aktion. Die sichtbare Chronik führt ICE,
Gesamtzahlung und die Quelle des Aufpreises in DE/EN/FR auf. Die isolierte
Fehlervariante (+1 statt +2 bei einem Breakertitel) ließ beide
entsprechenden Kostentests rot werden; sie wurde vor dem grünen Lauf
zurückgenommen.

CM-C024: Beide kostenpflichtigen Subroutinen bieten der Korp Zahlung
oder Verzicht. Die erste bindet bei Zahlung nur die Runner-Wahl zwischen
Ausstecken und einem deterministisch zufällig bestimmten anderen Fort.
Auch ungerezztes äußerstes ICE wird nur angeflogen, nicht automatisch
offengelegt oder ohne Rezfenster begegnet. Ohne ICE wird die Passage
korrekt verarbeitet. Ein regulärer Rez fügt 1 Bad Publicity hinzu;
eine temporäre Begegnung ohne Rez tut das nicht. Die Gegenprobe mit
fälschlich leerem Zielfort scheiterte am nicht angeflogenen äußeren ICE
und wurde rückgängig gemacht. Native KI-Fälle prüfen aus beiden Sichten
Zahlung und Verzicht, Fortwechsel und Jack-out. Die Chronik zeigt
Kosten, Fortwechsel und Ergebnis in DE/EN/FR.

CM-C019: Der kleinste zulässige Rez ist X=2. Das bezahlte X bestimmt die
Zahl der Würfel; der aktuelle Deus-Vorrat ist davon unabhängig. Die
Karte wird erst getrasht, wenn nach der Begegnung kein Marker mehr
entfernt werden kann. Bei Dr. Dreff ohne Rez gibt es kein bezahltes X
und null Würfel; der zwingende Abbau bleibt wirksam. Die separaten
1-Credit-Kosten der gedruckten Subroutine bleiben erhalten. Die native
Korp-KI wählt mit 3 Credits auf einem gefährdeten Fort X=2, wenn kein
passender Breaker installiert ist, und X=3 bei einem sichtbaren
Codecracker. Die Restzugchancen wurden unabhängig aus (2/3)^X bestimmt.
Das vorübergehende Abschalten des Würfel-Runendes wurde erkannt und
zurückgenommen.

CM-C037: Die Korp erhält erst nach der Zahlung ein optionales Angebot;
das Spiel der Operation verbraucht in diesem Run die Gelegenheit.
Der Trace basiert auf dem Doppelten der aktuellen ICE-Stärke. Bei
Erfolg wird nur die erste gebundene Subroutine nicht gebrochen und
kostet beim nächsten Versuch vier zusätzliche Credits. Am Ende der
Begegnung folgen Aktionsschuld und unverhinderbarer Trash. Die
Native-Korp-Entscheidung wurde mit knappem oder großem Runner-Budget
ausgeführt. Der isolierte Faktorfehler 1 statt 2 ließ den Stärketest rot
werden und wurde zurückgenommen. Die Spielerdaten der Gegenseite geben
keine HQ-Optionen oder verdeckten Kennungen aus; die sichtbare, optionale
Reaktionspause kann das Vorhandensein einer Reaktion erkennen lassen.

Die gemeinsame Probe CM-R003/CM-C037 benutzt Kristallwall (gedruckt 3
Stärke), reduziert auf 1. Der Trace liegt deshalb bei 2. Zwerg kostet
1, Unendlicher Spaß addiert 2, die Operation beim Wiederholen weitere
4 Credits: zuerst 3, danach 7. Die native Runner-KI bricht bei 7
Restcredits und nimmt bei 6 eine andere legale Aktion. Der Korp-Trash
tritt in beiden Fällen ein und das Replay ergibt denselben StateHash.

CM-R033: Nach einem nachgewiesenen HQ-Erfolg bindet die Runner-Aktion
ein öffentliches gerezztes ICE und dessen Rezkosten zusätzlich zu
den gedruckten Spielkosten von 1. Die Engine derezzt nur derzeit
gerezzte ICE mit gleichem Titel. Verdeckte Kopien und andere Titel
bleiben unberührt. Für jeden berechtigten Zielkartensatz folgt separat
die Kosten-0-Entscheidung der Korp am Zugende. Die native Runner-KI
wählt mit genügend Aktionen die Prep und stiehlt tatsächlich eine
Agenda im Folgerun; ohne Folgeaktion wählt sie eine Alternative.
Die native Korp führt die gebundenen Gratis-Rezzes aus. Eine
absichtlich um einen Credit zu geringe Abbuchung wurde vom
Gegenversuch erkannt und rückgängig gemacht.

## Gruppe 2 · Schutz, Schaden und Reaktionsfenster

| Quellkennung | App-ID | Printing-ID | Titel | Illustration |
| --- | ---: | --- | --- | --- |
| CM-C008 | 1008 | `chrysalid_matrix_cm-c008` | Golden-Master-Sicherung / Golden Master Security | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c008.png) |
| CM-C010 | 1010 | `chrysalid_matrix_cm-c010` | Gestalt im Schatten / Figure in the Shadows | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c010.png) |
| CM-C014 | 1014 | `chrysalid_matrix_cm-c014` | Abteilung für glaubhafte Dementis / Department of Plausible Deniability | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c014.png) |
| CM-R012 | 1049 | `chrysalid_matrix_cm-r012` | Überspannungsschutz / Surge Suppressor | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r012.png) |
| CM-R017 | 1054 | `chrysalid_matrix_cm-r017` | TENEBRUM™ Beiwagen / TENEBRUM™ Sidecar | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r017.png) |

CM-C014: Bei normalem Rez werden 3 Credits berechnet. Beim siebten
drohenden, vom Runner verursachten Publicity-Punkt bezahlt die Korp
zunächst 1 Credit für Rez und danach 1 Credit plus einen gerezzten
Sysop für die Prävention. Ohne Zahlung des zweiten Credits oder bei
Verzicht gewinnt der Runner. Die native KI führt mit 2 Credits die
korrigierte Folge aus und verzichtet bei 1 Credit. Das separate
Archivangebot wirkt nur auf Upgrades und enthüllt das gewählte Upgrade;
sein Preis ist 1 Aktion und 1 Credit.

CM-R012: Verhinderbarer Netzschaden der Korp wird erst nach regulärer
Prävention gestundet. Jede Quelle bleibt zugeordnet; am selben Zugende
wird jeweils genau einmal ein verhinderbarer Runner-Schaden ausgelöst.
Kernschaden und unverhinderbarer Netzschaden werden nicht gestundet.

CM-R017: Die automatische Tagvermeidung lässt einen Korp-Tag nur bei
tatsächlicher Gegenzahlung passieren. Für Netzschaden muss dieselbe
nicht getappte Hardware gebunden und die ausdrücklich gewählte
installierte Connection geopfert werden. Aus 3 Netzschaden werden nach
dem bezahlten Schutz 2 verhinderte plus 1 gestundeter Punkt; bei später
Zahlung im Rückzahlungsfenster bleibt genau 1 Punkt, der nicht erneut
gestundet wird.

CM-C008: Nur ein drohender, tatsächlich verhinderbarer Trash von
installiertem eigenem ICE öffnet das Reaktionsfenster. Der kostenfreie
Rez der Sicherung erfordert anschließend noch 3 Credits für den Schutz;
bei 2 Credits verzichtet die native KI. Der unverhinderbare C037-Trash
und eine nur vorübergehende Dr.-Dreff-Begegnung öffnen kein Angebot.
Die separate Archive-Fähigkeit bindet und bezahlt genau ein ICE und
macht den Fund sichtbar.

CM-C010: Bei Runbeginn wird das gewählte Sysop aus HQ installiert und
gerezzt; ein Installationsfenster kann den Ablauf vorher unterbrechen.
Beim Zugweg eines anderen Sysops erfolgen Derez, Bewegung und
freiwilliger Rez separat. Bei knappen Mitteln oder fehlendem Ziel wird
der betreffende Pfad nicht gewählt. Die native KI hat beide legalen
Hauptangebote und die jeweilige Folgewahl tatsächlich ausgeführt.

## Gruppe 3 · Hosts, Installationen und Rückgabe

| Quellkennung | App-ID | Printing-ID | Titel | Illustration |
| --- | ---: | --- | --- | --- |
| CM-C003 | 1003 | `chrysalid_matrix_cm-c003` | Tresor für Notfallpläne / Contingency Plans Storage Vault | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c003.png) |
| CM-C035 | 1035 | `chrysalid_matrix_cm-c035` | Ausgelagerte Mehrfachkompilierung / Outsourced Multicompile | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c035.png) |
| CM-C036 | 1036 | `chrysalid_matrix_cm-c036` | Erzwungener Rückruf / Forced Recall | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c036.png) |
| CM-R014 | 1051 | `chrysalid_matrix_cm-r014` | TENEBRUM™ Ringlokschuppen / TENEBRUM™ Roundhouse | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r014.png) |
| CM-R015 | 1052 | `chrysalid_matrix_cm-r015` | TENEBRUM™ Musikbox / TENEBRUM™ Jukebox | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r015.png) |

CM-C036: Zählt alle tatsächlichen Runversuche der Partie, nicht nur
Erfolge oder Runs des letzten Zugs. Mindestens zwei Tags und zwei Runs
sind nötig. Legale Titel erscheinen jeweils einmal. Schattenkopien in
Hand oder Stack und die gedruckten Ausschluss-Untertypen zählen nicht.
Bei einer installierten Kopie werden nur die 5 Spielcredits bezahlt,
ohne Rückgabe. Zwei bzw. drei Kopien benötigen vor dem Spiel insgesamt
7 bzw. 8 Credits; bei unzureichendem Budget wird die teurere
Titelwahl nicht angeboten.

CM-C003: Überschüssige Fortschrittsmarker begrenzen beim Werten die
freiwillige Auswahl. Operationen aus HQ und Archiv werden jeweils
gezeigt und verdeckt an die gewertete Agenda gebunden. Sie zählen
weder zu HQ noch zu Archiv; das Ausspielen verwendet die normalen
Preise und Bedingungen. CM-C037 ist auch aus dem Tresor nach einem
bezahlten Bruch spielbar. CM-C036 verlangt unverändert 7 Credits bei
zwei Kopien, und die gespielte Operation landet einmalig im Archiv.
Verlässt die Agenda die Wertungszone, werden übrige Operationen
regelkonform ins Archiv abgelegt.

CM-C035: Die Korp plant ein bis fünf installierbare, gleichnamige
HQ-Kopien mit wählbarem Fort und dem jeweils normalen, neu quotierten
Installations- und Rezpreis. Erst die bestätigte, vollständig
bezahlbare Folge verändert das Board. Fünf ICE am selben Fort kosten
für die Installationen 0, 1, 2, 3 und 4 Credits vor separatem Rez.
Ein Credit zu wenig beim letzten Rez lässt den letzten Schritt nicht
zu. Verpflichtende Rez-Folgeentscheidungen und ein Ersatz der
Installation wurden mit Kalibrierstation, Bel-Digmo und Doom geprüft.

CM-R015: Programme liegen in sichtbarer Reihenfolge, nur das oberste ist
aktiv und benötigt normalen Speicher. Installation, bezahlte Rotation
und verpflichtende Rotation bei ausbleibender Unterhaltszahlung
verwenden dieselbe Reihenfolge. Speicherüberschreitung wird vor einer
weiteren Startfähigkeit abgewickelt. Echter Hostverlust räumt aktive
und inaktive Karten sowie gebundene Reserven nach den Zonenregeln auf.

CM-R014: Auf genau zwei Plätzen darf nur ein Deck aktiv sein. Die
bezahlte Aktion parkt das aktive Deck vor der zwingenden Folgewahl.
Deck im verdeckten Platz behält die eigene Kartenidentität,
Ausrichtung und Marker, gewährt aber keine veröffentlichten
Deckfähigkeiten und keinen Speicherbonus. Beim normalen Decktausch
gilt die allgemeine aktive Deckregel, auch zwischen verschiedenen
Hosts. Die native KI wechselt für einen konkret finanzierbaren
Speicherbedarf und unterlässt den Wechsel ohne sinnvollen Folgeschritt.

## Gruppe 4 · Zugriff, Archive und Marker

| Quellkennung | App-ID | Printing-ID | Titel | Illustration |
| --- | ---: | --- | --- | --- |
| CM-C002 | 1002 | `chrysalid_matrix_cm-c002` | Wartung am kritischen Pfad / Critical Path Maintenance | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c002.png) |
| CM-C031 | 1031 | `chrysalid_matrix_cm-c031` | Medienbereinigung auf die Schnelle / Quick and Dirty Media Wipe | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c031.png) |
| CM-R011 | 1048 | `chrysalid_matrix_cm-r011` | Müllcontainerkamera / Dumpster Cam | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r011.png) |
| CM-R019 | 1056 | `chrysalid_matrix_cm-r019` | Archivierungsdienst / Archive Storage Service | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r019.png) |
| CM-R037 | 1074 | `chrysalid_matrix_cm-r037` | Trotz oder Tücke? / Spite or Malice? | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r037.png) |

CM-C031: Regulär 0 Credits und eine Korp-Aktion; alternativ vor der
Pflichtziehung 6 Credits und null Aktionen. Null, ein oder zwei
wirklich vorhandene einzelne Virusmarker, auch zweimal am selben
Ort, bilden die Auswahl. Die native KI bezahlt den Sonderpreis,
wenn dadurch ein sonst tödlicher Pflichtzug noch möglich wird, und
zieht ohne Aufpreis, wenn der Kartenstapel ohnehin ausreicht.


CM-C002: Die beiden Kostenwege (eine Aktion plus 2 Credits bzw.
6 Credits ohne Aktion) bezahlen vor der privaten Suche jeweils
einen Agendapunkt, einen deterministisch zufälligen HQ-Abwurf und
eine dauerhafte Handgrößenreduktion. Der reine Creditweg ist an
legale Korp-Zahlungsfenster gebunden. Ohne vollständige Bezahlung
kein Abwurf, kein Suchangebot und keine Änderung. R&D wird nach
der Suchentscheidung mit einem eigenen stabilen Zufallszweck gemischt.

CM-R019: Ein mit der Karte ausgelöster erfolgreicher Run muss ein
wirklich leeres Archiv vorfinden. Der Marker bleibt auch nach dem
Verlassen der Karte. Ein tatsächlicher Korp-Trash wird bei Bedarf
offengelegt und zahlt einen Runner-Credit pro Marker und Karte;
ein HQ-Abwurf oder die übliche Ablage einer gespielten Operation
ist kein Trash. Die Korp entfernt einen einzelnen Marker für
genau eine Aktion und einen Credit.

CM-R011: Erfolgreiche Archiv-Runs erzeugen einen Kameramarker. Bei
mindestens drei Markern werden künftige tatsächliche HQ-Abwürfe offen.
Die gemeinsame Probe mit CM-C031 entfernt einen einzelnen Marker;
derselbe folgende Abwurf ist bei 3 offen, bei 2 verdeckt. CM-R019
vergütet einen echten Korp-Trash, aber nicht einen mit CM-R011
gezeigten HQ-Abwurf. CM-C002s fester Zufallsabwurf verwendet dieselbe
Abwurfroutine, ohne damit die nachfolgende F&E-Suche offenzulegen.

CM-R037: Der erfolgreiche Run löst anstelle des Zugriffs genau eine
Fortsetzung aus. Der Runner wählt die gebundene Quelle und Menge;
die Korp wählt allein die andere entwickelbare Karte. Alternativ
zahlt der Runner exakt das Doppelte und entfernt einzelne Marker
vom gebundenen gerezzten ICE. Unterschiedliche Markertypen am
selben ICE sind möglich; die Prüfung des Mindestbetrags erfolgt
vor dem Entfernen. Keine Variante gibt danach noch einen Zugriff.

## Gruppe 5 · Runziele und Zuggrenzen

| Quellkennung | App-ID | Printing-ID | Titel | Illustration |
| --- | ---: | --- | --- | --- |
| CM-C011 | 1011 | `chrysalid_matrix_cm-c011` | Die Faust im Glas / A Fist in the Jar | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-c011.png) |
| CM-R013 | 1050 | `chrysalid_matrix_cm-r013` | Fest verdrahtet / Hardwired Customization | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r013.png) |
| CM-R021 | 1058 | `chrysalid_matrix_cm-r021` | Aubrey, Cowboy in Ausbildung / Aubrey, Apprentice Cowboy | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r021.png) |
| CM-R022 | 1059 | `chrysalid_matrix_cm-r022` | Markus, Sysop in Ausbildung / Markus, Apprentice Sysop | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r022.png) |
| CM-R024 | 1061 | `chrysalid_matrix_cm-r024` | Schulleiter der Wilson Memorial Academy / Headmaster, Wilson Memorial Academy | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r024.png) |

CM-R013: Eine zusätzliche, an die installierte Quelle gebundene
Run-Aktion je Runner-Zug. Sie hat kein eigenes Ausgabenlimit und
wird erst nach der Zahlung der Run-Steuer eingesetzt. Kann der
Runner keinen legalen Run starten, bleibt das Zugende möglich.
Entsprechend der Classic-Errata kann die Aktion eine erzwungene
Aktionsschuld erfüllen. Das Trash-Verbot schränkt nur Korp-Karten
ein, auf die der Runner während eines Runs zugreift; es schränkt
keine anderen Trash-Effekte ein.


CM-C011: Installierter Zugriff setzt den öffentlichen Glasmarker
bei rezzter wie bei ungerezzter Karte, genau einmal. Er überlebt
den Karten-Trash. Der Run, der ihn beim Zugriff erst platziert,
hebt ihn nicht rückwirkend auf. Der nächste tatsächlich
erfolgreiche Run auf diesem Fort entfernt ihn. Alle normalen und
erzwungenen Ziele sowie Weiterleitungen sind an dieselbe
Zielprüfung gebunden. Die Runner-KI verwendet nur den
öffentlichen Marker, keine verdeckte Kartendefinition.

CM-R021: Solange Aubrey installiert ist, erhält die Karte ihren
Bankcredit je eigenem Zug; die Abhebung kostet eine Aktion.
Zwei Credits am Zugende lösen zwei echte aufeinanderfolgende
Runs aus. Bei einem oder zwei Fehlschlägen entstehen exakt eine
oder zwei zukünftige Aktionsschulden. Nach einem spielentscheidenden
ersten Run wird kein zweiter gestartet. Run-Steuer und -Sperren
werden pro Run neu geprüft. Eine noch mögliche R013-Pflichtaktion
liegt vor dem Aubrey-Zugendfenster.

CM-R024: Beim Zugbeginn muss der Runner eine tatsächlich
installierte Connection trashen oder die Korp gibt ihm einen Tag.
Erst danach wird der Creditgewinn aus den verbliebenen Connections
bestimmt. Das Programm kostet zwei Aktionen und einen Credit.
Drei echte Runs binden je ein bisher ungenutztes Fort an den
Zugzähler, auch wenn die Korp vorübergehend Priorität hat.
Blockiert ein bereits bestehender Glasmarker die drei verschiedenen
Ziele, entsteht kein bezahltes Angebot. Wird der Marker durch den
ersten der drei Runs erzeugt, bleiben dessen Folgen bestehen und
die unerfüllbaren übrigen Runs verfallen explizit ohne weitere
Aktion oder zusätzlichen Creditverbrauch.

CM-R022: Der dauerhafte Stärkeabzug bezahlt eine konkrete
Run-Aktion für HQ oder F&E; sie kann sofort oder später im
selben Zug genutzt werden. Andere Aktionsarten, andere Ziele
und Nutzung in späteren Zügen sind ausgeschlossen. Unter
Stärke null wird der betroffene Breaker entfernt, ohne den
bereits korrekt bezahlten Run zu stornieren. Nach Erfolg
kann der Runner genau ein tatsächlich zugegriffenes ICE
auswählen, das die Korp am gewählten bestehenden Fort ohne
normalen Installations- und Rez-Grundpreis installiert und rezzt.
Zwingende Zusatzkosten werden regulär bezahlt, beispielsweise
ein Agendapunkt für Glacier plus eine separate Fortsteuer.
Ist diese Zahlung nicht möglich, erscheint keine geeignete Wahl. Ein
nicht gewähltes ICE bleibt zurück; verdeckte Zugriffsdaten
werden erst mit der tatsächlichen öffentlichen Installation
offengelegt. Weder Agenden noch Nicht-ICE sind legale Ziele.

## Gruppe 6 · Besondere Runpreise und dauerhafte Folgen

| Quellkennung | App-ID | Printing-ID | Titel | Illustration |
| --- | ---: | --- | --- | --- |
| CM-R025 | 1062 | `chrysalid_matrix_cm-r025` | Jayne, angehende Zynikerin / Jayne, Apprentice Cynic | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r025.png) |
| CM-R027 | 1064 | `chrysalid_matrix_cm-r027` | Mateo, angehender Versager / Mateo, Apprentice Incompetent | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r027.png) |
| CM-R028 | 1065 | `chrysalid_matrix_cm-r028` | Rusty, angehender Vandale / Rusty, Apprentice Vandal | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r028.png) |
| CM-R029 | 1066 | `chrysalid_matrix_cm-r029` | Lars Dali, Verbraucherschützer / Lars Dali, Consumer Advocate | [Original-PNG](../../../../data/card-assets/chrysalid-matrix/art/chrysalid_matrix_cm-r029.png) |

CM-R025: Eine tatsächlich installierte Ressource ist der Preis
für genau eine Aktion auf einem Nebenfort. Auch Jayne selbst
kann den Preis bezahlen; die erhaltene Aktion bleibt bis zum
Einsatz im gleichen Zug nutzbar. Auf diesem Run darf der Runner
nicht die Karten trashen, auf die er zugreift; Stehlen bleibt
zulässig. Fleischschadenprävention und Run-Preis sind getrennte
Kostenwege. Der bezahlte Blick ins HQ setzt den realen Erfolg
eines HQ-Runs desselben Zugs voraus und bleibt ausschließlich
in der berechtigten Runner-Ansicht.

CM-R029: Maßgeblich ist ein tatsächlich von der Korp gewerteter
Titel, auch wenn sie später Agendapunkte dieser Karte ausgibt.
Ein Diebstahl, eine aufgedeckte Agenda oder bloße Entwicklung
zählen nicht. Beim nächsten Exemplar dieses Titels benötigt die
Korp genau zwei weitere Fortschrittsmarker. Der Startverlust
von bis zu 2 verfügbaren Credits und die nächste Aktionsschuld
werden beide abgewickelt; eine passende Zusatzaktion wie R013
kann die Schuld erfüllen. Hat der Runner beim tatsächlichen
Zugende einen Tag, muss Lars unverhinderbar gehen, auch wenn
R021 das Zugende automatisch abschließt.

CM-R028: Der dauerhafte Handgrößenabzug wird schon für die
erhaltene Aktion bezahlt und bleibt auch nach Rustys Abgang.
Nur HQ/F&E sind zulässig. Im erfolgreichen bezahlten Run entsteht
höchstens ein kostenloser Trash der tatsächlich zugegriffenen
gespeicherten Karte, auch einer normalerweise untrashbaren
Operation. Installierte Karten am selben Fort gehören nicht dazu.
R003s absolutes Verbot und andere wirksame Zugriff-Trashverbote
bleiben maßgeblich. Das getrennte Mischen kostet eine Aktion und
zwei Credits; der verdeckte Stack wird reproduzierbar gemischt
und danach werden zwei Karten regulär gezogen.

CM-R027: Die aufbewahrbare Run-Aktion kostet tatsächlich eine
installierte Hardware. Nur echte schadensverursachende
Nicht-Trace-Subroutinen sind in diesem Run unbrechbar, auch
in einer nur vorübergehenden ICE-Begegnung. Andere Subroutinen
und Trace-Subroutinen bleiben regulär brechbar. Beim eigenen
Zugbeginn zahlt Mateo einen Credit. Jede echte Entfernung
aus der Installation führt erst zu einem Hirn-, dann zu
einem Fleischschaden. Beide Präventionsfenster bleiben
getrennt; nach Spielende wird kein zweiter Schaden ausgeführt.

Kombinierte Ablaufprobe CM-R025/CM-R027: Jayne opfert Mateo
tatsächlich als Preis. Der Hirnschaden löst zuerst aus.
Anschließend kann Jayne sich opfern, um den Fleischschaden zu
verhindern. In beiden Gegenproben bleibt die bereits bezahlte
Nebenfort-Aktion verfügbar und startet ohne normalen Klick.
Die vollständige Folge ist per Replay überprüfbar.

## Bildquellen und lokale Übergabe

Alle 29 neuen PNGs haben unterschiedliche SHA-256-Werte und
wurden einzeln im tatsächlichen Bildfenster sowie gemeinsam in
einer Übersicht geprüft. 27 Bilder verwenden den mittigen
Ausschnitt, CM-C019 und CM-C024 das schmale ICE-Bildfenster
mit Bleed und Ausschnittmaske. Die Prüfübersicht
(SHA-256 `541bb0e10d94e130593619d35ae68242816cf5d2b8c2cb852e276917dbfc270d`)
enthält keine gerenderten Vollkarten. Die tatsächliche
Render-Zuordnung bestätigt 74 Printings, Quell-IDs, Titel, Maße
und Dateihashes. Die 90 bisherigen Vollkarten sind laut Hashvergleich unverändert.

Für den lokalen Satz wurden die Regeltexte von 23 Karten in Deutsch oder
Englisch gestrafft. CM-C035 (DE) und CM-R024 (DE/EN) nutzen zwei Titelzeilen.
Die Schriftprüfung hat Impact für alle 148 Titel bestätigt. Nach Sichtprüfung
der 58 neuen Vollkarten und Manifestprüfung sind alle 74 Karten mit je einer
deutschen und englischen Fassung in 756 × 1056 Pixeln aktiv.
