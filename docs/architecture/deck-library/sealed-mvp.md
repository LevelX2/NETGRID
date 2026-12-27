# NETGRID – Sealed: Mindestkonzept v0.5

**Stand 27.12.2026 · Umsetzung als Projekt SEALD 1 freigegeben.** Diese Fassung aktualisiert das [fachlich freigegebene Konzept v0.4](https://github.com/LevelX2/NETGRID/blob/a50e16668670640dbcbab22fd48ae758258efb02/docs/architecture/deck-library/sealed-mvp.md). Die Freigabe umfasst die fünf Arbeitspakete S1 bis S5.

## Aktueller MVP-Vertrag

Die [Konzeptfassung v0.5](https://github.com/LevelX2/NETGRID/blob/83934ebca4ee6970293021e27216ea586e8669c5/docs/architecture/deck-library/sealed-mvp.md) dokumentiert die ursprünglichen Entscheidungen und Berechnungen.

Sealed ist eine Kartenbeschaffung vor einer normalen Unlimited-Partie für zwei
Teilnehmer. Beide Pools werden einmal aus derselben vorab bestätigten Rezeptur
produziert, bleiben der ursprünglichen Person zugeordnet und werden niemals
durch Seitenwechsel, Deckwechsel, Wiederaufnahme oder technische Wiederholung
erneuert. Standard: zehn Originalbooster mit Original-Vital-Pack, alternativ
geprüfte andere Produkte/Packprofile oder ohne Pack. Das Profilgate erkennt
mathematisch unmögliche Rezepte; es gleicht tatsächliche Pools nicht nach
Stärke aus. Die Deckregeln (45 Karten, 18 Agendapunkte bei genau 45, sieben
Siegpunkte) und die Engine bleiben unverändert.

- [S1 Generator](sealed-generator-s1.md): alle sechs Produkte, vollständige
  gemeinsame Bögen, getrennte Zufallsströme und reproduzierbare Zuteilung.
- [S2 Pool und Editor](sealed-session-s2.md): eigener Pool, Varianten,
  Versionsbindung und explizite Registrierung. Matchentwürfe belasten die
  persönliche Deckbibliothek nicht.
- [S3 Solo](sealed-solo-s3.md): reproduzierbarer Deckbau für das Gegenüber,
  normaler Spielbot und private Matchbindung.
- [S4 Persistenz](sealed-persistence-s4.md): zwei echte Account-Slots,
  gemeinsame Kontoreservierung und bewusste Pause. Fünf Begegnungen je Konto,
  eine aktive Partie, Serie zählt einmal. Standardaufbewahrung 100 Tage;
  bestehende technische Fristen und Zusagen bleiben getrennt. Constructed darf
  bei voller Speicherquote weiterhin normal starten, aber nicht zusätzlich
  bewusst gespeichert werden.
- [S5 Serien, Bauzeiten und Wiederanlauf](sealed-series-s5.md): synchrone
  und asynchrone Vorbereitung, feste oder abwechselnde Seiten, optionaler
  Deckwechsel zwischen abgeschlossenen Spielen, gemeinsame Vertagung und
  crashsicherer Folgestart. Die native Matchserie ist die Ergebnisautorität.

Initialer synchroner Deckbau: Standard 30 Minuten, 15/45/60/90 auswählbar.
Beide angemeldeten Menschen bestätigen einen gemeinsamen Live-Beginn; der
Server öffnet beide Pools gleichzeitig und speichert eine absolute Frist.
Asynchron entfällt diese Uhr. Die normale Spieluhr beginnt erst in der Partie.
Nur gültige vor Ablauf ausgewählte Deckentwürfe können beim Ablauf registriert
werden; andernfalls bedarf es einer gemeinsam vereinbarten Verlängerung oder
eines Abbruchs. Alte aktive und bereits gespeicherte Partien behalten ihre
Deckstände.

Standard in Serien sind feste Decks, bei Seitenwechsel wird anfangs je ein
Deck pro Seite registriert. Optional vor der Zuteilung vereinbarter Wechsel
öffnet nach tatsächlichem Abschluss die nächste eigene Seite. Synchroner Zwischenbau:
10 Minuten (5/15 möglich), asynchron auch ohne Bauuhr, vorher ausdrücklich vereinbarte zulässige
Ausgangsliste derselben Seite als optionale Fristfalllösung. Gemeinsame
Vertagung schützt die Serie vor der fünfminütigen Offlinefrist vor dem
Folgespiel, auch nach Neustart; ohne gemeinsame Vereinbarung gilt diese
in unveränderter Form. Eine gespeicherte Partie ist keine zwischenzeitlich
editierbare Runde. Eine technische Wiederholung behält dieselben Seiten und
exakt die gebundenen Decks. Kontobindungen, Match-ID, Vorgänger und Decksnapshot
sind in einer erneuten Anfrage eindeutig, abgeschlossene Replays bleiben
unverändert.

Die [englische Nutzerdokumentation](../../wiki/Sealed.md) beschreibt den
Spielerablauf, während die übrigen Abschnitte dieser Seite die historischen
Entscheidungen, Rechnungen, Details und Abnahmekriterien der Konzeptfassung
dokumentieren. Bei Abweichungen führt dieses aktuelle Kapitel zusammen mit
den konkreten Implementierungsverträgen. Tatsächliche Browserbedienung und
persönliche Menschenpartien sind gesonderte lokale Abnahmepunkte.

**Ziel** ist eine erste spielbare Limited-Funktion innerhalb der bestehenden Matchvorbereitung. Schon im ersten spielbaren Stand kann eine Person als Runner oder Corp gegen einen Bot antreten. Der Deckbau-Bot stellt das gegnerische Deck zusammen. Der ausgewählte Spielbot übernimmt anschließend die Partie.

**Neu in v0.5** sind die Prüfung der Rezeptur für alle benötigten Decks, Empfehlungen für Chrysalid Matrix, getrennte Speicherplätze für Matchentwürfe und persönliche Decks sowie eine konfigurierbare Aufbewahrungsdauer für bewusst gespeicherte Begegnungen. Abschnitt 8 beschreibt die Bots, Abschnitt 9 die Reihenfolge der fünf Arbeitspakete. Die Prüfgrundlage steht in Abschnitt 11.

## 1. Entscheidungsvorschlag

Sealed ist eine **Art der Kartenbeschaffung vor einer normalen Partie**, kein neues Spielregelwerk. Jeder Spieler erhält einen eigenen verbindlichen Kartenpool aus ausgewählten Boostern und optional einem zusätzlichen Vital Card Pack. Er erstellt daraus die für die Begegnung benötigten Decks. Der Pool bleibt für Einzelspiel bzw. gesamte Serie unverändert; alternative Decks und ein optionaler Wechsel zwischen abgeschlossenen Partien sind möglich.

Für die erste Version:

- Zwei Teilnehmer, je ein vollständiger Pool mit Corp- und Runner-Karten. Einzelpartie, festes Seitenpaar mit mehreren Partien oder Seitenwechsel (einschließlich zweier Partien als vollständiger Match); vorhandene Serienlängen und Wertung bleiben erhalten. Nur die tatsächlich benötigten Seiten müssen initial gebaut werden: ein Deck bei festen Seiten, zwei bei Seitenwechsel. Mensch gegen Bot und Mensch gegen Mensch gehören beide zum Gesamtumfang.
- **Deckmodus Constructed / Sealed in der vorhandenen Startmaske**, keine separate Matchkonfiguration. Gegner, Anfangsseite, Matchformat, Anzahl der Partien, Trace-Profil, Lobbyzugang und Spieleruhr stammen aus dem Standard. Statt fertiger Standard-/Bibliotheksdecks erscheinen im Sealed-Fall Produktrezeptur und später die eigenen Pool-Decks.
- Booster nach Set und Stückzahl, Standard **10 × 15 = 150 zufällige Karten** je Teilnehmer, kompakt 120, großzügig 180. Für Classic mit acht Karten je Booster bzw. gemischte Produkte zählt die tatsächliche Kartenanzahl. Mindestens 120 Boosterkarten; vorläufig maximal 240. Optional ein zusätzliches Vital Card Pack aus einem gewählten, versionierten Profil. Startrezeptur 14 Karten; Umfang und Profilkandidaten abschließend in S1 kalibrieren. Keine verpflichtende identische 30-Karten-Grundversorgung.
- Seltenheits-Slots und historische Corp-/Runner-Verteilungsmuster für Original-Booster; klar deklarierte Seitenslots der Erweiterungen. Gemeinsame virtuelle Druckbögen pro Begegnung und Set/Seite/Seltenheit, vollständiger Verbrauch vor Neubefüllung; fertige Booster erst danach getrennt und zufällig unter Wahrung der Seitenbalance zuteilen. Keine erfundenen historischen Drucksequenzen. Profile später um belegte Sequenzen und Auflagengewichte erweiterbar. Historische Vital-Rarity bleibt unverändert; Vital Card Profiles sind separate Definitionsmengen für funktionale Ergänzung und können Karten anderer Seltenheiten enthalten.
- Bestehende Regelformate, Standard Unlimited, mindestens 45 Karten pro Deck, Corp-Agendapunkte nach der bestehenden Formel, normale Siegbedingungen. Revised Constructed und 1/15 nach gezielter Prüfung. Keine neuen In-Play-Regeln.
- Deckbau synchron mit einstellbarer gemeinsamer Zeit oder asynchron ohne Deckbauzeitlimit; dieselbe dauerhafte Vorbereitung und normale Match-/Serienausführung. **Beide Teilnehmer** sehen die Sitzung in ihren gespeicherten Begegnungen und können unabhängig von der Online-Präsenz des Erstellers den eigenen Pool und Deckeditor öffnen.
- Für Sealed und Constructed gilt eine gemeinsame Servereinstellung für bewusst gespeicherte Begegnungen mit **100 Tagen als Vorgabe**. Pro Konto sind höchstens fünf offene oder gespeicherte Begegnungen und davon höchstens eine aktive Partie zulässig. Eine Serie zählt einmal. Beide Teilnehmer sehen das Ablaufdatum. Technische Unterbrechungen behalten die kurzen Rückkehrfristen.
- Bestehender Deckeditor mit Sealed-Kontext (Session, berechtigter Teilnehmerslot, Seite und eigener Pool), normale editierbare Decklisten, mehrere alternative Listen je Seite außerhalb der persönlichen Bibliotheksquote. Serverseitige Prüfung bei Auswahl/Registrierung und jedem Partiestart. Nur die ausgewählte Deckversion wird als unveränderlicher Snapshot für die jeweilige Partie gebunden. Deckkandidaten verbrauchen keine Poolkarten über mehrere Listen hinweg.
- Bei Serien vor Zuteilung wählbar: feste Decks über alle Partien oder Deckänderungen/-wechsel zwischen abgeschlossenen Partien aus demselben Pool erlauben. Kurze einstellbare Zwischenbauzeit, verbindlich gemeinsamer Start; auf beiderseitige Vereinbarung vertagbar, auch bis zum nächsten Tag, mit asynchroner Bearbeitung möglich. Dieselbe Persistenz und derselbe Editor wie initial. Keine neuen Booster, kein Austausch während einer laufenden Partie, kein Sideboard als separate Kartenmenge.

**Nicht im MVP:** Draft, Turniere, Ranglisten, Liga, Handel, Boosteranimation, Preise/Kauf, dauerhafte Kartensammlung, Starter-Simulation, frei editierbare Profilmatrizen, neue Limited-Regelformate oder optionale Deckgrößen, nachträgliche Booster, automatische spielstärkebasierte Poolkorrekturen, eigener Limited-Spielbot oder neue Bewertungsarchitektur. Kein paralleler Serienmanager und kein Kalender. Das Match- und Serienmodell bleibt führend. Bot gegen Bot nur dort, wo der bestehende Betriebsmodus es zulässt.

## 2. Bestandsaufnahme: Welche Daten sind schon da?

Die [Spoilerübersicht](../../spoiler/README.md) dokumentiert die sechs aktiven Sets. Für v0.5 wurden die Seltenheiten und gedruckten Agendapunkte der 976 Karten anhand der [CardSpecs](../../../packages/cards/src/specs/) ausgezählt. Bei der Umsetzung führt die aktive Registry einschließlich der Spielbarkeit des gewählten Printings.

| Set | Karten (K/R) | Vital | Common | Uncommon | Rare | Ohne Rarity | Corp-Agendas / gedruckte Punkte | Corp-ICE | Runner-ICE-Brecher¹ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Originalset | 187/187 | 44 | 88 | 132 | 110 | 0 | 33 / 77 | 60 | 31 |
| Proteus | 77/77 | 0 | 66 | 44 | 44 | 0 | 10 / 23 | 35 | 11 |
| Classic | 27/27 | 0 | 26 | 0 | 26 | 2 | 4 / 9 | 11 | 5 |
| Wartungsfenster | 83/83 | 0 | 66 | 45 | 55 | 0 | 12 / 26 | 26 | 13 |
| Chrysalid Matrix | 37/37 | 0 | 28 | 24 | 22 | 0 | 3 / 5 | 12 | 7 |
| Repeat Intrusion Patterns | 77/77 | 0 | 62 | 46 | 46 | 0 | 11 / 24 | 33 | 8 |
| **Summe** | **488/488** | **44** | **336** | **291** | **303** | **2** | **73 / 164** | **177** | **75** |

¹ Gezählt nach Typzeile (Icebreaker/ICE-Brecher), keine Aussage über tatsächlich bezahlbare Abdeckung aller ICE-Typen. Die Agenda-Punkte sind gedruckte Werte, jeweils eine Kopie pro Titel; keine Aussage über zusätzliche Punkte während des Spiels.

Bei Repeat Intrusion Patterns (RIP) zählt [Signal Lock, ID 1140](../../../packages/cards/src/specs/repeat-intrusion-patterns/rip_c040_signal-lock.card-spec.ts) gemäß CardSpec als Uncommon. Die ältere Spoilerzählung ordnete die Karte Common zu. Für die Corp gelten damit 29 Common-, 24 Uncommon- und 24 Rare-Titel, für den Runner 33, 22 und 22.

Besonders kritisch: **Chrysalid Matrix enthält nur drei unterschiedliche Agendas mit zusammen fünf gedruckten Punkten.** Selbst eine vollständige Sammlung je einer Karte des Sets reicht allein nicht für ein 45-Karten-Corp-Deck. Reine Erweiterungsprodukte müssen also nicht aus sich heraus spielbar sein.

Die 44 Original-Vital-Cards decken nur einen Teil der benötigten Funktionen ab.

- Corp: 22 unterschiedliche Vital-Agendas mit zusammen 51 gedruckten Punkten; *kein* Vital-ICE, weder Vital-Operation noch Vital-Node.
- Runner: 16 unterschiedliche Vital-ICE-Brecher sowie sechs Link-/Tag-Schutz-Karten; keine eigenständige universelle Vital-Economy-Kategorie.
- Alle fünf Erweiterungen besitzen vorhandene C/U/R-Angaben, jedoch keine Vital-Cards. Zwei Classic-Zusatzkarten (aus Silent Impact v2.2b) sind ohne Seltenheit dokumentiert.

### Frühere Modellrechnungen für 120 Karten

Ich habe 10.000 synthetische Kartenpools je Set berechnet, jeweils 120 Karten (8 × 15, Classic 15 × 8). Jeder Pool enthält genau 60 Corp- und 60 Runner-Karten. Je Booster wurden die Seltenheits-Slots zufällig auf die Seiten verteilt und pro Slot gleichmäßig aus den passenden Karten **mit Zurücklegen** gezogen. Die beiden Classic-Karten ohne Seltenheit sind nicht enthalten. Bei den drei Zusatzsets wurde der unten vorgeschlagene C/U/R-Mix verwendet. Dies ist ein vereinfachtes Rechenmodell mit festem PRNG-Startwert 12345678 (32-Bit-LCG: Multiplikator 1664525, Inkrement 1013904223; Setreihenfolge wie in der Tabelle), keine Messung historischer Packs oder des späteren virtuellen Stapelverfahrens.

| Reines Set | Mittlere Corp-Agendapunkte je Pool | Pools mit weniger als 18 Punkten |
|---|---:|---:|
| Originalset | 20,44 | 30,4 % |
| Proteus | 16,48 | 59,4 % |
| Classic | 19,44 | 38,4 % |
| Wartungsfenster | 13,64 | 79,3 % |
| Chrysalid Matrix | 8,77 | 97,6 % |
| Repeat Intrusion Patterns | 19,47 | 40,0 % |

Diese ältere Rechnung mit Zurücklegen verwendet für RIP noch die damaligen Spoilerdaten. Sie dient nur dem Vergleich. Für die gemeinsamen Druckbögen und die Verteilung ganzer Booster gelten die Rechnungen in Abschnitt 4.4. Auch ein Pool mit 18 Agendapunkten kann wirtschaftlich schwach sein.

**Ergänzende Modellrechnung v0.2, Originalset:** Zeitgenössische Verteilungsmuster enthalten genau eine Vital-Card je Spielseite und Booster (Abschnitt 3.2). Somit hat ein Acht-Booster-Pool sicher acht Corp-Vital-Agendas. Diese allein bringen im Mittel 8 × 51/22 = 18,55 Punkte; die elf Rare-Agendas in 55 Corp-Rares liefern weitere Chancen. Mit den konkreten Original-Spoilerwerten (51 Vital- und 26 Rare-Agendapunkte, keine Common-/Uncommon-Agendas), zwei Teilnehmern, abwechselnder Zuteilung aus gemeinsam gemischten Vital-/Rare-Stapeln ohne Zurücklegen und equiprobabler Rare-Seite entstanden in 5.000 synthetischen Zweier-Sessions (10.000 Pools; Python Random, Seed 12345678) im Mittel **20,42 Agendapunkte**, **14,53 %** lagen unter 18. Die frühere 30,4-%-Zahl ist ein anderes Modell; der Unterschied ist nicht allein dem neuen Seitenmuster zuzuschreiben, da auch das Ziehverfahren geändert wurde. Beide Rechnungen sind Illustrationen, keine Messung historischer Packs oder produktive Implementierung. Vier Originalbooster liefern vier Corp-Vital-Agendas mit im Mittel 4 × 51/22 = 9,27 Punkten und vier Runner-Vitals; weder Agenda-Punkte noch alle drei Breakertypen sind damit garantiert. Die 120-Karten-Simulation begründet die kompakte Untergrenze, nicht den neuen 150-Karten-Standard; dessen Zuverlässigkeit muss S1 separat prüfen.

## 3. Kartenprodukte und Booster-Generator

### 3.1 Profile

| Produkt | Karten | V | C | U | R | Herkunft |
|---|---:|---:|---:|---:|---:|---|
| Originalset | 15 | 2 | 7 | 5 | 1 | Historisch dokumentiert |
| Proteus | 15 | 0 | 10 | 4 | 1 | Historisch dokumentiert |
| Classic (ursprüngliche 52 Karten) | 8 | 0 | 6 | 0 | 2 | Historisch dokumentiert |
| Wartungsfenster | 15 | 0 | 10 | 4 | 1 | NETGRID-Vorschlag v1 |
| Chrysalid Matrix | 15 | 0 | 10 | 4 | 1 | NETGRID-Vorschlag v1 |
| Repeat Intrusion Patterns | 15 | 0 | 10 | 4 | 1 | NETGRID-Vorschlag v1 |

Die Rarity-Zuordnungen existieren bereits – kein Anlass, künstliche Sets neu durchzuarbeiten oder Karten allein nach Spielstärke umzuklassifizieren. Die generischen 15-Karten-Profile können nach Playtests angepasst werden; bei Änderung neue Profilrevision. Classic C053/C054 bleiben im Katalog und im normalen Spiel, im ersten Boosterprofil aber ausdrücklich ausgeschlossen. Ein späteres digitales Classic-54-Profil müsste sie bewusst klassifizieren. Fehlende Seltenheiten dürfen nicht still als Common ausgelegt werden.

Historische Grundlage: [Netrunner Central](https://www.arasaka.de/content/introduction/whatisnetrunner.html), [zeitgenössische Kartenliste Mai 1996](https://groups.google.com/g/rec.games.trading-cards.misc/c/F0mxd3ipQEM), [Diskussion Juli 1999](https://groups.google.com/g/rec.games.trading-cards.misc/c/pIyFxua3Itw). Die Quellen stimmen bei Original-/Proteus-Boostern überein; die Starter-Seltenheiten weichen voneinander ab. Deshalb kein historischer Startergenerator im MVP. Die genauen ursprünglichen Druckbogenfolgen sind nicht belegt.

### 3.2 Historische Seitenverteilung

Am 26.04.1996 beschrieb Kevin Endo in einer [zeitgenössischen Usenet-Diskussion](https://groups.google.com/g/rec.games.trading-cards.misc/c/FtSXL2ODoVg) vier beobachtungsbasierte Muster und vermutete acht getrennte Druckbögen (je eines für V/C/U/R pro Seite). Ein weiterer Sammler berichtete am Folgetag von übereinstimmenden Beobachtungen. Die später veröffentlichte Kartenliste und die Netrunner-Central-Übersicht stützen die gesamten Seltenheits-Slots. Es handelt sich nicht um eine veröffentlichte Fabrikspezifikation; die Häufigkeit der vier Muster und die genauen Druckbogenfolgen sind nicht belegt.

Aus den vier beschriebenen Mustern ergeben sich folgende Slotzahlen je Original-Booster; jeweils C/R = Corp/Runner:

| Muster | Common C/R | Vital C/R | Uncommon C/R | Rare C/R | Gesamt C/R |
|---|---:|---:|---:|---:|---:|
| A | 4/3 | 1/1 | 3/2 | 0/1 | 8/7 |
| B | 3/4 | 1/1 | 2/3 | 1/0 | 7/8 |
| C | 4/3 | 1/1 | 2/3 | 0/1 | 7/8 |
| D | 3/4 | 1/1 | 3/2 | 1/0 | 8/7 |

Entscheidend: **ein Vital je Seite**, drei oder vier Commons pro Seite, zwei oder drei Uncommons pro Seite; Rare liegt jeweils auf der Seite mit weniger Commons. Statt bloß beliebige sieben/acht Seitenslots zu verteilen, verwenden wir diese vier Muster konkret. Für die digitale Collation werden wiederholt balancierte Vierermengen A–D erzeugt und seedbasiert angeordnet; bei Restmengen je eine 8-Corp- und 7-Corp-Variante aus A/D bzw. B/C. Die gleichmäßige Musterhäufigkeit und Seitenbalance sind NETGRID-Entscheidungen, keine historisch belegten Wahrscheinlichkeiten. Die vollständigen Booster werden getrennt von ihrer späteren Teilnehmerzuteilung produziert (3.3).

Historische Produktverteilung: Original 15 Karten (7 C, 2 V, 5 U, 1 R), Proteus 15 (10 C, 4 U, 1 R), Classic 8 (6 C, 2 R); Original/Proteus 36 Booster je Display, Classic 24. Zum Original-Double-Starter 120 Karten (60 je Seite) nennt Netrunner Central je Seite 11 V, 30 C, 17 U, 2 R; eine Aussage von 1999 weicht mit 15 V, 30 C, 13 U, 2 R ab. Beide ergeben 60 Karten je Seite. Diese Unklarheit ist ein Grund, den historischen Startergenerator weiterhin zu vertagen. Digitale Vital Card Packs sind keine Rekonstruktion historischer Starter.

Für Proteus und die drei neuen Sets: **je Seite fünf C und zwei U, eine R auf der alternierend gewählten Seite** (NETGRID-Vorschlag, historische Seiten-Rarity-Kopplung nicht nachgewiesen). Classic: **je Seite drei C und eine R** (NETGRID-Vorschlag). Damit bleibt die seltenheitsbezogene Seitenbalance auch bei Erweiterungen gewährleistet.

### 3.3 Collation: gemeinsame virtuelle Druckbögen und nachgelagerte Zuteilung

**Gemeinsam bestätigtes Mindestverfahren:** nicht bei jedem Booster unabhängig Karten aus der gesamten Seltenheitsgruppe zufällig ziehen. Die physische Produktion wird durch einen virtuellen Produktionsbestand pro Begegnung nachgebildet. Der Generator trennt (a) Kartenbögen/Sequenzen, (b) Booster-Slotrezept und (c) zufällige Verteilung fertiger Booster auf Teilnehmer.

Originalset: acht virtuelle Druckbögen (22 V, 44 C, 66 U, 55 R jeweils für Corp und Runner). Es handelt sich um logische Kartenmengen, nicht um belegte physische Bogenmaße oder konkrete historische Reihenfolgen. Erweiterungen und künstliche Sets verwenden dieselbe Logik mit ihrer tatsächlichen Registry-Gruppengröße.

1. Aus der aktiven Kartenregistry eine Liste je `setId × side × rarity` bilden. Führend sind reale `cardDefinitionId`, `printingId`, Veröffentlichung/Spielbarkeit und Seltenheit des ausgewählten Printings. Keine internen System-/Testkarten. Normalisierung C/U/R/V mit der bereits vorhandenen Rarity-Logik.
2. **Produktion planen:** Gesamtanzahl Booster je Produkt für alle Teilnehmer bestimmen (bei zwei Spielern mit je zehn Originalboostern also 20). Die kombinierte Slotliste aus Abschnitt 3.2 für die gesamte Produktion erzeugen. Original-Muster A–D in Viererblöcken mit je einem Muster, intern seedbasiert mischen; bei zwei Restboostern je ein zufällig ausgewähltes Muster mit 8 bzw. 7 Corp-Karten. So sind bei 20 Originalboostern alle vier Muster jeweils fünfmal vertreten. Für die anderen 15er-Produkte Mehrheitsseiten/Rare-Seiten entsprechend ihrem Profil balancieren; Classic hat vier Karten je Seite. Das ist eine digitale Collation-Regel, keine historische Häufigkeitsaussage.
3. **Virtuelle Druckbögen:** je Set/Seite/Seltenheit genau einen gemeinsamen Ziehbestand in dieser Begegnung mit zunächst einer Kopie pro geeigneter Definition (später explizite Mehrfachdruckgewichte möglich; alternative Printings zählen nicht versehentlich als zusätzliche Kopien). Stabile ID-Sortierung, deterministischer Fisher-Yates-Shuffle einmal pro Zyklus, anschließend sequenziell aus diesem Bestand entnehmen. Kein Neumischen/Zurücklegen nach jedem Slot, Booster oder Teilnehmerwechsel. Erst wenn der virtuelle Bogen ganz verbraucht ist und weitere Slots benötigt werden, vollständigen neuen Bogen mischen. Die nächste Folge wird unabhängig neu gemischt, nicht dieselbe künstliche Karten-Nachbarschaft endlos wiederholt. Duplikate über Zyklusgrenzen und über Booster hinweg sind zulässig; keine unbelegte allgemeine Duplikat-Sperre im Booster. Bei bekannten zukünftigen Print Runs gelten die expliziten Run-Regeln.
4. **Booster produzieren:** für jede geplante Slotliste vollständig aus den entsprechenden gemeinsamen Bogenströmen ziehen. Jede produzierbare Karte hat ihre festgelegte Bogenmultiplikation; alle innerhalb eines Zyklus werden verteilt, bevor derselbe Bogen neu aufgefüllt werden darf. Die Gesamtproduktion umfasst die benötigte Anzahl fertiger Booster, nicht zwingend ein historisches Display. Unverbrauchte Karten am Ende der Session entsprechen nicht geöffnetem Restbestand; sie werden nicht zwangsweise zugeteilt. Kein globaler sessionsübergreifender Kartenstock, keine Abhängigkeit von anderen Spielen. Beide Teilnehmer ziehen aus derselben virtuellen Produktion, nicht aus eigenen Druckbögen.
5. **Booster zuteilen, erst nach Produktion:** fertig gepackte Booster seedbasiert mischen und als ganze Packs verteilen, niemals einzelne Karten nach Spielerwert oder Deckstärke umsortieren. Produkt-Anzahlen und die vereinbarte Gesamtseitenbalance pro Teilnehmer bleiben unverändert. Einfacher MVP: je 15er-Produkt fertige 8-Corp- und 7-Corp-Packs in zwei Gruppen mischen und jedem Spieler die jeweilige Hälfte zuteilen; bei ungerader Boosterzahl eines Sets erhält einer zufällig ein 8-Corp-Pack mehr, der andere entsprechend ein 7-Corp-Pack mehr. Bei mehreren ungeraden Produkten die Mehrheitsseite über Sets abwechseln, Startseite seedbasiert; damit ist die Differenz im Gesamtboosterpool je Teilnehmer höchstens eine Karte. Bei Classic Stückzahl beliebig, jedes Pack bereits 4/4. Die Teilnehmer können die Reihenfolge ihrer eigenen fertigen Packs zusätzlich seedbasiert erhalten. Keine Auswahl nach Poolstärke, keine dynamische Korrektur von Agenda-/ICE-/Breaker-Zahlen. Vital Card Packs separat nach Abschnitt 4 erzeugen: sie sind ergänzende profilbasierte Produkte, keine Entnahme zusätzlicher Slots aus dem historischen Boosterbogen.
6. Die Rezepturprüfung aus Abschnitt 4.4 erfolgt vor der Produktion. Bei leeren benötigten Gruppen oder unmöglicher Rezeptur erklärt der Server die Ursache. Der Generator behält Seltenheiten und Zuteilungen bei und bewertet keine Spielstärke.
7. Ergebnis in einem einmaligen atomaren Vorgang speichern (Produktions-/Pack-ID, Profilrevision, Set, Card-ID, Menge, tatsächlich zugeordneter Teilnehmer, optionales Vital Card Pack, Generatorrevision und Seed privat); erst dann anzeigen. Beim Refresh, Reconnect, Wiederaufnahme, Serienwechsel oder Restart nur lesen. Für den Sealed-MVP muss der verbrauchte Druckbogenzustand nach erfolgreicher vollständiger Zuteilung nicht dauerhaft gepflegt werden; persistierte konkrete Packs sind führend. Für spätere Drafts kann ein noch nicht vollständig zugeteilter Batch getrennt verwaltet werden. Keine Neuziehung aus veränderten Katalogen.

**Beispielrechnung (20 Originalbooster, zwei Teilnehmer):** Bei fünfmal A, B, C und D je 70 Corp- und Runner-Commons; bei 44 Common-Titeln je Seite wird der erste Zyklus vollständig ausgegeben, danach 26 Karten aus einem zweiten Zyklus. Somit 44 verschiedene Corp-Commons im gesamten Produktionsbestand gegenüber im Mittel 44 × (1 − (43/44)^70) ≈ 35,2 bei 70 unabhängigen Ziehungen mit Zurücklegen. Dies sagt nichts darüber aus, ob ein einzelner Spieler alle Titel hat, und garantiert weder gleiche Spielstärke noch identische Kartenpools. Die 20 Vital-Slots je Seite erschöpfen den virtuellen 22er-Bogen in dieser Beispielproduktion noch nicht. Dass die Vielfalt der beiden Pools damit stark gekoppelt ist, ist eine bewusste digitale Modellannahme (eine Kopie je Titel pro Bogen), keine Behauptung über den historischen Druck. Mehrfachexemplare je Bogen können die Verteilung später realitätsnäher machen, falls belastbare Daten vorliegen oder ein künstliches Set das bewusst vorsieht.

Der vorhandene Zufallskern `keyedRandomFraction` in `packages/shared/src/random-algorithm.ts` ist für einen reproduzierbaren, **separat domänengebundenen** Sealed-Zufall eine geeignete Grundlage. Verwende serverseitig einen neuen Zufallsseed und getrennte deterministische Kontexte (Generatorrevision, Session, Set, Gruppe, Druckbogenzyklus, Produktionsplan, Pack-Zuteilung, Vital-Profil); die zufällige Zuteilungsreihenfolge darf den bereits produzierten Boosterinhalt nicht ändern. Engine-Match-Zufall, RandomCounter und Replay dürfen nicht durch Boosterziehungen verändert oder abgeleitet offengelegt werden. Persistierte tatsächliche Zuteilungen bleiben maßgeblich, auch nach Katalogupdates.

### 3.4 Referenzmodell Magic/XMage und Erweiterbarkeit

[Wizards of the Coast: Do the Math](https://magic.wizards.com/en/news/making-magic/do-the-math) beschreibt Druckbögen und Feeder mit Slotregeln, ggf. mehreren Bögen sowie unterschiedlich häufigen Karten auf einem Bogen. Der unabhängige [Collation Project](https://www.lethe.xyz/mtg/collation/) rekonstruiert tatsächliche Kartenfolgen und Bogenverteilungen, z. B. [Sequential Collation](https://www.lethe.xyz/mtg/collation/sequential-collation.html) und [Collation Overview](https://www.lethe.xyz/mtg/collation/collation-overview.html).

Der XMage-Quellcode belegt konkret den set-spezifischen Einsatz von `BoosterCollator`, `CardRun`, `BoosterStructure` und gewichteten Konfigurationen (z. B. [Dominaria](https://github.com/magefree/mage/blob/fda43021/Mage.Sets/src/mage/sets/Dominaria.java), [War of the Spark](https://github.com/magefree/mage/blob/fda43021/Mage.Sets/src/mage/sets/WarOfTheSpark.java), Commit fda43021). Dort werden belegte Common-/Uncommon-Sequenzen und teilweise abgeleitete Rare-Verteilungen benutzt; nicht jede konkrete Reihenfolge ist offiziell verifiziert. Das ist ein belegtes Vorbild für die Trennung von Kartenfolge, Rezept und Booster-Erzeugung, keine Übernahme fremder Spielkarten oder Implementierung.

| Qualitätsstufe | NETGRID-Entscheidung |
|---|---|
| 1 — Unabhängige Zufallsziehung mit Zurücklegen | Nicht als Produktionsstandard; nur Vergleichsmodell in älteren Rechnungen. |
| 2 — Virtuelle Druckbögen, feste Slotmuster, ganze Booster verteilen | Bestätigter Mindeststandard für alle NETGRID-Sets gemäß 3.3. |
| 3 — Explizite Drucksequenzen, mehrere Feeder und gewichtete Bogen-/Slotmuster | Datenvertrag offenhalten, erst implementieren, wenn belastbare Netrunner-Daten oder bewusst gestaltete Setprofile vorliegen. Keine falsche historische Präzision. |

Keine exakten historischen Netrunner-Bogenreihenfolgen gefunden. Historische Mengen und A–D-Slotmuster sind dagegen belegte zeitgenössische Beobachtungen. Zukünftige BoosterProfile können pro Bogen eine geordnete Karten-ID-Sequenz oder Multiplikitäten, alternative Feeder und weitere Slotmuster mit expliziter Revision definieren. Für den ersten Implementierungsschritt reichen einfache virtuelle Bogenlisten und eine profilgesteuerte Ziehfunktion; keine allgemeine Druckereisimulation, kein Import ganzer Fremdimplementierungen, keine Pflicht zur Implementierung von Stufe 3.

## 4. Auswählbare Vital Card Profiles und Packumfang

### 4.1 Begriffe und Auswahl

**Vital Card Profile (Vitalkarten-Profil)** = versionierte Definitionsmenge geeigneter bestehender Karten und Ziehregeln (z. B. Herkunft, Rolle, Agenda-Wert, Kopienzahl). **Vital Card Pack (Vitalkarten-Paket)** = konkretes zusätzlich zu den Boostern ausgegebenes, serverseitig gespeichertes Ergebnis für einen Teilnehmer. Historische Rarity Vital (V) bleibt unverändert und ist nicht gleich der Zugehörigkeit zu einem digitalen Profil. Kein neues Kartenset, keine neue Seltenheit und kein White Label.

| Option | Herkunft / Zweck |
|---|---|
| Kein zusätzliches Pack | Historisch orientiert: nur Booster-Zuteilung; echte Vital-Slots in Original-Boostern bleiben immer erhalten. Keine Spielbarkeitsgarantie. |
| Original Vital | Ausschließlich historische Vital Cards des Originalsets; geeignete Agendas und Icebreaker. |
| Proteus Vital | Geeignete Agendas/Icebreaker aus Proteus; nur anbieten, wenn die konkrete Rezeptur aus diesem Set erfüllbar ist. |
| Classic Vital | Classic-basierte Auswahl, nur bei ausreichender Rezeptur; sonst ergänzendes Set transparent im Profil ausweisen. |
| Extended Vital | Geeignete Karten der zusätzlichen NETGRID-Sets (z. B. Wartungsfenster, RIP, Chrysalid in einer gemeinsamen Definitionsmenge). |
| Mixed Vital | Geeignete Karten aus allen freigegebenen Sets; tatsächliche Herkunft je Karte sichtbar. |

Alle Profile haben für beide Spieler dieselben Rollen-/Mengenregeln; konkrete Karten dürfen unterschiedlich sein. Die Kandidatenliste ist kuratiert und versioniert, keine nachträgliche Änderung der Kartenrarity. Ein Profil muss die vorgegebenen Slots tatsächlich erfüllen können; nur geprüfte Profile auswählbar. Falls ein einzelnes Set (z. B. Chrysalid mit drei Agendas und fünf unterschiedlichen Agenda-Punkten oder Classic mit vier Agendas) nicht ausreichend ist, entweder ausdrücklich als kombiniertes Profil mit beschriebener Herkunft definieren oder nicht anbieten. Keine heimliche Erweiterung, keine Annahme, dass alle Profile bereits validiert sind.

Booster und Zusatzpack sind zwei unabhängige Auswahlen. Reine Originalprodukte, reine Erweiterungen und Mischungen lassen sich jeweils mit einem geprüften Profil oder ohne Zusatzpack wählen. Die Prüfung in Abschnitt 4.4 berücksichtigt beides. Als Standardkandidat dienen zehn Originalbooster mit Original Vital. Die Vital-Slots der Originalbooster bleiben bei jeder Auswahl erhalten.

### 4.2 Minimaler Packaufbau (Kalibrierungsvorschlag)

| Rolle | Anzahl | Vorgabe |
|---|---:|---|
| Corp-Agenda, 2 Punkte | 6 | 6 × 2 = 12 Punkte |
| Corp-Agenda, 3 Punkte | 2 | 2 × 3 = 6 Punkte |
| Runner-Wall-Breaker | 2 | Verlässliche funktionale Abdeckung Walls |
| Runner-Code-Gate-Breaker | 2 | Verlässliche funktionale Abdeckung Code Gates |
| Runner-Sentry-Breaker | 2 | Verlässliche funktionale Abdeckung Sentries |
| **Summe** | **14** | **8 Corp / 6 Runner; 18 verfügbare Agendapunkte** |

Konkrete Kartenauswahl je Rolle vor Implementierung prüfen (Kosten, Stärke steigerbar, Breaker-Rollen und Betriebsbedingungen; Karten-IDs, tatsächlich erlaubte Kopien, Spielbarkeit durch den gewählten Bot). Originalset besitzt acht unterschiedliche 2-Punkte- und neun 3-Punkte-Vital-Agendas; für beide Teilnehmer dürfen dieselben Titel vorkommen. Unterschiedliche Kandidaten je Pack, wo genug vorhanden; ausdrücklich definierte Mehrfachexemplare je Rolle möglich (z. B. derselbe Breaker zweimal). Ziehung pro Teilnehmer/Profil deterministisch aus geeigneten Karten, unabhängig von Booster-Seltenheitsstapeln; kein Zurückrechnen verbrauchter Booster-Slots. Bei knappen Kandidaten muss die Rezeptur explizit Wiederholungen erlauben oder eine andere Agenda-Slotverteilung mit gleicher Gesamtpunktzahl festlegen. Das ist eine Profileigenschaft, kein dynamisches Nachziehen nach Stärke. Die konkrete Original-Rezeptur und alle weiteren Kandidaten sind im S1 gegen Registry/Format zu verifizieren; nicht alle genannten Profile sind bereits numerisch bewiesen.

Die 14-Karten-Rezeptur garantiert nur die spezifizierten Funktionen und die verfügbaren Agenda-Punkte bei einem dafür validierten Pool/Format; sie garantiert nicht automatisch eine starke, ausgewogene oder unter jedem Regelformat legale Liste. Bei Revised-/1/15-Limits muss die Ziehung und Auswahl zusätzlich auf zulässige Mengen bzw. tatsächlich erreichbare Agenda-Punkte geprüft werden. Keine zusätzliche feste Common-Grundversorgung im ersten Schritt. Falls Tests ICE-/Wirtschaftsdefizite zeigen, Rollen/Slots in einer neuen Profilrevision ergänzen, nicht unbemerkt Karten in bereits zugeteilte Pools aufnehmen.

### 4.3 Boosterzahl und Risiko ohne Pack

| Menge | Boosterkarten je Teilnehmer | Ca. je Seite | Mit 14er-Pack (Corp/Runner) |
|---|---:|---:|---:|
| Kompakt: 8 × 15 | 120 | 60 | 68 / 66 |
| Standard: 10 × 15 | 150 | 75 | 83 / 81 |
| Groß: 12 × 15 | 180 | 90 | 98 / 96 |

Classic hat acht statt 15 Karten; 15 Classic-Booster = 120 Karten, 19 = 152, 23 = 184. Gemischte Rezepte anhand der tatsächlichen Kartenzahl beurteilen; keine Gleichsetzung verschiedener Boostergrößen. Für 45er-Decks bietet der Standard ca. 30 zufällige Karten Spielraum pro Seite, vor ergänzendem Pack. Der Benutzer sieht Boosterzahl, Karten je Seite, Packprofil und Zusatzkarten. Die 120-Karten-Untergrenze und 240-Obergrenze sind MVP-Designvorschläge, nicht historische Regeln.

Ohne Pack vor Bestätigung ausdrücklich auf Risiko hinweisen; nach Zuteilung beim Pool eine verständliche Diagnose (u. a. verfügbare legale Agendapunkte und Breaker-Abdeckung) zeigen, nur für den Berechtigten. Mathematisch nicht spielbare Poolkonfigurationen (z. B. verfügbare Seitenkarten unter 45) bereits vor Zuteilung ablehnen; innerhalb eines zulässigen Profils können zufällige Pools trotzdem scheitern. Bei nachweislich keinem legalen erforderlichen Deck nicht starten; keine heimliche Korrektur, kein Standarddeck, kein Reroll. Beide können abbrechen und eine neue Begegnung mit geeigneter Rezeptur vereinbaren. Keine nachträgliche Auswahl eines Profils nach Ansicht der Booster, um den Pool zu verbessern.

Exemplare aus Boostern und Pack werden je Karten-ID addiert; individuelle Deckregeln begrenzen weiterhin die tatsächlich nutzbare Menge. Mehrere Deckentwürfe nutzen dieselbe Besitzliste jeweils unabhängig (keine Reservierung über alternative Decks hinweg). Das Pack-Konzept ist später auch vor einem Booster Draft nutzbar.

### 4.4 Rezepturen vor der Zuteilung prüfen

Der Server prüft die öffentlich vereinbarte Rezeptur vor der verbindlichen Annahme. Er berücksichtigt die tatsächliche Kartenanzahl, ausgeschlossene Karten, Seitenverteilung, gemeinsame Druckbögen, Zusatzpack, Format und benötigten Seiten. Bei festen Seiten genügt ein Corp-Deck. Mit Seitenwechsel braucht jeder Teilnehmer ein Corp-Deck, zusammen also mindestens 36 Punkte in zwei getrennten Pools. Wiederholungen derselben Seite verbrauchen keine weiteren Karten.

- **Unmöglich.** Ist selbst die erreichbare Obergrenze zu klein, wird die Auswahl mit einer konkreten Begründung gesperrt. Die Anzeige kann ein geeignetes Zusatzpack oder eine andere Mischung vorschlagen.
- **Mit Risiko.** Ist ein Fehlschlag abhängig von der Ziehung möglich, bleibt die Auswahl mit Warnung verfügbar. Eine ausreichende gemeinsame Summe belegt noch keine passende Verteilung. Nach der einmaligen Zuteilung zählt allein der tatsächliche eigene Pool gemäß Abschnitt 4.3.
- **Agendapunkte gesichert.** Diese Aussage gilt nur für die geprüfte Rezeptur und das Regelformat. Bezahlbare Breaker, Einkommen, ICE und die Eignung für den Spielbot werden gesondert beurteilt.

#### Chrysalid Matrix

Bei n reinen Chrysalid-Boostern je Person ohne Zusatzpack haben beide zusammen höchstens
`2 × ceil(10n/14) + 2 × ceil(4n/12) + ceil(n/11)` Agendapunkte. Auf den Corp-Bögen mit 14 Common-, zwölf Uncommon- und elf Rare-Titeln liegt jeweils [eine Agenda](../../spoiler/chrysalid-matrix.md) mit zwei, zwei bzw. einem Punkt. Pro angefangenem Bogen kann sie höchstens einmal erscheinen.

Bei zehn Boostern je Person ergibt das höchstens 25 Punkte, bei zwölf höchstens 28 und bei 15 höchstens 34. Damit scheiden in Unlimited bei Seitenwechsel acht bis 15 reine Chrysalid-Booster je Person ohne Zusatzpack aus. Bei 16 beweist die Obergrenze allein keine Spielbarkeit. Bei festen Seiten begründet die Schwelle von 36 Punkten keine Sperre. Unter 1/15 liefern die drei Titel bei d Deckkarten höchstens `5 × floor(d/15)` Punkte, also stets weniger als die nötigen `2 × ceil(d/5)`.

**Empfohlene Mischung** sind zehn Originalbooster und zwei Chrysalid-Booster pro Person. Wer insgesamt elf Booster möchte, kann zehn plus einen wählen. Elf Originalbooster plus zwei Chrysalid-Booster sichern in Unlimited die Agendapunkte. Ein geprüftes Zusatzpack mit 18 Punkten pro Teilnehmer ermöglicht weitere Mischungen. Es gibt keine pauschale Grenze von zwei Chrysalid-Boostern.

#### Vergleich ohne Zusatzpack

Die Tabelle zeigt das rechnerische Risiko, dass mindestens einem der beiden Teilnehmer beim Seitenwechsel die 18 Punkte für ein 45-Karten-Deck in Unlimited fehlen. Alle Mengen gelten pro Person.

| Original | Chrysalid | Boosterkarten | Risiko eines Punktedefizits |
|---:|---:|---:|---:|
| 8 | 0 | 120 | 28,9204 % |
| 10 | 0 | 150 | 0,0575 % |
| 11 | 0 | 165 | 0 % |
| 9 | 2 | 165 | 0,7615 % |
| 10 | 1 | 165 | 0,0295 % |
| 10 | 2 | 180 | 0,0126 % |
| 11 | 2 | 195 | 0 % |

Die Rechnung setzt gleichmäßig gemischte Bögen und Zuteilungsgruppen gemäß Abschnitt 3.3, gleich wahrscheinliche Restmuster je Mehrheitsseite und alternierende Rare-Seiten bei Chrysalid voraus. Für jeden Bogen werden die möglichen Punktsummen beider Teilnehmer ohne Zurücklegen gemeinsam gezählt und nach der Packverteilung gewichtet. Die Pools sind voneinander abhängig. Bei zwei Chrysalid-Boostern je Person liegen von den zehn eigenen Corp-Common-Slots jeweils mit gleicher Wahrscheinlichkeit 0, 1, 5 oder 6 auf dem zweiten Bogen. Eine separate Zufallsrechnung der Agenda-Slots mit NumPy und Startwert 20261227 ergab bei jeweils einer Million Poolpaaren 7.505 Ausfälle für 9 + 2 und 141 für 10 + 2.

Die 22 Original-Vital-Agendas verteilen sich auf vier Einser, acht Zweier, neun Dreier und einen Vierer. Die elf punktärmsten ergeben bereits 18 Punkte. Bei genau elf Originalboostern pro Person ist der jeweilige Vital-Bogen vollständig verteilt. Aus den eigenen elf Vital-Titeln einer Seite lassen sich daher die übrigen elf im gegnerischen Boosterpool ableiten. Die tatsächlich gewählte Deckliste bleibt geheim.

**Vergleich für die spätere Erprobung.** Zuerst dieselben zehn Originalbooster mit und ohne das vorgeschlagene 14er-Pack bewerten. Danach zehn Originalbooster mit Pack (164 Karten) und elf ohne Pack (165 Karten) in je einer Zweierserie vergleichen. Je Seite mindestens eine echte Deckalternative, deren Kosten, frühe bezahlbare Zugriffe und Schutzmöglichkeiten festhalten. Beobachten, ob die Kenntnis der übrigen Vital-Titel den Bluff beeinflusst. Dieser kleine Vergleich kann Gegenbeispiele aufdecken. Eine Aussage zur Balance erfordert weitere unabhängige Poolpaare.

## 5. Regelmodell: bestehende Standardformate + Poolbindung

NETGRID trennt heute bereits `ApiMatchCardPool` (Sets) von `RulesFormatId` (Deck-/In-Play-Regeln) und Einzelspiel/Serie. Sealed ist eine dritte Dimension: **welche konkreten Kartenkopien ein Teilnehmer besitzt**.

| Bestehender Parameter | MVP |
|---|---|
| Deckgröße | mindestens 45 je Seite |
| Corp-Agendapunkte | mindestens 2 × ceil(Deckgröße/5), keine zusätzliche Obergrenze |
| Sieg | 7 Agenda-Punkte, weitere normale Siegbedingungen |
| Kopienlimit | vorhandenes Regelformat (Unlimited standardmäßig), zusätzlich individuelle tatsächliche Besitzmenge; 1/15-Limit oder andere Formatregeln bleiben wirksam |
| Identitäten | vorhandene neutrale Engine-Anker (Corp 3, Runner 587), nicht Ziehkarte/Deckkarte |
| Kartenregeln | vorhandene Engine, z. B. Unique zur Installationszeit |
| Kartenherkunft | genau der eigene Pool, unabhängig von normaler Bibliothek |

45 Karten → 18, 46–50 → 20, 51–55 → 22 Punkte. Diese Regeln sind im aktuellen Deckprofil und Validator vorhanden. Die aktuelle Null Signal Games-Regelreferenz ist kein Anlass, Android-spezifische Identitäten, Einflusspunkte oder Agenda-Obergrenzen in diesen Modus zu übernehmen.

**Wichtiger Integrationspunkt:** Reiner Proteus-Sealed mit zusätzlichem Original-Vital-Pack muss als zulässiger Match-Katalog Proteus + Original führen. Das bedeutet *nicht*, dass alle Originalkarten verfügbar werden. Getrennt speichern: (a) gewählte Booster-Sets, (b) zulässige Set-Union aus Booster- und gewähltem Vital-Profil für die bestehende Registry/Matchprüfung und (c) persönliche Besitzliste nach ID/Menge. Nur (c) erteilt ein Recht, Exemplare in das Deck einzufügen.

Keine neue `RulesFormatId` nur für Sealed. Ergänze einen Erwerbsmodus `constructed | sealed` und einen expliziten Poolbezug im serverseitigen Startkontext. Die vorhandene Formatvalidierung wird **nicht** ersetzt oder abgeschwächt (Unlimited als Default; Revised und 1/15 nach gezielter Prüfung). Eigentumsprüfung muss aggregierte Mengen pro Karten-ID (auch bei mehreren Zeilen/Printings) serverseitig gegen den unveränderlichen persönlichen Pool vergleichen. Falsche Seite, unbekannte/gesperrte Karte, negative/ungültige Menge, falscher Pool, fremde Sitzung, alter Snapshot und Überbelegung führen zu strukturierten Fehlern; der normale Constructed-Pfad bleibt unverändert.

## 6. Benutzerablauf: Standardmaske, matchgebundener Deckeditor und Serienfortsetzung

Keine eigene Sealed-Turniermaske und kein eigener Serienmanager. Der vorhandene Bereich „Spiel“ bekommt eine Auswahl **Deckmodus: Constructed / Sealed**. Matchformat, Seitenwahl, Serienlänge, Regelprofil, Spieleruhr und Zugang bleiben orthogonal dazu. In der geprüften Version kennt die Startmaske feste Seiten (Einzelpartie als `rules_match`, Wiederholung als `fixed_pairing_repeat`) und Seitenwechsel (`two_game_side_swap`), Serienlängen 2–6. Die bestehende Match-/Serienordnung entscheidet die nötigen Seiten.

| Normale Startmaske | Im Sealed-Modus |
|---|---|
| Gegner, Seite und Zugang | Mensch oder Bot. Bei Solo den Spielbot wie im normalen Match wählen. Eine zufällige Anfangsseite steht vor dem Deckbau fest. |
| Feste Seiten / Seitenwechsel, Anzahl Partien | Unverändert |
| Regelprofil, Trace-Profil, Spielzeit / Spieleruhr | Unverändert; bis zur Abnahme nur geprüfte Regelformate, Standard Unlimited |
| Kartensets | Dieselbe Auswahl als Booster-Produkte, jeweilige Zahl je Teilnehmer |
| Standard-/gespeichertes Deck wählen | Pool zuteilen, aus diesem Deck(s) erstellen und auswählen |
| Neu | Vital Card Profile oder kein zusätzliches Pack |
| Neu | Deckbautiming: gemeinsam mit einstellbarem Zeitlimit oder asynchron ohne Limit |
| Neu, nur Serien | Feste Decks oder Deckwechsel zwischen Partien erlaubt; Zwischenbauzeit bei erlaubtem Wechsel (z. B. 5/10/15 Minuten, Default 10 Minuten) |
| Lobby erstellen / reservieren / starten | Persistente Sealed-Vorbereitung an bestehende Einladung und Wiederaufnahme anschließen; erst danach normaler Spielstart |

### 6.1 Gemeinsamer Ablauf für beide Deckbaumodi

1. **Spielvorbereitung:** Deckmodus Sealed wählen und normale Optionen setzen. Je ausgewähltem Set Boosterzahl, Kartenanzahl und V/C/U/R-Summen anzeigen; Vital-Profil mit Beschreibung, Herkunft, Kartenanzahl und funktionaler Rezeptur. Bei Serien Deckwechsel-Regel und eventuell Zwischenbauzeit festlegen. Für beide Teilnehmer dieselbe Rezeptur, kein Seed-Input. Keine unterschiedlichen Boosterzahlen als Handicap im MVP.
2. **Annahme und Zuteilung.** Der Server prüft die Boostermischung gemäß 4.4. Asynchron erfolgt die Zuteilung bei der Einladung mit einem Platz für das einladende Konto. Erst die Annahme bindet das zweite Konto. Synchron erfolgen Reservierung beider Plätze und Zuteilung gemeinsam bei Annahme. Im Solospiel genügt die Bestätigung des Menschen. Bei zufälliger Seitenwahl lost er die Anfangsseite genau einmal vor dem Deckbau aus und speichert sie verbindlich. Diese Zuordnung bleibt beim Countdown und bei Wiederaufnahme bestehen. Er erzeugt beide Pools genau einmal und speichert sie atomar. Bei Seitenwechsel bauen beide für beide Seiten. Rezeptur, Profile und Wechselregel bleiben unverändert.
3. **Pool öffnen / Deckbau:** Beide können unabhängig im gespeicherten Sealed-Match auf „Deckbau“ klicken. Der bestehende Deckeditor wird mit der eigenen Poolbindung geöffnet (Abschnitt 6.3). Auswahl, Bearbeitung, Duplikat eines eigenen Entwurfs und Speichern mehrerer Deckalternativen je Seite möglich.
4. **Decks für erste Partie/Serie registrieren:** Bei fester Seite ein gewähltes gültiges Deck, bei Seitenwechsel je ein gewähltes gültiges Corp- und Runner-Deck. Der Server validiert und speichert deren unveränderliche Snapshots. Alternativlisten bleiben Entwürfe. Der eigene Fertigstatus darf vor beiderseitiger endgültiger Registrierung und vor Ablauf einer Baufrist zurückgenommen werden. Änderungen an einem ausgewählten Entwurf führen vor Registrierung zu erneuter Prüfung und setzen seinen Ready-Status zurück. Kein Austausch eines bereits eingefrorenen Snapshots durch eine spätere Änderung am Bibliotheksdeck.
5. **Spielstart.** Nach der Registrierung beider Deckauswahlen bleibt die Begegnung startbereit. Im PvP bestätigen beide Menschen online den Spielstart. Im Solospiel startet der Mensch nach Registrierung der benötigten eigenen Decks und Bot-Decks. Eine erneute Anfrage führt zur selben Begegnung oder Serie. Der Fertigstatus allein startet kein Spiel.
6. **Spiel:** Bestehende Engine, Uhren, Seitenwechsel, Serienwertung und Replay. Keine Limited-Sondermechaniken in LegalActions. Bei Serien bezeichnet die Session den gemeinsamen unveränderlichen Pool-Kontext über alle einzelnen Match-IDs hinweg. Nach Partieende ggf. nächste Deckbauphase (Abschnitt 6.5); bei fester Deckregel registrierte Decks unverändert. Session nach Abschluss/Abbruch der gesamten Begegnung schließen.

### 6.2 Synchroner und asynchroner Deckbau

Synchron: Host wählt Deckbauzeit (Vorschlagswerte 15/30/45/60/90 Minuten). Nach Rezepturannahme, erfolgreicher Zuteilung und gemeinsamem „Deckbau starten“ beginnt eine gemeinsame serverseitige Frist. Erst dann werden Booster- und Vital-Pack-Inhalte freigegeben; keine Vorabansicht durch Host. Persistiertes `buildStartedAt` und `buildDeadlineAt`; Anzeige nach Serverzeit. Refresh, Verbindungsabbruch und Neustart geben keine zusätzliche Zeit. Die vorhandene Spieleruhr läuft erst im Match. Sind beide früher fertig, kann die Begegnung früher starten.

Fristablauf: gespeicherte ausgewählte Entwürfe einfrieren und nochmals prüfen. Gültige erforderliche Entwürfe automatisch registrieren (im UI vorab ankündigen), ungültige als „nicht fertig“ markieren. Keine Ersatzkarten, kein erzwungener Start. Beide können eine gemeinsame Verlängerung vereinbaren oder abbrechen; bereits komplett eingefrorene Begegnungen nicht automatisch entsperren.

Asynchron: A erstellt am Montag eine Einladung und baut sofort mit dem eigenen Pool. B nimmt am Dienstagvormittag an und erhält den bereits festgelegten zweiten Pool. Beide speichern und registrieren. Am Mittwoch öffnen beide dieselbe gespeicherte Begegnung und beginnen das Spiel. Keine Deckbaufrist, keine gleichzeitige Onlinepräsenz beim Bauen, kein Kalender-/Terminmanagement im MVP. Gegenseitig nur generischen Fertigstatus anzeigen, keine Karten, Mengen je Titel, Deckanalyse, Hashes oder Detail-Validierungsfehler.

Im Solospiel gelten die gewählten Bauzeiten für den Menschen. Er bestätigt Bau- und Spielstart selbst. Für die Bot-Seite zählt die gültige Registrierung. Es ist keine zweite Onlinepräsenz nötig.

### 6.3 Matchgebundener Modus im vorhandenen Deckeditor

Der Editor ist derselbe wie heute. Neu ist der Einstieg über die ausgewählte Sealed-Session und ein Pool-Kontext, der serverseitig geladen und autorisiert wird. Keine zweite Deckverwaltung, kein neues Deck-Dateiformat.

| Bedienung | Verhalten |
|---|---|
| Gespeicherte Begegnungen → Sealed auswählen → Deckbau | Öffnet den normalen Editor mit eindeutiger Session-ID, eigenem Teilnehmerslot und gewünschter Seite. |
| Kartenbibliothek / Filter | Enthält nur die tatsächlich im eigenen Pool vorhandenen Karten, inkl. Booster- und Vital-Pack-Herkunft; vorhandene Filter/Deckanalyse weiterverwenden. |
| Mengen | Anzeige „im Deck / im Pool“ je Titel; Hinzufügen nur bis zur eigenen Menge plus geltender Formatgrenze, Entfernen gibt Exemplare in die für dieses Deck sichtbare Auswahl zurück. Kein Verbrauch des Pools. |
| Speichern / Speichern unter | Private Entwürfe im bestehenden Deckformat, gebunden an Begegnung, Teilnehmer, Pool und Seite. Mehrere Varianten pro Seite belegen keine persönlichen Bibliotheksplätze. |
| Vorhandene Bibliotheksliste übernehmen | Wenn angeboten, als Entwurf für den eigenen Pool übernehmen und Pool-Abweichungen sichtbar machen; nur gültige Listen registrieren. Kein Ersatz durch Standarddeck. |
| Deck wählen / bereit | Server liest ausgewählte Version autoritativ, prüft aktuelle Pool-/Format-/Seitenbindung, erstellt unveränderlichen Snapshot. Weitere Entwürfe ändern diesen nicht. |
| Partiestart | Erneute serverseitige Prüfung des eingefrorenen Snapshots gegen den gespeicherten Pool, Regel-/Katalogbindung und den vorgesehenen Teilnehmerslot. Kein Vertrauen in UI oder clientseitig behauptete Besitzmengen. |

Der Editor speichert auch unfertige Entwürfe. Erst eine gültige Registrierung bindet die gewählte Version. Selbst bei ausgeschöpftem [Bibliothekslimit](../../runbooks/account-alpha-operations.md) von standardmäßig 50 aktiven persönlichen Decks kann ein Teilnehmer mehrere Matchentwürfe anlegen und registrieren. Erst eine ausdrücklich gewählte, dauerhafte Kopie in die persönliche Bibliothek benötigt dort einen freien Platz. Sie bleibt von der Begegnung unabhängig. Eine exportierte oder kopierte Liste verleiht keine Sealed-Karten. Vor jeder neuen Registrierung prüft der Server die Besitzbindung erneut.

Wichtig: Ein Spieler besitzt z. B. zwei Exemplare einer Karte im Pool. Er kann Alternative A und Alternative B jeweils mit zwei Exemplaren speichern, da nur eine der beiden Listen je Spielseite/Partie verwendet wird. Innerhalb einer Liste darf er niemals mehr als zwei verwenden. Es gibt kein separates Sideboard-Inventar, keine Reservierung der Karten über mehrere Entwürfe, keinen Verbrauch beim Spielen.

### 6.4 Beiderseitiger Zugriff in gespeicherten Spielen

**Gleichwertiger Zugriff für beide Teilnehmer**, unabhängig davon, wer das Match ursprünglich erstellt hat oder wer später Host eines Serienspieles ist. Im ersten Online-Umfang Konten mit dauerhaften Teilnehmerbindungen verwenden; Gast-Wiederaufnahme erst nach gezielter Prüfung langlebiger, nicht übertragbarer Berechtigungen.

Bestandsprüfung (Referenzcommit): `multiplayer.ts:listAccountActiveMatches` erhält Account-Bindungen mit `participantSlot`, filtert beide Slots nach Status, bestehender Session und Kontoidentität, und liefert eine eigene Liste. `http-server.ts` (ca. L4154–4184) lädt `bindingsForAccount` und die accountbasierte Liste; die bestehende Kapazitätsgrenze gespeicherter Human-Matches wird dagegen ausdrücklich dem Host zugeordnet (L4162). Der Resume-Pfad (ca. L4214–4245) ermittelt den anfragenden Actor aus den Match-Bindungen, nicht allein den Host, und prüft beim PvP auch den anderen Teilnehmer. `resumeAccountMatch` in `multiplayer.ts` (ca. L3902 ff.) setzt für ein bereits aktives, unterbrochenes Match eine gemeinsame Wiederaufnahme voraus; es ist kein unabhängiger Editor-Zugang. `MatchResumePanel` bietet die lokale Wiederaufnahme jüngster Session mit nutzbarem Token. Damit gibt es serverseitig Grundlagen für beide Konten, aber keine verifizierte Aussage, dass jede heutige gespeicherte Begegnung beiden identisch in jeder UI erscheint. Gastverhalten nicht praktisch geprüft.

Anforderung: Die Sealed-Session erscheint für beide in der vorhandenen Meine-Spiele-/Wiederaufnahmefläche mit Name/Gegner, Serienstand, Status, Produktrezeptur, eigener Baufortschrittsanzeige, beiderseitigem generischem Fertigstatus, verbleibender Speicherfrist (Tage und Ablaufdatum), „Deckbau öffnen“ bzw. „Begegnung fortsetzen“. Bei einem laufenden Spiel ist der Editor-Zugang zum gestarteten Deck gesperrt bzw. nur lesend; keine implizite Matchfortsetzung beim Öffnen. Beide können ihre eigenen Entwürfe jederzeit in einer offenen Bauphase speichern; keine Präsenz des anderen notwendig (bei laufender synchroner Frist bleibt die Frist bindend). Die Einladung wird nach Annahme zur dauerhaften Mitgliedschaft, nicht zu einem allgemeinen Join-Recht. Jeder Mensch darf nur seinen eigenen Pool laden. Für die Bot-Seite erhält ausschließlich der serverseitige Deckbau-Bot Zugriff auf den zugeteilten Bot-Pool. Die serverseitige Berechtigung folgt stabilen Teilnehmer-IDs, nie dem veränderlichen Host oder der Seite.

Die heutige Live-Lobby kennt Rückkehr-/Inaktivitätsfristen (u. a. `hostReturnDeadline`, `seriesJoinDeadline`, `seriesInactivityDeadline` und `listLobbyDeadlines`). **Nicht alle normalen Lobby-Timeouts abschalten.** Dauerhafte Sealed-Vorbereitung und geplante Serienpause getrennt von Live-Lobby-/Spielzuständen speichern; nach beiderseitiger Zustimmung in normale Live-Lobby übergeben. Persistente Bau-/Pausenphase bleibt nach Logout/Browser-/Serverneustart erreichbar. Frühere Partien behalten ihre Resultate und Replays. Auf die bestehende Account-Verwaltung und die gemeinsame Aufbewahrung und Fünfergrenze (6.7) aufsetzen; keine neue Plattform.

### 6.5 Deckwechsel und Pausen zwischen Serienpartien (optional bei Einrichtung)

Zwei vorher für beide fest vereinbarte Modi:

- **Feste Decks:** Initial registriertes Deck je Seite für die gesamte Serie unverändert; normale Fortsetzung. Eine gemeinsame Pause zwischen Partien bleibt möglich.
- **Deckwechsel erlaubt:** Nach Beendigung einer Partie und bevor die nächste angelegt/gestartet wird, darf jeder aus seinem unveränderten Pool ein anderes Deck wählen oder eine Kopie eines bisherigen Decks bearbeiten. Alle Karten des Pools, die gerade nicht in der ausgewählten Liste sind, stehen dafür zur Verfügung, kein separates Sideboard. Nur für die nächste tatsächlich gespielte Seite muss neu registriert werden. Die anfangs für beide Seiten registrierten Listen dienen als gültige Ausgangsoption. Kein nachträglicher Wechsel während einer laufenden Partie, kein Nachziehen, kein Austausch von Pools oder Karten zwischen Teilnehmern. Beide erhalten dieselbe Möglichkeit; die Planung soll beide Modi enthalten, Default-Vorschlag feste Decks, Deckwechsel ausdrücklich aktivieren.

Beispiel: Vier-Partien-Serie mit Seitenwechsel, beide spielen zweimal Corp und zweimal Runner (Reihenfolge gemäß vorhandener Serienlogik). Nach der ersten Partie öffnen beide die nächste Bauphase. A passt sein nächstes Deck an, B wählt eine bereits gespeicherte Alternative. Beide können auch das für die nächste Seite zuletzt registrierte Deck unverändert bestätigen. Die Engine erhält beim Start nur die neue, gültige Deckversion; zurückliegende Spiele behalten exakt ihre Snapshots. Die Zuteilung bleibt dieselbe, egal ob die Seite wechselt oder nicht. Bei einer technisch annullierten Partie (z. B. Bot-Abbruch) wird dieselbe Runde mit denselben Snapshots wiederholt, nicht die nächste Deckbauphase eröffnet.

**Bauzeit und Vertagung.** Bei erlaubtem Deckwechsel beginnt die gemeinsame Zwischenbauzeit, sobald beide die Vorbereitung starten. Vorgeschlagen sind 5, 10 oder 15 Minuten mit 10 Minuten als Vorgabe. Bei asynchronem Deckbau kann auch die Zwischenphase von Anfang an asynchron sein.

Im PvP können beide gemeinsam eine Serie vertagen, auch bei festen Decks. Läuft eine Baufrist, muss der Server beide Zustimmungen vor Fristablauf gemeinsam bestätigen. Bei erlaubtem Wechsel dürfen beide anschließend asynchron weiterbauen. Bei festen Decks ruht die Serie ohne Bauphase. Eine Pause mit späterer Fortsetzung der restlichen Bauzeit ist eine optionale Komfortfunktion. Im Solospiel entscheidet der Mensch über die Vertagung.

Vor der nächsten PvP-Partie müssen beide Menschen bereit und online sein. Im Solospiel genügt die Bestätigung des Menschen bei gültig registriertem Bot-Deck. Die Spieluhren laufen während des Deckbaus nicht. Live-Lobby-Fristen beginnen erst beim Übergang zum Spiel.

Bei Ablauf der Zwischenbaufrist: die gewählte gültige Liste einfrieren; noch nicht gültig ausgewählt → zuvor registriertes gültiges Deck der für die nächste Partie vorgesehenen Seite nur übernehmen, wenn diese Regel vorher transparent in der UI angekündigt und im Setup akzeptiert wurde. Kein heimlicher Fallback auf ein Constructed-Deck oder auf die falsche Seite. Wenn kein zulässiges Ausgangsdeck vorhanden, Start blockieren; gemeinsam verlängern/vertagen/abbrechen. Bereits registrierte gültige Auswahl darf vor Ablauf und vor beiderseitiger endgültiger Registrierung zurückgenommen werden. Frühzeitiger Start nur mit beiderseitiger Zustimmung. Nach Sperre kein Entsperren durch Refresh oder spätere Bearbeitung.

Bestandsprüfung: `multiplayer.ts:startNextSeriesGame` (ca. L2287–2493) authentifiziert die anfragende Seite, prüft beendete Partie und Serienstatus, löst vorhandenen nächsten Match-ID-Verweis idempotent auf, berechnet Seitenwechsel und übernimmt gegenwärtig `participantDeckInputsForRecord(record)` in `createAdmittedMatch`. Das ist der Integrationspunkt: Bei Sealed-Serien mit Deckwechsel erst die persistente Zwischenrunde mit Ready-Checks für beide abschließen und dann die für die neue Partie eingefrorenen Snapshots in denselben normalen Startpfad geben. Nie die vergangene Partie oder ihren Replay-Snapshot überschreiben. Bei festen Decks bisherige Bindung beibehalten. Bestehende `series.nextMatchId`-/Lock-/Ergebnissicherung nutzen; keine zweite Serienlogik. Bereits angelegte nächste Normal-Partie nicht nachträglich mit anderen Decks umkonfigurieren. Im Solospiel kann der Bot seine registrierten Decks auch bei erlaubtem Wechsel weiterverwenden (Abschnitt 8).

**Neustart zwischen zwei Partien.** Die bestehende [Serienlogik](../live-match/README.md) kann eine Serie bereits vor Anlage der nächsten Partie beenden, wenn beide Ergebnisverbindungen fünf Minuten lang fehlen. Eine bestätigte Vertagung muss deshalb in der führenden Serie gespeichert sein. Sie verhindert, dass `series.offlineDeadline` die Serie beendet, auch bei einer bereits eingeplanten Prüfung oder nach einem Serverneustart. Ohne Vertagung bleibt die kurze Frist wirksam.

Heute speichert `createAdmittedMatch` die Folgepartie vor dem Verweis aus der Vorgängerpartie. Die HTTP-Schicht übernimmt anschließend die Kontobindungen. Folgepartie, Registrierungen, Vorgängerverweis und Kontobindungen müssen gemeinsam gesichert oder nach einem Abbruch eindeutig vervollständigt werden. Ein erneuter Startversuch führt beide Teilnehmer zur selben Folgepartie. Eine technisch annullierte Wiederholung bleibt ein eigener Versuch derselben Rundennummer.

### 6.6 Minimale Zustandslogik

Sealed-Session: `waiting` → `building` → `ready_to_play` → `in_game` → bei noch offenen Partien `between_games` → `ready_to_play` → `in_game` … → `closed`.
`between_games` ist eine persistente Vorbereitung für genau eine nächste Rundennummer (mit gewähltem Bau-/Pausenmodus). Gemeinsame Frist oder keine Frist, individuelle Deckfertigstatus und Online-Präsenz getrennt. Bei festen Decks kein neuer Deckbau, nur gemeinsames Fortsetzen/Vertagen. Die vorhandene Serie ist führend für Partiezahl, Seitenwechsel, Ergebnisse und Wertung; Sealed speichert nur den Pool, Kandidaten und zum jeweiligen Start registrierte Snapshots/Status. Abbruch vor Spielstart erzeugt keine Spielwertung; nach begonnenen Spielen bleibt die Standard-Abbruch-/Serienwertung maßgeblich. Eine laufende Partie benutzt für Pausen/Abbruch weiterhin den bestehenden Matchmechanismus; keine Editierphase im Spiel. Eine gespeicherte laufende Partie bleibt eine unterbrochene Partie derselben Match-ID, keine zusätzliche Sealed-Deckbauphase. Die Aufbewahrungsfrist ist ein separater serverseitiger Lebenszyklus (6.7); nach Ablauf terminaler Expired-/Abbruchstatus und Speicherfreigabe. Alle Übergänge serverseitig autorisiert, idempotent und persistiert. Deckbearbeitung, Ready/Unready, Fristablauf und Start konkurrieren unter eindeutigem Session-/Rundenzustand.

### 6.7 Speichern, Wiederaufnehmen und Bereinigen

**Eine gemeinsame Servereinstellung** bestimmt in Tagen, wie lange bewusst gespeicherte Begegnungen erhalten bleiben. Die Vorgabe beträgt **100 Tage**. Der Wert gilt für Constructed und Sealed, Spiele gegen Menschen und Bots sowie dauerhafte Sealed-Vorbereitungen. Die Administration bietet ihn neben der bisherigen Aufbewahrungsdauer abgeschlossener Partien an. Beide Einstellungen sind unabhängig voneinander.

| Zustand | Beginn und Dauer | Wirkung |
|---|---|---|
| Noch offene Einladung | Sieben Tage ab Erstellung | Asynchron belegt nur das einladende Konto einen Platz und kann sofort bauen. Bei Widerruf oder Ablauf wird der Platz frei. Synchron bleiben beide Plätze frei. |
| Verbindliche Sealed-Vorbereitung | Ab Annahme, im Solospiel ab Zuteilung, für die eingestellte Dauer | Beide können die Begegnung wiederfinden. Eine synchrone Baufrist bleibt bindend. |
| Laufende Partie | Reguläre Spieluhr und Inaktivitätsregeln | Die frühere Frist der Vorbereitung beendet keine laufende Partie. |
| Browser geschlossen, Verbindung verloren oder Sitzung verlassen, ohne bewusst zu speichern | Kurze technische Rückkehrfrist des jeweiligen Modus | Wer rechtzeitig zurückkehrt, kann nach den bestehenden Regeln fortsetzen. Der Verbindungsverlust löst keine lange Speicherung aus. |
| Ausdrücklich gespeicherte laufende Partie | Ab bestätigtem Speichern für die eingestellte Dauer | Dieselbe Partie ruht mit eingefrorener Uhr. Ihre Decks bleiben gesperrt. |
| Vereinbarte Serienvertagung | Ab Bestätigung für die eingestellte Dauer | Die Serie bleibt erhalten. Bei erlaubtem Wechsel ist asynchroner Deckbau möglich. |
| Abgeschlossene Partien | Bestehende separate Bereinigungsregel | Auf dem VPS beträgt der [Initialwert](../../runbooks/linux-release-output.md) fünf Tage. Der gespeicherte Serverwert und Schutzmarkierungen gelten weiterhin. |

**Speichern und Fortsetzen.** Zwei Menschen müssen der Pause und der Wiederaufnahme gemeinsam zustimmen. Im Solospiel entscheidet der Mensch. Die bestehende Matchverwaltung führt dieselbe Match-ID und gegebenenfalls Serien-ID mit identischem Spielzustand, Timingpunkt, verdeckten Karten, Reihenfolge, Zufallszustand, Uhr, Pool und Deck-Snapshots fort. Frühere Ergebnisse bleiben erhalten. Während der Pause sind Spielaktionen und der Austausch der laufenden Decks gesperrt. Der aktive Platz wird frei, die Begegnung behält ihren Speicherplatz.

**Frist und Anzeige.** Der Server speichert `savedAt` und das daraus berechnete `expiresAt`. Beide Teilnehmer sehen unter „Meine Spiele“ die verbleibenden Tage und das Ablaufdatum, bei weniger als einem Tag die Stunden. Öffnen, Bearbeiten, Fertigmelden, Wiederanmelden und Serverneustarts verlängern die Frist nicht. Eine Änderung der Servereinstellung gilt ab der nächsten neuen Vorbereitung oder der nächsten bestätigten Speicherung nach tatsächlicher Fortsetzung. Laufende Zusagen behalten ihr angezeigtes Datum. Asynchroner Deckbau hat keine eigene Bauuhr.

**Fünfergrenze.** Je Konto sind insgesamt höchstens fünf offene oder gespeicherte Begegnungen und gleichzeitig höchstens eine aktive Partie zulässig. Eine Serie zählt über alle Partien, Deckvarianten und Phasen einmal. Bei zwei Menschen zählt sie für beide Konten, unabhängig von Gastgeber und Seite. Die [Reservierung im Sealed-Modus](sealed-persistence-s4.md) richtet sich nach dem Deckbautiming. Auch normale neue Begegnungen reservieren bei verbindlicher Teilnahme einen Platz. Bei fehlender Kapazität zeigt der Server den Grund und gibt keine Karten aus. Bereits reservierte Begegnungen lassen sich weiterführen, ohne sie erneut zu zählen. Das bestehende Unterlimit einer gespeicherten Solo-Partie bleibt innerhalb der fünf Plätze bestehen. Bestehende Zusagen bleiben erhalten. Bei Überbelegung sind nur neue Reservierungen gesperrt. Für lokalen Betrieb gilt die lokale Identität, für Gäste Abschnitt 6.4.

**Ablauf und Wartung.** Der [vorhandene Wartungslauf](../../../apps/server/src/http-server.ts) prüft beim Serverstart und danach stündlich zwei getrennte Fälle.

1. Abgelaufene Vorbereitungen, bewusst gespeicherte Spiele und vertagte Serien werden über die jeweilige Match- oder Serienverwaltung abgeschlossen. Der Server sperrt Start, Registrierung und Fortsetzung und gibt alle reservierten Plätze genau einmal frei. Vor der ersten Partie entsteht keine Wertung. Nach Spielbeginn greifen die normalen Abbruch- und Ergebnisregeln.
2. Die [bestehende Bereinigung](../../../apps/server/src/storage-sqlite.ts) behandelt abgeschlossene Partien nach ihrer eigenen Einstellung. Benötigte Vorgänger einer fortsetzbaren Serie sowie geschützte Spiele bleiben erhalten. Die Bereinigung entfernt entbehrliche Sitzungsentwürfe und Pooldaten erst, wenn keine benötigten Verweise oder Replay-Daten verloren gehen. Sie verändert weder abgeschlossene Ergebnisse noch persönliche Deckkopien.

Der Server prüft das Ablaufdatum auch unmittelbar vor Zugriffen zur Fortsetzung, Registrierung oder Reservierung. Ab `expiresAt` darf eine Begegnung weder wieder aufleben noch einen Platz blockieren. Gleichzeitig eintreffende Anfragen und der Wartungslauf verwenden denselben atomaren Abschluss. Die Fristprüfung bleibt wirksam, wenn die automatische Löschung abgeschlossener Spiele deaktiviert ist.

**Anschluss an den Bestand.** Aktuell zählt die [Quotenprüfung](../../../apps/server/src/http-server.ts) gespeicherte Partien nach Gastgeber und Modus. Die [Unterbrechungsregeln](../../../apps/server/src/match-interruption-policy.ts) setzen für Mensch gegen Mensch zwei Tage als Standard und sieben Tage als Obergrenze für technische Zeitwerte. [Pause und Verbindungsabbruch](../../../apps/server/src/match-interruption.ts) verwenden heute dieselbe Zeitvorgabe. Die neue Aufbewahrung erhält einen eigenen Tageswert und genau ein maßgebliches Ablaufdatum für die gespeicherte Begegnung und die unterbrochene Partie. Der bisherige kurze Timer darf eine ausdrücklich gespeicherte Partie nicht vorzeitig beenden. Der Wartungslauf macht einen einzelnen Timer über 100 Tage überflüssig. Die bestehenden kurzen Fristen für technische Ausfälle, Live-Lobby und Inaktivität bleiben bestehen.

Speicherbedarf: Pooldaten bestehen im Wesentlichen aus IDs, Mengen, Profil-/Produktionseinträgen und Zuordnungen; keine duplizierten Kartenbilder. Eine Standard-Session umfasst z. B. zweimal 150 Boosterkarten plus optional je 14 Vital-Pack-Exemplare, also 328 Karteninstanzen als Metadaten; normale Decklisten referenzieren denselben Pool. Full GameState, Match-Events und Replay-Speicher können deutlich mehr beanspruchen. Der tatsächliche SQLite-Speicherbedarf ist noch nicht gemessen; die fünf Begegnungen je Konto sind der pragmatische erste Rahmen, keine Kapazitätsgarantie für beliebig viele Konten. Keine neue Storage-Plattform.

## 7. Technische Umsetzung und Wiederverwendung

Die technische Dokumentation erläutert [Generator und Profile (S1)](sealed-generator-s1.md) sowie [private Vorbereitung, Deckeditor und Registrierung (S2)](sealed-session-s2.md). Die Verträge für S3 bis S5 sind im aktuellen MVP-Kapitel verlinkt.

| Vorhandene Komponente (Referenzcommit) | Wiederverwendung / Änderung |
|---|---|
| `packages/cards/src/server/index.ts`, `projections.ts`, `sets/` | `listPublicCardViews()` liefert `printings[].setId/rarity/printingId`, ID, Seite, Kartentyp, numerische Werte. Registry-Supportstatus heranziehen. Keine zweite Kartendatenbank. |
| `packages/catalog/src/rarity.ts` | `normalizeCatalogRarityCode` kennt bereits vier Seltenheiten; bestehenden öffentlichen Paketvertrag verwenden oder kleine reine Normalisierung an passenden Owner legen. |
| `packages/decks/src/index.ts`, `classic-formats.ts` | Bestehende `validateEditableDeck`, `createDeckSnapshot`, `validateDeckSnapshot`, `buildEngineDeck`, `agendaPointBounds`. Reine Poolmengenprüfung ergänzen, Daten vom Server übergeben. Keine DB- oder Engine-Importe in Deckpaket. |
| `packages/shared/src/match-card-pool.ts`, `rules-format.ts`, `game-setup.ts` | Bestehende Format-/Setdimensionen unverändert; neue kleine gemeinsame Sealed-DTOs, keine privaten Seeds in öffentlichen Typen. |
| `apps/server/src/deck-setup.ts`, `deck-request.ts` | Startpfad initial und für jede nächste Serienpartie mit autoritativem Poolbezug; `resolveDeckSetup`, `resolveParticipantDeckSetup`, `deckSetupForParticipants` und Lobby-Snapshotprüfungen integrieren. Die heutigen Paar-Resolver ggf. für tatsächlich erforderliche Seiten vorbereiten; kein Ersatz eines fehlenden ungenutzten Decks durch ein Standarddeck. |
| `apps/server/src/storage-sqlite.ts`, `multiplayer.ts`, `http-server.ts` | Session-/Match-Berechtigung, accountgebundene Teilnahme, Persistenz, Beitritt und Start wiederverwenden. `startNextSeriesGame` um Sealed-Vorbereitung/registrierte Snapshots ergänzen; keine Veränderung abgeschlossener Spiele. Neue Sealed-spezifische Logik in kleinem Fachmodul, nicht alle Regeln in große Serverdateien schreiben. Keine JSON-Fallbackspeicherung. |
| `apps/server/src/match-interruption-policy.ts`, `match-interruption.ts`, `multiplayer.ts:pauseMatch`, `http-server.ts`, `storage-sqlite.ts` und Administration | Gemeinsame Reservierung, bewusste Pause auch im Solospiel, konfigurierbare Aufbewahrung in Tagen, Ablaufprüfung im Wartungslauf und bei Zugriffen gemäß 6.7. |
| `apps/web/features/match-start/` | Sealed-Auswahl, Vital-Profil und Zwischenbauoption in vorhandener Vorbereitung; Join-/Ready-Ansichten um Poolstatus ergänzen. `MatchResumePanel` bzw. Meine-Spiele-Fläche um Vorbereitung und Serienpausen für beide Account-Bindungen ergänzen; Speicherplatzbelegung, Restlaufzeit, Ablaufdatum und Wiederaufnahme aktiver gespeicherter Partien anzeigen; vorhandene Serien-/Uhrenoptionen unverändert. |
| `apps/web/features/decks/DeckEditorPanel.tsx`, `DeckBuilderCards.tsx` | Pool-gebundene Bibliothek plus Mengenanzeige und Speichern normaler Deckvarianten mit Sessionbezug; vorhandene Filter/Deckanalyse wiederverwenden. Auswahl/Registrierung je Partie; keine zweite Editorstruktur. |
| `packages/engine/src/game/create-game.ts`, `replay.ts` | Normaler DeckSnapshot → Engine. Standardziel 7 wie `defaultAgendaPointsToWin()`; kein Limited-Sonderzustand in GameState nötig. |
| `packages/ai/src/deck-breaker-coverage.ts`, `corp-deck-functions.ts`, `first-blood-facts.ts` | Der Deckbau-Bot nutzt vorhandene Funktionssignale und Kartenfakten. Die Spielbots behalten ihre eigene Zugplanung. |

Die genaue Modulzuordnung ist ein Vorschlag. Die Paketgrenzen müssen bei Umsetzung eingehalten werden. `packages/decks` bleibt rein; die serverseitige Schicht projiziert Kartenfakten, Baualgorithmus und Generator benutzen übergebene strukturierte Daten. Ein eigener neuer Workspace-Package ist für den ersten Schnitt nicht notwendig.

### Kleines Datenmodell (fachlicher Vertrag, keine fertige API)

- `BoosterProfile`: ID/Revision, Set-ID, kombinierte Seiten-/Seltenheits-Slotmuster, gemeinsame virtuelle Druckbogen-Definitionen je Gruppe, Musterverteilung, explizite Ausschlüsse. Optionale Erweiterung für spätere dokumentierte Run-Sequenzen/Feeder/Gewichte, im MVP eine Kopie je geeigneter Definition und vollständiger Zyklus vor Refill.
- `VitalCardProfile`: ID/Revision, verständlicher Name/Beschreibung/Herkunft, zugelassene Karten-IDs bzw. kuratierte Kandidaten nach Rolle/Agenda-Punkten, Slotzahlen und Wiederholungsregeln, ggf. explizite Set-Union. Kein eigener Kartentyp; Profile gegen Registry/Format validieren.
- `SealedRecipe`: Booster-Anzahlen je Profil, optional VitalCardProfile-ID/Revision, Regelprofil-ID/Revision, Katalogfingerprint, Standard-Matchsetup, initiales Deckbautiming, Serien-Deckwechselregel und Zwischenbauzeit. Nach verbindlicher Annahme unveränderlich. Gemeinsame Friständerungen oder Vertagung protokolliert, kein Rezepturwechsel.
- `SealedSession`: ID, stabile Teilnehmer-/Account-Bindungen (nicht aktuelle Host-/Seitenzuordnung), Rezeptur, Status, privater Seed, Generatorrevision, erforderliche Seiten, Match-/Serienbezug, erste und nächste Bauphase mit Rundennummer, Frist/Vertagungszustand und Ready-Status; persistierter Speicher-/Aufbewahrungsstatus, Expiry-Timestamp und Verweis auf gemeinsame Encounter-/Account-Reservierung. Kein normaler Live-Lobby-Ablauf in dauerhaften Bau-/Pausenphasen.
- `SealedPool`: Session-ID + Participant-ID, Packliste (Produktions-ID, Pack-ID, Profilrevision, Karten-IDs/Printings, Teilnehmerzuordnung), optionales konkretes Vital Card Pack, normalisierte individuelle Besitzmengen. Atomar gespeichert, unveränderlich und eindeutig pro Teilnehmer/Session. Keine Kartenmengen als vertrauenswürdiger Clientinput.
- Gemeinsamer Encounter-/Quota-Vertrag: stable Encounter-ID/Series-ID oder SealedSession-ID, beide Account-Bindungen, Speicherplatzstatus, aktive Match-ID, `savedAt` und `expiresAt` (serverseitig), Ablauffinalisierung; vorhandene Speicherung/Account-Admission erweitern statt zweiter separater Matchspeicherdomäne. Fünf offene reservierte oder gespeicherte Begegnungen pro Konto, eine Serie einmal gezählt.
- Deckentwurf: Standard-`EditableDeck`-Struktur; Zuordnung über vorhandenen Deck-ID/Version-Vertrag plus Session-/Pool-/Owner-Metadaten oder relationale Zuordnung. Mehrere Varianten je Seite, privates Speichern/Laden, keine Reservierung gegeneinander; Änderungen erzeugen normale Deckversionen.
- `SealedDeckRegistration`: Session, Pool-ID, Teilnehmer, Seite, Zielrunde (initial ggf. Decks für beide Seiten), eigene Deck-ID/Version, vorhandener unveränderlicher DeckSnapshot/Hash, Ready-Status. Stabile Bindung je Partiestart, keine Mutation der vergangenen Snapshots. Bei festen Decks alle Partien aus initialer Registrierung; bei Wechsel pro nächste Partie autorisiert neu auswählen. Gültige letzte Registrierung der benötigten Seite als ausdrücklich gewählter/vereinbarter Ausgangspunkt. Technische Wiederholung derselben Runde bleibt an ihren ursprünglichen Snapshot gebunden.
- Für Bot-Decks die Version des Deckbau-Bots und den privaten Bezug zum Deckbau-Zufall festhalten. Die Wahl des Spielbots bleibt Teil der normalen Matchkonfiguration.
- Private Teilnehmer-DTO: eigene Pool-/Decklisten, eigene Berechtigung, Baufrist/gesicherte Speicherrestlaufzeit, Matchsetup, eigene Diagnosen, eigener und generischer gegnerischer Fertigstatus. Öffentliche Lobby-Daten höchstens Rezeptur/Modus und zulässige generische Statusinfo. Seed, Kartenmengen, gegnerischer Pool, nicht öffentliche Decklisten und Hashes nie ausliefern.

Ein bestehender Match-Snapshot ist weiterhin das Format für Start und Replay; eine Sealed-Pool-ID bleibt als serverseitiger Herkunftsnachweis außerhalb der Spielengine. Normale exportierte Decklisten können für Constructed weiterhin benutzt werden, gelten aber nicht als Eigentumsnachweis für Sealed. Genau ein normaler Match pro Serienrunde; keine neue Serien-Ergebnistabelle als zweite Wahrheit. Bestehende Account-Bindungen, Match-ID, Series-ID, Sperren und Resultate verwenden.

## 8. Solo-Sealed mit Deckbau-Bot und Spielbot

**Bot** bezeichnet in diesem Konzept die regelbasierten Computergegner von NETGRID. Die Bezeichnung **KI** bleibt für mögliche spätere Angebote wie einen Spieler mit neuronalem Netz oder eine über eine Schnittstelle angebundene externe KI vorgesehen. Bestehende technische Bezeichner wie `AiDeckPolicy` und `aiPlayable` bleiben erhalten.

### 8.1 Wer baut und wer spielt?

Der **Deckbau-Bot** erstellt vor Beginn der Partie aus dem zugeteilten Bot-Pool eine gültige Liste je benötigter Seite. Bei festen Seiten genügt eine Liste, bei Seitenwechsel benötigt er beide. Die vorhandene Wahl einer fertigen Standardliste über `seeded_random` erfüllt diese Aufgabe nicht. Die vorhandenen Kartenfakten unterstützen die Auswahl, die Deckprüfung verbleibt beim bestehenden Validator.

Der **Spielbot** übernimmt das registrierte Deck und trifft die Entscheidungen während der Partie. Als Corp stehen derzeit [OldBoy als Standard und Maestro als experimentelle Variante](../../wiki/How-the-AI-makes-decisions.md) zur Verfügung. Beide Varianten verwenden für die Runner-Seite denselben Runner-Bot. Die Auswahl folgt der normalen Startmaske und bleibt unabhängig vom Deckbau. Weitere verfügbare Spielbots können denselben Weg verwenden. Der Spielbot erhält nur seine zulässigen Deckfakten und die normale Spielersicht. Weder der Deckbau-Bot noch der Spielbot erhält Zugriff auf den gegnerischen Pool.

### 8.2 Einfache, variable Deckauswahl

Ziel sind solide, abwechslungsreiche Decks, mit denen sich die Produkte praktisch erproben lassen. Die erste Fassung benötigt weder eine Suche nach optimalen Kartenkombinationen noch eine neue Bewertungsarchitektur für Spielzüge.

1. **Zulässige Karten bestimmen.** Nur eigene Exemplare der benötigten Seite, des vereinbarten Formats und mit passender Bot-Unterstützung berücksichtigen. Für den Einstieg 45 Karten in Unlimited anstreben.
2. **Corp.** Mindestens 18 Agendapunkte bei 45 Karten sichern, möglichst mit geringem Überschuss und bezahlbarem Entwicklungsbedarf. Günstiges ICE mit Run-Ende und frühes Einkommen bevorzugen. Etwa 15–19 ICE und 8–12 Wirtschaftskarten sind Richtwerte. Die restlichen Plätze mit nützlichen Unterstützungs- und Synergiekarten füllen.
3. **Runner.** Bezahlbare Antworten auf Walls, Code Gates und Sentries anstreben. Wenn möglich Ersatz einplanen. Installationskosten, Speicherbedarf, Steigerung der Stärke, Einsatzzahlungen und Bedingungen berücksichtigen. Flexible Breaker nur für tatsächlich erreichbare Abdeckung anrechnen. Einkommen, Nachziehen und Suche ergänzen.
4. **Variieren.** Zuerst Legalität und erforderliche Funktionen sichern. Klar bessere Kandidaten bevorzugen. Sind mehrere Karten für eine Aufgabe ähnlich geeignet, gewichtet zufällig auswählen. Die Auswahl muss die Fertigstellung einer legalen Liste weiterhin ermöglichen. Richtwerte dürfen eine sonst spielbare Liste aus einem knappen Pool nicht verhindern.
5. **Registrieren.** Der Server prüft jede Liste auf Format, Besitz, Seite und Spielbarkeit durch den gewählten Bot. Gibt es keine geeignete Liste, bleibt der Start mit einer verständlichen Diagnose gesperrt. Die Meldung verrät keine gegnerischen Karten. Weder Fremdkarten noch Neuziehung oder Standarddeck ersetzen die fehlende Liste.

Für die Variation dient ein eigener reproduzierbarer Zufallsstrom mit privatem Startwert, Deckbauversion, Teilnehmer, Seite und Bauauftrag. Er bleibt von Boosterproduktion, Zuteilung und Spielzufall getrennt. Bei identischen Eingaben und demselben Startwert entsteht dieselbe Liste. Andere Startwerte können bei gleichwertigen Alternativen andere Listen ergeben. Die registrierte Version bleibt beim Fortsetzen und bei technischer Wiederholung verbindlich. Bei erlaubtem Wechsel kann der Bot sein Deck beibehalten oder vor der nächsten Partie aus demselben Pool neu bauen. Eine Auswertung des gegnerischen Pools entfällt.

## 9. Arbeitspakete und Abnahme

**Die erste persönlich spielbare Fassung entsteht in S3.** Eine Person kann dann ohne zweiten Menschen sowohl die Corp- als auch die Runner-Seite erproben. S4 und S5 gehören weiterhin zum vereinbarten Gesamtumfang. Die Reihenfolge beschreibt die spätere Umsetzung und erteilt keine Startfreigabe.

| Paket | Ergebnis | Abnahme |
|---|---|---|
| S1 – Produkte und Verteilung | Sechs Boosterprofile, gemeinsame Bögen, getrennte Produktion und Zuteilung, Vital-Profile und Rezepturprüfung | Slotzahlen, Zyklen, Seitenbalance und Reproduzierbarkeit stimmen. Unmögliche und riskante Rezepte werden unterschieden. Geprüfte Zusatzpacks erfüllen ihre Rollen. |
| S2 – Pool, Editor und Registrierung | Bestehende Startmaske und Deckeditor, private Poolbindung, dauerhafte Zuteilung, Alternativen und unveränderliche Deckstände | Nur tatsächlich vorhandene Kopien lassen sich registrieren. Die volle persönliche Bibliothek blockiert keinen Matchentwurf. Die Seitenwahl steht vor dem Bauen fest. |
| S3 – Spielbares Solo | Deckbau-Bot, gewählter Spielbot und normale Einzelpartie mit festen Seiten in Unlimited | Als Mensch je einmal Runner und Corp spielen. Die Corp-Auswahl OldBoy und Maestro sowie der Runner-Bot erhalten legale eigene Decks. Varianten und fehlerhafte Pools gezielt prüfen. |
| S4 – Speicherung und zwei Menschen | Gemeinsame Kontoreservierung für Sealed und Constructed, bewusstes Speichern und Fortsetzen auch gegen Bots, Servereinstellung, Bereinigung, asynchroner Deckbau und gemeinsamer PvP-Start | Beide Konten können unabhängig bauen. Nach Neustart bleibt dieselbe Partie erhalten. Fünfergrenze, Ablauf und kurze technische Rückkehr funktionieren getrennt. |
| S5 – Serien und Bauzeiten | Feste Paarungen, Seitenwechsel, synchroner Deckbau mit Frist, optionale Wechsel und Vertagung zwischen Partien | Zwei- und Viererserie mit und ohne Wechsel, Wiederanlauf während des Folgestarts, unveränderte Ergebnisse und Deckstände, genau eine Wertung je gespielter Partie. |

S2 liefert die für S3 nötige dauerhafte Pool- und Deckbindung. S4 vervollständigt den gemeinsamen Speichervertrag, S5 erweitert die bestehende Serienlogik. Eine frühe Solo-Erprobung allein schließt den Gesamtumfang nicht ab.

### Prüfkriterien für die spätere Umsetzung

- **Rezeptur vor Zuteilung.** Bei reiner Chrysalid Matrix ohne Pack und Seitenwechsel zehn und 15 Booster je Teilnehmer vorab abweisen. Bei festen Seiten die Grenze für ein Corp-Deck verwenden. 9 + 2 und 10 + 2 mit Risiko zulassen. Bei 11 + 2 die garantierten Punkte in Unlimited erkennen. Ein geprüftes Zusatzpack einbeziehen. Keine starre Beschränkung auf zwei Chrysalid-Booster.
- **Generator:** alle sechs Boosterprofile und gemischte Produkte, 120/150/180 Karten, minimale/maximale Anzahl, leere Gruppe, falsche Rarity, Classic-Ausschlüsse, inaktive Karten, gemischte Seedreihenfolge, gemeinsamer Bogen je Set/Seite/Seltenheit, ohne Zurücklegen bis zum vollständigen Refill; genau eine Kopie je Titel pro Zyklus im MVP, korrekte Mengen bei Zyklusgrenze, reproduzierbare Ausgabe. Bei 20 Originalboostern genau 5× A/B/C/D, je 70 Commons pro Seite und alle 44 Common-Titel über den gemeinsamen Bestand; die 26 weiteren stammen aus dem zweiten Zyklus. Bei 20 Vitalkarten pro Seite kein Duplikat aus dem 22er-Bogen. Gemischte Produkte, ungerade Produktanzahlen, zufällige Packzuteilung bei richtiger Quote und maximal einer Karten-Seitendifferenz je Teilnehmer. Separater Zuteilungs-Zufallsstrom: gleiche produzierte Packinhalte bei geänderter Zuteilungsreihenfolge, jede Pack-ID genau einmal zugeordnet, keine Kartensortierung nach Spielstärke, kein erneuter Bogen je Teilnehmer/Booster. Keine künstlich festgeschriebenen wiederholenden Sequenzen im MVP; Erhaltung der Original-Rarity. Statistisch z. B. 1.000 komplette Pools je Standardprodukt; Slotzahlen/Seitenbalance müssen ausnahmslos stimmen. Original je ein Vital pro Seite, Muster A–D, gekoppelte Rare-Seite. Profile: mögliche Kombinationen 2-/3-Punkte-Agendas, Rollen der Breaker, feste Packgröße, zugelassene Wiederholungen und explizite Herkunft, Original-Rarity unverändert; bei unzureichender Kandidatenmenge Profil nicht freigeben. Kein Stärke-Filter. Kein-Pack-Konfiguration erzeugt genau Booster, ohne heimliche Ergänzungen; unspielbarer Pool wird erkannt, nicht neu gezogen.
- **Deckvalidität:** 45/18 gültig, 44 Karten oder Corp 17 Punkte ungültig, 46 Karten/18 Punkte ungültig; Übermengen auch über doppelte Einträge, fremde Pool-ID, falsche Seite, nicht gezogene Karte trotz Set-Union, nicht zulässige Systemkarte, unverifizierbare Daten und manipulierte Snapshot-Bindung negativ testen. Mehrere alternative Listen dürfen jede für sich sämtliche Poolkopien verwenden; kein Verbrauch oder Reservierung zwischen Listen/Partien. Änderungen am gewöhnlichen Bibliotheksdeck ändern keinen registrierten Snapshot. Server prüft jede Registrierung und jeden Partiestart. Revised-/1/15-Limits separat vor Freigabe prüfen.
- **Seite und Platz im Editor.** Eine zufällig bestimmte Seite bleibt nach Neustart und Countdown gleich. Mit 50 persönlichen Decks zwei Matchentwürfe speichern und einen registrieren. Eine dauerhafte Kopie bei voller Bibliothek ablehnen, die Matchentwürfe erhalten.
- **Bots.** Für beide Seiten ein legales Deck aus eigenen Karten nachweisen. Identische Eingaben einschließlich Startwert reproduzieren das Deck. Bei gleichwertigen Alternativen über verschiedene Startwerte eine nachvollziehbare Variation zeigen. Bei erzwungener Auswahl darf das Ergebnis gleich bleiben. Der Deckbau lässt den Spielzufall unverändert. Einen Pool ohne legales Corp-Deck und eine für den Spielbot ungeeignete Liste ohne Neuziehung abweisen.
- **Beiderseitige Rechte:** Konto A und B sehen dieselbe ausstehende Session unabhängig voneinander nach Logout, Restart und Folgetag; A offline während B baut und umgekehrt. Rollen-/Seitenwechsel in der Serie ändert nicht Pool-Owner. Fremde Konten, Zuschauer und manipulierte URLs können weder Deckeditor noch Pool fremder Teilnehmer öffnen. Account-/Gastverhalten getrennt prüfen; Gastumfang nicht still zusagen. Öffentliche Lobby, Replay, Clientfehler/Logs dürfen keinen gegnerischen Pool oder Seed liefern. Normale Sichtbarkeits-/StateHash-Verträge bleiben erhalten.
- **Initiales Timing:** doppelte Öffnung/Requests, konkurrierende Bestätigungen, Reconnect und Serverneustart dürfen keinen neuen Pool/Match erzeugen. Zeitbegrenzter Deckbau: persistierte gemeinsame Frist, kein Vorabzugriff und keine Zeiterneuerung; Fristablauf mit gültigem/ungültigem Entwurf; nur gemeinsame Verlängerung oder Abbruch. Asynchron: Wiederaufnahme am Folgetag trotz Live-Lobby-Fristen, kein Auto-Start bei offline fertig gewordenem Teilnehmer, Start erst nach Präsenz/Zustimmung.
- **Serien:** feste Decks bleiben identisch, kein unbeabsichtigter neuer Pool; bei erlaubtem Wechsel neue Snapshot-Bindung nur für die bevorstehende Partie und richtige Seite, bereits gespielte Replays/Resultate bitgetreu unverändert. Vier Partien mit Seitenwechsel, beide zweimal je Seite; alternative Decks für die Wiederholung der Seite auswählen. Einseitiger Wechsel während aktivem/angelegtem Match abweisen. Start-Race erzeugt genau ein nächstes Match. Technisch annullierte Runde mit ursprünglichen Decks wiederholen. Keine doppelte Serienwertung. Kurze Zwischenbaufrist, vorher angekündigtes gültiges Ausgangsdeck bei Ablauf oder Blockierung; keine Fremdkarten. Beide bestätigen Pause, Serverrestart, Wiederaufnahme am nächsten Tag mit korrektem Serienstand. Bei asynchroner Zwischenbauphase beide getrennt bearbeiten; kein Start ohne gemeinsame Bestätigung; kein normaler Lobby-Timeout während der Vertagung. Deckwechsel aus auch bei gemeinsamem Vertagen testen.
- **Vertagung und Folgestart.** Zwei sonst gleiche PvP-Serien nach Spiel eins ohne angelegte Folgepartie sechs Minuten offline lassen und den Server neu starten. Nur die ausdrücklich vertagte Serie bleibt fortsetzbar. Beim Folgestart nach jedem Speicherschritt einen Abbruch nachstellen. Beide Konten müssen nach erneutem Start dieselbe einzelne Folgepartie erreichen.
- **Gespeicherte Partie.** Constructed und Sealed jeweils im Solo- und PvP-Spiel bewusst speichern und nach Neustart mit identischer Match-ID, gegebenenfalls Serien-ID, Pool, Deck-Snapshots, verdeckten Karten, Reihenfolge, Zufallszustand und Uhr fortsetzen. Während der Pause sind Aktionen und Deckwechsel gesperrt. Der aktive Platz ist frei.
- **Ablauf.** Mit kontrollierter Serverzeit für Vorbereitung, Pause und Vertagung bei Standardwert an Tag 99 fortsetzen können. Am Ablaufzeitpunkt auch vor dem nächsten Wartungslauf sperren. Einen abweichenden Tageswert einstellen und neue sowie bestehende Zusagen vergleichen. Bearbeiten, Refresh, Fertigmelden und Neustart verlängern nichts. Erneutes Speichern nach echter Fortsetzung setzt die aktuelle Frist. Die kurze technische Rückkehr nach Schließen des Browsers separat prüfen. Bei deaktivierter Löschung abgeschlossener Spiele bleibt der Ablauf gespeicherter Begegnungen wirksam. Benötigte Vorgänger und geschützte Spiele dürfen nicht verloren gehen.
- **Konten und Speicherplätze.** Ein Konto mit vier Gastteilnahmen und einer eigenen Begegnung kann keine sechste annehmen. Bei voller Belegung eines Teilnehmers erhält keiner einen neuen Pool. Die bestehende Serie darf ohne weitere Reservierung fortgesetzt werden. Konkurrierende Reservierung, Fortsetzung und Wartung führen zu genau einer Freigabe je Konto. Bereits gespeicherte Begegnungen auch bei Überbelegung erhalten.
- **Oberfläche:** korrekte Mengen, normale Filter, „Speichern unter“/mehrere Deckvarianten, Matchzuordnung, klarer Sealed-Kontext, DE/EN/FR-Beschriftung, verständliche Fehler, Rückkehr zum eigenen Pool. Beide Teilnehmer können Editor öffnen, ohne das Spiel zu starten; Anzeige Speicherplätze, verbleibende Tage/Ablaufdatum, abgelaufene Begegnung nicht fortsetzbar. Kein normales Constructed-Deck als Ersatz und kein gegnerisches Deck im Editor.
- **Spielbarkeit:** gezielt je eine erfolgreiche PvP-Testpartie und Solo-Partie pro Spielseite, Standard-Zwei-Partien-Seitenwechselserie, feste Wiederholungsserie und Vier-Partien-Serie mit Wechsel/Pause. Stichprobe Original, Proteus, enger Chrysalid-Pool und gemischtes modernes Set; ohne Pack sowie mit validierten Profilen. Funktionale Schwächen erfassen, nicht alle Pools gleich stark machen. Nur fehlerhafte Fälle neu ausführen.
- **Regression:** paketnahe Tests der tatsächlich angefassten Funktionen, gezielte Typechecks und bestehende Match-/Replay-Prüfungen nach `docs/runbooks/testing.md`. Keine neue Volltestserie allein wegen dieses Vorschlags; Gesamt-/Releaseprüfungen gemäß Projektfreigaben.

**Stand der Nachweise.** Die Rechnungen in Abschnitt 4.4 betreffen die Agenda-Verteilung. Sie belegen weder die praktische Deckqualität noch die Funktionsfähigkeit eines Generators. Die konkreten Kandidaten der Vital-Profile, die Spielbarkeit der Bot-Decks, der Speicherbedarf und die Wiederaufnahme über zwei Konten bleiben praktisch zu prüfen. Zum historischen Stand v0.5 waren noch keine Produktfunktionen umgesetzt und keine Partien gespielt. Die späteren gezielten S1–S5-Nachweise sind in den aktuellen Implementierungsverträgen getrennt nachvollziehbar.

## 10. Entscheidungsstand und offene Vorschläge

| Entscheidung | Stand in v0.5 |
|---|---|
| D1 – klassische Regeln beibehalten? | Standard Unlimited, 45 Karten, 18 Punkte bei genau 45, 7 Punkte Sieg. Bestehende weitere Regelformate nach gezielter Abnahme anbieten. Keine neue Engine-Regel. |
| D2 – Vital Card Profiles | Gemeinsam bestätigter Ansatz: auswählbares Profil oder kein Pack, getrennt von historischer Rarity; definierte Rollen/Anzahlen, Kandidaten aus Original, geeigneten Erweiterungen oder gemischt. Keine obligatorischen 30 Grundkarten. 14er-Rezeptur vorgeschlagen, konkrete Kandidaten in S1 prüfen. |
| D3 – Produkte | Alle sechs; Original-Muster A–D und vorgeschlagene seitenspezifische Slots anderer Sets; tatsächliche Rarities aus CardSpecs; Classic 52 für Booster. |
| D4 – Poolumfang | Standard 150 zufällige Karten (10 × 15), kompakt 120, groß 180; mindestens 120, vorläufig maximal 240. Optional zusätzliches Vital Pack. Default-Vorschlag 10 Originalbooster + Original Vital. |
| D5 – Spielfluss | Vorhandene Startmaske, ein unveränderlicher Pool pro Teilnehmer. Die zufällige Anfangsseite steht vor dem Deckbau fest. Die erste spielbare Fassung enthält Solo auf beiden Seiten. Danach folgen PvP, Serien und Wechsel. |
| D6 – Stand | Mindestkonzept v0.5 vom 27.12.2026. Gesonderte Freigabe und Implementierungsfolge S1–S5, siehe aktuelles Vertragskapitel. Keine Release- oder Deploymentfreigabe. |
| D7 – Deckbautiming | Synchron mit gemeinsam startender Frist oder asynchron ohne Frist. Fertigstatus getrennt vom Live-Spielstart; vorhandene Uhren erst beim Match. Fristablauf und gemeinsame Verlängerung gemäß 6.2. |
| D8 – Matchgebundener Editor | Mehrere private Entwürfe im normalen Deckformat. Nur eine ausdrücklich angelegte persönliche Kopie belegt einen Bibliotheksplatz. Der Server prüft jede Registrierung und jeden Partiestart. |
| D9 – Serien-Deckwechsel & Pausen | Vor Zuteilung feste Decks oder Wechsel erlauben (Default-Vorschlag fest). Bei Wechsel nur zwischen Partien aus demselben Pool, kurze Zwischenbauzeit (Vorschlag 10 Min). Beiderseitige Vertagung möglich, auch über Nacht; asynchrones Bauen bei erlaubtem Wechsel. Bei Fristablauf transparent auf zuletzt gültiges Deck derselben Seite zurückgreifen, wenn vereinbart, sonst blockieren. Diese Zeit-/Default-/Fallback-Details sind Vorschläge zur Freigabe. |
| D10 – Speichern und Verfall | Gemeinsamer Serverwert für bewusst gespeicherte normale und Sealed-Partien, dauerhafte Vorbereitung und Vertagung. Vorgabe 100 Tage. Maximal fünf Begegnungen je Konto, eine aktiv, Serie zählt einmal. Bestehenden Wartungslauf nutzen. Technische Rückkehr und Aufbewahrung abgeschlossener Spiele bleiben getrennt. |
| D11 – Collation | Bestätigt: gemeinsamer virtueller Bogen je Set/Seite/Seltenheit, kompletter Verbrauch vor Refill, feste Slot-Muster, Booster erst produzieren und dann zufällig ganz zuteilen mit Seitenbalance. Historisch belegte Drucksequenzen/Gewichte später profilierbar; keine Erfindung historischer Anordnung. Digitale Viererblöcke/Restmuster und Zuteilungsgruppen gemäß 3.3. |
| D12 – Chrysalid Matrix | 10 Originalbooster plus 2 Chrysalid-Booster als Empfehlung. Die Zahl der benötigten Corp-Decks bestimmt die Prüfung. Unmögliche Rezepte sperren, bei Risiko warnen. |
| D13 – Bots | Der Deckbau-Bot wählt nach Rollen und Kosten, bei ähnlich geeigneten Karten mit reproduzierbarem Zufall. Der gewählte Spielbot spielt das registrierte Deck. Solo gehört in S3. |

Offen für die Erprobung bleiben insbesondere die konkreten Vital-Kandidaten, der Standard mit oder ohne Pack, die Gewichtung vergleichbarer Karten im Deckbau-Bot und die vorgeschlagenen Bauzeiten. Historische Belege zu Produktgrößen und Slotmustern stehen in Abschnitt 3. Die digitalen Mischregeln und die Empfehlungen für spielbare Produkte sind NETGRID-Entscheidungen.

## 11. Referenzen und Prüfgrundlage

Die ursprüngliche Bestandsaufnahme bezieht sich auf [Commit 939bd8de](https://github.com/LevelX2/NETGRID/commit/939bd8de2d3f35059290ff785f071fd301e51bef). Für v0.5 wurden die folgenden Quellen und die in Abschnitt 7 genannten Komponenten herangezogen.

- [NETGRID aktuelle Regeln und Formate](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/wiki/Card-sets-and-formats.md) und [Formatvalidierungsvertrag](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/architecture/deck-library/format-validation.md).
- [Originalset](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/spoiler/originalset-v1.md), [Proteus](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/spoiler/proteus.md), [Classic](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/spoiler/classic.md), [Wartungsfenster](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/spoiler/maintenance-window.md), [Chrysalid Matrix](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/spoiler/chrysalid-matrix.md), [Repeat Intrusion Patterns](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/docs/spoiler/repeat-intrusion-patterns.md).
- [Produktgrößen/Verteilung: Netrunner Central](https://www.arasaka.de/content/introduction/whatisnetrunner.html) und zeitgenössische [Booster-Beobachtung von 1996](https://groups.google.com/g/rec.games.trading-cards.misc/c/F0mxd3ipQEM), [Angaben zu Startern/Boostern von 1999](https://groups.google.com/g/rec.games.trading-cards.misc/c/pIyFxua3Itw), [zeitgenössische Beobachtung der vier Seitenmuster vom 26./27.04.1996](https://groups.google.com/g/rec.games.trading-cards.misc/c/FtSXL2ODoVg). Sekundär- bzw. Zeitzeugenquellen, kein vollständiger Druckereivertrag.
- Zusätzlich für v0.2 gelesen: `apps/web/features/match-start/MatchStartChoiceSections.tsx`, `MatchStartAdvancedOptions.tsx`, `match-start.ts`, `MatchHostConsole.tsx`, `MatchJoinConsole.tsx`, `MatchResumePanel.tsx`, `packages/shared/src/api-contracts.ts`, `apps/server/src/multiplayer.ts` und `deck-setup.ts` am selben Referenzcommit. Die heutige Live-Lobby besitzt Deadline-/Reconnect-Logik, die noch nicht für einen asynchronen Deckbau genutzt werden kann, ohne die Vorbereitungsphase ausdrücklich zu trennen.
- Zusätzlich für v0.3 gelesen am selben Referenzcommit: [multiplayer.ts – Serienfortsetzung](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/apps/server/src/multiplayer.ts#L2287-L2493), [Account-Wiederaufnahme](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/apps/server/src/multiplayer.ts#L3902-L3965), [accountbasierte Liste](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/apps/server/src/multiplayer.ts#L6210-L6260), [http-server.ts – Accountliste/Resume](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/apps/server/src/http-server.ts#L4154-L4245), [DeckEditorPanel.tsx](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/apps/web/features/decks/DeckEditorPanel.tsx), sowie Decksetup, ResumePanel, Host-/Join-Console und API-Kontrakte. Serverseitige Teilnehmerbindung ist ein Anschluss, keine Zusicherung über aktuelle UI-Funktion in jeder Betriebskonfiguration.
- Zusätzlich für v0.4 recherchiert: [Wizards – Do the Math](https://magic.wizards.com/en/news/making-magic/do-the-math), [The Collation Project](https://www.lethe.xyz/mtg/collation/), [Sequential Collation](https://www.lethe.xyz/mtg/collation/sequential-collation.html), [XMage Dominaria](https://github.com/magefree/mage/blob/fda43021/Mage.Sets/src/mage/sets/Dominaria.java) und [War of the Spark](https://github.com/magefree/mage/blob/fda43021/Mage.Sets/src/mage/sets/WarOfTheSpark.java). Code- und Community-Belege für echte Drucksequenzen bei Magic; nicht als Beleg exakter Netrunner-Druckbögen zu verstehen.
- Zusätzlich für v0.4 gelesen: [NETGRID match-interruption-policy.ts](https://github.com/LevelX2/NETGRID/blob/main/apps/server/src/match-interruption-policy.ts) (Blob 63b70e702e736c066bab4f92e1c798e6f199d4ad), [match-interruption.ts](https://github.com/LevelX2/NETGRID/blob/main/apps/server/src/match-interruption.ts) (Blob 2215c4d9d96cfda353af04d3c16be5706b9fff1b) auf Main am 27.12.2026; [pauseMatch und Wiederaufnahme](https://github.com/LevelX2/NETGRID/blob/939bd8de2d3f35059290ff785f071fd301e51bef/apps/server/src/multiplayer.ts#L3808-L3965) am ursprünglichen Referenzcommit. VPS-Werte nicht erhoben.
- Für v0.5 wurden die [Bot-Auswahl](../../wiki/How-the-AI-makes-decisions.md), die [Deckanalyse](deckbuilding.md), die [Serienfristen](../live-match/README.md), das [Bibliothekslimit](../../runbooks/account-alpha-operations.md) und die [VPS-Startwerte](../../runbooks/linux-release-output.md) abgeglichen. Die Aussagen zur Bereinigung beziehen sich auf die Serverquellen und dokumentierten Vorgaben. Die tatsächlich gespeicherte VPS-Einstellung wurde nicht ausgelesen.
- Planungsgrundlage sind `AGENTS.md`, `agents/release-planning-agent.md` und [CODEX_STATUS.md](../../codex/CODEX_STATUS.md).
