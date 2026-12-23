# Deckzweck und strategische Verlässlichkeit

Arbeitsmethode, nicht Produktregel und keine Rangliste. Stand: 23.12.2026,
Quellbasis `d825dbc6e1e888e3162a9d901cc6430244a5fb78`.
Die Spielregeln führt der gemeinsame Validator; die Kartenwirkung führt der
aktuelle CardSpec. Diese Dokumentation ergänzt [Kuration](README.md),
[Formatregeln](format-validation.md) und [Deckleistung](deck-performance.md).

## 1. Hauptklasse, Nebenzweck und Erfolg

| Klasse / Schlüssel                | Nachweis des beabsichtigten Zwecks                                                                                 | Erfolgsbeobachtung                                                                                                                         | Beispiele und Grenzen                                                                                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Turnierdeck (`tournament`)        | Explizite Turnierabsicht oder konkret belegter Einsatz genau dieser Variante; Siegroute allein genügt nicht.       | Vergleichbare Gegnerfelder, ausreichend viele Spiele, getrennte Steuerungen, Streuung und Sieggründe.                                      | ASD/Corp War und Bozomatic haben historische Wettkampfbezüge. Das beweist keine heutige Konkurrenzfähigkeit, erst recht nicht unter anderem Format oder anderer KI.                                                                            |
| Allrounddeck (`allround`)         | Zusammenhängender Spielplan mit Wirtschaft, mehreren Angriffen/Verteidigungen und alternativen Wegen.              | Gegen verschiedene Gegner handlungsfähig; funktionale Eröffnung, Anpassung und tatsächlich genutzte Ausweichpläne.                         | Corp mit finanzierbarem HQ/R&D- und Remote-Schutz; Runner mit mehreren Breakerfamilien und Schutz. Eine Spezialliste mit vielen Kartentypen ist nicht allein deshalb allround.                                                                 |
| Einsteigerdeck (`beginner`)       | Expliziter Lernzweck oder gut nachvollziehbare Grundmechaniken, niedrige Sequenzabhängigkeit und tolerante Kosten. | Anfänger erkennen sinnvolle nächste Aktionen; typische Fehler zerstören den Plan nicht, Kernregeln werden sichtbar.                        | Einfacher Remote-Scoring- oder Breaker-Run-Plan. Nicht jede einfache oder schwache Liste ist ein Einsteigerdeck. Lernwert durch Beobachtung realer Lernender prüfen.                                                                           |
| Fundeck (`fun`)                   | Spielidee/ungewöhnliche Interaktion steht vor einem konstanten Sieg.                                               | Die gewünschte Interaktion tritt auf; beide Seiten erhalten interessante Entscheidungen; optionale freiwillige Rückmeldung.                | Remote-Umleitung oder seltene Engine als Erlebnis. Eine starke ungewöhnliche Liste kann stattdessen Turnierdeck sein. Spaß ist subjektiv und keine rechnerische Kennzahl.                                                                      |
| Experimentaldeck (`experimental`) | Konkrete offene Frage mit Vergleichsbedingung, beobachtbarem Ergebnis und vorab benannter Falsifikation.           | Hypothese mit definierten Gelegenheiten und Gegenfällen prüfen; auch Widerlegung wertvoll.                                                 | Aufbau-Kombo gegen Rush, alternative Economy ohne klassische Geldkarten. Kein Kartentestdeck, wenn die Wechselwirkung/Strategie und nicht einzelne Fähigkeit im Fokus steht.                                                                   |
| Kartentestdeck (`card_test`)      | Benannte Karten, Varianten oder Mechaniken werden absichtlich mit passenden Voraussetzungen in Szene gesetzt.      | Zahl und Anteil aussagekräftiger Einsatzgelegenheiten, erfolgreiche sowie abgelehnte Regelpfade, Replaykorrektheit, brauchbare Gegenfälle. | Eine seltene Karte wiederholt ziehbar machen; technische Fehler sind nicht einfach Niederlagen. Die Quote gewonnener Spiele ist für den reinen Kartentest sekundär. Ein hoher Sieg ist ebenfalls kein Beleg, dass die Testkarte benutzt wurde. |

**Mischform:** zuerst dokumentierten Auftrag/Quellenabsicht verwenden, dann
Kartenliste und Anleitung gegeneinander prüfen. Die Hauptklasse ist der Zweck,
an dem eine reale Zielverfehlung gemessen wird; genau ein Nebenzweck ist
optional. Fehlt ein hinreichender gemeinsamer Beleg, bleibt Hauptklasse null:
**Zweck offen** ist ein Prüfstatus, keine siebte Klasse. Ein begründeter
Kandidat und eine Alternative sind separat darstellbar, gehen aber nicht
in Klassenanzahlen ein. Direkt belegt, begründet vorgeschlagen und offen
werden getrennt; keine Zielquote und keine Auffangklasse. Historischer Ursprung,
strategische Ausrichtung und heutige Eignung bleiben eigene Felder.
Historische Turnierplatzierung belegt nur den konkreten damaligen Wettbewerb
und die dokumentierte Fassung. Der Mark-2-Beleg gilt ausschließlich für Mark 2;
eine in NETGRID ergänzte Panzer-Division-Liste ist nicht automatisch das
historische Wettbewerbsdeck. Heutige Eignung und gemessene Stärke bleiben
unabhängig vom damaligen Zweck. Übernommene lokale Quellenbefunde ausdrücklich
als lokale Gegenprüfung kennzeichnen.

Grenzfall: fünf Prometheus in 45 Karten. Als Testdeck kann die Redundanz
erwünscht sein, weil sie das Erscheinen der Karte und mehrere Einsätze
beobachtbar macht. Als Turnierdeck muss dieselbe Redundanz einen abgesicherten
Siegweg liefern; blockierte oder unfinanzierbare zweite Exemplare sind ein
Kostenrisiko. Als Fundeck entscheidet, ob die beabsichtigte Interaktion trotzdem
stattfindet und Freude macht. Dieselbe Liste, andere Erfolgskriterien. Keine
Kopienänderung ohne separaten Auftrag.

## 2. Strategie separat (mehrfach möglich)

Korp: Fast Advance/Tempo-Wertung; Remote-Scoring; Zentralverteidigung/Tax;
ICE-Schichten/teure Runs; Fallen/Bluff; Tag/Trace/Schadensabschluss;
Hand-/R&D-Kontrolle; Run-Umleitung; alternative Siegroute. Runner: frühe
Zentralruns/Druck; HQ- oder R&D-Mehrfachzugriff; billige Runs/Dauerwirtschaft;
Remote-Angriff; ICE-Zerstörung/Derez; Virus; Such-/Rig-Aufbau; Combo/No-Run;
Schutz/Tag-/Trace-Vermeidung; Deckout/alternative Punkte. Die guide strategy IDs
bleiben als maschinenlesbarer Beleg erhalten. Mehrere Rollen je Karte werden
nicht zu disjunkten Prozenten gezwungen. Strategie ist kein Qualitätsurteil.

## 3. Weitere unabhängige Merkmale

- Schwierigkeit (`easy|medium|hard|unknown`): Sequenzabhängigkeit,
  Entscheidungen, Strafwirkung von Fehlern. Vorläufig aus Anleitung; bestätigt
  erst durch beobachtete Menschen. Leicht heißt nicht schwach.
- Tempo (`fast|medium|slow|unknown`): erwartetes frühes Druck-/Wertungsfenster
  relativ zum eigenen Plan. Nur beobachtete Züge sind gemessen; langsame
  Vorbereitung kann zum Ziel passen. Frühe nominale Handchance ist kein Zug.
- Zuverlässigkeit (`high|medium|low|unknown`): falls geschätzt, Verfügbarkeit
  plus Alternativen und Finanzierung/Timing markieren. Keine behauptete
  Siegwahrscheinlichkeit; tatsächliche Zielerreichung separat beobachten.
- KI-Eignung: Regel-/Kartenstatus und zulässiger KI-Start sind nur Einstieg;
  Planwahl, vollständige Bindung und tatsächliche Umsetzung brauchen eigene
  native Messungen. Ohne Beleg `unknown`; keine KI-Aufträge aus diesem Dokument.
- Herkunft: einzelne Katalogquellen, Heft/Seite/Version bei TRQ, nicht aus
  Namensähnlichkeit zusammenführen.
- Entwicklungsstand: historische Vorlage, kuratierte aktive Liste,
  experimentelle/prüfende Fassung oder ausdrücklich geprüfter Stand. Aktiv
  bedeutet nicht ausoptimiert; eine neue Version muss eigenständig gebunden sein.
- Belegstatus: direkt dokumentiert, begründet vorgeschlagen, offen; Quellenbezug und
  fehlende Daten an jeder Einschätzung sichtbar. Katalogstatus und Formatprüfung
  sind objektiver Vertrag; Zwecke/Tempo/Difficulty sind redaktionell.

## 4. Vorgehen zur Klassifikation

1. Deck-ID, exakte Version, Formatrevision, Herkunft und Liste gegen den
   aktiven Katalog binden; den genauen Guide und seine Quellversion abgleichen.
2. Ziel aus Herkunft/Guide und tatsächlich vorhandenen Karten, nicht allein
   Titel oder Wiederholungszahl, ableiten. Guide ist Strategiebeleg, keine
   experimentelle Messung. Widersprüche als strittig markieren. Ein spezialisiertes
   Tag-and-Bag-Konterdeck ohne offene Frage ist kein Experimentaldeck.
   Beispiel echter Versuch: Erreicht eine alternative ICE-Kosten-Engine
   gegen denselben frühen Rush mit identischen Draws früher einen finanzierbaren
   Stopp als der konventionelle Kontrollaufbau? Vergleich: beide Varianten,
   Beobachtung erster tatsächlich finanzierter Stopp; widerlegt, wenn die
   alternative Linie nicht früher stoppt. Nachträglich entworfene Fragen
   kennzeichnen, nicht zur historischen Absicht umdeuten. Bei Kartentests benannte
   Karte/Mechanik, legale Gelegenheit und beobachtbaren Effekt angeben.
3. Erfolgskriterien der Hauptklasse auf die konkrete Strategie anwenden.
   Nebenroute, Engpass, plausible Störung, fehlende Nachweise benennen.
4. Redundanz, Verfügbarkeit, Finanzierbarkeit, Timing und reale Gelegenheit
   separat beurteilen. Seltene Karten nicht automatisch abwerten.
5. Späteren Beobachtungsnachweis mit Gegner, Steuerung, Versionsstand, N,
   gültigen Replays und Fehlern ergänzen; Klassifikation ändern, wenn der
   tatsächliche beabsichtigte Zweck neu belegt ist, nicht weil ein Messwert
   anders ausfällt.
