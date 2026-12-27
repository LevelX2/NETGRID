# Project Lion 3 – Korrekturplan

**LION-23 bis LION-28 · [Lokal integriert](#lokale-übernahme)**

**LION-29 bis LION-33 · [Unabhängig abgenommen und lokal integriert](#lion-33--gesamtabnahme-der-nacharbeiten)**

## Auftrag und Reihenfolge

Ausgangspunkt ist die [lokale Übernahme von LION-19 bis LION-22](project-lion-3.md#lokale-übernahme)
in `main` auf `b4f616feb7`. Der [Abschlussbericht](project-lion-3.md#abschlussbericht-lion-22)
trennt beobachtete Spielfehler, offene Regelfragen und absichtlich
beschädigte Zustände. Diese Unterscheidung gilt auch für die Abnahme.
Die Engine behält den [bestehenden Stapel](execution-stack.md) und den
[Spielervertrag](player-contract.md). Keine generelle Erweiterung der
Stapeltiefe, keine neue KI-Strategie, keine Datenmigration oder neue Karte.

| Paket | Ziel | Voraussetzung | Aufwand geschätzt | Stand |
| --- | --- | --- | --- | --- |
| [LION-23](#lion-23) | Fällige Niederlage und Rückzahlung bei 312 und 380 | Sofort eigenständig prüfbar | Klein bis mittel | Abgenommen |
| [LION-24](#lion-24) | Reihenfolge, Erlös und Schadensbelege bei Abgängen | Verkauf aus 23 als Kontrollfall | Mittel | Abgenommen |
| [LION-25](#lion-25) | Ladewege und tatsächlichen Fortschritt der Abgangsfolge absichern | Reihenfolge aus 24 | Mittel, abhängig vom verfügbaren Nachweis | Abgenommen |
| [LION-26](#lion-26) | Falsche Zug- und Phasenrückkehr verhindern | Prüfmethode aus 25, fachlich unabhängig von 24 | Klein bis mittel | Abgenommen |
| [LION-27](#lion-27) | Erträge am Run-Ende an Quelle und Betrag binden | Prüfmethode aus 25, fachlich unabhängig von 26 | Mittel | Abgenommen |
| [LION-28](#lion-28) | Unabhängige Gesamtabnahme aller Befunde | 23 bis 27 | Klein bei vollständigen Einzelnachweisen | Abgenommen |

Die Reihenfolge priorisiert regulär erreichbare Fehler. Danach folgt
der beschädigte Abgang, weil er den Sieger ändern kann. Ein offener
Regelpunkt hält nur die von ihm abhängige Änderung auf. Die Ladewege
und die unabhängigen Fälle T, M und P lassen sich getrennt prüfen.

## LION-23

**Kredit aus Chiba vor dem Verkaufserlös abrechnen.** Der Runner kann
heute mit sieben Credits den Kredit über Diverses zu verkaufen abgeben,
zehn Credits behalten und trotz fälliger Niederlage weiterspielen.
Die [Errata](../../source/Netrunner%20Errata%201.70.md) zu 380
(Zeilen 2045–2060) und zu 312 (2105–2110) sowie die
[CardSpecs](../card-rules/card-authoring-sources.json) führen.

1. Mit `lion3-loan-563` aus der [Reproduktion](../../../tests/project-lion/measure-depth.ts)
   beide Fälle in gezielte Regressionstests mit dem **richtigen** Soll
   überführen. Zuerst den Fehler am Ausgangsstand nachweisen.
2. In [der Verkaufswahl](../../../packages/engine/src/game/hidden-zone/nonsearch-choice-handlers.ts)
   die betroffenen Installationen über die
   zuständige [Abgangsbehandlung](../../../packages/engine/src/game/engine-runtime-internal/lifecycle-runtime.ts)
   abwickeln. Die bestehende Zahlung in `on_leave_play` einmal auslösen.
   Vollständige Auswahl vor dem ersten Schreiben prüfen. Bei Spielende
   den letzten Beleg erhalten, keine Auszahlung und keine Folgeentscheidung.
   Kein Sonderfall für Kartennummer 380 im Verkaufsmodul.
3. Pro tatsächlich getrashter Karte drei Credits. Mehrfachauswahl mit
   380 an erster und letzter Stelle, verhinderter Abgang, Hardware-Ersatz
   und unveränderter Abgang am Zugende prüfen. Keine doppelte Verarbeitung
   von bereits entfernten Karten. Den Zeitpunkt der Mateo-Steuer in 24
   separat entscheiden.

| Pool unmittelbar vor dem Verkauf nur von 380 | Soll | Kontrolle bei Abgabe am Zugende |
| --- | --- | --- |
| 7 nach Installation von 278 | Korp gewinnt, keine Verkaufsgutschrift und keine weitere spielbare Aktion | Korp gewinnt |
| 10 nach Installation von 223 | Zehn abgezogen, drei gutgeschrieben, 380 im Heap, Partie läuft | Null Credits, Partie läuft |

Für die gezielte Prüfung die [Verkaufsfälle](../../../packages/engine/src/index-tests/mechanics/per-card-longtail.test.ts)
und [Kreditfälle](../../../packages/engine/src/index-tests/mechanics/agenda-global-random.test.ts)
nach Namen auswählen. Zusätzlich die Fälle D1 und D2, Reconnect vor
Verkaufsantwort, endgültigen Kontostand, Sieger und sichtbare Chronik prüfen.
Der Chiba-Fix ist nach eigener Abnahme separat übernehmbar.

## LION-24

**Zielwahl, Folgeeffekte und Zahlungszeitpunkt klären.** Zuerst die
Regelentscheidung für jeden Teil dokumentieren. Eine korrekte bestehende
Auflösung mit Gegenprobe belegen. Nur belegte Abweichungen korrigieren.

- **Konzern-Detektei 498.** Im Messfall `lion3-batch` ist die Zielmenge
  ungeordnet, das öffentliche Ergebnis meldet eine Ordnung. Der erste
  Kartenverlust wechselt bei Zähler 42 von 600 zu 595, wenn die Korp die
  gleichen beiden Ziele umgekehrt einreicht. Aus den Timingregeln der
  Errata 164–175, der Schutzregel 568 ff. und den Texten von 498 und
  1064 ableiten, wer die anschließenden Effekte ordnet. Die Korp wählt
  Ziele. Daraus folgt noch kein Recht, die Abgangseffekte des Runners
  zu ordnen. Eine echte Wahl der berechtigten Seite als Angebot der
  Engine darstellen. Andernfalls die fachlich festgelegte Reihenfolge
  unabhängig von der Eingabereihenfolge herstellen. Keine Sortierung
  nach internen Kennungen als Ersatz für die Regelentscheidung.
- **Verkauf 312 mit Mateo.** Bei D2 mit aktiver 525 und null Credits
  lässt sich die Steuer nach der Apothekenziehung aus dem Erlös bezahlen.
  Zeitpunkt der Gutschrift aus den allgemeinen Timingregeln und den
  betroffenen Karten bestimmen. Die Chiba-Ausnahme allein entscheidet
  diesen Fall nicht. Mit und ohne vorab verfügbarem Credit vergleichen.
- **Chronik.** Die letzte D2-Antwort enthält Fleisch, Hirn und Fleisch.
  Die Kurzfelder beschreiben nur den letzten Punkt. Verbraucher der
  [öffentlichen Belege](public-event-payload-architecture.md) bis zur
  [Darstellung](../localization/engine-presentation-boundaries.md) verfolgen.
  Festlegen, welche Felder ein Paket und welche die gesamte Aktion meinen.
  Bei gemischtem Schaden keinen einheitlichen Typ erfinden. Jedes Paket
  mit eigenem Beleg genau einmal sichtbar machen.

Prüfstellen sind [Korp-Auswahl](../../../packages/engine/src/game/engine-runtime-internal/corp-runtime-resolvers.ts),
gemeinsame Zonenänderung, [Abgangsjournal](../../../packages/engine/src/game/install/runner-departure-journal.ts)
und [Schadenskontext](../../../packages/engine/src/game/events/public-damage-context.ts).
Beide Mateo müssen bei 498 vor dem ersten Folgeeffekt abgegangen sein.
Beide Auswahlrichtungen jeweils mit Ziehen und Verzicht prüfen. Beim
ersten Halt stehen die Paketindizes auf 1 und 0. Vier Pakete in zwei
Folgen aus Hirn und Fleisch, Ziehen rettet mit leerer Hand, Verzicht
endet tödlich. Eine geschützte Ressource löst keinen Abgang aus.
Bei derselben fachlichen Entscheidung identische Folgen und
Zufallsziehungen prüfen. Unterschiedliche vollständige Eingaben dürfen
unterschiedliche Replay-Hashes haben.

### Regelentscheidungen vor der Umsetzung

- Errata 181–188, 197–208, 568 ff. und 1115–1122 geben dem Verursacher
  Zielwahl und Ablagereihenfolge. Schutz geht vor. Die Korp ordnet bei 498
  die Ablage, der Runner bei 312. Alle Abgänge erfolgen vor den Folgen.
- Nach 164–176 ordnet der Runner seine gleichzeitig ausgelösten Effekte.
  Die einzigen eigenen Schadensfolgen sind hier identische Kopien von
  1064. Jede verlangt zwingend Hirn vor Fleisch, ohne instanzbezogene
  Kosten, Optionen oder variable Werte. Die Wahl zwischen Kopien hat
  damit keinen Spielinhalt. Für diese ausdrücklich als gleichwertig
  deklarierten Kopien bindet die Engine die Zufallsquellen in der
  bisherigen Reihenfolge im Rig. Die Ablage darf keinen anderen Verlust
  wählen. Bei unterschiedlichen Folgen wäre eine Runnerwahl erforderlich.
- 312 nennt zuerst Trash, dann Erlös. Nach 186–188 und 204–208 umfasst der
  erste Schritt die unmittelbaren Folgen des Abgangs einschließlich
  der Ziehung mit Steuer durch 525. Lokale Auslegung der allgemeinen
  Timingregeln, keine ausdrückliche Einzelentscheidung zu Mateo.
  Bis zum Abschluss ist nur vorhandenes Guthaben einsetzbar.
- Die Aktionssumme umfasst die abgeschlossenen Schadenspakete dieser
  Antwort. Ein gemeinsamer Typ ist nur bei Gleichheit zulässig. Die
  Chronik zeigt den einzelnen öffentlichen Effekt je Paket.

## LION-25

**Ladewege unterscheiden und den Abgangsfortschritt binden.** In Lion 3
wurden Kopien des Engine-Zustands verändert. Ob die Fehler über eine
gespeicherte Partie erreichbar sind, ist offen. Die [SQLite-Ladewege](../../../apps/server/src/storage-sqlite.ts)
`load` und `loadForAction` verwenden `hydrateMatchRecord` und
`validateStoredMatch`. Die Versionsprüfung in `currentGameStateFromRow`
belegt für sich keine inhaltlich korrekte Fortsetzung.

Für D, T, M und P die intakte Stellung und je eine einzeln beschädigte
Kopie vergleichen. Festhalten, welche Grenze den Fehler zuerst feststellt.

| Eingang | Zu prüfender Nachweis |
| --- | --- |
| Import eines vollständigen Engine-Zustands | `validateGameState` mit konkreter Ursache und unverändertem Zustand |
| Erste angebotene Antwort direkt an die Engine | Prüfung der beim jeweiligen Verbraucher nachweisbaren Bindungen vor Wirkung, Beleg oder Zufallsverbrauch |
| Isolierte SQLite-Testpartie | Aktuellen Stand und passenden Undo-Snapshot getrennt prüfen. Neu öffnen, Reconnect und Aktionsladen prüfen, unveränderte Referenz aus dem Journal heranziehen |
| Intakte Kontrollpartie | Direktlauf, JSON, Wiederöffnung und Replay liefern dieselben Angebote, Belege, Zufallsziehungen und Endhashes |

Bei D1 v7 den nächsten Paketindex von 1 auf 0 setzen oder die Folge
entfernen. D2 v8 zusätzlich mit vertauschten, gekürzten, doppelten und
fremden Quellen prüfen. Intakt überlebt der Runner nach Ziehen.
Den Erzeuger im Abgangsjournal und den [Verbraucher](../../../packages/engine/src/game/install/runner-own-departure-damage.ts)
mit den [Zustandsregeln](../../../packages/engine/src/game/state-validation/turn-invariants.ts)
abgleichen. Fortschritt und Quellenfolge müssen zur tatsächlich
abgewickelten Wirkung passen. Gelöschte oder verkürzte Listen sind
aus dem Rest allein möglicherweise nicht erkennbar. Dafür eine
unabhängige gespeicherte Referenz am passenden Eingang verwenden.
Vorhandene wirksame Prüfungen wiederverwenden. Fehlende Nachweisbarkeit
ausdrücklich ausweisen. Keine pauschale Gesamtprüfung im Aktionspfad,
keine Reparatur durch stilles Ergänzen oder Verwerfen.

## LION-26

**Nur zum tatsächlichen Aufrufer zurückkehren.** Zwei getrennte
Regressionen mit derselben Prüfung von Import und erster Antwort.

- **T v6.** An der Apothekenwahl `resumeTurn = "runner_end"` ergänzen.
  Heute steht der Runner nach Ziehen und Zahlung in der Korp-Ziehphase.
  [Erstschaden](../../../packages/engine/src/game/damage/first-damage-rewards.ts)
  und [Antwort](../../../packages/engine/src/game/choices/pending-choice-damage.ts)
  müssen einen fremden Zugabschluss vor dem Ziehen ablehnen. Echte
  Zugabschlüsse, erste und zweite Apotheke und beide äußeren Steuern
  der bezahlten Dreierziehung bleiben möglich.
- **M7 v9.** Bei der Agenda-PDCA-Wahl nur `pdcaReturnPhase` in
  `runner_action_phase` ändern. Die [Schadensbindung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
  muss den unzulässigen Rückweg vor Ersatz, Handverlust und Zufallszug
  erkennen. Regulären Teilersatz, Vollersatz, erneute Markerwahl,
  Ripcord mit Pass und Einsatz, tödlichen Treffer und den regulären
  Markerfall v6 gegenprüfen. M99 bleibt ein künstlicher Stressfall.
  Die ältere Fensterkennung allein zeigte keine abweichende Wirkung.
  Sie begründet ohne zusätzlichen Befund keine neue Sperre.

## LION-27

**Erträge am Run-Ende.** Aus [dem Auftrag](../../../packages/engine/src/game/run/run-end-counter-triggers.ts)
müssen die berechtigte Quelle, der zugehörige Run, die Höhe und die
noch offenen Erträge für die [Verarbeitung](../../../packages/engine/src/game/economy/run-end-credit-rewards.ts)
eindeutig folgen. Die Übereinstimmung von Instanz und Definition allein
genügt nicht. Bei v12 von [P](../../../tests/project-lion/paid-return-fixture.ts)
den Betrag 2 auf 5 ändern, die Restliste leeren und Instanz und Definition
einzeln sowie gemeinsam auf Event 310 setzen. Keine falsche Gutschrift,
kein Ersatzbeleg mit unberechtigter Quelle und keine vorzeitige Freigabe
der geparkten Wahl. Für eine fehlende Restliste den Nachweis aus 25
verwenden.

Intakt ergeben beide Umleitungsreihenfolgen drei Credits im Korp-Pool
zusätzlich und zwei auf 541. Die ausgesetzte Wahl kehrt einmal in v14
mit neuer Bindung zurück. Zahlung nicht wiederholen. Die unabhängige
Wartungsreaktion mit Trace als Gegenprobe erhalten. Öffentliche Belege
für abgeschlossene und neu geöffnete Verteilung getrennt prüfen.

## LION-28

**Gesamtabnahme.** Ein frischer Reviewer prüft unabhängig die Entscheidungen,
den tatsächlichen Änderungsumfang und die Gegenproben. Pro Befund Ausgangsfall,
Soll, Ursache, Commit, gezielten Test und verbleibende Grenzen festhalten.
Offene Regelentscheidungen oder unerklärte Abweichungen bleiben offen.
Eine reine Änderung des Messprogramms schließt keinen Produktfehler.

- [Testregeln](../../runbooks/testing.md) und [Persistenzvertrag](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
  beachten. Nur betroffene Fälle aus [SQLite und Undo](../../../tests/project-lion/stack-persistence.test.ts),
  [Spielersichten](../../../tests/project-lion/marker-players.test.ts)
  und den genannten Engine-Tests nach Namen auswählen. Erfolgreiche
  unveränderte Ergebnisse übernehmen.
- Bei geänderten Kartenpfaden nummerierte menschliche Eingabe,
  KI-Eingabe und Testspieler mit derselben legalen Entscheidung vergleichen.
  Falsche Seite, veraltete Version, ungültige Auswahl, erneute Antwort,
  Sichtschutz und Undo nach neuem Wissen prüfen. Chronik von Aktion bis
  sichtbarem Ergebnis in DE, EN und FR aus beiden Sichten prüfen.
- `node --import tsx tests/project-lion/measure-depth.ts` dient der
  Gegenprobe. Korrekturen dürfen abweichende bisherige Fehler-Hashes
  erzeugen. Das Skript meldet auch unerwünschte Ergebnisse bei erfolgreichem
  Prozessende. Maßgeblich sind fachliche Sollwerte und der Replay-Vergleich
  mit dem korrigierten Direktlauf. Die neun Messreihen und die
  vier Varianten von 498 bei betroffenen Änderungen vergleichen.
- Dokumentierte Grenzen und Entscheidungen in den betroffenen Verträgen
  nachführen. Ergebnis unabhängig von der späteren lokalen Integration
  abnehmen.

### Abnahme LION-23

Ausgangsstand nach Fast-forward von `5d68c8e949` auf `0899dcc1f1`.
Beide neuen Kreditproben schlugen zuerst mit ausbleibendem Sieg bzw.
13 statt 3 Credits fehl. Jetzt endet die Partie mit sieben Credits für
den Runner und Korp-Sieg (`fnv1a:6d15ce27`). Bei zehn Credits läuft sie
mit drei weiter (`fnv1a:3bac5ab2`). Die Zugendkontrollen bleiben gleich.

Die Verkaufswahl übergibt die gesamte legale Auswahl dem gemeinsamen
Trash-Vorgang des Runners. Nach Schutz und Abgangspflichten zählen nur
tatsächlich in den Heap getrashte Ziele. Bei Spielende entfällt der Erlös.
Die unabhängige Review beanstandete zuerst das als Programm installierte
Theorem Proof, fehlenden Schutz durch Joan of Arc und die Magpie-Reserve.
Alle drei Pfade wurden korrigiert, getestet und unabhängig nachgeprüft.

20 ausgewählte Engine-Fälle, sieben Root-Fälle zu Verkauf, Wiederöffnung
und D2 sowie zwei Webfälle bestanden. Dazu gehören die Spielerangebote
bei Kreditverkauf, beide Verkaufsreihenfolgen, Hardware-Ersatz, beide
Schutzarten und die gerenderte Zahlung bzw. Niederlage in drei Sprachen
aus beiden Sichten. Zehn Dateien typgeprüft. D1 und D2 blieben hashgleich.

### Abnahme LION-24

Bei 498 bestimmen beide geordneten Eingaben die Ablage. Von Zähler 42
aus fällt jeweils 600 statt wahlweise 595. Die vier Läufe vergleichen
Zufallsprotokoll, verlorene Karten, Pakete, Sieger und Replay. Schutz
durch Time to Collect lässt nur eine Quelle abgehen. D1 und D2 enden
bei `64feb58c` und `fea932c6`. D2 meldet 3/3 ohne gemeinsamen Typ.
Bei 525 kann der Runner nur mit eigenem Guthaben bezahlen.

Die unabhängige Review beanstandete eine ungebundene Erlöshöhe und die
Überschreibung eines gleichzeitigen Gewinns. Beide Korrekturen sind
nachgeprüft. 402 mit 290 belegt getrennt zehn Credits Ersatz und drei
Verkaufserlös. Die erweiterte Auswahl fand zudem zwei Testfälle mit einem
unpassenden Verkaufs-Dummy aus 23. Sie prüfen jetzt die vollständige
Übergabe, die nativen Tests Bewegung und Kontostand.

Bestanden sind 16 Verkaufsfälle, der Detektei-Fall, 22 KI-Bindungsfälle,
vier neue Verkaufsproben, Wiederöffnung D2, sieben Chronikfälle und
Typprüfung von 26 Dateien. Neun Messreihen und alle vier Detektei-Läufe
stimmen mit dem Replay überein. LION-25 prüft auch entfernte Restaufträge.

### Abnahme LION-25

Vor dem Patch scheiterten die vier neuen SQLite-Gegenproben. Die
Versionsprüfung allein ließ beschädigte Daten durch. Die Referenz ist
das unveränderte Journal, kein aus der Restliste berechnetes Soll.

| Kopie | Import und direkte Antwort | Aktueller SQLite-Stand | Undo-Stand |
| --- | --- | --- | --- |
| D1/D2, Index oder Liste verändert | Private Fortschrittsbindung vor Wirkung | Laden, Reconnect und Aktionsladen lehnen D2 ab | Vollständiges Laden lehnt D2 ab |
| T mit fremdem Zugende, M7 mit fremder Phase | LION-26 | Alle drei lehnen ab | Vollständiges Laden lehnt ab |
| P mit erhöhtem Betrag | LION-27 | Alle drei lehnen ab | Vollständiges Laden lehnt ab |

Nur vollständiges Laden liest die Undo-Stände. Reconnect und Aktionsladen
bleiben bei ausschließlich dort beschädigten Daten möglich. Die
[Prüfgrenze](../maintenance/action-persistence-contract.md#unterbrochene-aktionen)
erfasst keine gemeinsame Manipulation von Journal und Zustand.
Die Antwort vergleicht nur das aktuelle private Abgangsprotokoll, ohne
den ganzen Zustand neu zu hashen. Auch ohne Verkauf bleibt 498 gebunden.

Sechs direkte Fälle und fünf SQLite-Fälle bestanden einschließlich
Wiederöffnung und Replay. Acht Dateien typgeprüft, neun Messreihen und
vier 498-Varianten bestätigt. Nach unabhängiger Review auch fehlende
PDCA-Phase, Sichtschutz der Referenz und die getrennt verschobene
Snapshot-Versionsspalte geprüft. Nachprüfung ohne offenen Befund.

### Abnahme LION-26

T v6 wies vor der Korrektur nach Ziehen und Zahlung in den Korp-Zug.
Ein Tag-Aufrufer schließt nun die zusätzliche Zugrückkehr aus. M7 v9
konnte mit falscher Phase aus einem laufenden Run zurückkehren. Die
Agenda-PDCA behält Phase und Timingpunkt des Aufrufers. Beide Eingriffe
scheitern bei Import und erster Antwort vor der Wirkung. Der v6-Marker
behält seine eigene Bindung. Die ältere Fensterkennung allein bleibt bei
M7 wirkungsgleich, M99 ein künstlicher Stressfall.

21 ausgewählte Root-Fälle, reguläres Zugende mit zwei verzögerten
Treffern, Typprüfung und neun Messreihen mit vier 498-Varianten bestanden.
Nach unabhängiger Review zwei direkte tödliche Agenda-PDCA-Fälle ergänzt
und zusammen mit Teil- und Vollersatz geprüft. Auch nach Ripcord-Pass
endet die Partie ohne offene Rückkehr. Einsatz, zweite Apotheke und
bezahlte Dreierziehung bleiben intakt. Nachprüfung ohne offenen Befund.

### Abnahme LION-27

Der Run-Abschluss erteilt den Auftrag je berechtigter Quelle im
angegriffenen Fort. An der offenen Verteilung bleibt die Run-ID erhalten.
Die private Referenz belegt diese Verteilung und die noch ausstehenden
Erträge. Eine falsche Quelle, 5 statt 2, ein fremder Run oder eine
gelöschte Restliste scheitern in v12 bei Import und erster Antwort.
Beide Reihenfolgen enden mit drei zusätzlichen Poolcredits und zwei
auf 541. Die Apotheke kehrt einmal in v14 zurück. Öffnung und Abschluss
verweisen auf verschiedene Verteilungen.

Die unabhängige Review fand eine mögliche Kollision der aktuellen mit
der nachfolgenden Wahlkennung. ID und Version gehören nun zur Bindung.
Die Messung zeigte außerdem einen Replay-Fehler ab einer Unterbrechung.
Das Replay behält dafür den letzten Journaleintrag des Eingangszustands.
D1, D2 und P prüfen auch diesen Einstieg.

Neun ausgewählte Root-Fälle einschließlich Wartung mit Trace und SQLite,
vier Replay-Proben, zehn typgeprüfte Dateien sowie die Messreihen bestanden.
Die drei LION-27-Fälle wurden mit der zusätzlichen ID-Mutation erneut
geprüft. Nachprüfung ohne offenen Befund.

### Ergänzende Regelentscheidung bei der Gesamtabnahme

Die unabhängige Review hat einen zusätzlichen Mischfall belegt.
Wenn 380 und 1064 gemeinsam abgehen, sind Zahlung und Schaden zwei
unterschiedliche eigene Folgen des Runners. Nach Errata 170–176 und
204–208 entscheidet er über die Reihenfolge nach dem gemeinsamen
Abgang. Das gilt auch bei Ablage durch die Korp. Die Gutschrift der
verkauften Karten bleibt gesperrt. Die Errata 2058–2060 zu Chiba
schließen den unabhängigen Ersatzgewinn aus 290 nicht aus.
Daher ist die Entscheidung zwischen Zahlung und Schaden gesondert
anzubieten. Bei identischen Mateo-Kopien bleibt die bisherige
Gleichwertigkeitsentscheidung maßgeblich.

### Nachweismatrix zur Gesamtabnahme

Die Ausgangswerte stammen aus [LION-22](project-lion-3.md#abschlussbericht-lion-22).
Die folgenden Nachweise beziehen sich auf den Korrekturstand im Worktree.

| Ausgangsfall und Ursache | Soll und Ergebnis | Commit und gezielte Prüfung | Grenze |
| --- | --- | --- | --- |
| 312 umging die Abgangspflicht von 380 | Bei 7 gewinnt die Korp, bei 10 bleiben 3 | `dd39b6da8c` [Verkauf](../../../tests/project-lion/loan-sale.test.ts) | Nach Schutz zählen nur getrashte Ziele |
| 498 übertrug die Zielreihenfolge auf die Zufallsquellen | Beide Ablagen ergeben ab Zähler 42 denselben ersten Verlust 600 und dieselben Folgeziehungen | `9c52054824` [Messung](../../../tests/project-lion/measure-depth.ts), [Spielervergleich](../../../tests/project-lion/correction-acceptance.test.ts) | Gleichwertigkeit nur für ausdrücklich deklarierte Kopien |
| 312 finanzierte 525 vor dem letzten Mateo-Paket | Mit 0 nur Tag, mit 1 auch Zahlung. Bei Niederlage kein Erlös | `9c52054824` [Steuer und Ersatz](../../../tests/project-lion/departure-order.test.ts) | Lokale Auslegung der allgemeinen Timingregeln |
| D2 meldete nur das letzte Paket | Letzte Antwort 3 Schaden und 3 Karten ohne gemeinsamen Typ, jedes Paket einmal sichtbar | `9c52054824` [Chronik](../../../apps/web/features/chronicle/chrysalid-mateo.test.tsx) | Aktionssumme, getrennte Erlösquelle |
| D1/D2 konnten abgewickelte Pakete wiederholen oder auslassen | Import und Antwort prüfen die erteilte Reihenfolge samt Fortschritt | `05b32e817e` [Index und Quellen](../../../tests/project-lion/departure-order.test.ts) | Unverändertes privates Journal vorausgesetzt |
| SQLite akzeptierte beschädigte Unterbrechungen | D, T, M und P werden bei Laden, Reconnect und Aktionsladen erkannt. Undo-Stand beim vollständigen Laden | `05b32e817e` [Ladewege](../../../tests/project-lion/stack-persistence.test.ts) | Einzeländerungen in isolierten Partien |
| T v6 ließ einen zusätzlichen Zugabschluss zu | Erste und zweite Apotheke weisen den fremden Zugwechsel vor der Ziehung ab | `0f53762703` [Tag-Reaktion](../../../tests/project-lion/tag-priority.test.ts) | Reguläres Zugende separat bestätigt |
| M7 v9 ließ den Run über eine falsche Phase fortsetzen | Ablehnung vor Ersatz und Kartenverlust, Teil- und Vollersatz sowie tödlicher Treffer intakt | `0f53762703` [PDCA](../../../tests/project-lion/marker-pdca.test.ts) | M99 nur Stressfall |
| P v12 akzeptierte fremde Quellen, erhöhte Beträge und fehlende Erträge | Beide Reihenfolgen ergeben +3 im Pool und +2 auf 541. Einmalige Rückkehr in v14 | `9795d4cf07` [Umleitungen](../../../tests/project-lion/paid-returns.test.ts) | Die Berechtigung gilt zum Run-Ende |
| Replay ab einem Halt behielt das Erstellungsereignis | Wiederaufnahme ab D1, D2 und P nutzt das Ereignis des Halts | `9795d4cf07` [Wiederaufnahme](../../../tests/project-lion/paid-returns.test.ts) | Eingangsstand mit Journalanker |
| Im Joan-Schutzfenster war die Rate eines kopierten Verkaufs veränderbar | Satz aus CardSpec, Ereignis und Ziele vor der Antwort gebunden | LION-28 im vorliegenden Commit, [Joan](../../../tests/project-lion/loan-sale.test.ts) und [SQLite](../../../tests/project-lion/stack-persistence.test.ts) | Kontrollierte Beschädigung, kein regulärer Spielzug |
| 380 und 1064 lösten bei 312 und 498 immer zuerst die Zahlung aus | Bei sieben Credits verliert der Runner mit Zahlung zuerst. Mit Mateo und Ersatz durch 290 bleiben 13 bzw. 7 | LION-28 im vorliegenden Commit, [Reihenfolge und Replay](../../../tests/project-lion/mixed-departure.test.ts), [Chronik](../../../apps/web/features/chronicle/chronicle-leave-play-payment.test.tsx) und [SQLite](../../../tests/project-lion/stack-persistence.test.ts) | [Lokale Regelentscheidung](#ergänzende-regelentscheidung-bei-der-gesamtabnahme) für zwei verschiedene Folgen |

Die [Messung](../../../tests/project-lion/measure-depth.ts) bestätigt die
folgenden Endhashes jeweils gegen das zugehörige Replay. Alle Angaben
verwenden `fnv1a`.

| T | T340 | M7 | M99 | P | D1 | D2 | M-end | T-paid |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4b2cd68e | c573d8c9 | 538d03d4 | 5b86656d | 7cd5ccf1 | 64feb58c | fea932c6 | b6fd880e | b3793873 |

Bei 498 enden Ziehen und Verzicht mit `fba82292` und `ee00bf81`,
bei umgekehrter Ablage mit `da93a6e0` und `3e98d3fb`. Der Heap bildet
die jeweilige Eingabe ab. Die Zufallsprotokolle und verlorenen Handkarten
stimmen je Runnerantwort überein.

### Abnahme LION-28

**LION-23 bis LION-28 sind unabhängig abgenommen.** Jedes Paket hatte
einen eigenen Reviewer. Die abschließende Review bestätigte die
Ausgangsfälle und fand zusätzlich den veränderbaren Verkaufssatz im
Joan-Fenster und die fehlende Wahl zwischen Kredit und Mateo. Beide
Befunde sind behoben. Die Nachprüfung bestätigte 14 direkte Varianten
des Mischfalls einschließlich Verzicht und Ersatz mit identischem Replay.
Die letzte Ersatzwahl bei 498 löst die SQLite-Prüfung auch bei
vollständig entfernter Zahlungsliste aus. Die Gegenprobe für 312 und
498 weist den Eingriff bei Laden, Reconnect und Aktionsladen ab.

Im abschließenden Lauf bestanden 31 gezielte Fälle in sechs Root-Dateien
und 15 Chronikfälle in drei Web-Dateien. Die Nachweise umfassen die
nummerierte menschliche Eingabe, KI und Testspieler, ungültige Antworten,
Sichtschutz, Undo, unterbrochene Aktionen und die gerenderte Chronik
in DE, EN und FR aus beiden Sichten. Die neue Pflichtwahl wird auch
über `chooseAiAction` bei sieben und zehn Credits geprüft. Die KI
benutzt dafür nur die angebotenen Folgen und den sichtbaren Pool.
Die neun Messreihen und vier Varianten von 498 stimmen mit ihren
Replays überein. Die gezielte TypeScript-Prüfung der 53 geänderten
Dateien ergab keine Diagnose. Die Einzelprüfungen der Pakete gelten
für unveränderte Pfade weiter.

Die ältere Fensterkennung allein blieb wie in LION-22 ohne Auswirkung.
Für die Prüfung beschädigter Kopien wird ein intaktes Journal
vorausgesetzt. Die Regeln zu gemischten Abgängen sind oben als lokale
Auslegung dokumentiert. Am Spielervertrag und an der allgemeinen
Stapeltiefe war keine Änderung erforderlich. Die unabhängige Abnahme
gilt für `9c65c93ea7` auf Basis von `0899dcc1f1`.

## Lokale Übernahme

Der Merge `8f360c422e` übernahm die sechs Korrekturcommits bis
`9c65c93ea7` auf den lokalen `main` mit Stand `8132076c60`.
Beide Branches änderten `packages/shared/src/events.ts` und den
[Vertrag für öffentliche Ereignisse](public-event-payload-architecture.md).
Der Vergleich mit der gemeinsamen Basis bestätigte, dass beide Änderungen
je Datei vollständig erhalten sind. Die privaten Fortschrittsfelder
bleiben auf das Engine-Journal beschränkt.

Auf dem zusammengeführten Stand bestanden sieben gezielte Fälle zu
Spielerangeboten, Reihenfolgen, Run-Erträgen und Wiederaufnahme aus
SQLite sowie 18 Chronikfälle zu Kredit, Mateo, Umleitungen von Erträgen
und ICE-Umleitungen. Die Typprüfung der acht beteiligten Dateien von
den Ereignistypen bis zum Chronikpanel ergab keine Diagnose.

## Nacharbeiten aus der Programmprüfung vom 27.12.2026

Die Nachprüfung auf `51e5d93614` hat über die bisherigen Abnahmefälle
hinaus ein Informationsleck bei legalen Aktionen und zwei Fehler bei
beschädigten Kopien nachgewiesen. Die Nacharbeiten beginnen auf
`a84b4b5358` mit der Korp-Vorschau. Es folgen die Prävention schlechter
Publicity, die Rückkehr nach Erstschaden, die Tiefenmessung samt
Replay-Abgrenzung und die unabhängige Schlussprüfung. Die Regelfrage zu
Faked Hit bleibt beim [First-Blood-Beispiel](../deck-library/projekt-first-blood.md).

### LION-29 – Vorschau und verdeckte Reaktionen

Die [Zwillinge](../../../packages/engine/src/test-fixtures/corp-forecast-twins.ts)
installieren aus derselben Eröffnung verdeckt 190 oder 198. Die Korp
erhielt bei gleicher Sicht unterschiedliche Auskünfte über 518, 514
und den Zugwechsel. Auch der Grund einer unvollständigen Prognose
konnte die Abwehr verraten.

Die Engine begrenzt die Prognose vor der möglichen privaten Reaktion.
Die reale Antwort bleibt beim Runner. Die unabhängige Review erweiterte
die Prüfung auf aktivierte Fähigkeiten, die Einkommensvariante von
727 und einen öffentlichen Tag-Marker beim nächsten Runner-Zugbeginn.
Die [Wissensgrenze](hidden-information-architecture.md#korp-vorschau-vor-einer-verdeckten-reaktion)
gilt auch für Maestro und das indirekt prognostizierte Zugende.
Neun Engine-Fälle, zwei KI-Fälle und die Typprüfung der vier Dateien
bestanden. Die Gegenprobe aus der Programmprüfung bestätigte sechs
identische Korp-Sichten und vier Replays. Nachprüfung freigegeben.

### LION-30 – Schlechte Publicity

Ein isoliert veränderter Restbetrag bei Frame-Up konnte nach Abwehr
den Sieger ändern. Eine falsche Quelle konnte trotz passendem Endhash
in der Chronik stehen. Der private [Fortschritt](../../../packages/engine/src/mechanics/runner-bad-publicity.ts)
bindet jede fällige Menge samt Rest und Quelle in der ursprünglichen
Reihenfolge. Import und erste Antwort erkennen Änderungen vor dem
Bezahlen. SQLite prüft auch bei fehlendem Auftrag über die offene Wahl.

Sieben gezielte Fälle bestanden. Die [Engine-Proben](../../../tests/project-lion/publicity-progress.test.ts)
vergleichen Verzicht, Rezzen, Verhinderung sowie zwei Punkte mit
dem Replay einschließlich öffentlicher Beträge und Quellen. Die
[SQLite-Proben](../../../tests/project-lion/stack-persistence.test.ts)
prüfen Neuladen, Wiederverbindung, Aktionsladen und Snapshots.
Sieben Dateien typgeprüft. Die unabhängige Review bestätigte sechs
Gegenproben vor und nach dem Rezzen. Der Fehler setzt einen beschädigten
Stand voraus. Die Reihenfolge bei Faked Hit bleibt unverändert.

### LION-31 – Zugfortsetzung beim Erstschaden

Beim bezahlten Stresstest, bei beiden Mateo-Verkäufen und nach den
beiden Umleitungen konnte ein fremder Zugabschluss die Antwort
übernehmen. Bei zwei verzögerten Treffern ließ sich der echte Auftrag
entfernen. Unter der Voraussetzung eines unveränderten Journals prüft
die [Schadensbindung](../../../packages/engine/src/game/damage/damage-execution-binding.ts)
das Rückkehrziel bereits beim Import und vor der ersten Antwort.

Die [Gegenproben](../../../tests/project-lion/turn-return.test.ts)
prüfen Ergänzung, Austausch und Entfernung. Bei Lucidrine bleibt der
Zugbeginn erhalten, bei zwei verzögerten Treffern endet der Zug genau
einmal, auch nach einer Ziehsteuer. Die unabhängige Prüfung bestätigte
die Ablehnung an der Apotheke und an der Steuer sowie den Endhash.
Acht ausgewählte Root-Fälle einschließlich SQLite und vier Engine-Fälle
bestanden. Die Typprüfung der fünf Dateien blieb ohne Diagnose.

### LION-32 – Messprogramm und Replay

Die Chiba-Kontrolle in [measure-depth.ts](../../../tests/project-lion/measure-depth.ts)
brach nach sieben Reihen ab. Nach dem Verzicht auf Restaktionen kann
der Runner die Karte am Zugende abgeben. Der Verkauf beginnt weiterhin
mit der ursprünglichen Wahl. Bei sieben Credits gewinnt die Korp in
beiden Fällen. Bei zehn Credits bleiben dem Runner drei nach Verkauf
und null bei freiwilliger Abgabe. Alle neun Messreihen und die vier
Detektei-Varianten bestätigen die Endhashes aus LION-28.

Der [Spielervertrag](player-contract.md#wiedergabe-und-nachspielansicht)
unterscheidet die gefilterten Ereignisse der laufenden Partie von der
öffentlichen Wiedergabe einer beendeten öffentlichen Partie. Diese
zeigt beide Hände ohne Eingaberecht. Der gezielte REST-Test zur
Nachspielansicht bestand. Die lokale Betreibersicht bleibt gesondert
berechtigt. Die unabhängige Review hat beide Nacharbeiten freigegeben.

### LION-33 – Gesamtabnahme der Nacharbeiten

| Gegenstand | Geprüfter Commit | Ergebnis |
| --- | --- | --- |
| A-01 · Wissen der Korp vor der Aktion | `03a755d654` | Gleiche vollständige Eingaben und Auskünfte in den geprüften Stellungen. Die echte Abwehr bleibt wählbar. |
| Publicity bei Frame-Up | `a7d3e171d6` | Der manipulierte Rest und die veränderte Quelle werden vor der Antwort abgewiesen. |
| B-01 · Erstschaden | `a3d01fa641` | Nur der gespeicherte Zugauftrag darf nach der Ziehung weiterlaufen. |
| B-02 und A-02 · Messung und Replay | `500aa0740e` | Alle Referenzwerte erreicht und Empfänger der Nachspielansicht abgegrenzt. |

Die unabhängige Gesamtabnahme auf `500aa0740e` gegen `a84b4b5358`
bestätigte 24 Vergleiche der vollständigen Korp-KI-Eingaben und sechs
Manipulationen der Publicity-Fortsetzung. Im geprüften Umfang blieb
kein offener Befund. Auf dem gemeinsamen Stand bestanden die acht
gezielten KI-Tests zur Spielerisolierung und 18 ausgewählte Fälle
aus fünf Root-Testdateien. Die Typprüfung der 14 geänderten
TypeScript-Dateien sowie Engine-Struktur, Zugriff auf Auswahlquellen
und Paketgrenzen waren fehlerfrei. Die Nachweise der Einzelpakete
gelten für die dort geprüften Pfade weiter. Kein Gesamtlauf.

Der [Spielervertrag](player-contract.md) und das [Stapelmodell](execution-stack.md)
bleiben bestehen. Die Ergebnisse sind fallbezogen. Die Prüfung
beschädigter Kopien setzt ein unverändertes Journal voraus. Die
Reihenfolge bei Faked Hit und der verstärkte Halt sind im
[separaten Regelvertrag](../card-rules/runner-bad-publicity.md) geklärt.
Die Abnahme gilt für
`codex/lion-abschluss`.

Der lokale `main` übernahm die fünf Commits von `a84b4b5358` bis
`d4526d4e2b` per Fast-Forward. Der Vergleich mit `500aa0740e` bestätigte,
dass Anwendung, Pakete und Tests dem unabhängig geprüften Stand
entsprechen. Nur die Dokumentation der Abnahme kam hinzu.

## Startprompt für einen neuen Chat

Historischer Auftrag für die bereits abgenommenen Pakete LION-23 bis LION-28.

```text
Starte die Korrekturen zu Project Lion 3 nach
docs/architecture/engine/project-lion-3-korrekturen.md.
Lies den vollständigen Plan und den Abschlussbericht LION-22.
Gleiche vor Beginn den bestehenden Worktree codex/project-lion-3 mit
dem lokalen main ab. Arbeite LION-23 bis LION-28 autonom in der geplanten
Reihenfolge. Beginne mit der fälligen Niederlage bei Kredit aus Chiba.
Prüfe jedes Paket gezielt, beauftrage jeweils einen unabhängigen frischen
Reviewer, behebe relevante Befunde und dokumentiere die Abnahme im Plan.
Trenne offene Regelfragen von belegten Fehlern und prüfe unabhängige
Teile weiter. Beende die Arbeit nach unabhängiger Gesamtabnahme oder bei
einem echten externen Blocker. Keine Integration nach main, kein Push,
keine Bereinigung.
```
