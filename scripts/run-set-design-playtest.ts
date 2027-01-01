#!/usr/bin/env node
/**
 * Local, privileged pilot execution; never a public replay or release gate.
 * 1. node --import tsx scripts/run-set-design-playtest.ts snapshot --output docs/Berichte/<job> --extra <artifact-packet.json>
 * 2. Write a netgrid.set-design-playtest-assignment.v1 JSON binding that manifest.
 * 3. node --import tsx scripts/run-set-design-playtest.ts run --job <assignment.json> --output docs/Berichte/<job>
 * `--db <path>` is mandatory for isolated tests; real runs use the shared CLI default.
 * Interrupted/failed captures remain visible. Completed games are audited and reused,
 * never re-simulated. Changing a job/source/deck binding requires a new assignment.
 */
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import {
  backupEvidenceRegistry,
  exportEvidenceSnapshot,
  registryCheck,
} from "./lib/ai-selfplay-evidence-registry.mjs";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
  parsePlaytestAssignment,
  readBoundFile,
  requireFact,
  sha256,
  validateAssignmentDecks,
  type PlaytestAssignment,
} from "./lib/set-design-playtest-contract.ts";
import {
  captureSourceSnapshot,
  git,
  PLAYTEST_SOURCE_ROOTS,
  verifySourceArchive,
  verifySourceManifest,
  type SourceManifest,
} from "./lib/set-design-playtest-source.ts";
import {
  auditCapture,
  createCaptureWriter,
  hashFile,
  type CaptureAudit,
  type CaptureBinding,
} from "./lib/set-design-playtest-capture.ts";
import type { DeckSnapshot } from "../packages/decks/src/index.ts";
import type { AiSimulationConfig } from "../packages/ai/src/simulation/ai-simulation-config.ts";
import type { AiSimulationSummary } from "../packages/ai/src/simulation/ai-simulation-summary.ts";
import type { PerformanceGame } from "../packages/ai/src/deck-performance.ts";
import { recordPerformance } from "../packages/ai/src/deck-performance-local.ts";

const repository = resolve(import.meta.dirname, "..");
const json = (path: string): any => JSON.parse(readFileSync(path, "utf8"));
function atomicJson(path: string, value: unknown): void {
  const partial = `${path}.partial`;
  writeFileSync(partial, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });
  renameSync(partial, path);
}
export function registryCommand(
  root: string,
  args: string[],
  db?: string,
  permitUnhealthyCheck = false,
): any {
  const command = [
    resolve(root, "scripts/ai-selfplay-evidence-registry.mjs"),
    ...args,
    ...(db ? ["--db", resolve(db)] : []),
  ];
  try {
    return JSON.parse(
      execFileSync(process.execPath, command, {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
      }),
    );
  } catch (error) {
    const failure = error as { status?: number; stdout?: string | Buffer };
    if (
      permitUnhealthyCheck &&
      args[0] === "check" &&
      failure.status === 1 &&
      failure.stdout
    )
      return JSON.parse(String(failure.stdout));
    throw error;
  }
}

/** Export generation time is transport metadata; all stored evidence is exact. */
export function sameRegistryEvidence(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): boolean {
  const { generatedAt: leftTime, ...leftEvidence } = left;
  const { generatedAt: rightTime, ...rightEvidence } = right;
  return (
    typeof leftTime === "string" &&
    typeof rightTime === "string" &&
    isDeepStrictEqual(leftEvidence, rightEvidence)
  );
}
// Verify the same closed snapshot that will be published, while the
// shared writer lock still excludes the next backup.
export async function savePlaytestEvidence(
  databasePath: string,
  jobId: string,
  pairingIds: string[],
  exported: Record<string, unknown>,
) {
  const db = new DatabaseSync(databasePath, { readOnly: true });
  try {
    let proof:
      | { backupCheck: ReturnType<typeof registryCheck>; backupSha256: string }
      | undefined;
    const backup = await backupEvidenceRegistry(db, undefined, {
      async verify(copy, file) {
        const snapshot = exportEvidenceSnapshot(copy, pairingIds);
        requireFact(
          sameRegistryEvidence(JSON.parse(JSON.stringify(snapshot)), exported),
          "REGISTRY_BACKUP_MISMATCH",
          jobId,
        );
        const backupCheck = registryCheck(copy);
        requireFact(
          isDeepStrictEqual(backupCheck.integrity, ["ok"]) &&
            backupCheck.foreignKeyIssues.length === 0 &&
            !backupCheck.activeJobs.some((job) => job.job_id === jobId),
          "REGISTRY_BACKUP_INTEGRITY",
          jobId,
        );
        proof = { backupCheck, backupSha256: await hashFile(file) };
      },
    });
    if (!proof) throw Error("REGISTRY_BACKUP_PROOF_MISSING");
    return { backup, ...proof };
  } finally {
    db.close();
  }
}

type StoredGame = {
  schemaVersion: "netgrid.set-design-playtest-game.v1";
  binding: CaptureBinding;
  trace: { file: string; sha256: string; bytes: number };
  summary: AiSimulationSummary;
  audit: CaptureAudit;
};
type RunState = {
  schemaVersion: "netgrid.set-design-playtest-run.v1";
  assignmentHash: string;
  sourceManifestHash: string;
  databasePath: string;
  pairings: Record<string, string>;
  status: "active" | "completed";
  branch: string;
  snapshotsHash: string;
  reportHash?: string;
};
export type PlaytestRunOptions = {
  repository: string;
  assignmentFile: string;
  output: string;
  registryDb?: string;
  simulate?: (config: AiSimulationConfig) => AiSimulationSummary;
};

export function recordPlaytestPerformance(
  databasePath: string,
  revision: string,
  snapshots: Record<"runner" | "corp", DeckSnapshot>,
  game: PerformanceGame,
): void {
  for (const side of ["runner", "corp"] as const) {
    const snapshot = snapshots[side];
    const player = game.players[side];
    requireFact(
      player.hash === snapshot.deckHash,
      "PERFORMANCE_DECK_MISMATCH",
      side,
    );
    player.deckId = snapshot.sourceDeckId;
    player.snapshot = snapshot.deckSnapshotId;
    player.deckVersion = snapshot.deckVersion;
  }
  recordPerformance(databasePath, game, {
    source: "simulation",
    purpose: "diagnostic",
    revision,
  });
}

function completeGame(summary: AiSimulationSummary): void {
  requireFact(
    summary.terminationKind === "game_result" &&
      ["runner", "corp"].includes(summary.winner) &&
      summary.replayOk &&
      summary.replayErrors.length === 0 &&
      summary.errors.length === 0 &&
      (summary.runtimeFailures?.length ?? 0) === 0 &&
      summary.metrics.illegalActions === 0 &&
      summary.metrics.runtimeFailures === 0 &&
      summary.metrics.fallbackRate === 0 &&
      summary.metrics.timeoutRate === 0,
    "GAME_INCOMPLETE_OR_UNSAFE",
    `${summary.seed}: ${summary.terminationKind}/${summary.errors.join(";")}`,
  );
}

export async function runPlaytest(options: PlaytestRunOptions): Promise<{
  pairings: Record<string, string>;
  games: StoredGame[];
  report: string;
}> {
  const root = resolve(options.repository),
    output = resolve(options.output);
  requireFact(
    relative(resolve(root, "docs/Berichte"), output) &&
      !relative(resolve(root, "docs/Berichte"), output).startsWith("..") &&
      !isAbsolute(relative(resolve(root, "docs/Berichte"), output)),
    "OUTPUT_SCOPE",
    output,
  );
  mkdirSync(output, { recursive: true });
  const assignmentBytes = readFileSync(options.assignmentFile),
    assignment = parsePlaytestAssignment(
      JSON.parse(assignmentBytes.toString("utf8")),
    );
  const assignmentHash = sha256(assignmentBytes);
  const source = verifySourceManifest(root, assignment.sourceManifest);
  requireFact(
    isDeepStrictEqual(source.roots, PLAYTEST_SOURCE_ROOTS),
    "SOURCE_EXECUTION_CLOSURE",
    "all adapter, AI, Engine, catalogue, deck, runtime-data, rule/card and dependency sources must be bound",
  );
  requireFact(
    git(root, ["rev-parse", "HEAD"]) === source.commit,
    "SOURCE_COMMIT_DRIFT",
    source.commit,
  );
  const archivePath = resolve(
    dirname(resolve(root, assignment.sourceManifest.path)),
    source.archive.file,
  );
  requireFact(
    source.archive.file === "source-snapshot.tar.gz" &&
      statSync(archivePath).size === source.archive.bytes &&
      (await hashFile(archivePath)) === source.archive.sha256,
    "SNAPSHOT_HASH_MISMATCH",
    archivePath,
  );
  await verifySourceArchive(archivePath, source.files);
  for (const file of [
    assignment.format,
    ...assignment.cards.flatMap((card) => [card.spec, card.artifactSource]),
  ])
    requireFact(
      source.files.some(
        (entry) => entry.path === file.path && entry.sha256 === file.sha256,
      ),
      "SOURCE_BINDING_MISSING",
      file.path,
    );
  const validated = validateAssignmentDecks(root, assignment);
  const snapshotsHash = sha256(JSON.stringify(validated.snapshots));
  const lockFile = resolve(output, ".playtest-owner.lock");
  const lock = openSync(lockFile, "wx");
  writeFileSync(
    lock,
    JSON.stringify({
      pid: process.pid,
      jobId: assignment.jobId,
      assignmentHash,
    }),
  );
  try {
    const stateFile = resolve(output, "run-state.json");
    let state: RunState;
    if (existsSync(stateFile)) {
      state = json(stateFile);
      requireFact(
        state.schemaVersion === "netgrid.set-design-playtest-run.v1" &&
          state.assignmentHash === assignmentHash &&
          state.sourceManifestHash === assignment.sourceManifest.sha256 &&
          state.snapshotsHash === snapshotsHash &&
          (!options.registryDb ||
            resolve(options.registryDb) === state.databasePath),
        "RUN_BINDING_DRIFT",
        stateFile,
      );
      const saved = json(resolve(output, "deck-snapshots.json"));
      requireFact(
        sha256(JSON.stringify(saved)) === snapshotsHash,
        "DECK_SNAPSHOT_DRIFT",
        stateFile,
      );
    } else {
      const reservationFile = resolve(output, "registry-reservation.json");
      const previous = registryCommand(
        root,
        ["allocations", "--kind", "pairing", "--job-id", assignment.jobId],
        options.registryDb,
      ).allocations as Array<{ id: string }>;
      if (existsSync(reservationFile))
        requireFact(
          json(reservationFile).assignmentHash === assignmentHash,
          "REGISTRY_JOB_REUSED",
          assignment.jobId,
        );
      else {
        requireFact(
          previous.length === 0,
          "REGISTRY_JOB_REUSED",
          assignment.jobId,
        );
        atomicJson(reservationFile, {
          jobId: assignment.jobId,
          assignmentHash,
        });
      }
      const registered = registryCommand(
        root,
        [
          "register-job",
          "--job-id",
          assignment.jobId,
          "--worktree",
          root,
          "--branch",
          git(root, ["branch", "--show-current"]),
        ],
        options.registryDb,
      );
      const allocations = registryCommand(
        root,
        ["allocations", "--kind", "pairing", "--job-id", assignment.jobId],
        options.registryDb,
      ).allocations as Array<{ id: string }>;
      requireFact(
        allocations.length <= assignment.variants.length,
        "REGISTRY_JOB_REUSED",
        assignment.jobId,
      );
      for (let i = allocations.length; i < assignment.variants.length; i++)
        allocations.push(
          registryCommand(
            root,
            ["allocate", "--kind", "pairing", "--job-id", assignment.jobId],
            options.registryDb,
          ),
        );
      state = {
        schemaVersion: "netgrid.set-design-playtest-run.v1",
        assignmentHash,
        sourceManifestHash: assignment.sourceManifest.sha256,
        databasePath: registered.databasePath,
        pairings: Object.fromEntries(
          assignment.variants.map((variant, index) => [
            variant.key,
            allocations[index]!.id,
          ]),
        ),
        status: "active",
        branch: git(root, ["branch", "--show-current"]),
        snapshotsHash,
      };
      atomicJson(resolve(output, "deck-snapshots.json"), validated.snapshots);
      atomicJson(
        resolve(output, "assignment.json"),
        JSON.parse(assignmentBytes.toString("utf8")),
      );
      atomicJson(stateFile, state);
    }
    const simulate =
      options.simulate ??
      (await import("../packages/ai/src/product-simulation.ts")).simulateAiGame;
    const games: StoredGame[] = [];
    for (const variant of assignment.variants)
      for (const [seedIndex, seed] of assignment.seeds.entries()) {
        const pairingId = state.pairings[variant.key]!;
        const binding: CaptureBinding = {
          assignmentHash,
          sourceManifestHash: assignment.sourceManifest.sha256,
          pairingId,
          variant: variant.key,
          seed,
          matchId: `${assignment.jobId}:${pairingId}:${seedIndex + 1}`,
        };
        const basename = `${pairingId}-${seedIndex + 1}`,
          gamePath = resolve(output, `${basename}.game.json`),
          tracePath = resolve(output, `${basename}.trace.jsonl`);
        if (existsSync(gamePath)) {
          const game: StoredGame = json(gamePath);
          requireFact(
            game.schemaVersion === "netgrid.set-design-playtest-game.v1" &&
              isDeepStrictEqual(game.binding, binding) &&
              game.trace.file === `${basename}.trace.jsonl` &&
              game.trace.bytes === statSync(tracePath).size &&
              game.trace.sha256 === (await hashFile(tracePath)),
            "GAME_BINDING_DRIFT",
            gamePath,
          );
          completeGame(game.summary);
          requireFact(
            isDeepStrictEqual(
              await auditCapture(tracePath, binding, game.summary, {
                runner: validated.snapshots[variant.runnerDeckId]!,
                corp: validated.snapshots[variant.corpDeckId]!,
              }),
              game.audit,
            ),
            "GAME_AUDIT_DRIFT",
            gamePath,
          );
          games.push(game);
          continue;
        }
        requireFact(
          state.status === "active" &&
            !existsSync(tracePath) &&
            !existsSync(`${tracePath}.partial`),
          "CAPTURE_INTERRUPTED",
          basename,
        );
        verifySourceManifest(root, assignment.sourceManifest);
        process.stdout.write(
          JSON.stringify({
            phase: "playing",
            pairingId,
            seed,
            sourceManifestHash: binding.sourceManifestHash,
          }) + "\n",
        );
        const writer = createCaptureWriter(`${tracePath}.partial`, binding);
        let summary: AiSimulationSummary;
        try {
          summary = simulate({
            replayPolicy: "always",
            seed,
            matchId: binding.matchId,
            maxActions: assignment.maxActions,
            runnerDeck: validated.decks[variant.runnerDeckId]!,
            corpDeck: validated.decks[variant.corpDeckId]!,
            runnerDeckMetadata:
              validated.snapshots[variant.runnerDeckId]!.publicMetadata,
            corpDeckMetadata:
              validated.snapshots[variant.corpDeckId]!.publicMetadata,
            runnerControllerMode: assignment.ai.mode,
            corpControllerMode: assignment.ai.mode,
            runnerDifficulty: assignment.ai.difficulty,
            corpDifficulty: assignment.ai.difficulty,
            runnerProfileId: assignment.ai.runnerProfileId,
            corpProfileId: assignment.ai.corpProfileId,
            deckPerformance: (game) =>
              recordPlaytestPerformance(
                state.databasePath,
                `${source.commit}+local-${assignment.sourceManifest.sha256.slice(0, 16)}`,
                {
                  runner: validated.snapshots[variant.runnerDeckId]!,
                  corp: validated.snapshots[variant.corpDeckId]!,
                },
                game,
              ),
            diagnosticAppliedActionCapture: writer.capture,
          });
        } finally {
          writer.close();
        }
        atomicJson(resolve(output, `${basename}.simulation.json`), summary);
        verifySourceManifest(root, assignment.sourceManifest);
        completeGame(summary);
        const audit = await auditCapture(
          `${tracePath}.partial`,
          binding,
          summary,
          {
            runner: validated.snapshots[variant.runnerDeckId]!,
            corp: validated.snapshots[variant.corpDeckId]!,
          },
        );
        renameSync(`${tracePath}.partial`, tracePath);
        const game: StoredGame = {
          schemaVersion: "netgrid.set-design-playtest-game.v1",
          binding,
          trace: {
            file: `${basename}.trace.jsonl`,
            sha256: await hashFile(tracePath),
            bytes: statSync(tracePath).size,
          },
          summary,
          audit,
        };
        atomicJson(gamePath, game);
        games.push(game);
        process.stdout.write(
          JSON.stringify({
            phase: "stored",
            pairingId,
            seed,
            actions: summary.actions,
            winner: summary.winner,
            traceBytes: game.trace.bytes,
            replayOk: audit.replayOk,
          }) + "\n",
        );
      }
    const report = buildReport(
      assignment,
      source,
      state,
      games,
      validated.snapshots,
    );
    const reportPath = resolve(output, "Spieltestbericht.md");
    if (state.status === "completed") {
      requireFact(
        state.reportHash === sha256(readFileSync(reportPath)) &&
          sha256(report) === state.reportHash,
        "REPORT_DRIFT",
        reportPath,
      );
      return { pairings: state.pairings, games, report: reportPath };
    }
    writeFileSync(reportPath, report, "utf8");
    for (const variant of assignment.variants) {
      const selected = games.filter(
        (game) => game.binding.variant === variant.key,
      );
      const id = state.pairings[variant.key]!;
      const bundle = {
        schemaVersion: 1,
        pairing: {
          id,
          title: `${variant.label} – ${assignment.question}`,
          jobId: assignment.jobId,
          worktreePath: root,
          branchName: state.branch,
          status: "closed",
          reviewDate: new Date().toISOString().slice(0, 10),
          statusText:
            "Technischer experimenteller Spieltest mit vollständigem lokalprivilegiertem Actor-/Enginecapture; keine Balancefreigabe.",
          sourceCommit: source.commit,
          rulesProfile: assignment.format.profileId,
          aiMode: JSON.stringify(assignment.ai),
          runner: {
            name: validated.snapshots[variant.runnerDeckId]!.name,
            size: validated.decks[variant.runnerDeckId]!.cards.reduce(
              (sum, card) => sum + card.quantity,
              0,
            ),
            snapshotId:
              validated.snapshots[variant.runnerDeckId]!.deckSnapshotId,
            snapshotHash: validated.snapshots[variant.runnerDeckId]!.deckHash,
          },
          corp: {
            name: validated.snapshots[variant.corpDeckId]!.name,
            size: validated.decks[variant.corpDeckId]!.cards.reduce(
              (sum, card) => sum + card.quantity,
              0,
            ),
            snapshotId: validated.snapshots[variant.corpDeckId]!.deckSnapshotId,
            snapshotHash: validated.snapshots[variant.corpDeckId]!.deckHash,
          },
          winnerAnalysis:
            "Ergebnisse siehe Spieltestbericht; keine Kausal- oder Balanceaussage aus der kleinen Stichprobe.",
          loserAnalysis:
            "Vollständige Actor-/LegalOffer-/Plan-/Applybelege lokal vorhanden; strategische Einzelannotation bleibt gesonderte Arbeit.",
          metaAnalysis: "Experimenteller Pilot, keine Final-/Metapopulation.",
          reproduction: {
            assignmentHash,
            sourceManifest: assignment.sourceManifest,
            sourceArchive: source.archive,
            cards: assignment.cards,
            seeds: assignment.seeds,
            excludedDiscoverySeeds: assignment.excludedDiscoverySeeds,
            report: relative(root, reportPath).replaceAll("\\", "/"),
          },
          fullReviewMarkdown: report,
        },
        games: selected.map((game, index) => ({
          key: `${assignment.jobId}:${variant.key}:${index + 1}`,
          ordinal: index + 1,
          phase: "experimental_pilot",
          matchId: game.binding.matchId,
          seed: game.binding.seed,
          stateHash: game.summary.finalStateHash,
          winner: game.summary.winner === "runner" ? "Runner" : "Corp",
          runnerAgendaPoints: game.summary.finalAgendaPoints.runner,
          corpAgendaPoints: game.summary.finalAgendaPoints.corp,
          terminalReason: game.summary.gameEndReason,
          decisionCount: game.summary.actions,
          flagsCount: null,
          resultText: `Replay und vollständiger Capture geprüft (${game.summary.actions} Entscheidungen).`,
          beforeAfterText:
            "Gepaarter Seedvergleich; keine Gewinnerursache aus bloßer Deckanwesenheit abgeleitet.",
          metadata: {
            nativeWinner: game.summary.winner,
            audit: game.audit,
            trace: game.trace,
            binding: game.binding,
          },
        })),
        clusters: [],
        cases: [],
        fixes: [],
      };
      const bundlePath = resolve(output, `registry-${id}.json`);
      atomicJson(bundlePath, bundle);
      registryCommand(
        root,
        ["upsert", "--input", bundlePath],
        state.databasePath,
      );
      registryCommand(
        root,
        ["upsert", "--input", bundlePath],
        state.databasePath,
      );
    }
    const exported = registryCommand(
      root,
      ["export", "--pairings", Object.values(state.pairings).join(",")],
      state.databasePath,
    );
    requireFact(
      exported.pairings.length === assignment.variants.length &&
        exported.games.length === games.length,
      "REGISTRY_ROUNDTRIP",
      assignment.jobId,
    );
    atomicJson(resolve(output, "registry-import-proof.json"), exported);
    registryCommand(
      root,
      ["complete-job", "--job-id", assignment.jobId, "--status", "completed"],
      state.databasePath,
    );
    const checks = registryCommand(
      root,
      ["check", "--json"],
      state.databasePath,
      true,
    );
    requireFact(
      isDeepStrictEqual(checks.integrity, ["ok"]) &&
        checks.foreignKeyIssues?.length === 0,
      "REGISTRY_INTEGRITY",
      assignment.jobId,
    );
    requireFact(
      !checks.activeJobs?.some(
        (job: any) =>
          job.job_id === assignment.jobId || job.jobId === assignment.jobId,
      ),
      "REGISTRY_JOB_NOT_CLOSED",
      assignment.jobId,
    );
    const proof = await savePlaytestEvidence(
      state.databasePath,
      assignment.jobId,
      Object.values(state.pairings),
      exported,
    );
    atomicJson(resolve(output, "registry-closure-proof.json"), {
      jobId: assignment.jobId,
      pairings: state.pairings,
      check: checks,
      ...proof,
      ownBundlesMatchBackup: true,
    });
    state.status = "completed";
    state.reportHash = sha256(report);
    atomicJson(stateFile, state);
    return { pairings: state.pairings, games, report: reportPath };
  } finally {
    closeSync(lock);
    rmSync(lockFile);
  }
}

function buildReport(
  job: PlaytestAssignment,
  source: SourceManifest,
  state: RunState,
  games: StoredGame[],
  snapshots: Record<string, DeckSnapshot>,
): string {
  const tableCell = (value: string) =>
    value.replaceAll("|", "\\|").replace(/\r?\n/g, " ");
  const pairings = job.variants
    .map(
      (variant) =>
        `| ${state.pairings[variant.key]} | ${tableCell(variant.key + " / " + variant.label)} | ${tableCell(variant.runnerDeckId)} | ${snapshots[variant.runnerDeckId]!.deckHash} | ${tableCell(variant.corpDeckId)} | ${snapshots[variant.corpDeckId]!.deckHash} |`,
    )
    .join("\n");
  const rows = games
    .map(
      (game) =>
        `| ${game.binding.pairingId}/${game.binding.seed} | ${game.summary.winner} | ${game.summary.finalAgendaPoints.runner}:${game.summary.finalAgendaPoints.corp} | ${game.summary.actions} | ja |`,
    )
    .join("\n");
  const control = job.variants.find((variant) => variant.kind === "control")!;
  const deckById = new Map(job.decks.map((deck) => [deck.id, deck]));
  const changes = job.variants
    .filter((variant) => variant !== control)
    .flatMap((variant) =>
      (["runner", "corp"] as const).map((side) => {
        const field = side === "runner" ? "runnerDeckId" : "corpDeckId";
        const beforeDeck = deckById.get(control[field])!;
        const afterDeck = deckById.get(variant[field])!;
        const before = new Map(
          beforeDeck.cards.map((card) => [card.id, card.quantity]),
        );
        const after = new Map(
          afterDeck.cards.map((card) => [card.id, card.quantity]),
        );
        const delta = [...new Set([...before.keys(), ...after.keys()])]
          .sort((a, b) => a - b)
          .filter((id) => (before.get(id) ?? 0) !== (after.get(id) ?? 0))
          .map(
            (id) =>
              `Definition ${id}: ${before.get(id) ?? 0}→${after.get(id) ?? 0} Kopien`,
          );
        return `- ${variant.label} gegenüber ${control.label}, ${side === "runner" ? "Runner" : "Korp"}: ${delta.length ? delta.join("; ") : "keine Kartenänderung"}; Identität ${beforeDeck.identity}→${afterDeck.identity}.`;
      }),
    )
    .join("\n");
  const usage = games.flatMap((game) =>
    game.audit.actualCardActions
      .filter((action) =>
        job.cards.some((card) => card.definitionId === action.definitionId),
      )
      .map(
        (action) =>
          `- ${game.binding.pairingId}/${game.binding.seed}, Aktion ${action.actionIndex + 1}: Definition ${action.definitionId}, Instanz ${action.instanceId}, echte LegalAction ${action.actionType}; Credits ${action.creditsBefore}→${action.creditsAfter}, Agendapunkte ${action.agendaPointsBefore}→${action.agendaPointsAfter}. Beleg: ${game.trace.file}, actionIndex=${action.actionIndex}.`,
      ),
  );
  return `# Setdesign-Spieltest\n\n${job.question}\n\nJob: ${job.jobId}. Paarungen: ${Object.values(state.pairings).join(", ")}. Quelle: Commit ${source.commit}; SourceManifest SHA256 ${job.sourceManifest.sha256}; vollständige Quellbytes inklusive Dirty-/Untracked-Overlay in ${source.archive.file} (SHA256 ${source.archive.sha256}). Node ${source.nodeVersion}, KI ${JSON.stringify(job.ai)}.\n\n## Karten- und Deckbindung\n\n${job.cards.map((card) => `- ${card.artifactId}, Revision ${card.revisionId}, Autorenhash ${card.artifactHash}; Definition ${card.definitionId}; Spec ${card.spec.path}, SHA256 ${card.spec.sha256}.`).join("\n")}\n\nDie unveränderten Profile und der bestehende @netgrid/decks-Validator prüfen vollständige immutable Decksnapshots. Die Karten stammen aus der regulären Set- und Katalog-Discovery. Der Auftrag bindet die benannten Karten an ihre tatsächlichen kanonischen Revisionen und CardSpec-Quellen; diese Bindung erweitert den Kartenpool nicht. Decklisten und exakte Hashes: assignment.json und deck-snapshots.json.\n\n${changes}\n\n## Paarungs- und Deckzuordnung\n\n| Paarung | Variante | Runner-Deck | Runner-Hash | Korp-Deck | Korp-Hash |\n| --- | --- | --- | --- | --- | --- |\n${pairings}\n\n## Tatsächliche Ergebnisse\n\n| Paarung/Seed | Gewinner | Runner:Corp Agenda | Entscheidungen | Replay+Capture |\n| --- | --- | --- | --- | --- |\n${rows}\n\n## Tatsächliche Kartennutzung\n\n${usage.length ? usage.join("\n") : "Keine direkt an eine der benannten Karteninstanzen gebundene gewählte LegalAction in diesen Spielen belegt. Deckanwesenheit ist kein Nutzungsnachweis."}\n\nEine Ressourcenänderung ist hier ein exakt gespeicherter Vorher-/Nachherwert der ganzen Engineaktion. Einzelne Auszahlungen sind nur zusammen mit deren tatsächlichen Ereignissen und der gebundenen Regelquelle ursächlich zuzuordnen; der Adapter erfindet keine separate Auszahlung aus dem Aktionstyp.\n\n## Nachweis und Grenzen\n\nJede Entscheidung besitzt den vollständigen ursprünglichen side-sicheren Actorinput einschließlich LegalOffers, die echte Originaldecision mit strukturiertem planFirstDecision, den tatsächlich angewandten Enginecommand mit Choices/Randomisierungsreceipt, neue rohe Engineereignisse sowie Ressourcen vor/nachher. Der Auditor liest die physische JSONL-Datei, revalidiert Angebote und Commands gegen die Engine und prüft zusätzlich Eventreplay und Endhash. Diese Dateien enthalten privilegierte private Daten; sie gehören weder in öffentliche Replays noch in normale KI-Eingaben/UI-Payloads.\n\nKleine Entwicklungsstichprobe, kein abschließendes Balanceurteil und kein vollständiges strategisches Einzelentscheidungsreview. Fehler-/Fallback-/Timeout-/Illegalitätszähler müssen null und alle Spiele regulär beendet sein. Erfasste Qualitätsmarker sind keine geprüfte Gewinnerursache. Nicht benutzte Discoveryseeds: ${job.excludedDiscoverySeeds.join(", ") || "keine im Auftrag angegeben"}. Die neuen Seeds sind nur relativ zu diesem ausdrücklich erklärten Discoverybestand neu; eine globale Holdoutgarantie wird nicht behauptet.\n`;
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const option = (name: string) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const output = option("--output");
  requireFact(output, "CLI_ARGUMENT", "--output required");
  if (command === "snapshot") {
    const extras = args.flatMap((value, index) =>
      value === "--extra" ? [args[index + 1]!] : [],
    );
    console.log(
      JSON.stringify(
        await captureSourceSnapshot(
          repository,
          resolve(repository, output),
          extras,
        ),
      ),
    );
  } else {
    requireFact(
      command === "run" && option("--job"),
      "CLI_ARGUMENT",
      "run --job <assignment.json> --output docs/Berichte/<job>",
    );
    const db = option("--db");
    const result = await runPlaytest({
      repository,
      assignmentFile: resolve(repository, option("--job")!),
      output: resolve(repository, output),
      ...(db ? { registryDb: resolve(db) } : {}),
    });
    console.log(
      JSON.stringify({
        status: "completed",
        pairings: result.pairings,
        games: result.games.length,
        report: result.report,
      }),
    );
  }
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "PLAYTEST_FAILED");
    process.exitCode = 1;
  });
