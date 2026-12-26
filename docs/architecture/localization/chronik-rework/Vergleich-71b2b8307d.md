# Chronik-Rework · Entscheidungsvorschlag und Gegenproben

26.12.2026 · [Unabhängiger Entwurf A](A-Blindentwurf-71b2b8307d.md) · [Konzeptkritik B](B-Konzeptkritik-71b2b8307d.md) · [Projektblatt](Projektblatt.md)

**Empfehlung.** Die gemeinsame Darstellung mit Quelle und Stichpunkten beibehalten. Vor der Übernahme von Pilot D den heutigen Vertrag für öffentliche Ereignisse berücksichtigen. Mit CHR-01 die tatsächlichen Wege einer Meldung erfassen. Bei CHR-02 auch die Zuordnung zum richtigen Zug absichern. Erst dann den Sammler für weitere Karten ausbauen.

**Der wichtigste Unterschied zwischen den Reviews** liegt im Einstieg. A beginnt bei der Frage, wie ein Spieler seinen Zug wiederfindet. B beginnt bei der Frage, welche gemeldeten Folgen zu derselben Handlung gehören. Beide Probleme treten bereits bei vorhandenen Karten auf. Das spricht dafür, sie gemeinsam an wenigen echten Abläufen zu prüfen.

| Entscheidung | Review A ohne Projektblatt | Review B zum Projektblatt | Meine Empfehlung |
|---|---|---|---|
| Struktur | Zug, Run, Handlung und Ergebnis | Quelle mit geordneten öffentlichen Folgen | Hierarchie für die Navigation behalten. Innerhalb der Handlung die beschlossenen Stichpunkte verwenden. |
| Umfang | Details an der Zeile öffnen, bisherige Stufen zunächst nutzen | Eine Darstellung nach vollständiger Abdeckung | Am beschlossenen Ziel festhalten. Öffentliche Ergebnisse immer zeigen. Karteninformationen dürfen ergänzend aufklappbar bleiben. |
| Zusammenfassen | Eindeutige Herkunft auch nach Ersetzung und Undo | Wiederholungen vor der ersten Zusammenfassung behandeln | Zuerst gültigen Verlauf und einzelne Lieferungen klären. Erst dann Handlungen und Ergebnisse bündeln. |
| Einstieg | Zugzuordnung zwischen Server und Web vereinheitlichen | Pilot gegen die aktuelle Schnittstelle prüfen | Bestand schon erfassen. Vor der Integration die Schnittstelle korrigieren und die Konfliktstellen gezielt prüfen. |

## So sollte ein vorhandener Fall lesbar werden

Ein Vorschlag für die **öffentliche** Darstellung nach der Auswahl von Pico. Der Testaufbau beginnt mit zwei Credits und endet mit einem.

**Ersatzteilkatalog**

- 1 Credit für die Suche bezahlt.
- Pico T-5 und F&E-Schnittstelle vorgezeigt und auf die Hand genommen.
- Stack gemischt.
- Pico T-5 kostenlos und ohne zusätzliche Aktion installiert.
- Die F&E-Schnittstelle bleibt auf der Hand.

Die abschließende Fassung nennt damit auch den Verbleib des zweiten Fundes. Welche Karte der Runner anschließend mit Pico privat untersucht, gehört nicht in diese öffentliche Liste. Die [Suche im Pilot](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/packages/engine/src/game/hidden-zone/search-choice-handlers.ts#L878) legt die Karten vor dem Mischen auf die Hand. Der letzte Punkt beschreibt den Verbleib der zweiten Karte nach der Installation. Der Text ist ein Darstellungsbeispiel, keine Änderung an den Sprachdateien.

## 1. Was vor der Übernahme von Pilot D geklärt sein muss

**Bestätigt.** Pilot `c567325660` ist kein Vorfahr des geprüften main. Von den seit dem gemeinsamen Ausgangspunkt `e874dea3a6` beidseitig veränderten 26 Dateien zeigen sieben in der inhaltlichen Drei-Wege-Prüfung einen Konflikt. Dasselbe Ergebnis ergab die Nachprüfung auf `8bcf8de266`.

| Bereich | Betroffene Dateien |
|---|---|
| Web | [Angel-Test](../../../../apps/web/app/rip-angel-gibson-chronicle.test.tsx), [Lokalisierung](../../../../apps/web/features/chronicle/model/localized-event.ts), [Chroniktypen](../../../../apps/web/features/chronicle/model/types.ts) |
| Engine | [Ereignisbau](../../../../packages/engine/src/game/events/build-event.ts), [Suchbeginn](../../../../packages/engine/src/game/hidden-zone/search-choice-activations.ts), [Suchauswahl](../../../../packages/engine/src/game/hidden-zone/search-choice-handlers.ts), [Installation nach dem Ziehen](../../../../packages/engine/src/game/install/runner-draw-install-state.ts) |

**Zusätzlich reproduziert.** Eine Datei ohne Textkonflikt kann trotzdem die Integration verhindern. Der [neue Sammler in D, Zeile 62](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/chronicle-sequences.ts#L62) liest zweimal `stateHashAfter`. Die gezielte TypeScript-Prüfung dieses Moduls mit den ohne Textkonflikt zusammengeführten öffentlichen Typen meldet zweimal `TS2339`. Das Feld existiert auf [PublicGameEvent](../../../../packages/shared/src/events.ts#L494) nicht mehr.

Der Hash bleibt im internen Journal und bei der Replayprüfung. Für die Spieleransicht zuerst den gültigen Verlauf bestimmen. Innerhalb dieses Verlaufs die [öffentliche Ereignisidentität](../../../../packages/shared/src/match-chronicle.ts#L7) verwenden. Eine mehrfach gelieferte identische Meldung und eine nach Undo ersetzte Meldung sind verschiedene Fälle. Ein älterer gültiger Beginn darf mit einem neuen Ende verbunden werden.

**Prüfgrenze.** Die Dateien wurden mit `git merge-file --object-id -p` verglichen. Für die Typprüfung wurden die zusammengeführten Inhalte von `events.ts` und `index.ts` sowie die beiden neuen Sequenzmodule ausschließlich im Arbeitsspeicher verwendet. Kein Branchwechsel, keine Integration, kein kompletter Web-Typecheck. Die bisherige Abnahme des eigenständigen D-Standes wird dadurch nicht widerlegt.

## 2. Live und Replay ordnen dieselben Runs verschieden zu

**Nativ reproduziert auf main.** [Aubrey](../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture.ts#L42) mit zwei Credits und null regulären Klicks aktivieren. Zweimal einen Run auf das leere Archiv starten und abschließen. Die Zahlung nutzt `end_turn`, obwohl die beiden Runs noch zum Runner-Zug gehören.

| Ereignis | Serverkontext | Webberechnung aus den Replayereignissen |
|---|---|---|
| 5 · Zahlung für beide Runs | Runner, Zug 2 | Runner, Zug 2 |
| 6 · Erster Run | **Korp, Zug 3** | Runner, Zug 2 |
| 7 · Zweiter Run | **Korp, Zug 3** | Runner, Zug 2 |

Die Auswirkung lässt sich im [Panel](../../../../apps/web/features/chronicle/ChroniclePanel.tsx#L491) sehen. Offen erscheinen beide Runs in beiden Darstellungen. Bei zugeklapptem Runner-Zug 2 bleiben mit den Live-Angaben **beide Run-Gruppen** stehen. Mit den Replayereignissen verschwinden **beide** wie erwartet. Das Ergebnis war für Korp und Runner in DE, EN und FR gleich.

Für die Gegenprobe wurden die Engine-Ereignisse mit den [Serverfunktionen](../../../../apps/server/src/event-projection.ts#L19) projiziert, pro Seite gefiltert und mit [visibleEventTail](../../../../apps/server/src/multiplayer-payload.ts#L96) angereichert. Gespeicherter und neu berechneter Kontext stimmten überein. Auch ein Ausschnitt unmittelbar nach der Zahlung übernahm aus dem gespeicherten Vorlauf dieselbe falsche Zuordnung. Der Endzustand war gültig, das Replay ergab denselben internen Hash `fnv1a:06cdf58b`. Beide geprüften main-Fassungen zeigten denselben Befund.

**Folge für CHR-02.** Neben der Sprache die fachliche Zuggrenze prüfen. Zahlung, wirklicher Abschluss, Abwurf am Zugende und erste Wirkung des nächsten Zuges sind unterschiedliche Vorgänge. Ein gemeinsamer Berechnungsweg für Server und Web ist der kleinste Einstieg. Die öffentliche [Zugnummer nach der Aktion](../../../../packages/engine/src/game/events/build-event.ts#L439) allein ordnet die Folgen eines Übergangs nicht zuverlässig zu.

## 3. Sprache und Wiederholungen beeinflussen den Inhalt

### Französische Zugschalter

**Kontrollierte Eingabe auf main.** In einem Runner-Zug mit Nummer 2 einen Credit nehmen, HQ angreifen, abbrechen und wieder einen Credit nehmen. Die Ereignisse tragen dieselbe Zugseite und Zugnummer. Ohne die beiden Run-Ereignisse gibt es in allen Sprachen einen Zugschalter.

| Sprache | Zugschalter mit Run | Run-Schalter |
|---|---:|---:|
| DE | 1 | 1 |
| EN | 1 | 1 |
| FR | **2** | 1 |

Das Ergebnis gilt für beide Sichten. Der französische Titel „Tourner 2 - Runner“ wird zweimal ausgegeben. Der [Vergleich der Beschriftungen](../../../../apps/web/features/chronicle/ChroniclePanel.tsx#L621) erkennt nur deutsche und englische Zugmuster. Eine französische Wortkorrektur allein ließe diese Abhängigkeit bestehen. CHR-02 sollte Gruppen und ihren Zustand über strukturierte Angaben steuern. Die eigentliche Wortwahl bleibt bei CHR-13.

### Wiederholtes Ausspielen oder wiederholte Zielwahl

**Native Ereignisse, künstlich wiederholte Lieferung.** Die [Karte 298](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/chronicle-forced-rez.test.tsx#L34) ausspielen und das erste ICE vor F&E wählen. Bis zur Korp-Entscheidung wurden ausschließlich legale Aktionen ausgeführt. Dann jeweils eine identische Kopie des ersten oder zweiten öffentlichen Ereignisses nur der Darstellung übergeben. Die Engine führte die Aktion kein zweites Mal aus.

| Eingang im Panel | main | Pilot D |
|---|---|---|
| Ausspielen, Ziel | 1 Zeile, 1 Aktionsmarke, Ziel vorhanden | 1 Zeile, 1 Aktionsmarke, Ziel vorhanden |
| Ausspielen zweimal, Ziel | 2 Zeilen, 2 Aktionsmarken, Ziel vorhanden | **1 Zeile, 1 Aktionsmarke, Ziel fehlt** |
| Ausspielen, Ziel zweimal | 2 Zeilen, 1 Aktionsmarke | **2 Zeilen**, 1 Aktionsmarke |

Die Ergebnisse waren je Fassung auf beiden Seiten in DE, EN und FR gleich. Bei der Wiederholung bleibt in D nur eine allgemeine Serverwahl übrig. Die [Vorverarbeitung](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/ChroniclePanel.tsx#L376) hat Ausspielen und Ziel schon verbunden, bevor [die zweite Lieferung derselben Nummer entfällt](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/ChroniclePanel.tsx#L680). Die unverdoppelten nativen Abläufe bestanden Zustands- und Replayprüfung jeweils innerhalb ihres Standes. Die Endhashes waren `fnv1a:8025d934` auf main und `fnv1a:65e95ef2` auf D.

**Einordnung.** Die Wiederholung prüft eine ausdrückliche Anforderung des Projektblatts. Eine entsprechende Doppellieferung im normalen Serverbetrieb wurde nicht beobachtet. Erst die Identität und mögliche Widersprüche klären, anschließend zusammenfassen. Dazu einen Gegenfall mit zwei tatsächlich getrennten, gleichlautenden Aktionen aufnehmen.

## 4. Echte Anschlussentscheidung und kontrollierter Zahlungsfall

**Ersatzteilkatalog und Pico auf D.** Den [Zwei-Fund-Fall](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/tests/maintenance-window/spare-parts-catalogue/engine.test.ts#L250) mit `fixture(2)`, Karte 1236 im Stack, Auswahl `card_pico` und `card_found` sowie Installation von Pico ausführen. Die Engine bestätigt die Installation, die zweite Karte in der Hand und die offene private Pico-Auswahl. Nur der Runner sieht die anstehende Auswahl. Zustand gültig, Replay mit gleichem Endhash `fnv1a:8e0ee5c2`.

Die abschließende öffentliche Meldung enthält beide vorgezeigten Karten und die Installation. Der zusammengefasste Titel lässt den Verbleib der F&E-Schnittstelle offen. Für beide Sichten, DE/EN/FR und die Modi `simple` und `full` entstand jeweils ein Titel. Seine Formulierungen bestätigen den im Projektblatt bekannten C5-Fall. Als Abnahme für CHR-05 vorziehen. Der reale Übergang ist wertvoll, weil eine öffentliche Suche endet und zugleich eine private Folge beginnt.

Bei einer getrennten Ein-Fund-Probe mit fünf Credits enthielt der Titel für die angebotene Installation in keiner der drei Sprachen den [bisher erwarteten Satz](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/app/spare-parts-catalogue.test.tsx#L274). Die neue Formulierung nannte die Installationsmöglichkeit. Das ist eine überholte Wortlauterwartung. Geprüft wurde die einzelne Bedingung, nicht die gesamte Testdatei.

**Zusätzlicher Publicity-Tausch auf D.** In einer Kopie der [fertigen Suchfolge](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/app/chronicle-dot005-review-extra.test.tsx#L90) am Zwischenschritt einen [Tausch](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/app/chronicle-dot005-review-extra.test.tsx#L194) von zwei Publicity gegen sechs Credits ergänzen. Im deutschen ausführlichen Titel der Runner-Sicht nennt die Meldung den Gewinn einmal. Mit zusätzlichem Poolbeleg von 4 auf 10 Credits nennt sie dieselben sechs Credits ein zweites Mal. Der [Saldovergleich](https://github.com/LevelX2/NETGRID/blob/c5673256603a0b2fff241b18b2daed91aeacec91/apps/web/features/chronicle/model/event-supplements.ts#L1692) zieht diesen ausdrücklich gemeldeten Gewinn nicht ab.

Dieser Fall kombiniert kontrolliert öffentliche Felder. Er belegt weder eine solche Partiekombination noch eine doppelte Auszahlung der Engine. Für CHR-04 sollten die zwei Belege desselben Gewinns und zwei unabhängige Gewinne in gleicher Höhe unterschiedliche Ergebnisse liefern.

## Was ich am Plan präzisieren würde

1. **Pilot separat abgleichen.** Aktuelle öffentliche Identitäten und Sichtgrenzen erhalten. Die sieben Konfliktdateien und den zusätzlichen Typfehler gezielt behandeln. Produktumfang und CI-Änderung getrennt entscheiden.
2. **CHR-01/02 mit Aubrey beginnen.** Pro Fall festhalten, was Engine, Server, Wiedereinstieg, Replay und Panel jeweils zeigen. Auch Vorverarbeitung, Gruppenschalter und Leseposition erfassen. Die Bestandsaufnahme kann vor einer Integration beginnen, wenn die beiden Stände getrennt bleiben.
3. **CHR-03/04 gemeinsam an Gegenfällen prüfen.** Welche Lieferung ist gültig? Zu welchem Ablauf gehört die Folge? Welche Belege beschreiben dieselbe Zahlung? Die vorhandenen [unterbrochenen Creditgewinne](../engine-presentation-boundaries.md#L611) bieten sich für gleichzeitigen Abschluss und Neubeginn an. Sichtbare und private Folgen getrennt prüfen.
4. **CHR-05 mit beiden Pilotfamilien und Pico abnehmen.** Je öffentlichem Ergebnis genau einen vorgesehenen Platz benennen. Die Darstellung muss auch ohne alte Detailmodi den Verbleib beider Funde erklären. Die spätere Suche bleibt ein eigenes Arbeitspaket.
5. **CHR-14 erst nach vollständiger Abdeckung.** Das beschlossene Ziel einer Darstellung bleibt sinnvoll. Kartenlinks, Tastaturbedienung und Leseposition bei schmaler Breite und nach Ersetzen offener Einträge im Browser prüfen.

## Nachweisgrenzen

Beide Reviews liefen in getrennten Kontexten. Das Projektblatt war bei der Gegenlesung in allen 96 Blöcken unverändert. Geprüft wurden main `71b2b8307d4671cd2eba5ed682c177437dc9bf73` und Pilot `c5673256603a0b2fff241b18b2daed91aeacec91`. Währenddessen erreichte main `8bcf8de26685ea11ba5dbf15596b3f872c072b40`. Aubrey, die wiederholte Zielwahl und die Konfliktliste wurden dort gegengeprüft.

Für die Gegenproben liefen lokale Node-Prozesse mit den vorhandenen Projektabhängigkeiten. Die abweichenden TypeScript-Quellen und Sprachdaten von D wurden direkt aus den lokalen Git-Objekten im Arbeitsspeicher geladen. Die Darstellung wurde mit React als statisches HTML ausgewertet, CSS war ausgeblendet. Es gab keinen vollständigen Build des Pilotbranches und keinen Test über eine laufende WebSocket-Verbindung. Leseposition, Tastatur, schmale Breite und Laufzeit bleiben offen. Die Aussagen zur Pilotabnahme im Projektblatt stammen aus dem dort dokumentierten früheren Prüfstand.

Projektblatt, Umsetzung, Branches und Auftragsliste blieben durch dieses Review unverändert.
