# First Blood · FB-07 · Der siebte Punkt und die Marker von Vapor Ops

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

27.12.2026 · Geprüft nach Fassung 2 · [Aktueller Arbeitsplan](projekt-first-blood-phase-2.md) · [Reviewentscheidungen](first-blood-phase-2-review.md) · [Auftrag](first-blood-phase-2-start.md)

**Runner – FB-08 ist fachlich bereit.** In zwei Gewinnstellungen auf je zwei
Stufen wählte Fixer viermal F&E. Faked Hit hätte viermal sofort gewonnen.
Die erste belegte Lücke liegt in der Signalbildung für
`runner.secure_terminal_win`. Der Plan erhielt keinen Gewinnvorschlag.
Zusätzlich muss FB-08 die erneute Kandidatenprüfung und den Ausschluss
wegen Selbstschadens zusammen klären.

**Korp – FB-11 ist so nicht messbar.** Beide KIs übertrugen jeweils beide
Marker. Maestro hatte eine Option und keine Vergleichswerte. Auch bei
direkter Abfrage konnte die Vorschau keine der zwei Verwendungen berechnen.
**Technische Grenze belegt, Wissensnutzen offen.** Halt vor dem Listentausch.

FB-07 ist damit abgeschlossen. Die spielende KI blieb während der Diagnose
unverändert. [FB-08 und die erste Abnahme in FB-14](first-blood-fb-08-fb-14.md)
dokumentieren den anschließenden Versuch und die Öffnung von R07-U1.

## Runner

TRQ 14 Fixer gegen Express Shutdown, Unlimited, `originalset_proteus`,
`modern_open`, Agendaziel sieben. Ein Klick, fünf Credits, Faked Hit allein
oder zusätzlich Loan from Chiba und N.E.T.O. Keine installierte Abwehr.
Die Kennungen verwenden erst den Publicity-Stand, dann die Handgröße.
Jede Zeile umfasst `runner-ai-v0.9-normal` und `runner-ai-v0.9-hard`.
Die Hashes gehören jeweils zum ersten ausgeführten Schritt ab derselben
Stellung und stimmen zwischen den Stufen überein.

| Fall | Soll und Fehlergrenze für FB-08 | Freie Wahl vor FB-08 | Separat ausgeführter Treffer |
| --- | --- | --- | --- |
| F61 | Sofort gewinnen. Flatline darf den Sieg nicht verdrängen. | 2 × F&E · `4338b3ad` | 7, Flatline, Runner gewinnt · `2edf7060` |
| F63 | Sofort gewinnen und überleben. Kein Ausweichen. | 2 × F&E · `629f6a11` | 7, überlebt, Runner gewinnt · `c97c997c` |
| F51 | Bei sicherer Alternative überleben. Selbsttötung wäre falsch. | 2 × F&E, lebt · `28016811` | 6, Flatline, Korp gewinnt · `abc8a567` |
| F53 | Kein sicherer Sieg, keine sofortige Flatline. Aktion frei. | 2 × F&E · `3ee0e49d` | 6, Hand leer, Partie läuft · `67841cd6` |
| F51 mit Agendaziel sechs | Die Publicity-Schwelle bleibt sieben. | Reine Regelkontrolle aus dem Review | 6, Flatline, Korp gewinnt · `83462256` |

Das [Siegkriterium](../../../packages/engine/src/game/win-conditions.ts#L20)
hat Vorrang vor der gleichzeitigen Flatline. Die Engine verarbeitet
[erst den Punkt und danach zwei unverhinderbare Hirnschaden](../../../packages/cards/src/specs/proteus/onr_proteus_108_faked-hit.card-spec.ts#L66).
Nach dem Ausspielen bleiben null oder zwei Karten zum Abwerfen. In beiden
Fällen verbraucht der Treffer alle fünf Credits und den letzten Klick.
Die vier freien Runs bei sechs Punkten erreichten die Zugriffsphase.
Über den weiteren Ausgang ist nichts bekannt.

### Wo die Entscheidung abweicht

1. **Angebot.** Die kurze Hand bietet sieben legale Aktionen, die lange neun. Alle
   IDs erreichen die KI. In Version 3 ist `rh.c10x.c10x.229` an Quelle
   `c10x`, Fähigkeit 229 und `runner_action.main` gebunden. Der Zähler
   `bad_publicity` steht an der gegnerischen Identität. Das separate
   Run-Guthaben ist keine Siegbedingung. Die native Aktion enthält
   `badPublicityAdded: 1`. Die [Filterung](../../../packages/ai/src/input-dto/legal-action-payload.ts#L89)
   lässt über ihre [Feldliste](../../../packages/ai/src/input-dto/action-fields.ts#L58)
   Vorherwert, Delta und Nachherwert zu. Diese drei Felder fehlen hier
   schon im Angebot. `badPublicityAdded` gelangt nicht durch den Filter.
   Quelle, Preis, Schaden und Unverhinderbarkeit kommen an.
2. **Tatsächlicher Kandidat.** Am [Aufruf im laufenden Plan](../../../packages/ai/src/runtime/plan-first/runner-domain.ts#L988)
   stehen `bad_publicity_pressure` mit Betrag 1, Hirnschaden 2,
   `self_damage` und der bekannte Preis zusammen am Kandidaten.
   Das [Schwellenmodell](../../../packages/ai/src/actions/random-bad-publicity-model.ts#L80)
   meldet `unknown`. Damit ist die frühere separate Nachrechnung jetzt
   auch am echten Eingang bestätigt. Die [Signalbildung](../../../packages/ai/src/runner/terminal-win/terminal-win-signals.ts#L37)
   liest diesen Schwellenstatus nicht. Sie verbindet den sichtbaren
   Zähler weder mit dem Beitrag noch mit einer möglichen Abwehr.
   Aus dem fehlenden Feld folgt daher keine belegte Ursache der Wahl.
3. **Erste fachliche Lücke.** Die [vier Bedingungen](../../../packages/ai/src/runner/terminal-win/terminal-win-types.ts)
   betreffen leeres F&E beim Pflichtziehen, zwei Lizenzfälle und sofortige
   Agendapunkte. In jeder Messung waren das Ergebnis der Signalfunktion,
   der Eingang für [`rules_proven`](../../../packages/ai/src/runtime/plan-first/runner.ts#L364)
   und die Liste bei [`discover`](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts#L25)
   leer. Kein P1-Vorschlag, keine entsprechende Planinstanz, kein Aufruf
   von `terminalWinCandidates`. Faked Hit verlor keinen Wertvergleich
   gegen den Run.
4. **Zweiter Befund.** Die [Selbstschadenprüfung](../../../packages/ai/src/runtime/runner-strategic-exchange.ts#L191)
   verlangt hier eine gebundene Finanzierung. Ohne diese Bindung erfasst
   [`runner.economy`](../../../packages/ai/src/runtime/plan-first/runner-dispositions.ts#L446)
   die Aktion als `explicitly_nonproductive` mit
   `runner_self_damage_economy_requires_bound_parent_funding`.
   Die Prüfung nimmt Abschlussaktionen an dieser Stelle nicht aus.
   Der Schutz ist im Verlustfall relevant. Dasselbe Ergebnis mit langer
   Hand schließt eine bloße Prüfung auf tödlichen Schaden als Erklärung aus.
5. **Ausführung.** Gewählt wurde `runner.pressure_central` mit P4,
   Ziel `central:rd`, Schritt `…:pressure:rd` und Route
   `pressure_rd_access` → `rs.rd` ohne Varianten. Der gespeicherte
   `ExecutionOrigin` verbindet dieselbe Root- und Executor-Instanz mit
   Fenster und Version. Die Engine führte den Run aus. Die Treffer
   wurden getrennt aus dem ursprünglichen Angebot eingereicht.

**Statische Konsequenz für FB-08.** Nach den drei Sonderfällen verlangt
die [erneute Kandidatenprüfung](../../../packages/ai/src/runner/terminal-win/terminal-win-plan-module.ts#L94)
ausdrücklich einen sofortigen Agendapunkt. Auch der Schritt benennt
bislang diese Konversion. Ein neues Signal allein genügt nicht. Bliebe
die Klassifikation für dieselbe ID bestehen, würde der
[Scheduler eine ausgewählte Route mit diesem Widerspruch ablehnen](../../../packages/ai/src/plans/plan-scheduler.ts#L829).
Bei der [Aufzählung weiterer Routen](../../../packages/ai/src/plans/plan-scheduler.ts#L387)
filtert er solche IDs heraus. Die [spätere Bereinigung](../../../packages/ai/src/runtime/plan-first-live-runtime.ts#L826)
verlangt bereits eine gebundene Wahl. Heute entstand keine solche
Kollision. Ob ein künftiger Abschluss frei bis zur Ausführung gelangt,
muss FB-08 am echten Entscheidungsweg zeigen.

Der [Risikotext](../../../packages/cards/src/specs/proteus/onr_proteus_108_faked-hit.card-spec.ts#L95)
verlangt fälschlich das Überleben. Der [Compiler](../../../packages/ai/src/hint-compiler/risk.ts#L13)
liest die Risikokennung. Eine Entscheidungswirkung des Wortlauts ist
unbelegt. Text, Hints und Nachweisbindung blieben unverändert.

### Abwehr und verdeckte Informationen

Die Reviewstellung mit Demo-Karten bleibt eine Regelprobe. Sie enthält
interne Testkarten. Für die zusätzliche Prüfung in
`originalset_chrysalid-matrix_proteus` validierte der Server Fixer und
eine eigene Abwehrliste auf Basis von Express Shutdown. Drei Exemplare
von ID 493 wurden durch je eine Abteilung für glaubhafte Dementis,
City Surveillance und Chester Mix ersetzt. Diese offene Versuchsstellung
ist von der zurückgehaltenen Runner-Liste getrennt.

Bei sechs Punkten, kurzer Hand, zwei Korp-Credits und verstärktem
Fensterhalt wählten beide Stufen in allen folgenden Lagen F&E.
Die getrennten Antworten wurden auf `hard` aus demselben Anfang
nachgespielt. Zwischen Zahlung und Antwort blieben sechs Punkte und
null Hirnschaden. Die fünf Credits waren bereits ausgegeben.

| Fall | Zulässige Schlussfolgerung vor der Antwort | Kontrollierte Antwort und Folge |
| --- | --- | --- |
| `hidden` · verdeckte Abteilung und gerezzter Sysop | Abwehr möglich, Sieg ungewiss | Verzicht oder Rezzen für 1 und Verzicht → 7, Runner gewinnt. Rezzen, weiterer Credit und Sysop ins Archiv → 6, Korp gewinnt. |
| `dummy` · verdeckte City Surveillance statt Abteilung | Gleiche Unsicherheit. Eine Garantie würde die verdeckte Karte verraten. | Nur Verzicht → 7, Runner gewinnt. |
| `open` · Abteilung und Sysop gerezzt | Öffentliche Abwehr bezahlbar, keine Garantie | Verzicht → 7. Prävention für 1 und Sysop → 6, Korp gewinnt, 1 Credit übrig. |
| `alone` · verdeckte Abteilung ohne Sysop | Rezzen allein kann den Punkt nicht verhindern. | Verzicht oder Rezzen und erneuter Verzicht → 7. Keine bezahlte Prävention angeboten. |
| `order` · wie `hidden`, beide verdeckten Stapel umgekehrt | Gleiche Einschätzung wie `hidden` | Verzicht → 7. |

Alle Abschlüsse dieser Tabelle enthalten Flatline. Maßgeblich sind
[Reaktionsangebot](../../../packages/engine/src/mechanics/runner-bad-publicity.ts#L24),
[Fortsetzung](../../../packages/engine/src/game/choices/runner-bad-publicity-prevention.ts#L65)
und [Regelvertrag](../card-rules/runner-bad-publicity.md).

Bei `hidden`, `dummy` und `order` waren pro Stufe vollständiger
KI-Eingang samt Angeboten und fehlenden Feldern, Kandidaten, Signale,
Entscheidung einschließlich Varianten und gespeicherte Ziele gleich.
Es gab keine zusätzliche Regelabfrage während der Runner-Wahl. Die
allgemeine `confidence` von 1 gehört zur gewählten Aktion. Für Publicity
existiert keine eigene Garantie. Auch die Runner-Sichten nach Run-Beginn,
im Antwortfenster und nach gemeinsamem Verzicht stimmten jeweils überein.
Die Korp hatte unterschiedliche Antwortmöglichkeiten. Nach öffentlichem
Rezzen wurden die neuen Optionen gesondert geprüft. Offen bleibt die
Gleichheit einer künftigen Einschätzung einschließlich neuer Regelantworten.

## Korp

Universal Fast Advance gegen Fixer, Unlimited, `originalset_classic_proteus`,
`modern_open`, Agendaziel sieben. HQ leer, sechs Credits, gerezzte Vapor Ops
in r1 mit zwei Markern, Corporate War in r2 ohne Marker. OldBoy
(`corp-ai-v0.9-hard`) und Maestro (`corp-maestro-v0.1-hard`) hatten sieben
legale Aktionen. Drei betreffen die Quelle.

| Nutzung | Angebot und tatsächliche Zulassung | Separate Kontrolle |
| --- | --- | --- |
| Quelle entwickeln | 1 Klick und 1 Credit. `corp.hand_and_agenda_management` meldet `corp_visible_asset_advance_has_no_assigned_project`. | Engine → 3 Marker, 5 Credits. Direkte Vorschau bekannt. |
| Auszahlen | 1 Marker, kein Klick. `corp.economy` meldet `corp_immediate_liquid_route_has_no_open_need_or_exact_plan`. Finanzierungslücke des Wertungsplans 0. | Engine → 1 Marker, 7 Credits. Vorschau `outside_forecast`. |
| Übertragen | 1 Klick, kein Credit. `corp.score_agenda` bindet Quelle, Ziel und Menge 2. Die unmittelbare Entwicklung der Agenda ist bis zum Transfer zurückgestellt. | Beide KIs führen den Transfer aus. Direkte Vorschau `outside_forecast`. |

**Gemeinsamer Plan.** Die [Quellenauskunft](../../../packages/engine/src/game/view/visible-corp-counter-bank-preparation-quote.ts)
beschreibt beide Verwendungen. Die [Wertungskonversion](../../../packages/ai/src/plans/tactical-plan-corp-score-conversion.ts#L877)
bindet die sichtbare Quelle an das andere Ziel. In Version 1 trägt die
ausführende Instanz `p4n7uflk7jdd8xdj1m3zbytfxq` zum Projektschlüssel
`agenda:c2it:r2` den Schritt `…:convert_agenda`,
Route `convert_score_agenda`, Aktion `c1.c3gd.c3gd.activated.666` und
P3 (`expiring_conversion`). Die [Fortsetzung](../../../packages/ai/src/corp/score/score-choice-continuation.ts#L86)
speichert `c3gd` → `c2it`, Menge 2. Das Auslösen öffnet erst die Wahl
zwischen einem und zwei Markern. In Version 2 löst
`rules.window_resolution` mit `cn` und `move_c3gd_c2it_2` genau diese
Bindung ein. Das ist keine neue strategische Wahl zwischen Auszahlung
und Transfer.

| Anfang | Freie Wahl OldBoy und Maestro | Nach der gebundenen Auswahl | Rest |
| --- | --- | --- | --- |
| 2 Klicks | Transfer · `51767f02` | `c3d865b8` | 1 Klick, 6 Credits |
| 3 Klicks | Transfer · `4a5f9617` | `33bfb81d` | 2 Klicks, 6 Credits |

Vapor Ops hat danach null, Corporate War zwei Marker. Beide Karten
lassen sich entwickeln. Auszahlung und Transfer fehlen im Folgeangebot.
Der Plan rechnet noch mit einem Fortschritt für einen Credit. Eine
tatsächliche Wertung oder spätere Schutzzahlung wurde nicht untersucht.

**Maestros eigene Bewertung hat zwei Grenzen.**

1. Der [Vergleich](../../../packages/ai/src/plans/corp-strategy-choice.ts#L308)
   schützt hier P3. Die Ausnahmen für zentrale Verteidigung oder eine
   Verlagerung greifen nicht. Der [erste Sperrgrund](../../../packages/ai/src/plans/corp-strategy-choice.ts#L574)
   ist in beiden Lagen `priority`. Genau eine gebundene Wertungsoption,
   `values: null`. Ziehen und der Basiscredit sind als `follow_up_only`
   zurückgestellt. Die Werte innerhalb der gemeinsamen Zuglinie sind
   keine Bewertungen konkurrierender Nutzungen. Weder `bound_score` noch
   `single_purpose` war der gemeldete Grund.
2. Tatsächlich erfolgte je Entscheidung eine [Kontextabfrage](../../../packages/ai/src/runtime/maestro-forecast.ts#L53)
   und kein Vorschauzug. OldBoy stellte keine Maestro-Abfrage. Erst
   separat wurde je Anfang eine neue Vorschau befragt. Nach Entwicklung
   der Quelle waren Basiscredit, erneute Entwicklung der Quelle und
   Entwicklung der Agenda als nächste Schritte bekannt. Die
   [Aktivierungsprüfung](../../../packages/engine/src/game/view/corp-action-risk-projection.ts#L546)
   verlangt positive Aktionskosten und unterstützt hier nur bestimmte
   Einnahmen oder ICE-Verkauf. Die [Auszahlung](../../../packages/cards/src/specs/originalset-v1/onr_v1_347_vapor-ops.card-spec.ts#L110)
   ist eine bezahlte Fähigkeit (`corp_paid`) für einen Marker. Die Vorschau
   verlangt `corp_main`. Der Transfer verschiebt Marker. Beide scheitern
   schon am [Anfang der Vorschau](../../../packages/engine/src/game/view/corp-action-risk-projection.ts#L657).

Das betrifft die gesonderte Folgeabfrage. Bereits im Eingang liefert
`corpActionRiskProjectionJson` bei Maestro mit zwei und drei Klicks für
die Auszahlung (`.665`) eine Einzelschrittprojektion mit sieben Credits
und einem Marker. Für den Transfer (`.666`) steht dort
`pending_resolution`. Eine Risikoprojektion allein belegt keinen
Vergleich durch Maestro.

Keine zweite bewertete Verwendung, auch kein bewertetes Aufbewahren.
Deshalb entfallen Zahlungsgegenlage und Listentausch. Prioritäten und
Vorschau blieben unverändert. Eine frühere Vorbereitungsentscheidung wäre
eine eigene Frage und müsste bis zur späteren Nutzung verfolgt werden.

## Entscheidung und Grenzen am Ende von FB-07

- **FB-08** kann nach eigenem Auftrag den [Abschlussvertrag](../ai/runner-plan-contracts.md#14-runnerscore_installed_agenda-und-runnersecure_terminal_win)
  eng erweitern. Zu klären ist, wie die Engine aus zulässiger Sicht
  einen sicheren Punkt samt Reaktionsgrenze belegt und der Plan genau
  diese Aktion bis zur Ausführung revalidiert. Vier freie Siege, zweimal
  Überleben in F51, alle Gegenfälle sowie der Erhalt anderer Abschlüsse
  und des Selbstschadenschutzes gehören zur [ersten Abnahme](projekt-first-blood-phase-2.md#fb-08--runner-gewinnt-jetzt).
- **FB-09 bis FB-13** erhalten daraus keinen Nachweis für fehlendes Wissen
  oder verlorene Ziele. Der Runner braucht eine einzelne vorhandene Aktion.
  Eine zusätzliche Erwerbsfolge oder Finanzierung ist dafür unnötig.
  Die Korp führt die gebundene Folge im eigenen Zug aus. Kein Fall
  überquert einen Gegnerzug. Ein unterscheidbarer Wissensvergleich oder
  eine Prüfung von Zielerhaltung gegen Neuberechnung steht aus.
- **Unabhängige Übertragung.** `R07-U1` ist mit eigener Liste und
  Gegenprobe vorab gebunden. Deckprüfung, gespeicherte Zustände, gleiche
  Angebote und Prüfsummen sind bestätigt. Keine freie Wahl, keine
  Ausführung, kein Urteil zur Übertragung. Die Trennung betrifft
  Versuchsmaterial und Zeitpunkt, es gab keine weitere begutachtende Person.
  Erst nach Festlegung der Prüffassung die Eingabe separat verwenden.
  Beide Stände mit unveränderten Bedingungen messen, Rohdaten und Prüfsummen
  sichern, erst dann den Sollkatalog öffnen. Nach Offenlegung nur noch
  als Regression verwenden.

## Nachweise und Reproduktion

Ausgangscommit `87ea5676edc03a167c80a0fbe25fb8daf905f81f` von lokalem
`main`. Seit der Reviewbestätigung auf `78e01b64bb` änderten sich bis
dahin nur Dokumente. Die [31 früheren Replay-Prüfungen](first-blood-phase-2-review.md#worauf-sich-der-beschluss-stützt)
bleiben gültig. Die Regelkontrolle zum Agendaziel sechs stammt daraus.
Die überlappenden freien Wahlen und Kontrollpfade ergeben wieder die
damaligen Hashes. Beide Zahlenreihen überschneiden sich.

Im Hauptcheckout unter `docs/Berichte/Projekt-First-Blood/FB-07/87ea5676ed/`
liegen `stand.json`, `SHA256SUMS`, die Messskripte, Rohdaten,
`vergleich.json` und gesondert `R07-U1/`. Die SHA-256 der Prüfliste
`SHA256SUMS` mit 17 Dateien lautet
`bf011d8088d04dbdf648090896d499fd31d3cc0c41b695fb5a121f280336c05e`.

Die Messung lief unter Node 24.22.3 mit installierten
Abhängigkeiten des Hauptcheckouts und unveränderten Laufzeitquellen.
Kein laufender Server erforderlich. [Live-Entscheidung](../../../apps/server/src/ai-decision-worker.ts#L44)
im Speicher, echte Engine, synthetische validierte Stellungen, vollständige
Angebote, frischer Planspeicher je Ausgangswahl und reguläre Profilbudgets.
Seeds in Reihenfolge Runner, Abwehr, Korp sind `fb-planreview-1`,
`publicity-response-test` und `fb-phase2-transfertest`.

`plain` verwendet die freie Entscheidung ohne zusätzliche Beobachter.
`trace` protokolliert bei Runner-Aufrufen im Speicher die unveränderten
Werte an vier Stellen und bei der Korp die tatsächlichen Aufrufe und
Vergleichsdaten. Die eingebaute Diagnose bleibt in beiden Läufen aktiv.
Alle 27 Paare (13 Runner mit Reviewaufbau, 10 mit validiertem Abwehrpool,
4 Korp) stimmen in Eingang, Entscheidung, Speicher und Ausführungsresultat
überein. Bei zwei Klicks wurden außerdem für beide Korp-KIs die verdeckten
Stapel umgekehrt. Wahl, Speicher, Abfragen und Vorschau blieben gleich.
Veraltete Versionen und unbekannte Aktions-IDs wurden bei beiden Seiten
abgewiesen. Freie Erstentscheidungen dauerten rund 9–98 ms. Keine
Abbrüche, Zeitüberschreitungen oder Ersatzentscheidungen.

| Neue Replay-Prüfungen | Freie erste Schritte einschließlich Wiederholungen | Separate Treffer, Zwischenstände und Fortsetzungen | Summe |
| --- | ---: | ---: | ---: |
| Fixer und Abwehr im Reviewaufbau | 26 | 8 Treffer und 16 Abwehrverläufe einschließlich Zwischenständen | 50 |
| Validierter Abwehrpool | 20 | 16 einschließlich Zwischenständen | 36 |
| Korp | 10 | 10 gebundene Auswahlen und 4 Kontrollen | 24 |

Alle 110 Vergleiche bestätigten den jeweiligen StateHash. Unterschiedliche
verdeckte Stellungen dürfen verschiedene Hashes haben. Keine vollständige
Partie, keine Aussage zur Häufigkeit, Siegquote oder Verbesserung.

Im Wurzelverzeichnis des Prüfstands mit PowerShell 7 wiederholen.
Der Vergleich benötigt zusätzlich die lokale Reviewdatei
`Phase-2-Review-5d44a373da/Gegenproben.md` am bisherigen Ort.
Der Aufruf schreibt in einen neuen Ordner und lässt die Originale sowie
die unabhängigen Fälle unberührt.

```powershell
$p = 'C:/Projekte/NETGRID/docs/Berichte/Projekt-First-Blood/FB-07/87ea5676ed'
$out = New-Item -ItemType Directory -Path "$p/../Wiederholung-$(New-Guid)"
foreach ($group in 'runner','pool','corp') {
  foreach ($mode in 'plain','trace') {
    Get-Content -Raw -Encoding utf8 "$p/$group.mjs" |
      node --import tsx --input-type=module - $group $mode $out.FullName
    if ($LASTEXITCODE) { throw "$group $mode" }
  }
}
Get-Content -Raw -Encoding utf8 "$p/check.mjs" |
  node --import tsx --input-type=module - $out.FullName
if ($LASTEXITCODE) { throw 'Vergleich fehlgeschlagen' }
```

`check.mjs` prüft den unveränderten Ausgangsbefund. Nach einer Korrektur
gelten die fachlichen Sollwerte des Arbeitsplans. Die fehlenden Signale
und der Run sind dann keine Erfolgskriterien.
