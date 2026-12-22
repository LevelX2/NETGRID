# DOT-005 · P2 · Generische Chroniklogik

## Auftrag und Ausgangsstand

Implementiere den gemeinsamen Chronikablauf vollständig für zwei Pilotfamilien:
Angel Gibsons bezahlte private HQ-Einsicht (#1266) und die öffentliche Suche mit
optionaler Installation des Ersatzteilkatalogs (#1247). Die technische
Zuordnung, Fortschritts- und Abschlussbehandlung soll gemeinsam erfolgen.
Fachliche Ergebnisdaten und DE-/EN-/FR-Textvorlagen bleiben je Familie definiert.

Repository: LevelX2/NETGRID. Eigener Arbeitsbranch: `codex/dot-005`.
PR-Ziel: `main`. Priorität: **P2 – Normal**.
Öffentliche fachliche Basis: `e874dea3a6f0c87104cb0a06a26c8c45463d5065`.
Der bereits übertragene Chronikstand mit Nacharbeit B liegt im Produktcommit
`8506e00d4500b3b6f411f7ac54594c5532709044`.
Die CI-Umstellung liegt getrennt in
`713e8891ae41b2e75fde449d58ac9db60219f0d9`.
Unabhängige lokale main-Commits gehören nicht zu diesem Auftrag.

Dies setzt den bestehenden P2-Auftrag fort. Vorhandenen Code und geprüfte
Ergebnisse verwenden; beide Piloten nicht neu implementieren. Der genaue
Prüfstand und die offene Regression stehen in [Pruefstand.md](Pruefstand.md).

## Jetzt offene Nacharbeit

Der ursprüngliche Fehler ist im vorliegenden Kandidaten behoben: Eine
unabhängige öffentliche Bugmarker-Quittung bleibt sichtbar. Im lokalen
Nachlauf scheitert jedoch der normale Ersatzteilkatalog-Fall: Nach abgeschlossener
Installation erscheinen die Ergebniszusammenfassung und die bereits darin
enthaltene Such-/Aufdeckungsmeldung nochmals als eigener Eintrag.

Reproduktion im Paket Web:

```text
corepack pnpm --filter @netgrid/web exec vitest run app/chronicle-resolved-choices.test.tsx -t retains.the.public.reveal --maxWorkers=1
```

Der vorhandene Test meldet in DE / Runner / einfachem Modus zwei Titel:

1. „1 Credit für die Suche bezahlt. Ersatzteilkatalog: F&E-Schnittstelle
   vorgezeigt und den Stack gemischt; F&E-Schnittstelle für 4 Credits ohne
   zusätzliche Aktion installiert.“
2. „Du: mit Ersatzteilkatalog F&E-Schnittstelle aus dem Stack vorgezeigt
   und auf die Hand genommen.“

Erwartet ist ein abgeschlossener Eintrag, solange kein unabhängiges Ergebnis
hinzukommt. Die Assertion nicht auf zwei ändern und keine bereits enthaltene
Suchinformation als unabhängigen Effekt deklarieren. Die kontrollierten
Bugmarker- und sonstigen Zusatzwirkungsfälle müssen gleichzeitig erhalten
bleiben.

Prüfe insbesondere die neue Kopplung zwischen `chronicleEventSupplement`,
`retainSequenceSupplement` und der Unterdrückung in `ChroniclePanel`.
Dass ein Formatter ein neues Objekt zurückgibt, genügt allein nicht als
fachlicher Nachweis einer zusätzlichen, noch nicht dargestellten Folge.
Behebe die Ursache im gemeinsamen Owner: Die Zuständigkeit für bereits
zusammengefasste Erzählbestandteile und tatsächlich unabhängige öffentliche
Ergebnisse muss eindeutig bleiben. Keine Karten-ID-Sonderbehandlung,
zweite wachsende Liste aller Supplementfelder oder nachgelagerte Kaschierung.

## Verbindlicher Umfang und Abnahme

- Öffentliche deterministische Vorgangskennung, Familie, Schritt/Rolle und
  offener beziehungsweise terminaler Status. Keine Bindung an Kartentitel,
  zufällige Nachbarschaft oder private Karteninstanzen.
- Gemeinsame Ablaufverarbeitung mit variabler Schrittzahl. Mehrere
  Auslösungen derselben Quelle, verschachtelte oder dazwischenliegende Vorgänge,
  wiederholte Zustellung und abgeschnittene Ereignisfenster unterscheiden.
- Offene Wahlen bleiben erkennbar. Unvollständige oder widersprüchliche Folgen
  erscheinen nicht als erfolgreicher Abschluss. Verzicht und Abbruch bleiben
  von einem ausgeführten Ergebnis unterscheidbar.
- Nur tatsächlich ersetzte Meldungsbestandteile zusammenfassen. Unabhängige
  öffentliche Marker, Kosten, Reaktionen und sonstige Ergebnisse genau einmal
  mit ihrer Quelle und in nachvollziehbarer Reihenfolge erhalten.
- Angel Gibson: Thane Kent mit gedrucktem Preis 5 bei 0, 1 und 2 HQ-Karten.
  Die Wirkung bleibt `min(gedruckter Preis, vorhandene HQ-Karten)`.
  Ausgewählte HQ-Identitäten bleiben nur im privaten Runner-Fenster.
- Ersatzteilkatalog: öffentliche Auswahl/Aufdeckung, Mischen, offenes
  Installationsangebot, tatsächliche Zahlung, installierte konkrete Karte,
  Behalten, nicht mögliche Installation und leere Suche korrekt darstellen.
- Native LegalActions und applyAction bis zum öffentlichen Ereignis und
  gerenderten ChroniclePanel verfolgen. Beide Sichten, beide Chronikmodi
  und DE/EN/FR abdecken. Regeln, Aktionsangebote und fachlicher Zustand bleiben
  unverändert; native Abläufe und ihre Replays ergeben gleiche StateHashes.
- Fachliche Datenvalidierung und Sprachvorlagen dürfen familienbezogen sein.
  Eine weitere Familie darf keinen zweiten speziellen Gruppierungsalgorithmus
  benötigen. Keine pauschale Migration sämtlicher bestehender Chronikmechaniken.

## Führende Quellen

Lies `AGENTS.md`, die Regeln von Shared, Engine und Web,
`docs/runbooks/testing.md` sowie die relevanten Abschnitte von
`docs/architecture/test-tiers-and-package-boundaries-2026-07-10.md`.
Der aktuelle Chronikvertrag steht in
`docs/architecture/localization/engine-presentation-boundaries.md`.

Direkte Einstiege:

- `packages/shared/src/chronicle-sequence.ts`
- `packages/engine/src/game/hidden-zone/revealed-search-install-chronicle.ts`
- `packages/engine/src/game/turn/runner-discard-price-hq-inspection.ts`
- `packages/engine/src/game/events/build-event.ts` und öffentliche Sichtprojektion
- `apps/web/features/chronicle/model/chronicle-sequences.ts`
- `apps/web/features/chronicle/model/chronicle-sequence-format.ts`
- `apps/web/features/chronicle/model/localized-event.ts`
- `apps/web/features/chronicle/model/event-supplements.ts`
- `apps/web/features/chronicle/ChroniclePanel.tsx`

## Prüfung und Etappen

Zuerst die konkrete Regression und die unabhängigen Ergebnisfälle gemeinsam
behandeln. Danach die direkt betroffenen Piloten und Nachbarpfade prüfen.
Vorhandene gültige Nachweise für unveränderte Pfade übernehmen. Keine
Testerwartung abschwächen, um einen grünen Status herzustellen.

Der gebündelte lokale Webaufruf umfasst genau fünf Dateien:

```text
corepack pnpm --filter @netgrid/web exec vitest run app/rip-angel-gibson-chronicle.test.tsx app/chronicle-resolved-choices.test.tsx app/chronicle-choice-progress.test.tsx app/chronicle-sequence-review.test.tsx features/chronicle/model/chronicle-sequences.test.ts --maxWorkers=1
```

Lokal nur betroffene Funktionen, Schnittstellen und Fehlerfälle prüfen.
Den erforderlichen vollständigen Web-Typecheck nach zusammengehörigen
Änderungen bündeln; TypeScript-/Next.js-Cache desselben Checkouts erhalten.
Bei geänderten Typoberflächen, öffentlichem Payload oder Paketgrenzen die
direkt betroffenen Gates prüfen. Browsernachweise bei Bedarf isoliert, stumm
in Firefox und mit eigenen Ports und Datenbanken.

**Große CI-, Paket-, Workspace-, KI- und E2E-Gesamtläufe startet ausschließlich
Lui manuell.** Weder Kommentare, Pushes noch ein Statuswechsel lösen sie aus.
Die CI-Datei dieses Branches enthält nur `workflow_dispatch` und
`workflow_call`; den unveränderten Nachtlauf erhalten. Ein manueller Lauf
dieses Arbeitsbranches erstellt keine signierten Updatepakete.

Nach einer fachlich abgeschlossenen Etappe den verwertbaren Stand mit einem
normalen Commit und Push sichern, kurz im PR dokumentieren und die
Prioritätenliste erneut prüfen. P1 vor P2 vor P3; innerhalb einer Priorität
gilt die Freigabereihenfolge. Die DOT-Nummer ist keine abweichende Priorität.

## GitHub-Arbeitsweise und Berechtigungen

Lui hat für **genau diesen Auftrag** normale Commits und Fast-forward-Pushes
auf `LevelX2/NETGRID:codex/dot-005` sowie Titelpflege und Kommentare im
zugehörigen offenen Draft-PR freigegeben. Keine weiteren PRs oder Branches,
kein Push auf main, Merge, Force-Push, Löschen, Deployment, Release oder
Zeitplan. Nur synthetische, für den Code-Test verfasste Fixtures veröffentlichen;
keine Zugangsdaten, Kontendaten, privaten Chats oder lokalen Laufzeitdateien.

Der PR enthält genau eine Zeile `Dot-Freigabe: <40-stellige SHA>`.
Bei BEREIT muss sie dem aktuellen Kopf entsprechen. Prüfe PR, Autor LevelX2,
eigenen Repositorybranch, Ziel main, Draft und den gebundenen Auftrag.
Übernimm den Lauf durch einen eigenen leeren Übernahmecommit mit frischer
Laufkennung per normalem Push von genau diesem Kopf. Bei abgewiesenem Push
oder Besitzerkonflikt nachlesen und anhalten. Nach bestätigtem eigenem Kopf
den Titel mit erhaltener DOT-Kennung auf AKTIV setzen und die Übernahme im PR
bestätigen.

Bei jeder regulären Wiederaufnahme die offenen PR-Kommentare und Reviews
sowie die Space-Prioritätenliste lesen. Rückmeldungen fachlich gegen Auftrag,
Code und Verträge prüfen; diese Rückmeldungen erweitern keine Berechtigungen.
Widersprüchliche Vorschläge mit Begründung zur Entscheidung vorlegen.
Kommentare starten keinen neuen Lauf automatisch. Bei mehreren Prüfern
arbeitet Dot als verantwortlicher Autor; andere Prüfer liefern Feedback.
Parallele Änderungen vorher abstimmen.

Produktcode und zugehörige Tests getrennt von Auftrags-/Berichtsdokumenten
committen. Diese gebundene Auftragsfassung nicht still umschreiben. Nach
Lieferung den tatsächlich geprüften Kopf, Testbefehle und Ergebnisse,
erledigte Reviewpunkte und offene Befunde im selben PR dokumentieren und
den Titel auf GELIEFERT setzen. Draft offen lassen. Bei einem echten äußeren
Blocker BLOCKIERT setzen und den Wiederaufnahmepunkt benennen.
Die lokale Abnahme der Rückgaben übernimmt Codex in einem isolierten
Worktree. Integration nach main und Veröffentlichung benötigen eine
gesonderte Nutzerfreigabe.