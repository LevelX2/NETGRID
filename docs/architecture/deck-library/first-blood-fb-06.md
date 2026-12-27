# First Blood · FB-06 · Unabhängige Abnahme

Stand 27.12.2026 · [Projektplan](projekt-first-blood.md) · Prüfstand `a84b4b5358325d5c2aed1aa71a568a6940e2872f`

**In Arbeit. Die Freigabe für Phase 1 bleibt offen.** Bei beiden freien
Entwürfen und den beiden Änderungen stimmen die Siegziele. Für die
Spielweise fehlen entscheidende Bedingungen. Die Analyse ordnet außerdem
eine aktivierte Fähigkeit falsch zu. Die erste Prüfung führte zu keiner
Änderung der Deckanalyse oder der spielenden KI.

## Unabhängigkeit und Material

Die [Vorgaben aus FB-01](first-blood-fb-01.md#unabhängige-abnahme-in-fb-06)
galten vor der Implementierung. Vor Einsicht in die Eingaben wurden der
integrierte Stand und die vier Prüfsummen festgehalten und bestätigt.
Anschließend wurden beide Listenpaare ohne Solltexte ausgewertet. Für
jede Fassung wurden die Eingabe, das bisherige Profil, die Kartenfakten,
die Analyse, die Bewertungen und die Antworten für Editor und Auswahl
gesichert. Erst nach Kontrolle dieser Ausgaben wurden die beiden
Sollkataloge geöffnet. Beide verweisen auf die richtige Eingabedatei.

Die Dateien liegen lokal im Hauptcheckout unter
`docs/Berichte/Projekt-First-Blood/FB-06/a84b4b5358/`.
`00-pruefstand.json` bis `04-bindungen.json` dokumentieren Reihenfolge
und Bindungen. `05-auswertung.md` enthält die Einzelwertung. Die
Unabhängigkeit betrifft die vorab festgelegten Eingaben und Sollwerte.
Eine weitere Person hat das Ergebnis bisher nicht beurteilt.

## Ergebnisse der ersten Prüfung

Für jede Seite wurden Ziel, Mittel, Engpass und KI-Hinweis jeweils für
Original und Gegenprobe sowie die Wirkung des Tauschs bewertet. Diese
neun Pflichtgruppen je Seite verdichten den [vollständigen Befund](first-blood-fb-03.md).
Eine fehlende Teilbedingung zählt als fehlend, eine widersprüchliche
Begründung als falsch. Zulässige Unsicherheit zu Spielverlauf, Tempo
und Erfolg ersetzt keine Pflichtangabe.

| Weg | Richtig | Fehlend | Falsch begründet | Offen | Gesamt |
| --- | ---: | ---: | ---: | ---: | ---: |
| Runner · Agendapunkte durch F&E-Mehrfachzugriff | 6 | 2 | 1 | 0 | 9 |
| Korp · Agendapunkte durch geschützte Wertungen | 4 | 5 | 0 | 0 | 9 |

**Runner.** Das alte Profil nennt in beiden Fassungen keine Hauptstrategie.
First Blood erkennt den Agendazugriff. Die Detaildaten unterscheiden
den zusätzlichen Zugriff von R&D Interface, zwei weitere durch R&D Mole
und das Ansehen von fünf Karten durch R&D-Protocol Files. Nach dem Tausch
entfallen Mole, Bonus und Preis. Zwei Probleme bleiben.

- [Die Kartenrolle](../../../packages/ai/src/first-blood-runner.ts) führt
  Mole als `trigger`. Die Kartenfakten zeigen eine Aktivierung
  (`activate`) zu Beginn des Zugriffs für vier Credits und den
  Verbrauch der Karte.
- Protocol Files ersetzt den Zugriff. Der Befund erklärt in keiner
  Fassung, dass beim bloßen Ansehen die Zugriffsboni entfallen.
  Der Effekt liegt in `access.runs` vor, die Rolle bleibt offen.

**Korp.** Das alte Profil nennt in beiden Fassungen `corp.remote_scoring`
und `corp.rush_score`. First Blood erkennt sechs Agenden zu je drei
Punkten und den Schutz durch ICE. Der kostenlose Rez durch Priority
Requisition setzt die Wertung voraus. Die [Kartenfakten](../../../packages/ai/src/first-blood-mechanics.ts)
und die [Zuordnung](../../../packages/ai/src/first-blood-corp.ts)
reichen für zwei andere Zusammenhänge nicht aus.

- Bei aktivem Encoder, Inc. erhält Quandary als Code Gate einen
  Rez-Rabatt von einem Credit und eine zusätzliche Run-Ende-Subroutine.
  Die Analyse erklärt weder die Einschränkung auf Code Gates noch den
  Verlust beider Vorteile nach dem Tausch. Data Wall bleibt unberührt.
- Crystal Palace Station Grid verteuert an seinem Fort das Brechen
  jeder Subroutine um einen Credit. Ort, Bezugseinheit und Aktivierung
  fehlen in beiden Fassungen.

**KI-Hinweis.** Mit den vorgegebenen Listen, Revised Constructed,
`originalset_proteus` und sieben Agendapunkten gab es 18 Runner- und
36 Korp-Auswertungen über drei Verfolgungsregeln, drei Stufen und bei der
Korp beide Varianten. Alle Bewertungen blieben ungeprüft. Keine Warnung
erschien. Die Kurzfassungen von Editor und Auswahl stimmten überein.
Diese 54 Auswertungen betreffen vier Listen und sind keine Partien.

## Neutralität und nächste Schritte

Der [Vorher-Nachher-Test](../../../packages/ai/src/first-blood-assessment.test.ts)
vergleicht alle 139 aktiven Standardlisten und ihre umbenannten Kopien
jeweils mit sich selbst. Bei allen 278 Vergleichen blieben das vollständige
bisherige Profil mit Haupt- und Nebenstrategien, sein Hash, die Taktiken
und gegebenenfalls das Korp-Playbook gleich. Die beiden Fassungen einer
Liste dürfen unterschiedliche redaktionelle Vorgaben haben.

Offen bleiben der Vergleich der Katalogbefunde mit den Anleitungen,
die [Prüfung konkreter KI-Entscheidungen](projekt-first-blood.md#nachweis-für-unverändertes-ki-verhalten)
für Runner, OldBoy und Maestro einschließlich Vorschau, Reserven,
Folgeauswahl, Wiederaufnahme und Replay sowie die fachlichen Lücken oben.
Eine Korrektur gehört zur statischen Analyse. Nach einer Anpassung an
diese Fälle dienen sie der Regression. Für eine erneute unabhängige
Aussage sind frische, vorab festgelegte Fälle erforderlich.
