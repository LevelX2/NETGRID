# Sealed – Druckbögen und Vergleichswerte der Profile v1

Diese technische Referenz ergänzt [SEALD 1](sealed.md#kartenpool).
Sie hält die Berechnungsgrundlage und die geprüften Kartenwerte für den
Vergleich bei Profiländerungen fest. Die produktiven Werte stehen in den
[Profilen](../../../../packages/decks/src/sealed-profiles.ts). Bei Änderungen
an den zugrunde liegenden Regeln die Kandidaten erneut prüfen, bevor eine
neue Revision freigegeben wird.

## Eingaben und Ausgabe des Generators

1. `listSealedCardFacts()` aus `@netgrid/catalog` projiziert die aktiven,
   spielbaren Definitionen und konkreten Printings der sechs öffentlichen Sets
   aus `@netgrid/cards/server`. Rarity wird mit
   `normalizeCatalogRarityCode` normalisiert. Kein Spoilerparser und keine
   Kartenänderung. Die bestehende Support-Evidence führt `aiSupported`.
2. `prepareSealedCatalog(facts)` aus `@netgrid/decks` prüft die
   v1-Gruppengrößen je Produkt/Seite/Seltenheit, kanonische Printings und
   kuratierte Vital-Profile. Unbekannte Rarity, fehlende oder widersprüchliche
   Definitionen führen zur strukturierten Diagnose. Zwei Printings derselben
   Definition einer Gruppe vergrößern den Bogen nicht; stabil nach Karten-ID und
   Printing-ID sortieren und das erste konsistente Printing wählen. Zwei
   ausdrücklich unklassifizierte Classic-Karten #57 (C053) und #58 (C054)
   sind keine Boosterkarten; sie bleiben im regulären Katalog. Interne Set- und
   Identitätskarten gelangen gar nicht in die Projektion.
3. `evaluateSealedRecipe(catalog, recipe)` vor Annahme der Rezeptur ausführen.
   `SEALED_BOOSTER_PROFILES`, `SEALED_VITAL_PROFILES` und
   `DEFAULT_SEALED_RECIPE` sind die auswählbaren v1-Verträge. Jede Rezeptur
   führt konkrete Set- und Profilrevisionen, Format-ID/Revision,
   `sides: "fixed" | "side-swap"`, und den einmalig bestimmten Corp-Slot
   `corpParticipant: 0 | 1`. Standard: 10 Original + Original Vital, 150
   Boosterkarten + 14 Zusatzkarten. Kein Zusatzpack: `vital: null`.
   Doppelte Produkte, nicht positive/ganzzahlige oder unbekannte Counts,
   unzulässige Revisionen und echte Boostersummen außerhalb 120–240 werden
   abgewiesen. Classic zählt acht Karten pro Pack.
4. Bei `impossible` nicht zuteilen; `with-risk` ist erlaubt mit Warnung.
   `agenda-secured` bedeutet nur gesicherte Agendapunkte. Die advisories
   `no-vital-pack` und `deck-quality-not-verified` bleiben davon getrennt.
   Die Oberfläche übersetzt die strukturierten Codes in DE/EN/FR; technische Fehlerdetails
   nicht an den Gegner ausgeben. Das überprüfte Format ist ausschließlich
   Unlimited, Revision `classic-2026-12-06`. Eine neue Revision bzw. Revised
   und 1/15 werden bis gezielter Prüfung nicht angeboten. Deckminimum und
   Punkteformel stammen aus `classicFormatProfile` und `agendaPointBounds`;
   kein zusätzliches Sealed-Verbot. Tycho #432 bleibt Original-Vital-Agenda
   mit vier Punkten; nicht Teil der 2-/3-Punkte-Zusatzslots.
5. Nach verbindlicher Annahme, serverseitiger Autorisierung und Reservierung
   einmalig `generateSealedPools(catalog, recipe, {sessionId, seed})` ausführen.
   Der Aufrufer erstellt einen neuen privaten kryptografischen 256-Bit-Seed
   (64 kleine Hex-Zeichen), **niemals** aus Engine-Spielseed ableiten.
   Die technische Zuteilungsdomäne `allocationRevision` ist nicht
   Nutzeroption oder Reroll-Hebel. Normal unverändert weglassen.
   Das Ergebnis enthält weder Seed noch GameState. Es ist aber vollständig
   privilegiert: beide konkrete Produktionen, beide Pools und ihre Bindungen.
   Es darf nicht ungeschnitten an Lobby, Client, Spielbot oder Gegenspieler
   gehen. Der Server bindet Teilnehmer 0 und 1 autoritativ an stabile Account-/
   Participant-IDs (nicht an wechselnde Seiten).
6. Atomar persistieren: `generatorRevision`, `catalogFingerprint`,
   normalisierte Rezeptur, `matchCardPool`, vollständige `boosters`
   (eindeutige Pack-IDs, Produktrevision, Muster, Karten-ID/Printing/Seite/
   Rarity), zwei `pools` (Pool-ID, Teilnehmerslot, Booster-IDs, konkretes
   Vital-Pack einschließlich Rolle, Herkunft, Profilrevision,
   aggregierte `possession: DeckCardEntry[]` und eigene Diagnose).
   Keine erneute Produktion beim Wiederöffnen. Die ID ist eine eindeutige
   JSON-Tupelcodierung der Session-ID und des Packtyps/Produkts/Indexes.
   Die Session-IDs sind eindeutig. Set-Union erlaubt Katalognutzung;
   nur die persönliche Besitzmenge erlaubt Aufnahme in ein konkretes Deck.
   Der Client lädt nur zugeordnete eigene Packdaten; die ganze Produktionsliste
   bleibt privat. Keine Speicherung gegnerischer Daten in Client-Payloads.
7. `diagnostics.missingRequiredDeck` meldet, ob benötigte Seiten bei dem
   aktuell geprüften Unlimited-Profil schon mangels 45 Karten bzw. 18
   Agendapunkten unmöglich sind. Der Server blockiert entsprechende Registrierung/
   Partiestart, kein Nachziehen. `reviewedBreakerCopies` ist nur eine
   konservative Zählung der für die Zusatzprofile geprüften Typabdeckung,
   keine vollständige Analyse von Breakern anderer Produkte und keine
   Leistungsbewertung. Bestehende `validateEditableDeck`,
   `createDeckSnapshot`, `validateDeckSnapshot` bleiben Format-/
   Startautorität. Der Server prüft den aggregierten Besitz je ID und bindet
   den Deckstand. Der Generator führt keine LegalAction aus und verändert weder
   Engine-Zustand, Spielzufall, Siegbedingung (7 Punkte) noch Replay.

## Produktion und mathematische Prüfung

- Jeder Set/Seite/Rarity-Bogen enthält exakt eine Kopie pro geeigneter
  Definition und wird nach Erschöpfung neu unabhängig gemischt. Der
  `keyedRandomFraction`-Kontext enthält Generatorrevision, Session,
  Produktion/Set/Profil/Gruppe/Zyklus bzw. getrennt Zuteilung und Vital.
  Fisher-Yates im Kontextschema wählt die Reihenfolge. Original A–D je
  vollständigem Viererblock; zwei Restpacks je eine Corp- und Runner-
  Mehrheitsvariante. Erweiterungen wechseln Rare-Seiten ab, Classic je
  Seite 3 C + 1 R. Gruppenanzahl folgt tatsächlichen v1-CardSpecs; Signal
  Lock #1140 ist Corp-Uncommon (RIP 29 C/24 U/24 R).
- Erst werden alle Booster erzeugt; dann nach Produkt und Mehrheitsseite
  getrennt ganze Pack-IDs zufällig zugewiesen. Bei ungerader Produktzahl
  wechseln Mehrheitsseiten über Produkte, damit je Teilnehmer exakt die
  vereinbarte Stückzahl und höchstens eine Karten-Seitendifferenz im
  **Boosterpool** entstehen. Das 14er-Pack ergänzt 8 Corp und 6 Runner.
  Keine Stärke-/Rollenbewertung nach Ziehung; kein Abgleich mit Gegner.
- Punkte-Grenzen: pro Bogen mit G Titeln und T Slots sind
  `floor(T/G)` vollständige Kopien aller Titel und `T mod G` verschiedene
  abschließende Titel sicher. Die Gesamt-Obergrenze nimmt die punktstärksten
  möglichen Resttitel. Die konservative Einzel-Ober-/Untergrenze betrachtet
  die maximale/minimale Anzahl eigener Seitenslots und die höchsten/
  niedrigsten Werte in einem möglichen gesamten Bogenbestand. Bei Original-
  Restmustern werden alle vier möglichen balancierten Zweiermengen betrachtet.
  Unabhängige Einzelgruppen-Grenzen können bewusst zu großzügig sein und
  somit Risiko statt Beweis melden; sie behaupten keine exakte
  Wahrscheinlichkeitsverteilung. Für zwei Corp-Decks muss die gemeinsame
  Obergrenze mindestens 36 und die Einzelobergrenze mindestens 18 erreichen;
  feste Seiten prüfen nur ein Corp-Deck. Der 14er-Pack liefert 18 zusätzliche
  Punkte pro Teilnehmer.
- Chrysalid ohne Pack: 10/12/15 Booster je Person gemeinsame Obergrenze
  25/28/34 und Seitenwechsel unmöglich; 16 Booster obere Grenze 38, also
  Risiko, nicht Sperre. Mit festen Seiten ist die 36-Punkte-Schwelle nicht
  relevant. 9+2 und 10+2 Original/Chrysalid bleiben zulässig mit Risiko;
  11+2 garantiert mindestens 18 Punkte je Corp-Pool. Empfehlung 10+2,
  keine pauschale Zweiergrenze. Bei elf Originalboostern sind die 22
  Original-Vital-Titel je Seite im gemeinsamen Bestand vollständig gezogen;
  die übrigen Titel sind aus den eigenen elf mathematisch ableitbar.

## Versionierte Zusatzprofile

Beide Profile: 6 verschiedene Zweier-Agendas, 2 verschiedene Dreier-Agendas,
je 2 verschiedene Rollen-Breaker (Wall, Code Gate, Sentry). Alle 57 gewählten
Kandidaten sind aktive CardSpecs und im KI-Support-Szenario enthalten.
Keine Wiederholung eines Titels innerhalb desselben Zusatzpacks, zulässig
zwischen Teilnehmern und zwischen Booster/Pack bzw. virtuellen Bogenzyklen.
Kein Profilzugriff auf frühere bzw. gegnerische Ziehung. Speicher enthält
die tatsächlichen Printings und Slots. Gültige Mengen, Rollen, Herkunft und
KI-Support werden beim Vorbereiten gegen Registry geprüft. Die Fingerprints
binden die in der CardSpec-Prüfung gelesenen mechanischen Regeln; bei
Änderungen scheitert der Profilvertrag sichtbar, bis die Kandidaten gezielt
erneut geprüft und revisioniert sind. Es gibt keine automatische schwächere
Ersatzliste oder heimliche Set-Erweiterung.

Agenda-Kandidaten, jeweils ID: gedruckte Advancement-Anforderung. V = historische
Vital-Rarity, die durch das Zusatzpack unverändert bleibt.

| Profil/Herkunft | 2-Punkte-Kandidaten (6 Slots) | 3-Punkte-Kandidaten (2 Slots) |
| --- | --- | --- |
| Original V | 404:6, 405:5, 406:3, 409:4, 418:3, 419:5, 421:4, 425:7 | 407:4, 408:3, 411:4, 416:5, 417:4, 420:4, 423:6, 424:5, 427:5 |
| Extended MW | 638:4, 646:5, 656:4, 667:4, 697:4, 1243:4, 1246:3 | 702:5, 724:5 |
| Extended RIP | 1101:3, 1102:5, 1103:3, 1104:4, 1105:5, 1109:3, 1110:2 | 1106:5, 1107:4, 1108:4 |

Breaker: ID (Installation / Basisstärke / Break-Credits / Pump-Credits→Stärke).
Alle Kandidaten haben 1 MU, typgebundenen normalen Break-Pfad, feste
Basisstärke und bezahlbaren unbegrenzten normalen Credit-Pump ohne notwendige
weitere Kostenquelle, also können mindestens drei komplementäre Programme
gleichzeitig im neutralen 4-MU-Rig liegen. Teure Kandidaten sind nicht als
einziges spielbares Deck garantiert. Noisy-Karten können vorhandene
Stealth-Credits verlieren, benötigen sie aber nicht als Voraussetzung.

| Rolle | Original V | Extended MW |
| --- | --- | --- |
| Wall | 243 (2/2/1/1→1), 248 (1/0/0/1→1), 259 (1/7/3 für bis zu 4 Subs/1→1), 265 (4/5/2/1→1), 286 (4/2/0/3→1) | 630 (2/1/1/2→2), 710 (3/2/1/2→2) |
| Code Gate | 226 (2/0/0/1→1), 228 (4/5/2/1→1), 264 (7/4/1/2→1), 285 (5/2/0/2→1) | 629 (3/1/1/2→3), 711 (3/2/1 für bis zu 2 Subs/2→1), 1219 (4/2/1/2→3), 1225 (4/2/1/1→1) |
| Sentry | 252 (4/0/1/1→1), 266 (1/1/2/1→1), 272 (4/2/1/2→1) | 631 (3/2/2/2→3), 660 (6/1/1/1→1), 712 (5/2/1/2→2) |

Ext. Rollen kommen aus Wartungsfenster (MW); Agenda-Kandidaten aus MW und
Repeat Intrusion Patterns (RIP), nicht aus Chrysalid. Die Set-Union ist
explizit MW+RIP. Original: 29 Kandidaten, Extended: 28. Weitere Profile
(Proteus, Classic, Mixed) werden noch nicht angeboten: keine Freigabe ohne
konkrete geprüfte Definition. #432 bleibt als Vier-Punkte-Titel im
Originalbogen, nicht in der Zusatzrolle. Wirtschaft, ICE und echte
Deckstärke sind keine Garantien des Packs.

## Isolierte Stichprobe (keine Partien)

Die Messreihe vom 27. Dezember 2026 stammt aus dem
[Stichprobenskript](../../../../packages/decks/scripts/sealed-sample.ts).
`node --import tsx packages/decks/scripts/sealed-sample.ts`
verwendet 500 zweier Sessions je Zeile, 1.000 Teilnehmerpools,
5.500 Sessions/11.000 Pools insgesamt. Startseed
`2026122720261227202612272026122720261227202612272026122720261227`,
je Session i = 0…499 abgeleitet mit
`matchKeyedDigest(startSeed,"sealed-sample-v1/"+i)` und Session-ID
`sample-i`. Dieselben korrespondierenden Startwerte für den Vergleich
mit/ohne Pack; zwei Pools desselben Paars sind abhängig. Catalog-Fingerprint
`06b4bae025085534b0e6d3c5de3b28403d5816610064f37310f7251aab2912dd`.
Gezählt werden Poolpunkte unter 18, mindestens ein solcher Pool pro Paar,
sowie Ausfall des erforderlichen Corp-Slots 0 bei festen Seiten;
der Chrysalid-Seitenwechsel ohne Pack wurde vorab mathematisch gesperrt,
die Paarquote wird aus den Pools fester Seiten berichtet, nicht aus
gestarteten Wechsel-Sessions. Kein Simulationstest der Engine.

| Produkt | Booster-Karten | Pkt min–max / Mittel | Pools <18 / 1.000 | Paare mit Defizit / 500 | Fester Corp <18 / 500 |
| --- | ---: | --- | --- | --- | --- |
| originalset-v1 | 150 | 18–37 / 25.452 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |
| proteus | 150 | 7–36 / 20.717 | 269 (26.9%) | 269 (53.8%) | 134 (26.8%) |
| classic | 152 | 10–39 / 24.885 | 62 (6.2%) | 62 (12.4%) | 31 (6.2%) |
| maintenance-window | 150 | 6–29 / 17.030 | 557 (55.7%) | 460 (92.0%) | 277 (55.4%) |
| chrysalid-matrix | 150 | 2–21 / 10.980 | 991 (99.1%) | 500 (100.0%) | 498 (99.6%) |
| repeat-intrusion-patterns | 150 | 9–38 / 24.641 | 85 (8.5%) | 85 (17.0%) | 40 (8.0%) |
| original-vital | 150 | 36–55 / 43.452 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |
| chrysalid-vital | 150 | 20–39 / 28.980 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |
| 9+2 | 165 | 16–38 / 24.998 | 5 (0.5%) | 5 (1.0%) | 2 (0.4%) |
| 10+2 | 180 | 19–40 / 27.610 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |
| 11+2 | 195 | 21–44 / 30.140 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) |

Alle 11 Stichprobenzeilen: 0 Slotverletzungen, 0 Zuteilungsverletzungen.
Null beobachtete Ausfälle bei zehn Original ohne Pack und 10+2 sind **keine**
mathematische Garantie. Seltene Ausfälle können in der Stichprobe fehlen. 11+2 und
validierte Packs haben dagegen den separaten mathematischen Nachweis.
Die Zahlen belegen keine Siegquote oder Deckqualität; 0 Partien gespielt.
