import { createReadStream, closeSync, openSync, writeSync } from "node:fs";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline";
import { isDeepStrictEqual } from "node:util";
import {
  applyAction,
  applyRandomizedIceInstallSelection,
  applyRandomizedTraceBidSelection,
  applyRandomizedTurnPlanSelection,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index.ts";
import { assertAiInputIsSideSafe } from "../../packages/ai/src/simulation/side-safe-input.ts";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../packages/ai/src/runtime/ai-decision-input.ts";
import type { AiSimulationAppliedActionCapture } from "../../packages/ai/src/simulation/ai-simulation-config.ts";
import type { AiSimulationSummary } from "../../packages/ai/src/simulation/ai-simulation-summary.ts";
import { deckSnapshotForSimulation } from "../../packages/ai/src/simulation/simulation-config-helpers.ts";
import {
  buildEngineDeck,
  computeDeckHash,
  type DeckSnapshot,
} from "../../packages/decks/src/index.ts";
import {
  aiVariationKey,
  type GameState,
} from "../../packages/shared/src/index.ts";
import { requireFact } from "./set-design-playtest-contract.ts";

export type CaptureBinding = {
  assignmentHash: string;
  sourceManifestHash: string;
  pairingId: string;
  variant: string;
  seed: string;
  matchId: string;
};
/** Supplied by the assignment validator, never extracted from the trace. */
export type CaptureDecks = { runner: DeckSnapshot; corp: DeckSnapshot };
type Resources = {
  corp: { credits: number; clicks: number; agendaPoints: number };
  runner: { credits: number; clicks: number; agendaPoints: number };
  randomCounter: number;
};
export type CapturedAction = Pick<
  AiSimulationAppliedActionCapture,
  "actionIndex" | "side" | "input" | "decision" | "legalAction" | "application"
> & {
  kind: "action";
  stateHashBefore: string;
  stateHashAfter: string;
  events: GameState["eventLog"];
  resourcesBefore: Resources;
  resourcesAfter: Resources;
};
export type CaptureAudit = {
  actions: number;
  events: number;
  finalStateHash: string;
  replayOk: true;
  actualCardActions: Array<{
    actionIndex: number;
    side: string;
    definitionId: number;
    instanceId: string;
    actionType: string;
    creditsBefore: number;
    creditsAfter: number;
    agendaPointsBefore: number;
    agendaPointsAfter: number;
  }>;
};
function resources(state: GameState): Resources {
  return {
    corp: {
      credits: state.corp.credits,
      clicks: state.corp.clicks,
      agendaPoints: getPlayerView(state, "corp").own.agendaPoints,
    },
    runner: {
      credits: state.runner.credits,
      clicks: state.runner.clicks,
      agendaPoints: getPlayerView(state, "runner").own.agendaPoints,
    },
    randomCounter: state.randomCounter,
  };
}
const jsonEqual = (a: unknown, b: unknown) =>
  isDeepStrictEqual(
    JSON.parse(JSON.stringify(a)),
    JSON.parse(JSON.stringify(b)),
  );

function expectedActorDeck(decks: CaptureDecks, side: "runner" | "corp") {
  const deck = decks[side];
  requireFact(
    deck?.immutable === true &&
      deck.side === side &&
      deck.deckHash === computeDeckHash(deck) &&
      deck.publicMetadata.deckHash === deck.deckHash,
    "TRACE_JOB_DECK_BINDING",
    side,
  );
  return deckSnapshotForSimulation(buildEngineDeck(deck), deck.publicMetadata);
}

function validateInitialDecks(state: GameState, decks: CaptureDecks): void {
  requireFact(
    state.stateVersion === 0 &&
      Object.entries(state.cardInstances).every(
        ([id, card]) =>
          card.instanceId === id &&
          (card.owner === "runner" || card.owner === "corp"),
      ),
    "TRACE_INITIAL_DECK_BINDING",
    "initial state/card inventory",
  );
  for (const side of ["runner", "corp"] as const) {
    expectedActorDeck(decks, side);
    const snapshot = decks[side];
    const identity = state.cardInstances[state[side].identity];
    requireFact(
      identity?.owner === side &&
        identity.definitionId === snapshot.identityCardId &&
        jsonEqual(state.deckMetadata?.[side], snapshot.publicMetadata),
      "TRACE_INITIAL_DECK_BINDING",
      `${side}: identity/metadata`,
    );
    const actual = new Map<number, number>();
    for (const card of Object.values(state.cardInstances))
      if (card.owner === side && card.instanceId !== state[side].identity)
        actual.set(card.definitionId, (actual.get(card.definitionId) ?? 0) + 1);
    const expected = new Map(
      snapshot.cards.map((card) => [card.cardId, card.quantity]),
    );
    requireFact(
      isDeepStrictEqual(actual, expected),
      "TRACE_INITIAL_DECK_BINDING",
      `${side}: complete original card quantities`,
    );
  }
}

export function validateCapturedAction(
  row: CapturedAction,
  state: GameState,
  index: number,
  decks: CaptureDecks,
): GameState {
  const at = `${index}/${row.side}`;
  requireFact(
    row.kind === "action" &&
      row.actionIndex === index &&
      row.stateHashBefore === hashState(state),
    "TRACE_SEQUENCE",
    at,
  );
  requireFact(
    row.input.side === row.side &&
      row.input.matchId === state.matchId &&
      row.input.variationKey === aiVariationKey(state.seed) &&
      row.input.actionNumber === index &&
      row.input.playerView.stateVersion === state.stateVersion &&
      assertAiInputIsSideSafe(row.input),
    "TRACE_ACTOR_BINDING",
    at,
  );
  const ownDeckSnapshot = (row.input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot;
  requireFact(ownDeckSnapshot, "TRACE_DECK_SNAPSHOT_MISSING", at);
  const boundActorDeck = expectedActorDeck(decks, row.side);
  requireFact(
    jsonEqual(ownDeckSnapshot, boundActorDeck),
    "TRACE_DECK_SNAPSHOT_BINDING",
    at,
  );
  // Reuse the real side-safe input producer, including its deliberate DTO
  // projection, rather than treating redacted Engine fields as missing data.
  const expected = buildAiDecisionInput(state, row.side, {
    difficulty: row.input.difficulty,
    decisionId: row.input.decisionId,
    actionNumber: row.input.actionNumber,
    profileId: row.input.profileId,
    ownDeckSnapshot: boundActorDeck,
  });
  requireFact(
    jsonEqual(row.input.playerView, expected.playerView) &&
      jsonEqual(row.input.legalActions, expected.legalActions),
    "TRACE_OFFERS_BINDING",
    at,
  );
  const offered = row.input.legalActions.find(
    (action) => action.actionId === row.legalAction.actionId,
  );
  requireFact(
    offered &&
      (row.application.kind !== "direct" ||
        jsonEqual(offered, row.legalAction)),
    "TRACE_SELECTED_OFFER",
    at,
  );
  const plan = row.decision.decisionDebug?.planFirstDecision;
  requireFact(
    plan &&
      plan.stateVersion === state.stateVersion &&
      plan.rootPlanInstanceId &&
      plan.leafExecutorInstanceId &&
      plan.selectedStep?.stepId &&
      plan.executionOrigin?.side === row.side &&
      plan.executionOrigin.stateVersion === state.stateVersion &&
      plan.executionOrigin.rootPlanInstanceId === plan.rootPlanInstanceId,
    "TRACE_PLAN_MISSING_OR_STALE",
    at,
  );
  const command = row.application.command;
  let result;
  if (row.application.kind === "direct") {
    const direct = row.application.command;
    requireFact(
      direct.matchId === state.matchId &&
        direct.side === row.side &&
        direct.clientKnownStateVersion === state.stateVersion &&
        (!row.decision.selectionKind ||
          row.decision.selectionKind === "direct") &&
        row.decision.actionId === row.legalAction.actionId &&
        direct.actionId === row.legalAction.actionId &&
        isDeepStrictEqual(direct.selectedChoices, row.decision.selectedChoices),
      "TRACE_COMMAND_BINDING",
      at,
    );
    result = applyAction(state, row.application.command);
  } else {
    requireFact(
      row.application.command.quote.matchId === state.matchId &&
        row.application.command.quote.side === row.side &&
        row.application.command.quote.stateVersion === state.stateVersion,
      "TRACE_COMMAND_BINDING",
      at,
    );
    requireFact(
      row.decision.selectionKind === row.application.kind &&
        isDeepStrictEqual(row.application.command, {
          ...row.decision.engineCommand,
          idempotencyKey: command.idempotencyKey,
        }),
      "TRACE_COMMAND_BINDING",
      at,
    );
    if (row.application.kind === "engine_randomized_ice_install_selection")
      result = applyRandomizedIceInstallSelection(
        state,
        row.application.command as Parameters<
          typeof applyRandomizedIceInstallSelection
        >[1],
      );
    else if (row.application.kind === "engine_randomized_turn_plan_selection")
      result = applyRandomizedTurnPlanSelection(
        state,
        row.application.command as Parameters<
          typeof applyRandomizedTurnPlanSelection
        >[1],
      );
    else if (row.application.kind === "engine_randomized_trace_bid_selection")
      result = applyRandomizedTraceBidSelection(
        state,
        row.application.command as Parameters<
          typeof applyRandomizedTraceBidSelection
        >[1],
      );
    else requireFact(false, "TRACE_COMMAND_KIND", at);
    requireFact(
      result?.ok &&
        "receipt" in result &&
        jsonEqual(result.receipt, row.application.receipt),
      "TRACE_SELECTION_RECEIPT",
      at,
    );
  }
  requireFact(result?.ok, "TRACE_APPLY_REJECTED", at);
  requireFact(
    hashState(result.state) === row.stateHashAfter &&
      jsonEqual(result.state.eventLog.slice(state.eventLog.length), row.events),
    "TRACE_EVENT_BINDING",
    at,
  );
  requireFact(
    isDeepStrictEqual(row.resourcesBefore, resources(state)) &&
      isDeepStrictEqual(row.resourcesAfter, resources(result.state)),
    "TRACE_RESOURCE_BINDING",
    at,
  );
  return result.state;
}

/** Synchronous local sink, so missing/failed writes abort instead of losing evidence. */
export function createCaptureWriter(path: string, binding: CaptureBinding) {
  const fd = openSync(path, "wx");
  let count = 0,
    closed = false;
  const write = (value: unknown) => {
    const bytes = Buffer.from(JSON.stringify(value) + "\n");
    let offset = 0;
    while (offset < bytes.length) offset += writeSync(fd, bytes, offset);
  };
  return {
    capture(frame: AiSimulationAppliedActionCapture) {
      requireFact(
        !closed &&
          frame.actionIndex === count &&
          frame.seed === binding.seed &&
          frame.stateBefore.matchId === binding.matchId,
        "CAPTURE_BINDING",
        String(count),
      );
      if (count === 0)
        write({
          kind: "initial",
          schemaVersion: "netgrid.set-design-privileged-trace.v1",
          binding,
          state: frame.stateBefore,
        });
      const row: CapturedAction = {
        kind: "action",
        actionIndex: frame.actionIndex,
        side: frame.side,
        input: frame.input,
        decision: frame.decision,
        legalAction: frame.legalAction,
        application: frame.application,
        stateHashBefore: hashState(frame.stateBefore),
        stateHashAfter: hashState(frame.stateAfter),
        events: frame.stateAfter.eventLog.slice(
          frame.stateBefore.eventLog.length,
        ),
        resourcesBefore: resources(frame.stateBefore),
        resourcesAfter: resources(frame.stateAfter),
      };
      // Fast admission; replay auditor independently checks the physical file.
      requireFact(
        row.decision.decisionDebug?.planFirstDecision,
        "TRACE_PLAN_MISSING_OR_STALE",
        `${count}/${frame.side}`,
      );
      write(row);
      count += 1;
    },
    close() {
      if (!closed) {
        closeSync(fd);
        closed = true;
      }
    },
    get count() {
      return count;
    },
  };
}

export async function hashFile(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

/** Replay actual commands AND recorded Engine events; never guesses action targets. */
export async function auditCapture(
  path: string,
  binding: CaptureBinding,
  summary: AiSimulationSummary,
  decks: CaptureDecks,
): Promise<CaptureAudit> {
  let initial: GameState | null = null,
    state: GameState | null = null,
    actions = 0;
  const actualCardActions: CaptureAudit["actualCardActions"] = [];
  const lines = createInterface({
    input: createReadStream(path),
    crlfDelay: Infinity,
  });
  for await (const line of lines) {
    requireFact(line.length > 0, "TRACE_INVALID_LINE", String(actions));
    const row = JSON.parse(line);
    if (!initial) {
      requireFact(
        row.kind === "initial" &&
          row.schemaVersion === "netgrid.set-design-privileged-trace.v1" &&
          isDeepStrictEqual(row.binding, binding) &&
          row.state?.matchId === binding.matchId &&
          row.state.seed === binding.seed,
        "TRACE_HEADER_BINDING",
        path,
      );
      initial = row.state as GameState;
      validateInitialDecks(initial, decks);
      state = initial;
      continue;
    }
    requireFact(state, "TRACE_INITIAL_MISSING", path);
    const next = validateCapturedAction(row, state, actions, decks);
    const editorial = summary.actionSequence[actions];
    requireFact(
      editorial &&
        editorial.side === row.side &&
        editorial.stateVersionBefore === state.stateVersion &&
        editorial.actionType === row.legalAction.type &&
        editorial.stateHashAfter === row.stateHashAfter &&
        editorial.fallbackUsed === row.decision.fallbackUsed &&
        editorial.timeoutUsed === (row.decision.timeoutUsed ?? false),
      "TRACE_SUMMARY_BINDING",
      String(actions),
    );
    // `source` is the explicit Engine card-instance binding. Never parse an
    // action ID, plan description or a quoted future card into a usage claim.
    const instanceId = row.legalAction.source as string;
    const instance = state.cardInstances[instanceId];
    if (instance && instanceId)
      actualCardActions.push({
        actionIndex: actions,
        side: row.side,
        definitionId: instance.definitionId,
        instanceId,
        actionType: row.legalAction.type,
        creditsBefore:
          row.resourcesBefore[row.side as "corp" | "runner"].credits,
        creditsAfter: row.resourcesAfter[row.side as "corp" | "runner"].credits,
        agendaPointsBefore:
          row.resourcesBefore[row.side as "corp" | "runner"].agendaPoints,
        agendaPointsAfter:
          row.resourcesAfter[row.side as "corp" | "runner"].agendaPoints,
      });
    state = next;
    actions += 1;
  }
  requireFact(
    initial &&
      state &&
      actions > 0 &&
      actions === summary.actions &&
      summary.actionSequence.length === actions,
    "TRACE_INCOMPLETE",
    `${path}: ${actions}/${summary.actions}`,
  );
  requireFact(
    hashState(state) === summary.finalStateHash &&
      state.eventLog.length === summary.eventLogLength,
    "TRACE_FINAL_BINDING",
    path,
  );
  requireFact(
    summary.seed === binding.seed &&
      (state.winner
        ? summary.terminationKind === "game_result" &&
          summary.winner === state.winner
        : summary.terminationKind !== "game_result") &&
      summary.gameEndReason === state.gameEndReason &&
      isDeepStrictEqual(summary.finalAgendaPoints, {
        runner: resources(state).runner.agendaPoints,
        corp: resources(state).corp.agendaPoints,
      }),
    "TRACE_FINAL_RESULT_BINDING",
    path,
  );
  const replay = replayEvents(initial, state.eventLog);
  requireFact(
    replay.ok && replay.actualFinalStateHash === summary.finalStateHash,
    "REPLAY_FAILED",
    replay.errors.join("; "),
  );
  return {
    actions,
    events: state.eventLog.length,
    finalStateHash: summary.finalStateHash,
    replayOk: true,
    actualCardActions,
  };
}
