# Wartungsfenster 166: KI-gegen-KI-Stichprobe

Der Prüftreiber verwendet die normale harte KI beider Seiten, deterministische
Start- und Entscheidungs-Seeds sowie Engine-Replay. Er lässt die
Revised-Constructed-Legalität inklusive KI-Unterstützung vor dem Spiel durch
`createDeckSnapshot` prüfen. Die vier Prüfdecks behalten je 45 Karten und ihre
ursprüngliche Identität; alle Austausche sind typgleich. Die zwölf neuen
Definitionen kommen über die beiden Begegnungen hinweg mindestens einmal in
einer der vier Listen vor. Das Vorhandensein im Deck ist kein Nachweis, dass die
Karte oder ein bestimmter Karteneffekt in der Partie zum Einsatz kam.

Die Tauschlisten dieses historischen Prüftreibers setzen die vier
Standarddecks in Version `1.1.0` voraus. Für die damalige Reproduktion
im Checkout der Cloud-Übergabe (`057285fd83`) nacheinander ausführen:

```sh
NODE_OPTIONS=--max-old-space-size=620 node --import tsx scripts/check-maintenance-window-166-selfplay.mts a
NODE_OPTIONS=--max-old-space-size=620 node --import tsx scripts/check-maintenance-window-166-selfplay.mts b
```

Der Treiber legt keine Spielprotokolle, Zustände oder Entscheidungslisten ab.
JSON enthält nur Deck-Zuordnung und Hash, Ablaufzahlen, Sieger, Replay-Hash,
Fehlerklassen und aggregierte Belege für die neuen Karten. `sourceEffect`
zählt ausgeführte Aktionen mit mindestens einem öffentlichen Effektbeleg für
die jeweilige Definition (nicht die Anzahl aller Einzeleffekte).
`playedOrInstalled` zählt direkte Engine-Kommandos `install_card`,
`play_event` und `play_operation`, nicht durch andere Karten automatisch
ausgelöste Installationen. `MW_DIAGNOSE_EXCEPTION=1` fängt bei Fehlern nur
sichere Ausnahme-Tokens und Funktionsnamen, keine Zustände.

Vorlauf A reproduzierte nach 69 Aktionen den Corp-Hauptfenster-Fehler
`corp_defense_modal_subroutine_unmodeled_family` (2:2, ohne Sieger, Replay des
Präfixes `fnv1a:0f5e44c5`) zweimal. Der dokumentierte Lauf war bei beiden
Source-Stamps gleich. Vorlauf B war vollständig (237 Aktionen, 29 Züge, Runner
7:6, Replay `fnv1a:427c5f60`), lief aber während weiterer Commits im Checkout.
Diese Vorläufe sind Entwicklungsbefunde und von einem Endstandlauf zu trennen.

## Nach dem Stundenwerk-Fix

| Partie | Aktionen | Runde/Züge | Endstand (Korp : Runner) | Ergebnis | Replay |
| --- | ---: | ---: | ---: | --- | --- |
| A | 600 | 64 | 3 : 5 | Aktionslimit, kein Sieger | `fnv1a:9eb095db` |
| B | 237 | 29 | 6 : 7 | Regulärer Runner-Sieg durch Agendapunkte | `fnv1a:015192ce` |

837 erfolgreich angewandte KI-Entscheidungen; keine Laufzeitfehler, Fallbacks,
Timeouts, Seiteninformations- oder Replay-Fehler. Im regulären B wurden
Schrottfresser installiert und gerezzt (1 Aktion mit Effektbeleg) sowie
Dreibrücken installiert (11 Aktionen mit Effektbeleg). In A wurden Jormungand
und Elster installiert; Tribunal und Möbius wurden installiert und gerezzt
(9 bzw. 1 Aktion mit Effektbeleg). Die übrigen neuen Definitionen waren in den
Legalitätsprüfungen enthalten; für sie wird aus diesen Partien kein
Einsatznachweis abgeleitet. Zwei Begegnungen erlauben keine Balance- oder
Spielstärke-Aussage.

Quellbindung: beide Endläufe starteten auf `fdf95d18a` plus drei bereits
erzeugten Dateien mit Diff-Hash
`b9ff9a274be1d1cd5316a2f011729701ef7da1d27f2252a0ff49b4f2459f8004`.
Derselbe Diff der drei Generator-Dateien wurde als Teil von `aaf1339a7`
committet; die einzige weitere dort geänderte Datei ist ein Test. Bei A ändert
sich deshalb der Commit-Stempel während des Laufs, nicht die geprüfte
Produktlogik. A lief mit 440 MiB JavaScript-Heap ohne die zusätzliche
Inspector-Diagnose; B mit 620 MiB. Es wurden weder Modellparameter noch
zusätzliche Drucke oder Datenbanken geändert.

## Finale Gegenprobe nach Revisor- und Wartungs-KI-Korrektur

B wurde unverändert auf Produktionsstand `92b341ddd15cb09cfa9de7ebd5646428556ef960`
erneut gespielt: 237 Aktionen, 29 Züge, 7:6 für Runner, Replay
`fnv1a:015192ce`, ohne Laufzeitfehler, Fallbacks, Timeouts oder
Seitenverletzungen. Quellstempel vor und nach dem Lauf sind identisch.
Der aggregierte Nachweis liegt in `handoff-b.json`. A wird weiterhin als
abgesicherter Grenzlauf des älteren Fix-Stands, nicht als gewonnene Partie
oder erneut gespieltes Endergebnis geführt.
