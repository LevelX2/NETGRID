# DOT-004 · Wie stark beeinflusst der Gegner die Deckleistung?

Spiele **80 neue KI-Partien** mit öffentlichen Standarddecks. Liefere die Messungen der Version 3 und untersuche, welche der fünf Kennzahlen eines Decks sich je nach Gegner verändern. Behebe dabei auftretende, nachweisbare Fehler der KI oder Engine im selben Draft-PR. Die Messdaten, der Bericht und jede einzelne Reparatur sollen sich getrennt prüfen und übernehmen lassen.

## Spielplan

Basis für `LevelX2/NETGRID` ist `47d12e1424fa746b0d58acf161b2c6417f84c486`. Der PR benennt die freigegebene Auftragsfassung. Lies `AGENTS.md`, `docs/runbooks/testing.md`, die geltenden Paketregeln und „Automatische Deckmessung“ sowie „Austausch mit Dot und VPS“ in `docs/runbooks/ai-selfplay-evidence-registry.md`. Der Auftrag benötigt keine lokalen Daten oder Skills.

| Nr. | Runner | Konzern |
| --- | --- | --- |
| 1 | Umweg übers Archiv 1.2.0 | Zoll oder Zunder 1.2.0 |
| 2 | Krashkurs: Clown-Kreditmaschine 1.0.0 | Mumie 1.1.0 |
| 3 | Classic Runner - Cybernetics Risk Rig 1.1.0 | Neon Escrow 1.1.0 |
| 4 | R&D Express 1.1.0 | Schichtwechsel 1.0.0 |

Jeder Runner spielt gegen **jeden** Konzern. Fünf Blöcke mit je 16 Paarungen ergeben fünf Partien je Paarung und 20 je Deck. Die Fallnummer `b2-r1-c3` bezeichnet beispielsweise im zweiten Block Umweg übers Archiv gegen Neon Escrow. Alle 80 Spiel-Seeds sind verschieden und im Skript vorab festgelegt. Die Nummern eines Blocks koppeln keine Zufallsverläufe.

Die Auswahl deckt verzögerten Spielaufbau, unterschiedliche Zugriffe und die Zuordnung von Credits ab. Besonders interessieren uns die Startprobleme der beiden Decks in Zeile 1 sowie automatische und nachgelagerte Einnahmen und Agendaprämien. Ein auffälliger Wert ist ein Anlass zur Prüfung. Es gibt keine erwarteten Sieger oder Sollwerte für die fünf Kennzahlen.

- Isolierter Checkout, Node 24, bei Bedarf `corepack pnpm install --frozen-lockfile`. Verwende die reguläre Produktsimulation, Normal auf beiden Seiten, Ziel 7, höchstens 1 200 Aktionen, keine Testkarten. Kein Training, Testmodus, experimentelles Profil oder Debug in der Messserie. Keine Zentrale, kein VPS, kein UI- oder Serverstart.
- Vor dem Start Deck-IDs, Versionen und Bindungen mit der Tabelle abgleichen. Plan, Kartensatz, Decklisten, Schwierigkeitsgrad und Messdefinitionen unverändert lassen. Keine anderen Seeds, Ersatzpartien oder gezielte Auswahl gelungener Verläufe.
- **Prüfe zuerst Block 1** mit `export DOT004_THROUGH=1`. Für die Fortsetzung beispielsweise `export DOT004_RESUME="$RUN_DIR" DOT004_THROUGH=5` in derselben Shell setzen. In einer neuen Shell den ausgegebenen absoluten Verzeichnispfad einsetzen. Führe denselben Bash-Block aus dem sauberen Repository-Stamm aus. Der Standard ohne Begrenzung spielt bis einschließlich Block 5. Nutze einen ausreichend langen Prozess und verfolge ihn bis zum Abschluss.
- Bewahre die private SQLite-Datei samt Begleitdateien und Prüfsummen im eigenen Verzeichnis auf. Pro geprüftem Fall bindet das Skript Ergebnis, Plan und Code-Stand an eine Prüfsumme. Je Block Fortschritt lokal festhalten. Vor Wiederaufnahme Branch, eigenen Lauf, Revision, Plan und Prüfsummen prüfen. Bei Unterbrechung einen angefangenen Fall ohne Beleg vorab klären. Nur nachweislich fehlende oder unterbrochene Fälle auf demselben Stand nachholen. Keine parallelen Schreiber. Bei Verlust einer Zwischenablage transparent neu starten.

## Fehlersuche und Reparaturen

1. Prüfe jede Partie auf reguläres Ende, Aktionslimit, illegale Aktionen, Laufzeit- und Replayfehler sowie auf fehlende oder widersprüchliche Messungen. Prüfe außerdem alle Fälle mit nicht zugeordneten Credits. Untersuche gezielt je Seite mindestens einen Fall ohne Start, falls vorhanden, sonst den langsamsten Start. Vergleiche jeweils möglichst mit einer normal angelaufenen Partie derselben Paarung. Achte etwa auf nutzloses Weitersparen trotz finanzierter Aktion, festhängende Auswahlen oder eine falsch prognostizierte Auszahlung.
2. Spiele auffällige Fälle mit identischer Konfiguration und Seed in einer getrennten Diagnose nach. Verwende dafür einen eigenen Prozess mit `NETGRID_DECK_PERFORMANCE=off` und getrennter Datenbank. Unterscheide Kartenangebot, Gegenspiel, zulässige strategische Entscheidung, nachweisbare Fehlentscheidung, fehlerhafte Regelausführung und Messfehler. Prüfe beim Geldzufluss den tatsächlichen Zeitpunkt in der Engine getrennt von der Zuordnung zur Quelle in der Messung. Beurteile die KI nur anhand der damals für sie sichtbaren Informationen und legalen Alternativen.
3. **Behebe reproduzierbare KI- und Engine-Fehler im Auftragsbranch.** Das gilt auch für belegte Fehlentscheidungen bei formal legalen Aktionen. Behebe einen eindeutigen technischen Fehler im Mess- oder Transferweg ebenfalls gezielt und ohne Änderung der Kennzahlendefinitionen. Prüfe zuerst den Aufruf und bereits vorhandene Korrekturen. Keine fremden PRs übernehmen. Vor KI-Verhaltensänderungen `packages/ai/AGENTS.md` samt dort geforderten Quellen lesen. Bei Engine-Fehlern `packages/engine/AGENTS.md` und die betroffenen Regel- und Kartenverträge anwenden. Nur die Engine entscheidet über die Regeln. LegalActions, Sichtgrenzen, Replay und StateHash wahren.
4. Je Ursache ein eigener Commit mit Korrektur und fokussiertem Regressionstest. Zeige den Fehler vorher, prüfe die Behebung sowie einen passenden Gegenfall und wiederhole den betroffenen Fall mit demselben Seed. Vermerke die tatsächlich ausgeführten Tests und nötigen Paketprüfungen. Keine Seed- oder Deckausnahmen, Ersatzwerte, abgeschwächten Tests, Balanceänderungen oder allgemeinen Optimierungen. Eine Niederlage, langsamer Start oder schlechtes Ziehen allein begründet keine Reparatur.
5. Sichere geprüfte Reparaturen nach den Regeln im PR auf diesem Branch. Für die Schlussserie müssen alle 80 Fälle auf **einer** sauberen, committeten Spielrevision mit allen Reparaturen laufen. Nach Codeänderungen beide `DOT004_*`-Variablen zurücksetzen und in neuem Prozess mit neuer Datenbank starten. Ohne Änderungen die geprüften Blöcke weiterverwenden. Vorläufe, Abbrüche und Diagnose separat zählen. Für reine Aufrufprobleme zuerst den Aufruf berichtigen. Bei unlösbarem Fehler, ungeklärter Regelentscheidung oder unvollständiger Datenbasis erreichten Stand, konkrete Fallnummer, Befund und Wiederaufnahme melden und auf `[BLOCKIERT]` gehen.

<details>
<summary>Ausführbarer Spielplan, Export, doppelter Probeimport und Deckprofile</summary>

```bash
set -euo pipefail
umask 077
test -z "$(git status --porcelain)"
if [ -n "${DOT004_RESUME:-}" ]; then
  RUN_DIR="$(cd "$DOT004_RESUME" && pwd -P)"
  test -f "$RUN_DIR/serie.sqlite"
else
  RUN_DIR="$(mktemp -d /tmp/dot004.XXXXXXXX)"
fi
echo "RUN_DIR=$RUN_DIR"
export RUN_DIR NETGRID_SELFPLAY_EVIDENCE_DB="$RUN_DIR/serie.sqlite"
export NETGRID_DECK_PERFORMANCE=reference
export DOT004_THROUGH="${DOT004_THROUGH:-5}"
node --import tsx --input-type=module <<'NODE'
import { simulateAiGame } from "./packages/ai/src/product-simulation.ts";
import { standardPerformanceDeck } from "./packages/ai/src/deck-performance.ts";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { join, isAbsolute, resolve } from "node:path";
import { deckProfiles } from "./scripts/deck-performance.mjs";
import { localPerformanceTarget } from "./packages/ai/src/deck-performance-local.ts";
import { standardDeckCatalogData } from "./packages/runtime-data/src/standard-decks.ts";
import { resolveDeckSetup } from "./apps/server/src/deck-setup.ts";
import { bindSimulationDecks } from "./packages/ai/src/simulation/simulation-config-helpers.ts";
import { createHash } from "node:crypto";
const rulesFormatId = "revised_constructed";
const cardPool = "originalset_chrysalid-matrix_classic_maintenance-window_proteus_repeat-intrusion-patterns";
const sides = ["runner","corp"];
const ids = {
  runner: [
    "standard_runner_umweg_uebers_archiv",
    "standard_runner_krashkurs_clown_kreditmaschine_2026_07_11",
    "standard_classic_runner_cybernetics_risk_rig_2026_07_01",
    "standard_runner_rd_express"
  ],
  corp: [
    "standard_corp_zoll_oder_zunder",
    "standard_corp_mph465dv",
    "standard_corp_neon_escrow",
    "standard_corp_schichtwechsel"
  ]
};
function catalog(id) {
  const d = standardDeckCatalogData.decks.find(d=>d.standardDeckId===id);
  assert.ok(d,id);
  return d;
}
for(const side of sides) {
  const versions=side==="runner"?["1.2.0","1.0.0","1.1.0","1.1.0"]:["1.2.0","1.1.0","1.1.0","1.0.0"];
  assert.deepEqual(ids[side].map(id=>catalog(id).version),versions);
}
function snapshotId(id) { return "standard_" + id + "_" + catalog(id).version; }
const plan = [];
for (let block=1;block<=5;block++) {
  for(const [i,r] of ids.runner.entries()) for(const [j,c] of ids.corp.entries()){
    const matchId = "dot-004-b"+block+"-r"+(i+1)+"-c"+(j+1);
    const seed = createHash("sha256").update("NETGRID/"+matchId+"/v1").digest("hex");
    const { runnerSnapshot:runner, corpSnapshot:corp } = resolveDeckSetup({
      runnerDeckSnapshotId:snapshotId(r), corpDeckSnapshotId:snapshotId(c)
    },{cardPool,rulesFormatId,allowTestCards:false});
    assert.equal(runner.sourceDeckId,r);
    assert.equal(corp.sourceDeckId,c);
    const cfg = {rulesFormatId,deckSnapshots:{runner,corp},seed,matchId,
      runnerDifficulty:"normal",corpDifficulty:"normal",agendaPointsToWin:7,maxActions:1200};
    bindSimulationDecks(cfg);
    plan.push(cfg);
  }
}
assert.equal(plan.length,80);
assert.equal(new Set(plan.map(c=>c.seed)).size,80);
for(const s of sides) {
  assert.equal(new Set(plan.map(c=>c.deckSnapshots[s].deckHash)).size,4);
  for(const id of ids[s]) assert.equal(plan.filter(c=>c.deckSnapshots[s].sourceDeckId===id).length,20);
}
const revision = execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
const dir = process.env.RUN_DIR, source = process.env.NETGRID_SELFPLAY_EVIDENCE_DB;
assert.ok(isAbsolute(dir) && resolve(source) === join(dir,"serie.sqlite"));
assert.deepEqual(localPerformanceTarget(),{path:source, revision});
const sha = v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
const stamp = sha({revision,plan:plan.map(c=>[c.matchId,c.seed,
  ...sides.map(s=>c.deckSnapshots[s].deckHash)])});
console.log("plan",stamp,revision);
const end = Number(process.env.DOT004_THROUGH || 5);
assert.ok(Number.isInteger(end) && end>=1 && end<=5);
for(const [i,cfg] of plan.slice(0,16*end).entries()){
  const receipt = join(dir,cfg.matchId+".sha256");
  let result;
  if(!existsSync(receipt)){
    console.log("start",i+1,cfg.matchId);
    result = simulateAiGame(cfg);
    assert.equal(result.terminationKind,"game_result");
    assert.ok(result.replayOk && !result.errors.length && !result.replayErrors.length);
    assert.equal(result.runtimeFailures.length,0);
    assert.equal(result.metrics.illegalActions,0);
  }
  const db=new DatabaseSync(source,{readOnly:true});
  try {
    const rows=db.prepare("SELECT * FROM deck_performance_games WHERE result->>'$.matchId'=?").all(cfg.matchId);
    assert.equal(rows.length,1);
    const row=rows[0], game=JSON.parse(row.result), players=JSON.parse(row.players);
    assert.equal(row.revision,revision);
    assert.equal(row.source,"simulation");
    assert.equal(row.purpose,"reference");
    assert.equal(game.status,"finished");
    assert.equal(game.version,3);
    assert.equal(game.format,rulesFormatId);
    assert.equal(game.target,7);
    assert.equal(game.seed,cfg.seed);
    assert.equal(game.replayOk,true);
    if(result){
      assert.equal(game.finalHash,result.finalStateHash);
      assert.equal(game.winner,result.winner);
    }
    for(const side of sides){
      const p=players[side], snap=cfg.deckSnapshots[side];
      assert.equal(p.controller,"ai");
      assert.equal(p.difficulty,"normal");
      assert.equal(p.deckId,snap.sourceDeckId);
      assert.equal(p.snapshot,snap.deckSnapshotId);
      assert.equal(p.hash,snap.deckHash);
      assert.match(p.listHash,/^[a-f0-9]{64}$/);
      const standard = standardPerformanceDeck(p.deckId,side,p.listHash);
      assert.ok(standard && p.deckVersion===standard.version);
    }
    const proof=sha([stamp,row]);
    if(result) writeFileSync(receipt,proof,{flag:"wx"});
    else assert.equal(readFileSync(receipt,"utf8"),proof);
    if((i+1)%16===0) console.log("checked",i+1,stamp);
  } finally { db.close(); }
}
if(end<5) process.exit(0);
const out=mkdtempSync(join(dir,"probe-"));
const file=join(out,"Deckmessungen.json"), dbPath=join(out,"probe.sqlite");
const transfer=(cmd,...args)=>JSON.parse(execFileSync(process.execPath,[
  "--import","tsx","scripts/deck-performance-transfer.mts",cmd,...args,"--expected",String(plan.length)
],{encoding:"utf8"}));
const exported=transfer("export-dot","--source",source,"--out",file);
const packet=JSON.parse(readFileSync(file,"utf8"));
assert.equal(packet.digest,exported.digest);
const games=new Map(packet.items.map(e=>[e.game.matchId,e]));
assert.equal(games.size,plan.length);
for(const cfg of plan){
  const entry=games.get(sha(cfg.matchId));
  assert.equal(entry.revision,revision);
  assert.equal(entry.purpose,"reference");
  assert.equal(entry.game.seed,sha(cfg.seed));
  for(const s of sides) assert.equal(entry.game.players[s].deckId,cfg.deckSnapshots[s].sourceDeckId);
}
for(const n of [plan.length,0]){
  const reply=transfer("import-dot","--input",file,"--db",dbPath);
  assert.equal(reply.inserted,n);
  assert.equal(reply.alreadyPresent,plan.length-n);
  console.log("import",reply.inserted,reply.alreadyPresent);
}
const db=new DatabaseSync(dbPath,{readOnly:true});
const rows=db.prepare("SELECT * FROM deck_performance_sides").all();
assert.equal(rows.length,2*plan.length);
for(const key of ["id","seed"]) assert.equal(new Set(rows.map(r=>r[key])).size,plan.length);
assert.ok(rows.every(r=>r.version===3 && r.revision===revision && r.source==="dot" &&
  r.purpose==="reference" && r.status==="finished" && r.controller==="ai" && r.difficulty==="normal"));
const byDeck=new Map();
for(const side of sides) for(const id of ids[side]){
  const own=rows.filter(r=>r.side===side && r.deck_id===id);
  assert.equal(own.length,20);
  assert.equal(new Set(own.map(r=>r.list_hash)).size,1);
  byDeck.set(own[0].list_hash,catalog(id).name);
  for(const opp of ids[side==="runner"?"corp":"runner"])
    assert.equal(own.filter(r=>r.opponent_id===opp).length,5);
}
assert.equal(byDeck.size,8);
const totals=deckProfiles(db), pairs=deckProfiles(db,{opponents:true});
const valid=rows.filter(r=>r.turns>0).length;
for(const groups of [totals,pairs]) assert.equal(groups.reduce((a,g)=>a+g.games,0),valid);
if(valid===160){
  assert.equal(totals.length,8);
  assert.equal(pairs.length,32);
  assert.ok(totals.every(g=>g.games===20 && g.opponents===4));
  assert.ok(pairs.every(g=>g.games===5));
}
const audit=db.prepare("SELECT result,metrics FROM deck_performance_games").all().map(row=>{
  const id=JSON.parse(row.result).matchId;
  return {case:plan.find(c=>sha(c.matchId)===id).matchId,...JSON.parse(row.metrics)};
});
db.close();
writeFileSync(join(out,"local.json"),JSON.stringify({names:Object.fromEntries(byDeck),totals,pairs,audit},null,2));
console.log("valid sides",valid,"of",rows.length,"file",file,"digest",packet.digest);
console.log("sha256",createHash("sha256").update(readFileSync(file)).digest("hex"));
NODE
```

</details>

## Die fünf Kennzahlen und der Einfluss des Gegners

Verwende die Ergebnisse von `deckProfiles` aus `scripts/deck-performance.mjs` auf dem Probeimport. Unter `probe-…/local.json` stehen die Zuordnung der Listenhashes zu öffentlichen Decknamen, die beiden Profilansichten und die Einzelwerte für die Prüfung. Für den Bericht die Namen anhand der Listenhashes zuordnen. Diese lokale Hilfsdatei bleibt privat.

| Kennzahl | Vergleichswert |
| --- | --- |
| Wirtschaftlichkeit | Mittel der gültigen Netto-Credits je Wirtschaftsklick pro Partie. Agendaprämien getrennt halten. |
| Durchsatz | Mittel der direkten Installationen, Operationen und Ereignisse je eigenem Zug pro Partie. |
| Tempo | Median der eigenen Züge bis zur ersten Agenda oder bis mindestens zwei Installationen und ein Zugriff bzw. eine Agendaentwicklung erreicht sind. Niedriger ist schneller. Ohne Start am Ende einordnen und Anzahl nennen. |
| Spielfluss | Mittel des Anteils vollständiger eigener Züge mit Fortschritt in Prozent. |
| Wirksamkeit | Zehnmal die Summe der Wertungspunkte geteilt durch die Summe eigener Züge. Für die Siegerseite zählt das Spielziel. |

- Liefere eine Übersicht für acht Decks und die 32 Ansichten der 16 Paarungen nach Seite. Nenne neben den fünf Werten Stichprobengröße, Siege und Fälle ohne Start. Gib fehlende Werte und gültige Fallzahlen an. Prüfe 160 Seiten auf Vollständigkeit. Seiten ohne eigenen Zug bleiben dokumentiert und außerhalb der Vergleichssicht. Bei Ausfall ganzer Gruppen diese ausdrücklich markieren. Fehlende Werte nie mit null Punkten oder null Zügen auffüllen.
- Vergleiche je Deck und Kennzahl das Minimum und Maximum der vier Gegnerprofile mit Gegnernamen. Vergleiche die Differenz mit der Streuung innerhalb der Paarungen, etwa dem Median der vier Interquartilsabstände der gültigen Einzelwerte. Weise bei Tempo zusätzlich die Anteile ohne Start aus. Vergleiche bei fehlenden Medianen nur bestimmbare Werte und kennzeichne die Lücke. Unterscheide bei Wirksamkeit das zuggewichtete Profil und die Streuung der Einzelpartien.
- Prüfe bei den zwei auffälligsten Unterschieden, ob die Richtung zwischen denselben beiden Gegnern beim Weglassen jeweils eines der fünf Blöcke erhalten bleibt. Nenne die Fallzahlen und Einschränkungen. Fünf Partien pro Paarung geben Hinweise, keine belastbare Rangfolge oder Kausalaussage. Fasse kurz zusammen, welche Decks stabil wirken und welche Paarungen mehr Partien verdienen.
- Prüfe zusätzlich je Deck die Summen `net`, `clicks`, `unassigned`, `agendaCredits` sowie fehlende Wirtschaftswerte nach Ursache. Nenne je auffälligem Fall die Plannummer und den Befund. Unterscheide fehlende Wirtschaftsklicks und ungeklärte Zuflüsse. Die Zähler dienen der Kontrolle und sind keine weiteren Leistungskennzahlen.

## Lieferung im selben Draft-PR

1. Kontrolliere das unveränderte Paket `netgrid-deck-transfer-1` aus `export-dot` und die Herkunft. Erwartet sind genau 80 verschiedene Planfälle mit gültigem Replay und passenden Endhashes auf einer Revision, 80 verschiedene Spiel-Seeds, 160 Seiten, acht Standardlisten, Messversion 3 und nach Import `dot` / `reference`. Erster Probeimport 80 neu, zweiter 0 neu und 80 vorhanden. Prüfe auch die fünf Werte und die Ausschlüsse im Import.
2. **Die ausdrückliche öffentliche Freigabe gilt ausschließlich für diesen Auftrag, die geprüfte Messdatei der 80 neuen synthetischen Partien, die kurze Auswertung, Prüfberichte sowie erforderliche Reparaturen mit Tests in diesem PR.** Nur für diese Datei gilt die Ausnahme zum privaten Rückgabeweg. Keine unvollständigen Exporte, lokalen Hilfsdateien, Rohprotokolle, Replays, Spielstände, Handkarten, Traces, SQLite-Dateien, privaten oder fremden Daten veröffentlichen. Das gilt auch für Anhänge, frühere Commits und Kommentare. Die zentrale Datenbank bleibt beim Auftraggeber.
3. Committe nach positiver Prüfung die unveränderte Datei als `.dot/004/Deckmessungen.json` in einem eigenen Commit. Vergleiche die SHA-256 des Exports mit der Datei am gepushten Commit. Lege die kompakte Auswertung mit den Tabellen, konkreten Beobachtungen und Grenzen separat in `.dot/004/Auswertung.md` ab. Projektcode und zugehörige Tests bleiben in eigenen, vor der Serie erstellten Reparaturcommits.
4. Kommentiere im PR Basis, Freigabe-SHA, Spielrevision und geprüften Endstand. Nenne alle Starts einschließlich Diagnose, Abbrüchen und Wiederholungen getrennt von den 80 Endergebnissen, Siege je Seite, Replay- und Importprüfung, Dateilinks am Commit, Datei-SHA-256 und Paket-Digest. Stelle **jede Reparatur einzeln** mit Fallnummer, Symptom, Ursache, Vorher/Nachher-Nachweis, Testbefehl und Ergebnis, Commit-Link und Abhängigkeiten dar. Gab es keine, sage das ausdrücklich. Benenne offene Beobachtungen und Grenzen. Bei vollständiger Rückgabe auf `[GELIEFERT]` setzen und Draft offen lassen. Kein Merge.
