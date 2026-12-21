/** Run from the NETGRID checkout. Writes aggregate JSON only; never prints decisions or game logs. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Session } from "node:inspector";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = process.cwd();
const load = (p: string) => import(pathToFileURL(resolve(root, p)).href);
const hash = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const sourceStamp = () => ({
  head: git("rev-parse", "HEAD"),
  trackedCodeDiffSha256: hash(
    git(
      "diff",
      "HEAD",
      "--",
      "packages",
      "data/decks",
      "data/ai",
      "data/scenarios/card-support-ai-supported-current.json",
    ),
  ),
  untrackedProductPaths: git(
    "ls-files",
    "--others",
    "--exclude-standard",
    "--",
    "packages",
    "data/decks",
    "data/ai",
  )
    .split("\n")
    .filter(Boolean),
});
const beforeSource = sourceStamp();
const [
  { createDeckSnapshot, classicFormatProfile },
  { RUNTIME_CARDS },
  { simulateAiGame, assertAiInputIsSideSafe },
] = await Promise.all([
  load("packages/decks/src/index.ts"),
  load("packages/ai/src/ai-hints.ts"),
  load("packages/ai/src/simulation.ts"),
]);
const catalog = JSON.parse(
  readFileSync(
    resolve(root, "data/decks/standard-deck-catalog-1.0.0.json"),
    "utf8",
  ),
);
const cases = {
  a: {
    corp: [
      "standard_corp_noch_eine_tuer",
      [
        [703, 1316, 2],
        [691, 1317, 2],
        [705, 1318, 2],
        [1227, 1321, 2],
      ],
    ],
    runner: [
      "standard_runner_umweg_uebers_archiv",
      [
        [711, 1322, 2],
        [1220, 1323, 2],
        [1221, 1324, 2],
        [689, 1325, 2],
      ],
    ],
  },
  b: {
    corp: [
      "standard_corp_zoll_oder_zunder",
      [
        [729, 1319, 3],
        [728, 1320, 3],
        [1252, 1321, 2],
        [658, 1317, 2],
      ],
    ],
    runner: [
      "standard_runner_restwert_express",
      [
        [710, 1322, 2],
        [1255, 1326, 2],
        [1237, 1326, 1],
        [1222, 1327, 2],
      ],
    ],
  },
} as const;
const profile = classicFormatProfile("revised_constructed");
const at = `${catalog.curatedAt}T00:00:00.000Z`;
function deck(
  baseId: string,
  swaps: readonly (readonly [number, number, number])[],
) {
  const d = catalog.decks.find((d: any) => d.standardDeckId === baseId);
  assert(d, `missing catalog deck: ${baseId}`);
  const qty = new Map<number, number>(
    d.cards.map((c: any) => [c.cardId, c.quantity]),
  );
  const total = [...qty.values()].reduce((sum, n) => sum + n, 0);
  for (const [from, to, count] of swaps) {
    const source = RUNTIME_CARDS[from],
      target = RUNTIME_CARDS[to];
    assert(
      source && target,
      `missing substitution definitions ${from} -> ${to}`,
    );
    assert(source.side === d.side && target.side === d.side);
    assert.equal(
      source.type,
      target.type,
      `substitution changes type ${from} -> ${to}`,
    );
    assert((qty.get(from) ?? 0) >= count);
    qty.set(from, qty.get(from)! - count);
    qty.set(to, (qty.get(to) ?? 0) + count);
  }
  const cards = [...qty]
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => a - b)
    .map(([cardId, quantity]) => ({ cardId, quantity }));
  assert.equal(
    cards.reduce((sum, c) => sum + c.quantity, 0),
    total,
  );
  const snapshot = createDeckSnapshot(
    {
      deckId: `${baseId}_mw166`,
      name: `${d.name} MW166 Prüfliste`,
      deckVersion: d.version,
      side: d.side,
      identityCardId: d.identityCardId,
      cardPoolSnapshotId: d.cardPoolSnapshotId,
      cardPoolVersion: d.cardPoolVersion,
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
      createdAt: at,
      updatedAt: at,
      cards,
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0] },
  );
  return {
    snapshot,
    details: {
      baseId,
      identity: d.identityCardId,
      total,
      swaps,
      added: cards.filter((c) => c.cardId >= 1316 && c.cardId <= 1327),
      deckHash: hash([d.side, d.identityCardId, cards]),
    },
  };
}
const key = process.argv[2] as keyof typeof cases;
assert(
  key === "a" || key === "b",
  "usage: … wartungsfenster-selfplay.mts a|b [--validate-only]",
);
const c = cases[key],
  decks = { corp: deck(...c.corp), runner: deck(...c.runner) };
const details = Object.fromEntries(
  Object.entries(decks).map(([side, d]) => [side, d.details]),
);
if (process.argv.includes("--validate-only")) {
  console.log(
    JSON.stringify(
      { profile: profile.profileId, decks: details, source: beforeSource },
      null,
      2,
    ),
  );
} else {
  const witnesses = new Map<
    number,
    { playedOrInstalled: number; rezzed: number; sourceEffect: number }
  >();
  for (const d of Object.values(decks))
    for (const row of d.details.added)
      witnesses.set(row.cardId, {
        playedOrInstalled: 0,
        rezzed: 0,
        sourceEffect: 0,
      });
  let commands = 0,
    fallback = 0,
    timeout = 0,
    unsafe = 0;
  const chooserFaults: Array<{ reason: string; frames: string[] }> = [];
  const debuggerSession =
    process.env.MW_DIAGNOSE_EXCEPTION === "1" ? new Session() : undefined;
  if (debuggerSession) {
    debuggerSession.connect();
    debuggerSession.on("Debugger.paused", ({ params }) => {
      const frames = params.callFrames.map((frame) => frame.functionName);
      if (
        params.reason === "exception" &&
        frames.includes("chooseDecisionForSimulation")
      ) {
        const firstLine = String(params.data?.description ?? "").split(
          "\n",
        )[0]!;
        if (chooserFaults.length < 20)
          chooserFaults.push({
            reason:
              /^(?:[A-Za-z]+Error|Error): [A-Za-z_][A-Za-z_0-9.:-]{1,140}$/.test(
                firstLine,
              )
                ? firstLine
                : (params.data?.className ?? "Error"),
            frames: frames.slice(0, 8),
          });
      }
      debuggerSession.post("Debugger.resume");
    });
    debuggerSession.post("Debugger.enable");
    debuggerSession.post("Debugger.setPauseOnExceptions", { state: "all" });
  }
  const seed = `mw166-validation-${key}-20261218`,
    maxActions = 600,
    started = performance.now();
  const g = simulateAiGame({
    seed,
    simulationRngSeed: `${seed}-decision`,
    matchId: seed,
    maxActions,
    agendaPointsToWin: 7,
    rulesFormatId: "revised_constructed",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    deckSnapshots: { corp: decks.corp.snapshot, runner: decks.runner.snapshot },
    diagnosticAppliedActionCapture(d: any) {
      commands++;
      fallback += Number(!!d.decision.fallbackUsed);
      timeout += Number(!!d.decision.timeoutUsed);
      unsafe += Number(!assertAiInputIsSideSafe(d.input));
      const p = d.legalAction.payload;
      const source =
        d.stateBefore.cardInstances[d.legalAction.source]?.definitionId ??
        d.stateBefore.cardInstances[p?.cardId]?.definitionId;
      const row = witnesses.get(source);
      if (
        row &&
        ["install_card", "play_event", "play_operation"].includes(
          d.legalAction.type,
        )
      )
        row.playedOrInstalled++;
      if (row && ["rez_card", "rez_ice"].includes(d.legalAction.type))
        row.rezzed++;
      const effectIds = new Set<number>();
      for (const e of d.stateAfter.eventLog.slice(
        d.stateBefore.eventLog.length,
      ))
        for (const ef of e.publicPayload.resolvedEffects ?? [])
          if (witnesses.has(ef.sourceDefinitionId))
            effectIds.add(ef.sourceDefinitionId);
      for (const id of effectIds) witnesses.get(id)!.sourceEffect++;
      if (commands % 40 === 0)
        process.stderr.write(
          JSON.stringify({
            seed,
            commands,
            elapsedSeconds: Math.round((performance.now() - started) / 1000),
            rssMiB: Math.round(process.memoryUsage.rss() / 1048576),
          }) + "\n",
        );
    },
  });
  debuggerSession?.disconnect();
  const result = {
    protocol: "mw166-selfplay-v1",
    seed,
    decisionSeed: `${seed}-decision`,
    limit: maxActions,
    sourceAtStart: beforeSource,
    sourceAtEnd: sourceStamp(),
    profile: profile.profileId,
    decks: details,
    termination: g.terminationKind,
    winner: g.terminationKind === "game_result" ? g.winner : null,
    endReason: g.gameEndReason,
    actions: g.actions,
    turns: g.turns,
    finalAgendaPoints: g.finalAgendaPoints,
    replayOk: g.replayOk,
    finalStateHash: g.finalStateHash,
    runtimeErrorCount: g.errors.length,
    replayErrorCount: g.replayErrors.length,
    failureCodes: g.runtimeFailures?.map((e: any) => ({
      code: e.code ?? e.errorCode,
      side: e.side,
      phase: e.phase,
      timingPoint: e.timingPoint,
      stateVersion: e.stateVersion,
    })),
    commands,
    fallback,
    timeout,
    unsafe,
    ...(chooserFaults.length ? { chooserFaults } : {}),
    newCardWitnesses: Object.fromEntries(witnesses),
    elapsedSeconds: Math.round((performance.now() - started) / 1000),
  };
  console.log(JSON.stringify(result, null, 2));
}
