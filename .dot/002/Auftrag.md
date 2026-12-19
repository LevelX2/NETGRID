# DOT-002 · Zwei Runner-Abbrüche mit Umweg übers Archiv beheben

## Ziel

Zwei reproduzierbare KI-Laufzeitfehler aus der Wartungsfenster-Serie an ihrer Ursache beheben. Beide Partien müssen mit unverändertem Spielplan und ohne Beobachter regulär enden und ihr Replay bestehen. Prüfe jede Ursache mit einer eigenständigen, im Paket entdeckten Regression. Liefere den Code samt Tests und die Prüfergebnisse im selben offenen Draft-PR zurück.

**Basis** ist `LevelX2/NETGRID`, Ziel `main`, Commit `b59b224ba6eea02fa525fad3defa1d221be37d17`. Der Auftragskopf fügt nur diese Anweisung und die Reproduktion hinzu. Arbeite nach der Übernahme auf dem eigenen Branch `codex/dot-002` in einem isolierten Checkout. Die Eingaben sind vollständig im Repository und hier enthalten. Keine lokalen Berichte, lokalen Skills, App-Server, privaten Daten oder weiteren PRs erforderlich.

## Belegte Fehler

Die synthetischen Paarungen stammen aus Gruppe C des öffentlichen [Spielplans von PR #46](https://github.com/LevelX2/NETGRID/pull/46). Die folgende Tabelle beschreibt den erneuten Lauf auf der oben angegebenen Basis. Alle drei Decklisten sind Version 1.2.0. Beide Seiten spielen schwer mit `current_candidate` im Format `revised_constructed`.

| Korp und Seed | Diagnose auf der Basis | Stand beim Abbruch |
|---|---|---|
| Noch eine Tür · `fluss-1812-0-10` | Runner, `run.encounter_ice`, `window_origin_missing`, Owner `window_resolution` | 377 Aktionen, `fnv1a:30beb2da` |
| Zoll oder Zunder · `fluss-1812-1-6` | Runner, `runner_action.main`, `unclassified_runtime_failure`, konkrete Ursache offen | 233 Aktionen, `fnv1a:be9726d4` |

Auf der Basis ergaben Läufe mit und ohne Messung dieselbe jeweilige Unterbrechung. Beide traten auch auf einem lokal weiterentwickelten Stand ohne Messung unverändert auf. Die lokalen Änderungen sind keine Abhängigkeit. Das Replay der bis zum Abbruch angewandten Aktionen ist jeweils gültig. Eine abgebrochene Partie hat keinen Sieger. Es ist offen, ob die Fehler zusammenhängen.

## Reproduktion

Vom Repository-Stamm mit Node 24 (hier 24.22.3) und dem in `package.json` festgelegten pnpm ausführen. Die mitgelieferte Datei liest die Standardlisten aus dem Katalog, prüft die Deckhashes, verwendet die Original-Snapshot-IDs und ruft die Produktsimulation ohne Beobachter auf.

```sh
corepack pnpm install --frozen-lockfile
node --import tsx .dot/002/repro.mts
```

Der zweite Befehl spielt beide Fälle und gibt je eine kompakte Ergebniszeile aus. Vor der Korrektur ist Exitcode 1 mit den beiden obigen Diagnosen zu erwarten. Bei abweichender Reproduktion zunächst Laufzeit, Commit und Eingaben klären. Die Aktionszahlen und Hashes dienen der Wiedererkennung vor der Korrektur. Es gibt keine Vorgabe für Sieger, Punktzahl, Aktionszahl oder historischen Endhash nach der Änderung.

## Durchführung und Grenzen

1. Vor Änderungen `AGENTS.md`, `packages/ai/AGENTS.md` samt dort gefordertem Architektur-Preflight, `docs/runbooks/testing.md`, den stabilen Testvertrag und die fachlich betroffenen Paketregeln und Verträge lesen. Falls Engine-Fakten ursächlich fehlen, dortige Zuständigkeit nachweisen und die dortigen Regeln anwenden.
2. Je Fall die erste fehlerhafte Entscheidung bis zum verantwortlichen Code zurückverfolgen. Beim ICE-Fall die Herkunft des Fensters, aktive Planbindung, aktuelle Angebote und Kosten sowie die Fortsetzung prüfen. Beim unklassifizierten Fehler die ursprüngliche Ausnahme vor der Klassifikation in `packages/ai/src/simulation/ai-game-simulator.ts` lokal eingrenzen. Keine pauschale Fehlerumbenennung. Weder Fehlercode noch Zeitpunkt beweisen bereits eine konkrete Ursache.
3. Nur den verursachenden fachlichen Pfad korrigieren. Die Engine bleibt die Regelautorität. Nur gültige, seitenkonforme Informationen und aktuelle LegalActions verwenden. Keine Ersatzaktion, kein Verschlucken der Ausnahme, kein pauschales Abbrechen eines Plans und keine Aufweichung der Prüfungen. Keine fest verdrahteten Sonderfälle für Karte, Deck, Seed oder Zug. Keine Änderungen an Spielplan, Decklisten, Schwierigkeitsgrad, Messung, Aktionslimit oder dieser Auftragsfassung.
4. Eine fokussierte native Regression je Fehlpfad vorlegen, die vor dem Fix fehlschlägt und danach besteht. In den regulären Pakettests den tatsächlich betroffenen Plan, Schritt, Kosten, LegalAction, Ausführung und notwendige Folge bis zur Wirkung nachweisen, soweit einschlägig. Einen abgrenzenden Gegenfall je Ursache prüfen. Echte fehlende Bindungen müssen weiter sichtbar scheitern. Keine feste historische Aktionsnummer oder Gewinnerwartung als Verhaltenstest. Falls beide Fehler dieselbe Ursache haben, genügt eine gemeinsame Korrektur mit Nachweis für beide Pfade.
5. Die betroffenen Tests konkret ausführen, etwa `corepack pnpm --filter @netgrid/ai test <betroffene Testpfade>`. Die thematisch betroffenen Nachbarpfade und gegebenenfalls Engine-Tests prüfen. Bei berührten Typen, Strukturen oder gemeinsamen Verträgen die einschlägigen Gates einschließlich `corepack pnpm --filter @netgrid/ai typecheck` und `corepack pnpm check:ai` gemäß Paketregeln ausführen. Zusätzlich `git diff --check` und die zwei unveränderten Reproduktionen am Lieferstand ausführen. Den Kontrollaufruf einmal wiederholen und je Seed die Deterministik auf demselben Stand abgleichen.
6. Abnahme je Partie erfordert `game_result`, Sieger, fehlerfreies Replay mit bestätigtem Endzustand, keine illegalen Aktionen, Laufzeitfehler, Ersatzaktionen, Timeouts oder Aktionslimitabbrüche. Ein neuer Fehler desselben Ablaufs bleibt offen, bis der Fall vollständig bestanden ist. Bei unabhängigen Hindernissen Abgrenzung und Wiederaufnahme dokumentieren.

Die strategische Bewertung von Leibwächter und Kreditreserven, Kennzahlendesign, Training, eine neue Serienauswertung und allgemeine Umbauten sind außerhalb des Auftrags. Keine Freigabe für weitere Veröffentlichungen. Keine verdeckten Karten, Rohzustände, Debug-Dumps, privaten Teststellungen, Zugangsdaten oder lokalen Dateien in Logs, Commits oder PR übernehmen.

## Rückgabe

Die Übernahmeregeln im PR-Text gelten. Nur den eigenen Auftragsbranch regulär fortschreiben. Pro unabhängiger Ursache möglichst ein separat übernehmbarer Commit mit Code und Tests, getrennt vom Auftrags- und Übernahmecommit. Nach dem ersten abgeschlossenen Fehlerpfad den Stand auf dem eigenen Branch sichern und kurz im PR festhalten. Keine temporären Diagnoseausgaben im Produkt. Kein Push auf main, kein Merge, kein Force-Push, keine Löschung und keine weitere PR-Eröffnung.

Im selben PR pro Fall Ursache und verantwortlichen Ort, Änderung, Regression und Gegenprobe sowie Vorher/Nachher mit Seed, Abschlussart, Aktionszahl, Replay, Endhash und Fehlerzählern nennen. Befehle mit Umfang und Ergebnis, Basis-, Freigabe- und geprüfte Liefer-SHA, übernehmbare Commits mit Abhängigkeiten sowie offene Punkte angeben. Bei Blockade den letzten gesicherten Kopf und die konkrete Fortsetzung nennen und auf `[BLOCKIERT]` setzen. Erst bei vollständiger Lieferung auf `[GELIEFERT]` setzen. Den Draft offen lassen.
