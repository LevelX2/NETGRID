# SEALD 1 – Sealed-Spielmodus

[Deckmodi](../README.md) · [Generatorreferenz](sealed-generator.md) ·
[Spielanleitung](../../../wiki/Sealed.md)

**Führende Projektbeschreibung · Stand 29. Dezember 2026.** S1 bis S15 sind
abgenommen und mit den Korrekturen und dem verschiebbaren Trenner im
Deck-Editor in `main` integriert. Sealed ist für eine Einzelpartie oder
Serie gegen einen Bot oder ein zweites Konto nutzbar. Die Frage, wie viel
Gestaltungsspielraum die verschiedenen Mischungen in echten Partien lassen,
bleibt offen.

[Start und Einladung](#start-und-einladung) · [Kartenpool](#kartenpool) ·
[Deckbau](#deckbau) · [Partie und Serie](#partie-und-serie) ·
[Speichern und Fortsetzen](#speichern-und-fortsetzen) ·
[Nachweise und Grenzen](#nachweise-und-grenzen)

## Leitgedanke und Spielregeln

Bei Constructed wählen die Spielenden ein fertiges Deck. Bei Sealed vereinbaren
sie vorab, welche Booster und Zusatzkarten jede Person erhält. Aus dem
zugelosten Bestand bauen sie ihre Decks. **Der Pool gehört während der
gesamten Begegnung derselben Person.** Ein Seitenwechsel ändert ihre Aufgabe,
ein Deckwechsel ihre Auswahl. Beides lässt die Zuteilung unverändert.

Der Reiz liegt darin, aus einem begrenzten, ungleich verteilten Angebot ein
spielbares Deck zu machen. Darum gibt es weder einen nachträglichen
Stärkeausgleich noch ein Nachziehen bei einem schwachen Pool. Das optionale
Vital-Paket sichert Grundbausteine vorab. Wer Wert auf einen gemeinsamen
ersten Blick auf die Karten legt, wählt synchronen Deckbau.

Gespielt wird nach [Unlimited](../../deck-library/format-validation.md), Revision
`classic-2026-12-06`. Für beide Seiten gelten mindestens 45 Karten. Die Korp
benötigt zwei Agendapunkte je angefangene fünf Karten, also 18 bei 45 und
bereits 20 bei 46 bis 50 Karten. Die Kopienzahl ergibt sich aus dem eigenen
Bestand. Tycho Extension (#432, vier Punkte) darf aus einem Originalbooster
ins Deck. Das Verbot in Revised Constructed gilt hier nicht. Das reguläre
Siegziel von sieben Agendapunkten und alle anderen Siegwege bleiben erhalten.

Kleinere Decks würden die Auswahl beschleunigen, zugleich aber die Häufigkeit
einzelner Schlüsselkarten und das Verhältnis von Deckgröße, Agendapunkten und
Siegziel verändern. Deshalb bleiben Deckprüfung und Spielregeln gemeinsam
mit Constructed in der bestehenden Validierung und der Rules Engine.

## Start und Einladung

Unter **Neues Spiel → Sealed** stehen „Neues Spiel“, „Einladung annehmen“ und
„Vorbereitung fortsetzen“ zur Wahl. Einen neuen Code gibt man nur unter
**Neues Spiel → Sealed → Einladung annehmen** ein. **Meine Spiele** zeigt
bestehende Vorbereitungen und offene Einladungen. „Liste aktualisieren“
liest den Serverstand erneut. Eine leere Liste bedeutet, dass es für dieses
Konto gerade keine passende Vorbereitung gibt. Für die Teilnahme ist ein
dauerhaftes Konto erforderlich.

| Entscheidung beim Erstellen | Folge |
| --- | --- |
| Mensch gegen Computer | Der Mensch erhält einen Pool und kann standardmäßig ohne Bau- und Spieluhr beginnen. Eine gewählte Bauzeit beginnt mit der eigenen Bestätigung. |
| Zwei Menschen, synchron | Sieben Tage gültiger Code. Erst die Annahme belegt beide Speicherplätze und erzeugt beide Pools. Bis zum gemeinsamen Start bleiben die Karten verborgen. Dann läuft für beide dieselbe Frist von standardmäßig 30 Minuten, wahlweise 15, 45, 60 oder 90. |
| Zwei Menschen, asynchron | Schon die Einladung erzeugt beide Pools und belegt einen Platz des einladenden Kontos. Es kann sofort bauen und registrieren. Die zweite Person erhält ihren bereits gezogenen Pool bei Annahme. Es läuft keine Bauuhr. |
| Feste Seiten | Eine bis sechs Partien. Jede Person braucht ein Deck für ihre Seite. |
| Seitenwechsel | Zwei bis sechs Partien. Jede Person registriert vor dem ersten Spiel ein Korp- und ein Runner-Deck. Eine zufällige Anfangsseite wird bei Zuteilung einmal festgelegt. |

**Beispiel für zeitversetztes Spielen.** Heute erstellst du ein asynchrones
Spiel, schickst den Code weiter und baust dein Deck. Morgen gibt dein
Gegenüber den Code ein, prüft die Boostermischung, Seiten, Serie und Uhren
und nimmt die Einladung an. Die Vorschau zeigt keine Karten und belegt
keinen Platz. Übermorgen öffnet ihr die Vorbereitung und bestätigt beide
den Start. Nur für die Partie müsst ihr in diesem Beispiel gleichzeitig
online sein.

Der Code gilt bei beiden Bauarten sieben Tage ab Erstellung. Vor Annahme
kann nur das einladende Konto widerrufen. Widerruf und Ablauf beenden auch
die asynchrone Vorbereitung und geben ihren Platz frei. Fehlt bei der
Annahme ein Platz, bleiben Einladung, Pool und bisherige Arbeit bis zum
Ablauf erhalten. Der Server prüft Konto und bestätigte Einstellungen gegen
die ursprüngliche Einladung. Selbstannahme und nachträgliche Änderungen
dieser Vereinbarung sind ausgeschlossen.

Die [Startmaske](../../../../apps/web/features/match-start/SealedStartPanel.tsx)
bindet die erweiterten Spieloptionen vor der Zuteilung. Dazu gehören
Trace-Regel, Spieluhr und Kulanz sowie im Solospiel der verfügbare Spielbot.
Voreingestellt sind das offene moderne Trace-Profil und eine ausgeschaltete
Spieluhr. Beim Einschalten sind 20 Minuten pro Seite und fünf Sekunden
Kulanz mit Rücksetzung beim Spielerwechsel vorbelegt. Der Server prüft
die vereinbarten Werte in `SealedBuildSettings.play`. Folgepartien übernehmen
die Spieleinstellungen des Vorgängers.
Detaillierte Bot-Aufzeichnung setzt die entsprechende Berechtigung voraus.
Bauzeit und Spielzeit sind unabhängig. Der direkte private Spielstart hat
keinen Lobby-Countdown. Öffentlichkeit, Zuschauer, Testaufbau, freie Seeds
und fremde Deckquellen sind hier nicht vorgesehen.

## Kartenpool

**Standard pro Person** sind zehn Originalbooster und ein Original-Vital-Paket,
also 150 + 14 Karten. Für andere Mischungen zählen 120 bis 240 reine
Boosterkarten. Originalset, Proteus, Wartungsfenster, Chrysalid Matrix und
Repeat Intrusion Patterns liefern je 15 Karten, Classic acht. Jede gewählte
Sorte hat eine positive ganzzahlige Menge. Das Zusatzpaket zählt separat.

| Zusatzpaket | Auswahl pro Person |
| --- | --- |
| Original Vital | Zufällige Auswahl aus 29 geprüften Titeln des Originalsets. |
| Erweitertes Profil | Auswahl aus 28 geprüften Titeln. Die Agenden stammen aus Wartungsfenster und Repeat Intrusion Patterns, die Breaker aus Wartungsfenster. |
| Ohne Paket | Ausschließlich Boosterkarten. Die verfügbare Zahl an Agendapunkten und die Abdeckung von ICE hängen von der Mischung und Ziehung ab. |

Beide Zusatzprofile ziehen **acht verschiedene Agenden** (sechs Zweier und
zwei Dreier, zusammen 18 Punkte) und **sechs verschiedene Icebreaker**
(je zwei für Wall, Code Gate und Sentry). Derselbe Titel kann zusätzlich
im Booster oder im Paket der anderen Person auftauchen. So kann selbst bei
nur einer Boostersorte ein weiteres Setsymbol erscheinen. Die violette
Rarität „Vital“ kennzeichnet eine Karteneigenschaft. Die tatsächliche
Herkunft aus Booster oder Zusatzpaket steht im Kartendetail.

### Was die Prüfung der Boostermischung aussagt

Vor Zuteilung oder Einladung wird genau die aktuelle Auswahl geprüft. Ändert
sich die Mischung, gilt das vorige Ergebnis nicht mehr. Die Prüfung betrachtet
mögliche Agendapunkte aus vollständigen und angebrochenen Druckbögen. Bei
festen Seiten braucht ein Korp-Pool mindestens 18 Punkte, bei Seitenwechsel
brauchen beide je 18 und zusammen mindestens 36.

| Ergebnis | Bedeutung |
| --- | --- |
| Unmöglich | Schon eine erforderliche Obergrenze reicht nicht aus. Die Zuteilung ist gesperrt. |
| Mit Risiko | Die Grenzen schließen den Bau eines gültigen Decks nicht aus. Einzelne Ziehungen können scheitern. Die Zuteilung ist möglich. |
| Agendapunkte gesichert | Die Untergrenze deckt den Bedarf bei 45 Karten. Ob ein größeres Deck legal, ein Breaker bezahlbar oder eine Kombination sinnvoll ist, bleibt offen. |

**Beispiel Chrysalid Matrix ohne Zusatzpaket.** Zehn Booster pro Person
liefern zusammen höchstens 25 Agendapunkte, fünfzehn höchstens 34. Das
reicht bei Seitenwechsel in beiden Fällen nicht. Bei sechzehn Boostern
liegt die Obergrenze bei 38, die Mischung bleibt riskant. Deshalb gibt es
keine starre Begrenzung auf zwei Chrysalid-Booster. Zehn Original plus
zwei Chrysalid sind eine mögliche Mischung mit geringerem beobachteten
Risiko. Erst elf Original plus zwei Chrysalid sichern hier rechnerisch
die 18 Punkte je Pool.

### Wie die Zuteilung entsteht

1. Der [Katalog](../../../../packages/catalog/src/sealed-catalog.ts) liefert
   spielbare Definitionen und Druckfassungen. Die
   [Profile](../../../../packages/decks/src/sealed-profiles.ts) legen Produkte,
   Verteilung und zulässige Zusatztitel fest. Mehrere Druckfassungen erhöhen
   die Ziehchance eines Titels nicht. Classic #57 und #58 bleiben wegen
   fehlender Raritätszuordnung außerhalb der Booster.
2. Der [Generator](../../../../packages/decks/src/sealed.ts) prüft Katalog und
   Profilrevisionen. Pro Set, Seite und Rarität mischt er einen gemeinsamen
   virtuellen Bogen mit je einem Exemplar jedes geeigneten Titels. Erst
   nach Verbrauch beginnt ein neuer Zyklus. Beide Personen teilen diese
   Bögen. Ihre Ziehungen sind deshalb statistisch voneinander abhängig.
3. Der Server teilt ganze Booster nach Produkt und Seitenmehrheit zu.
   Pro Person unterscheiden sich die Anzahlen der Korp- und Runner-Karten
   aus Boostern um höchstens eins. Das Paket ergänzt acht Korp- und sechs
   Runner-Karten. Beim Standard ergeben sich **83 Korp- und 81 Runner-Karten**.
   Für ein 45er-Deck wählt man damit rund 54 bzw. 56 Prozent der Exemplare
   der Seite aus. Pflichtkarten, Mehrfachkopien und unbrauchbare Kombinationen
   verkleinern die tatsächlich freie Auswahl.
4. Eine private Zufallsquelle je Vorbereitung trennt Produktion, Verteilung
   und Zusatzkarten vom späteren Spielzufall. Generatorrevision,
   Katalogfingerabdruck, vereinbarte Mischung, Pack-IDs, konkrete Drucke,
   Herkunft und Zuordnung werden zusammen gespeichert. Erneutes Öffnen
   liest diesen Stand. Bei widersprüchlichen Profildaten bricht die
   Erzeugung ab. Fehlen im gezogenen Pool erforderliche Karten oder Punkte,
   bleibt die betroffene Registrierung gesperrt.

## Deckbau

Der [gemeinsame Editor](../../../../apps/web/features/decks/SealedDeckEditor.tsx)
öffnet die private Kartenbibliothek in Liste oder Tisch. „Meine Decks“
wechselt in die persönliche Bibliothek. Die
[Auswahl der Vorbereitungen](../../../../apps/web/features/decks/DeckWorkspaceNavigation.tsx)
öffnet andere eigene Begegnungen. Die Kurzkennung am Pool hilft bei der
Zuordnung. Sie ist kein Einladungscode. Die Rückkehr zur Startseite lässt
die Vorbereitung bestehen. Bei ungespeicherten Änderungen kann man speichern
und wechseln, verwerfen oder bleiben. Scheitert das Speichern, bleibt der
Entwurf offen. Eine laufende Bauuhr läuft auch außerhalb des Editors weiter.

### Bedienung und Bestand

- Neue leere Entwürfe erhalten einen änderbaren Namen aus Seite, Sealed,
  Erstellungsdatum und den letzten acht Zeichen der Vorbereitungs-ID.
  Weitere Entwürfe derselben Seite sind nummeriert. Jede Variante kann den
  ganzen eigenen Pool nutzen. Nur „Nach »Meine Decks« kopieren“ belegt einen
  Platz in der persönlichen Bibliothek. Eine solche Kopie ist unabhängig
  und ändert den registrierten Stand nicht.
- Die eingeklappte Steuerung zeigt Seite, Kartenanzahl, bei der Korp
  Agendapunkte und gegebenenfalls die Bauuhr. Aufklappen zeigt Pool,
  Serienstand, Aktionen und den Registrierungsstand je Seite. Die
  Breaker-Zählung erfasst geprüfte Kandidaten aus allen eigenen Packs.
  Andere Karten können ebenfalls ICE überwinden.
- Die Suche bleibt sichtbar. Unter „Filter“ blendet „Nur verfügbare Karten“
  anfangs ausgeschöpfte Titel aus. Schaltet man den Filter ab, erscheinen
  sie schraffiert mit Restmenge null. **1/2** bedeutet ein verbleibendes
  von zwei vorhandenen Exemplaren für den aktuellen Entwurf. Die Anzeige sitzt
  halbtransparent in der Kartenmitte. Der Stapelzähler zählt alle Exemplare.
  Verschieben zwischen Stapeln verbraucht keine weitere Karte.
- Unter „Ansicht“ lässt sich nach Typ und Name oder nach gedruckten Kosten
  auf- und absteigend sortieren. Das [Setsymbol](../../../../apps/web/features/cards/CardSetSymbol.tsx)
  zeigt das Set durch seine Form und die Rarität durch seine Farbe.
  Häufig ist schwarz, ungewöhnlich silbern, selten golden und Vital violett.
  Eine unbekannte Rarität bleibt neutral. Die Vorschau weicht bei Platzmangel
  seitlich aus.
- Auf breiten Bildschirmen teilt ein [verschiebbarer Trenner](../../../../apps/web/features/decks/DeckTableDivider.tsx)
  den Platz zwischen Tisch und Bibliothek auf. Er funktioniert in beiden
  Deckmodi per Ziehen und Tastatur. Bei schmaler Ansicht stehen die Bereiche
  untereinander. Die [UI-Vorgaben](../../ui/ui-structure-guide.md#persönliche-und-sealed-editorbereiche)
  beschreiben Scrollverhalten, Fokus, Filter und Größen.

### Was ist verbindlich?

| Aktion | Bindung |
| --- | --- |
| Entwurf speichern | Eine unvollständige Liste ist zulässig. Seite, Karten und Stückzahlen müssen schon jetzt zum eigenen Pool passen. |
| Für Fristablauf auswählen | Bei Ablauf kann nur die ausdrücklich ausgewählte, gespeicherte und gültige Version übernommen werden. |
| Deck registrieren | Der Server prüft die genaue Version und bindet einen unveränderlichen Deckstand. Spätere Änderungen eines Entwurfs ersetzen ihn nicht. Zurücknehmen geht nur, solange die Bauphase das erlaubt. |
| Vorbereitung abbrechen | Bei noch offener Erstregistrierung entscheidet im Solo der Mensch, bei zwei Konten müssen beide bestätigen. Die letzte Bestätigung beendet die Vorbereitung und gibt die Plätze zusammen frei. Nach vollständiger Festlegung aller Decks ist dieser Abbruch geschlossen. |

Fehlt bei Fristablauf eine gültige Auswahl, bleibt der Start gesperrt.
Die Beteiligten können die Bauzeit einvernehmlich verlängern oder abbrechen.
Ein Statusabruf aktualisiert die Ansicht. Eine bereits beendete oder
abgelaufene Vorbereitung gibt dabei keine Karten mehr zurück.

### Prüfung auf dem Server

Die [Kontoschnittstelle](../../../../apps/web/features/match-start/sealed-client.ts)
unter `/api/account/sealed` trennt Vorschau, Zuteilung, Einladungen, Entwürfe,
Registrierung und Bauphase. Der [Sitzungsdienst](../../../../apps/server/src/sealed-sessions.ts)
bindet die Rechte an das angemeldete Konto. Schreibzugriffe erfordern die
Origin- und CSRF-Prüfung. Das Konto sieht eigene Karten und Entwürfe sowie
den zulässigen Bereitschaftsstand des Gegenübers. Gegendeck, fremde
Pooldaten, private Zufallswerte und interne Deckabbilder bleiben auf dem
Server.

- Die Account-Datenbank bindet die Anfrage-ID an Konto und normalisierten
  Inhalt. Ein identischer erneuter Aufruf liefert die vorhandene Zuteilung.
  Abweichende Inhalte unter derselben ID scheitern.
- Die [Besitzprüfung](../../../../packages/decks/src/sealed-session.ts)
  zählt die Exemplare je kanonischer Karten-ID über alle Zeilen und
  Druckfassungen. Zwei Einzelzeilen für dieselbe einmal gezogene Karte
  scheitern genauso wie eine Zeile mit Menge zwei. Ein zugelassenes Set
  macht seine Karten im Katalog verfügbar. Ins Deck dürfen nur die
  tatsächlich zugeteilten Exemplare.
- Speichern und Registrierung vergleichen die erwartete Version mit dem
  Serverstand. Bei einem Konflikt mit einem zweiten Fenster ist der Stand
  abzugleichen. Die Registrierung verwendet die gespeicherte Liste.
  Zum Spielstart zählen ausschließlich die daran gebundenen, geprüften
  Deckstände. Ein Client kann weder einen Ersatzstapel noch einen anderen
  Kontoplatz, gegnerischen Pool oder Seed vorgeben.

## Partie und Serie

**Gegen den Computer.** Der [Deckbau-Bot](../../../../packages/ai/src/sealed-deckbuild.ts)
erhält ausschließlich seinen eigenen Pool. Er berücksichtigt unter anderem
Agenden, Wirtschaft, Kosten, ICE und Breaker-Abdeckung. Gewichtete Auswahl
sorgt für reproduzierbare Varianten. Die Prüfung deckt weder alle Kombinationen
noch die spätere Spielstärke ab. Kann der Bot kein regelkonformes Deck
stellen, bleibt der Start gesperrt. Ein fremdes Standarddeck würde die
Poolbindung verletzen.

Der Server speichert die Bot-Registrierung mit Pool, Seite, Bauversion,
Spielbot und reservierter Match-ID. Beim erneuten Start prüft er Format,
Druckfassung, Besitz und Deckstand erneut. Gleichzeitige Anfragen für
dieselbe Begegnung dürfen nur eine erste Partie erzeugen.

Nach dem Deckbau übernimmt der Spielbot. Für die Korp sind Oldboy
(Standard) oder Maestro (experimentell) wählbar, für die Runner-Seite ist
der Runner-Bot vorgesehen. Wer durchgehend Korp spielt, braucht keine
Korp-Bot-Auswahl. Bei zufälliger Seite oder Seitenwechsel gilt die
vorab gewählte Variante für die Partien, in denen der Mensch Runner ist.

**Gemeinsamer Start.** Für den [synchronen Baubeginn](../../../../apps/server/src/sealed-build-phases.ts)
und den [Spielstart](../../../../apps/server/src/http-server.ts) über
`POST /api/matches` holt der Server getrennte Zustimmungen ein.
Der erste Klick allein startet keine gemeinsame Partie. Beide Konten müssen
den aktuellen Stand mit einer frischen, bestätigten Verbindung freigeben.
Ein erneuter Verbindungsaufbau ersetzt eine abgelaufene Zustimmung nicht.
Bei freiem aktivem Platz und vollständiger Registrierung erhält die reguläre
Matchverwaltung die festen Decks und Einstellungen. Ab hier gelten die
üblichen legalen Aktionen, Spieluhren, Wertungen und Replays.

**Folgepartie.** Feste Decks sind der Standard. Nur bei vorab vereinbartem
Umbau öffnet sich nach einem regulär abgeschlossenen Spiel die eigene
nächste Seite für Änderungen aus demselben Pool. Das gilt auch bei nur zwei Spielen mit
Seitenwechsel. Wer zuerst Korp war, darf vor Partie zwei das bereits
registrierte eigene Runner-Deck vor seinem ersten Einsatz überarbeiten.

Synchron stehen für den Umbau standardmäßig zehn Minuten zur Verfügung,
wahlweise fünf oder fünfzehn. Nur wenn ausdrücklich vereinbart, darf bei
Ablauf ohne gültige Neuauswahl die zuvor registrierte gültige Liste
derselben Seite einspringen. Asynchron läuft keine Bauuhr. Eine laufende
oder gespeicherte Partie bleibt für den Umbau gesperrt. Eine technische
Wiederholung behält Seiten und Decks bei.

Der Server bestimmt die nächste Seite aus der bestehenden Serie.
`POST /api/account/sealed/:id/next` benötigt erneut die Zustimmung aller
Menschen. Vorgänger und Nachfolger werden in SQLite eindeutig miteinander
verbunden. Nach Doppelklick oder Neustart darf nur der passend gespeicherte
Nachfolger wieder geöffnet werden. Fehlende Kontobindungen werden für ihn
nachgeführt. Alte Ergebnisse und Replays bleiben unverändert. Die eigene
Spieleübersicht kennzeichnet Sealed und Constructed anhand der gespeicherten
Herkunft. Aus der Setliste allein lässt sich der Modus nicht ableiten.

## Speichern und Fortsetzen

Drei Dinge sind voneinander unabhängig. Ein **Entwurf** sichert eine
Kartenliste. Ein **Speicherplatz** gehört der Begegnung. Die **Spieluhr**
einer laufenden Partie hält erst bei einer wirksamen Pause an.

| Situation | Verhalten mit den Server-Standardwerten |
| --- | --- |
| Vorbereitung | Die Frist von 100 Tagen beginnt im Solo mit der Zuteilung, bei zwei Konten mit Annahme der Einladung. Vor der Annahme gilt die siebentägige Einladung. |
| Bewusstes Speichern während der Partie | Im Solo genügt die Bestätigung des Menschen. Bei zwei Konten muss das Gegenüber zustimmen. Die Uhr friert ein, der aktive Platz wird frei und die zugesagte Speicherfrist läuft ab Zustimmung. |
| Browser geschlossen oder Verbindung verloren | Die kürzeren technischen Rückkehrfristen gelten je nach Modus und Zustand. Eine Unterbrechung allein begründet keine 100-Tage-Zusage. |
| Zwischen zwei Partien | Bei gemeinsamer Abwesenheit ohne Vertagung gilt die fünfminütige Offlinefrist. Eine vereinbarte Vertagung schützt die Serie bis zum zugesagten Termin. Bei erlaubtem Umbau ist dann zeitversetztes Bauen möglich. |
| Wiederaufnahme | Im Solo bestätigt der Mensch, bei zwei Konten bestätigen beide erneut. Erst tatsächlich wiederhergestellte Verbindungen beenden die Pause. Spiel-ID, gebundene Decks, Kartenreihenfolge, Zufallszustand, Uhr und StateHash bleiben erhalten. |
| Ablauf | Der Wartungslauf prüft beim Start und stündlich, der Server zusätzlich bei Zugriff und vor Reservierung. Ab dem Ablaufzeitpunkt ist die Begegnung nicht mehr fortsetzbar. Es entsteht keine neue Wertung. Bestehende Resultate, Replays und persönliche Deckkopien bleiben erhalten. |

Pro Konto gelten standardmäßig **fünf gemeinsame Speicherplätze** für
Sealed und gespeicherte Constructed-Begegnungen. Dazu zählen auch
[gespeicherte technische Unterbrechungen](../../live-match/spielerverwaltung.md#wenn-alle-fünf-speicherplätze-belegt-sind). Eine Serie zählt
einmal je beteiligtem Konto. Ein reserviertes Sealed-Spiel braucht beim
Speichern keinen zweiten Platz. Daneben gelten standardmäßig eine aktive
Partie und höchstens eine gespeicherte Partie gegen den Computer. Die
Vorabprüfung im Speicherdialog reserviert nichts. Beim Bestätigen prüft
der Server die tatsächliche Belegung erneut.

Bei voller Belegung kann ein normales Constructed-Spiel beginnen, eine
weitere Speicherung oder eine neue Sealed-Reservierung scheitert. Bestehende
Speicherstände werden auch bei einer Senkung der Grenze erhalten. Öffnen,
Aktualisieren, Bearbeiten, Neustart und gescheiterte Wiederaufnahme
verlängern keine Frist. Erst nach echter Fortsetzung kann eine neue
bewusste Pause eine neue Zusage auslösen.

Die [Servereinstellungen](../../../../apps/server/src/match-interruption-policy.ts)
führen `consciousStorageDays` (1 bis 3650), `maxStoredHumanMatchesPerHost`
(gemeinsame Plätze pro Konto), `maxStoredAiMatchesPerAccount` und
`maxActiveMatchesPerAccount`. Das sind Vorgabewerte. Für eine konkrete
Installation zählen die wirksame Konfiguration und die bereits zugesagten
Termine. Der [gemeinsame Speichervertrag](../../live-match/encounter-storage.md) erklärt
die Abfolge bei konkurrierenden Speicher-, Ablauf- und Wiederaufnahmevorgängen.

## Nachweise und Grenzen

**Abnahmestand.** Die Integration [S13 bis S15 und Tischtrenner](https://github.com/LevelX2/NETGRID/commit/3ceb04d51b3aa255ac9110e2d5a49807483df5f1)
schließt die 15 abgenommenen Arbeitspakete ab. Die spätere
[Platzprüfung vor dem Speichern](https://github.com/LevelX2/NETGRID/commit/49722879d9970408cf9e164e56c8103f37ed3a21)
ist hier berücksichtigt. Für Änderungen sind folgende Nachweise relevant.

| Frage | Befund und wiederholbare Prüfung |
| --- | --- |
| Reicht der Pool? | Die [Profil- und Stichprobenreferenz](sealed-generator.md) dokumentiert 5.500 Zuteilungen mit 11.000 paarweise abhängigen Pools. Ohne Paket lagen bei zehn Chrysalid-Boostern 991 von 1.000 Pools unter 18 Punkten, bei neun Original plus zwei Chrysalid fünf, bei zehn plus zwei keiner. Null beobachtete Ausfälle sind keine Garantie. [Generatorprüfungen](../../../../packages/decks/src/sealed.test.ts) prüfen die mathematischen Grenzen gesondert. |
| Bleibt die Zuteilung verbindlich? | [Sitzungsprüfungen](../../../../apps/server/src/sealed-sessions.test.ts) decken Besitz, Versionen, getrennte Varianten und verdeckte Pools ab. [Bot-Deckbau](../../../../packages/ai/src/sealed-deckbuild.test.ts) und [Solo-Start](../../../../apps/server/src/sealed-solo.test.ts) prüfen die getrennten Zuständigkeiten. |
| Bleibt eine Begegnung über Unterbrechungen konsistent? | [Einladung und gemeinsamer Start](../../../../apps/server/src/sealed-s4-http.test.ts), [Serienablauf](../../../../apps/server/src/sealed-s5-http.test.ts), [gespeicherte Nachfolger](../../../../apps/server/src/sealed-series-storage.test.ts) und [bewusste Pause](../../../../apps/server/src/sealed-conscious-lifecycle.test.ts) prüfen die Serverpfade einschließlich Fehlerfällen. |
| Ist der Editor bedienbar? | Bei der lokalen Firefox-Abnahme wurden schmale und breite Fenster, Scrollen, Wechsel zwischen Vorbereitungen, Abbruch, ein gespeichertes und wieder geöffnetes Runner-Deck mit 45 Karten sowie Registrierung und Start gegen Maestro ohne Uhr geprüft. Die Tischaufteilung ließ sich nach dem Verschieben von Karten ändern, ohne den Entwurf zu verlieren. [Tisch und Tastatur](../../../../tests/e2e/deck-editor-selection.spec.ts) sowie [Restbestand](../../../../apps/web/features/decks/sealed-restbestand-ui.test.tsx) sichern diese Bereiche ab. |

Die [Browserprüfung mit zwei Kontokontexten](../../../../apps/web/features/match-start/sealed-ui-browser-check.mjs)
verwendet simulierte Serverantworten. Die Serverprüfungen sind davon
getrennt. Daraus folgt noch kein Nachweis einer vollständigen gemeinsamen
Partie zweier Menschen unter Alltagsbedingungen. Die Stichprobe misst
Zuteilungen, keine Siege.

### Offene Fragen für die Weiterentwicklung

- Bei echten Partien beobachten, wie viele Karten pro Seite als sinnvolle
  Alternativen übrig bleiben, wie lange der Bau dauert und ob Bot-Decks
  gegen Menschen spielbar sind. Daraus lässt sich besser beurteilen, ob
  andere Mischungen, kleinere Decks oder eine bessere Kombinationserkennung
  des Deckbau-Bots helfen.
- Beim asynchronen Erstellen kann die einladende Person einen ungünstigen
  Pool vor Annahme verwerfen und neu einladen. Es gibt keine öffentliche
  Abbruchhistorie. Der synchrone Modus hält beide Pools bis zum gemeinsamen
  Baubeginn verdeckt.
- [Booster Draft](../booster-draft/booster-draft.md) ist als eigenständiger
  Limited-Modus denkbar. Nach der Kartenauswahl könnten beide Modi dieselben
  Funktionen für den privaten Deckbau und die Registrierung nutzen.

## Welche Unterlagen bleiben?

Diese Seite führt den Projektstand. Die ursprünglichen Konzepte und die
Entwicklungsschritte sind über die Dateihistorie nachvollziehbar.
Vier ergänzende Unterlagen haben eine eigene Aufgabe.

- Die [Generatorreferenz](sealed-generator.md) hält die geprüften
  Kandidaten, die Berechnung der Grenzen und die reproduzierbare Messreihe
  für Vergleiche bei Profiländerungen fest.
- Der [Speichervertrag](../../live-match/encounter-storage.md) gilt gemeinsam für
  Constructed und Sealed. Er beschreibt die technische Wiederherstellung.
- Die [Prüfanleitung für den Deck-Editor](../../../runbooks/deck-editor-local-check.md#sealed)
  enthält wiederholbare Bedienprüfungen für den gemeinsamen Editor.
- Die [englische Spielanleitung](../../../wiki/Sealed.md) richtet sich an
  Spielende. Technische Vertragsdetails bleiben in der Architektur.

Bei einer Änderung zuerst die betroffene Regel, Schnittstelle oder
Bedienung hier aktualisieren. Die ergänzenden Unterlagen nur bei Änderungen
ihres jeweiligen Fachinhalts anpassen.
