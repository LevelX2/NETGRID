# DOT-003 · Zehn zufällige KI-Partien und geprüfte Deckmessungen

**Hauptlieferung ist `.dot/003/Deckmessungen.json`.** Wir wollen die zehn Partien anschließend mit dem vorhandenen Import in der zentralen NETGRID-Datenbank auswerten. Prüfe deshalb den vollständigen Weg von der Deckauswahl über das reguläre Spiel bis zum wiederholten Import. Die kleine Stichprobe dient der Datenerfassung. Ein Deck-Ranking ist nicht gefragt.

## Umfang

- Basis in `LevelX2/NETGRID` ist `fa4a849732cbfa5991d639ddbb09525be7655fcf`. Übernimm den freigegebenen Kopf laut PR. Lies `AGENTS.md`, `docs/runbooks/testing.md` und den Abschnitt „Austausch mit Dot und VPS“ in `docs/runbooks/ai-selfplay-evidence-registry.md`. Beachte die jeweils einschlägigen Paketregeln. Nutze einen isolierten Checkout, Node 24 und bei Bedarf `corepack pnpm install --frozen-lockfile`.
- Spiele die zehn unten festgelegten Zufallspaarungen mit der regulären KI auf beiden Seiten, jeweils Normal und sieben Agendapunkte. Die Zufallsauswahl aus öffentlichen, KI-tauglichen Standarddecks wurde vorab einmal gezogen. Der feste Zufallswert macht die Auswahl und die separaten Spiel-Seeds reproduzierbar. Die Vorprüfung der Deckbindung ergab je zehn verschiedene Runner- und Konzern-Decks.
- Nutze eine frische temporäre Datenbank außerhalb des Repositories. Kein Testmodus, Debug, Training, experimentelles KI-Profil, fremder Datenbestand, VPS- oder Serverzugriff. Kein zusätzlicher Analysemodus, keine Änderung der Kennzahlen und keine allgemeine KI-Optimierung.

## Ausführung und Fehler

Führe den Bash-Block aus dem sauberen Repository-Stamm aus. Er nutzt die produktive Simulation und die vorhandene Export- und Importfunktion. Prüfe die Ergebnisse und die Datei vor der Veröffentlichung. Nur technisch nötige Anpassungen an der lokalen Ausführung dokumentiert vornehmen. Bei einem Fehler im Aufruf zuerst den Aufruf prüfen.

- Jede Partie braucht ein reguläres Ergebnis, erfolgreiches Replay und eine vollständige Messung mit passendem Endzustand, Seed, Deck-IDs, Versionen und Hashes. Kein Aktionslimit, kein Laufzeitfehler, keine illegale Aktion. Fehler und Abbrüche mit der Nummer im Plan melden. Kein Austauschen von Decks oder Seeds und kein Schönrechnen durch Wiederholungen.
- Tritt ein reproduzierbarer Fehler im Spiel, Replay oder Mess- und Transferweg auf, behebe die Ursache gezielt mit einem Regressionstest. Beachte vor KI-Verhaltensänderungen `packages/ai/AGENTS.md`. Für bereits in PR #52 behandelte Symptome zuerst den dortigen Fix abgleichen und Doppelarbeit vermeiden. Keine Übernahme eines fremden PR als Ganzes. Keine Abschwächung von Regeln oder Prüfungen. Bloße Spielschwächen nur kurz vermerken.
- Diagnose getrennt halten. Für die Schlussserie nach erforderlichen Korrekturen alle zehn Vorgaben auf einem einzigen sauberen, committeten Stand in einem frischen Prozess mit neuer Datenbank spielen. Nur nötige Wiederholungen. Bei größerem ungeklärtem Fehler oder fehlender Prüfbarkeit mit Fallnummer, Befund und nächstem Schritt auf `[BLOCKIERT]` gehen. Kein unvollständiges Paket als Lieferung ausgeben.

<details>
<summary>Ausführbarer Spielplan mit Export und zwei Probeimporten</summary>

```bash
set -euo pipefail
umask 077
test -z "$(git status --porcelain)"
RUN_DIR="$(mktemp -d)"
export RUN_DIR
export NETGRID_SELFPLAY_EVIDENCE_DB="$RUN_DIR/serie.sqlite"
export NETGRID_DECK_PERFORMANCE=reference
node --import tsx --input-type=module <<'NODE'
import { simulateAiGame } from "./packages/ai/src/product-simulation.ts";
import { standardPerformanceDeck } from "./packages/ai/src/deck-performance.ts";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { resolveDeckSetup } from "./apps/server/src/deck-setup.ts";
import { bindSimulationDecks } from "./packages/ai/src/simulation/simulation-config-helpers.ts";
import { createHash } from "node:crypto";
const rulesFormatId = "revised_constructed";
const cardPool = "originalset_chrysalid-matrix_classic_maintenance-window_proteus_repeat-intrusion-patterns";
const plan = Array.from({length:10}, (_,i) => {
  const key = "37f586da902b87932e7345c2/" + (i+1);
  const digest = s => createHash("sha256").update(s).digest("hex");
  const { runnerSnapshot:runner, corpSnapshot:corp } = resolveDeckSetup({}, {
    aiDeckPolicy:"seeded_random", seed:digest("pair/" + key), cardPool,
    rulesFormatId, allowTestCards:false
  });
  const config = {rulesFormatId,deckSnapshots:{runner,corp}, seed:digest("game/" + key),
    matchId:"dot-003-" + (i+1), runnerDifficulty:"normal",corpDifficulty:"normal",
    agendaPointsToWin:7,maxActions:1200};
  bindSimulationDecks(config);
  return config;
});
const revision = execFileSync("git", ["rev-parse","HEAD"], { encoding:"utf8" }).trim();
const sides = ["runner","corp"];
assert.equal(new Set(plan.map(c=>c.seed)).size,10);
for (const side of sides) {
  assert.equal(new Set(plan.map(c=>c.deckSnapshots[side].sourceDeckId)).size,10);
}
for (const cfg of plan) {
  const result = simulateAiGame(cfg);
  console.log(cfg.matchId, result.terminationKind, result.winner, result.replayOk);
  assert.equal(result.terminationKind,"game_result");
  assert.ok(result.replayOk && !result.errors.length && !result.replayErrors.length);
  assert.equal(result.runtimeFailures.length,0);
  assert.equal(result.metrics.illegalActions,0);
  const db = new DatabaseSync(process.env.NETGRID_SELFPLAY_EVIDENCE_DB,{readOnly:true});
  try {
    const rows = db.prepare("SELECT * FROM deck_performance_games WHERE result->>'$.matchId'=?").all(cfg.matchId);
    assert.equal(rows.length,1);
    const row=rows[0], game=JSON.parse(row.result), players=JSON.parse(row.players);
    assert.equal(row.revision,revision);
    assert.equal(row.source,"simulation");
    assert.equal(row.purpose,"reference");
    assert.equal(game.status,"finished");
    assert.equal(game.format,rulesFormatId);
    assert.equal(game.target,7);
    assert.equal(game.seed,cfg.seed);
    assert.equal(game.finalHash,result.finalStateHash);
    assert.equal(game.winner,result.winner);
    assert.equal(game.replayOk,true);
    for(const side of sides){
      const p=players[side], snap=cfg.deckSnapshots[side];
      assert.equal(p.controller,"ai");
      assert.equal(p.deckId,snap.sourceDeckId);
      assert.equal(p.snapshot,snap.deckSnapshotId);
      assert.equal(p.hash,snap.deckHash);
      assert.match(p.listHash,/^[a-f0-9]{64}$/);
      const standard = standardPerformanceDeck(p.deckId,side,p.listHash);
      assert.ok(standard && p.deckVersion === standard.version);
    }
  } finally { db.close(); }
}
NODE
node --import tsx scripts/deck-performance-transfer.mts export-dot --source "$NETGRID_SELFPLAY_EVIDENCE_DB" --out "$RUN_DIR/Deckmessungen.json" --expected 10
node --input-type=module <<'NODE'
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const dir = process.env.RUN_DIR, dbPath = dir+"/probe.sqlite";
for (const n of [10,0]) {
  const reply=JSON.parse(execFileSync(process.execPath,[
    "--import","tsx","scripts/deck-performance-transfer.mts","import-dot",
    "--input",dir+"/Deckmessungen.json","--db",dbPath,"--expected","10"
  ],{encoding:"utf8"}));
  console.log(reply);
  assert.equal(reply.inserted,n);
  assert.equal(reply.alreadyPresent,10-n);
}
const db=new DatabaseSync(dbPath,{readOnly:true});
const rows=db.prepare("SELECT * FROM deck_performance_sides").all();
assert.equal(rows.length,20);
assert.equal(new Set(rows.map(r=>r.id)).size,10);
assert.equal(new Set(rows.map(r=>r.seed)).size,10);
assert.equal(new Set(rows.map(r=>r.deck_id)).size,20);
assert.ok(rows.every(r=>r.source==="dot" && r.purpose==="reference" &&
  r.status==="finished" && r.controller==="ai" && r.difficulty==="normal"));
db.close();
NODE
sha256sum "$RUN_DIR/Deckmessungen.json"
```

</details>

## Rückgabe im selben öffentlichen Draft-PR

1. Kontrolliere das unveränderte Paket `netgrid-deck-transfer-1` aus `export-dot`. Erwartet werden zehn abgeschlossene Partien, zehn verschiedene Spiel-Seeds, 20 Seiten mit Standarddecks und Herkunft `dot` / `reference` nach dem Import. Prüfe im Testimport die fünf Kennzahlen in `deck_performance_sides` und melde gegebenenfalls fehlende Werte mit Grund. Erster Import 10 neu, zweiter Import 0 neu und 10 bereits vorhanden.
2. **Eng begrenzte öffentliche Freigabe durch den Auftraggeber** für genau diese geprüfte Exportdatei aus den zehn neuen synthetischen Partien, den kurzen Prüfbericht und erforderliche geprüfte Korrekturen samt Tests im Auftrags-PR. Die Ausnahme zum privaten Rückgabeweg gilt allein hier. Veröffentliche weder SQLite-Dateien noch Rohprotokolle, Replays, Kartenhände, Spielstände, Diagnoseausgaben, private oder fremde Daten. Keine weiteren Veröffentlichungen.
3. Trenne dauerhafte Fehlerkorrekturen samt Tests von der Messdatei. Kopiere nach positiver Prüfung ausschließlich den unveränderten Export nach `.dot/003/Deckmessungen.json` und committe ihn separat. Vergleiche die SHA-256 der eingecheckten Datei mit der des Exports. Keine handbearbeiteten Messwerte. Die zentrale Datenbank bleibt beim Auftraggeber.
4. Kommentiere knapp die Basis, Freigabe-SHA, Spielrevision und den geprüften letzten Commit, die Zahl der Starts einschließlich abgebrochener Versuche, gültige Partien, Siege pro Seite, Replay- und Importprüfung, Dateilink mit SHA-256 und Paket-Digest. Nenne Befunde, Änderungen, zugehörige Commit-IDs, Tests und offene Punkte. Setze bei vollständiger Lieferung `[GELIEFERT]` und lass den Draft offen.
